/**
 * The mini-games: you do the robots' job by hand. The rules know nothing about
 * React or 3D. They send the same events as a real day, so the stage can draw them.
 */
import type { DinerEvent, Kind, Power, Timed } from '../../../shared/types.ts'
import type { Feed } from '../stage/feed.ts'

export const ROBOTS = ['Bolt', 'Pip', 'Mona'] as const
export const KEYS = [['1', 'q', 'a', 'z'], ['2', 'w', 's', 'x'], ['3', 'e', 'd', 'c']] as const
export const SECONDS = 60
const START_COINS = 10
const NEXT_GUEST_MS = 1300

export type Button = { label: string; main?: boolean; off?: boolean; set?: boolean }
type Job = { left: number; id: number | null; tool: string; done: () => void }
export type Lane<G> = {
  index: number
  guest: G
  busy: boolean
  jobs: Job[]
  /** Time until the next guest arrives, or 0 while someone sits here. */
  gone: number
  waited: number
  /** A guest who is being served doesn't walk out. */
  patient: boolean
}
export type Game<G> = {
  /** How long guests wait, in milliseconds. Without it they stay. */
  patience?: number
  guest(): { guest: G; name: string; says?: string }
  buttons(lane: Lane<G>): Button[]
  press(lane: Lane<G>, button: number): void
  half?(): void
  cuts?: { now(lanes: Lane<G>[]): boolean; say(lanes: Lane<G>[]): string }
}
export type Tools = {
  random: () => number
  lanes: () => Lane<unknown>[]
  emit: (event: DinerEvent) => void
  note: (text: string) => void
  coins: (change: number) => void
  /** Costs coins and counts as a mistake. */
  bad: (cost: number) => void
  work: (lane: Lane<any>, tool: string, ms: number, done: () => void, options?: { kind?: Kind; show?: Record<string, unknown> }) => void
  /** A job that runs beside the others. Without a tool nothing is shown. */
  also: (lane: Lane<any>, tool: string, ms: number, done: () => void) => void
  drop: (lane: Lane<any>) => void
  paid: (lane: Lane<any>, amount: number) => void
}
export type MakeGame = (tools: Tools) => Game<any>
export type HandResult = { coins: number; served: number; mistakes: number }
export type HandView = {
  coins: number
  left: number
  note: string
  power: Power
  lanes: { buttons: Button[]; gone: boolean; /** 1 is patient, 0 leaves. Null: no hurry. */ patience: number | null }[]
  result: HandResult | null
}

export const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]!
export function shuffle<T>(list: readonly T[], random: () => number): T[] {
  return list.map((value) => [random(), value] as const).sort((a, b) => a[0] - b[0]).map(([, value]) => value)
}

export class HandGame implements Feed {
  events: Timed[] = []
  #now = 0
  #coins = START_COINS
  #served = 0
  #mistakes = 0
  #note = ''
  #power: Power = 'on'
  #phase = 0
  #nextCut = 8
  #half = false
  #result: HandResult | null = null
  #showId = 0
  #ticket = 0
  #look: number
  #lanes: Lane<any>[] = []
  #game: Game<any>
  #random: () => number
  #view: HandView | null = null
  #listeners = new Set<() => void>()

  constructor(make: MakeGame, random: () => number = Math.random) {
    this.#random = random
    this.#look = Math.floor(random() * 7)
    this.#game = make({
      random,
      lanes: () => this.#lanes,
      emit: (event) => this.#emit(event),
      note: (text) => { this.#note = text },
      coins: (change) => { this.#coins = Math.max(0, this.#coins + change) },
      bad: (cost) => { this.#mistakes++; this.#coins = Math.max(0, this.#coins - cost) },
      work: (lane, tool, ms, done, options) => { lane.busy = true; this.#job(lane, tool, ms, () => { lane.busy = false; done() }, options) },
      also: (lane, tool, ms, done) => this.#job(lane, tool, ms, done),
      drop: (lane) => this.#drop(lane),
      paid: (lane, amount) => {
        if (amount) { this.#coins += amount; this.#emit({ type: 'coin', robot: lane.index }) }
        this.#served++
        this.#leave(lane, amount > 0)
      },
    })
    this.#emit({ type: 'open', guests: 0 })
    for (let i = 0; i < ROBOTS.length; i++) this.#seat(i)
  }

  now() { return this.#now }
  subscribe = (run: () => void) => { this.#listeners.add(run); return () => { this.#listeners.delete(run) } }

  /** Stays the same object until something changed, as React expects. */
  view = (): HandView => {
    this.#view ??= {
      coins: this.#coins, left: Math.max(0, Math.ceil(SECONDS - this.#now / 1000)), note: this.#note, power: this.#power, result: this.#result,
      lanes: this.#lanes.map((lane) => ({
        gone: lane.gone > 0,
        buttons: lane.gone > 0 ? [] : this.#game.buttons(lane),
        patience: this.#game.patience ? (lane.gone > 0 ? 0 : Math.max(0, 1 - lane.waited / this.#game.patience)) : null,
      })),
    }
    return this.#view
  }

  press(index: number, button: number) {
    const lane = this.#lanes[index]
    if (this.#result || !lane || lane.gone > 0) return
    if (this.#power === 'off') this.#note = 'No power. Wait for the lights.'
    else {
      const found = this.#game.buttons(lane)[button]
      if (!found || found.off) return
      this.#game.press(lane, button)
    }
    this.#changed()
  }

  /** Lets time pass. Called for every frame, with the milliseconds since the last one. */
  advance(ms: number) {
    if (this.#result) return
    // A hidden tab pauses the game instead of losing it.
    const step = Math.min(100, ms)
    this.#now += step
    this.#phase += step / 1000
    if (!this.#half && this.#now > (SECONDS * 1000) / 2) { this.#half = true; this.#game.half?.() }
    if (this.#game.cuts) this.#powerCuts(this.#game.cuts)
    for (const lane of [...this.#lanes]) this.#advanceLane(lane, step)
    if (this.#now >= SECONDS * 1000) this.#result = { coins: this.#coins, served: this.#served, mistakes: this.#mistakes }
    this.#changed()
  }

  #changed() { this.#view = null; for (const run of this.#listeners) run() }
  #emit(event: DinerEvent) { this.events.push({ at: this.#now, event }) }

  #seat(index: number) {
    const { guest, name, says } = this.#game.guest()
    this.#lanes[index] = { index, guest, busy: false, jobs: [], gone: 0, waited: 0, patient: false }
    this.#emit({ type: 'seat', robot: index, ticket: `hand-${++this.#ticket}`, name, says, look: this.#look++ })
  }
  #leave(lane: Lane<any>, happy: boolean) {
    this.#drop(lane)
    lane.gone = NEXT_GUEST_MS
    this.#emit({ type: 'leave', robot: lane.index, happy })
  }
  #job(lane: Lane<any>, tool: string, ms: number, done: () => void, { kind = 'ok', show }: { kind?: Kind; show?: Record<string, unknown> } = {}) {
    const id = tool ? ++this.#showId : null
    if (id !== null) this.#emit({ type: 'use', robot: lane.index, id, tool, ms, kind, show })
    lane.jobs.push({ left: ms, id, tool, done })
  }
  #drop(lane: Lane<any>) {
    for (const { id, tool } of lane.jobs) if (id !== null) this.#emit({ type: 'done', robot: lane.index, id, tool, cut: true })
    lane.jobs = []
    lane.busy = false
  }
  #advanceLane(lane: Lane<any>, ms: number) {
    if (lane.gone > 0) {
      lane.gone -= ms
      if (lane.gone <= 0) this.#seat(lane.index)
      return
    }
    lane.waited += ms
    for (const job of [...lane.jobs]) {
      job.left -= ms
      // An earlier job in this loop may have dropped this one.
      if (job.left > 0 || !lane.jobs.includes(job)) continue
      lane.jobs.splice(lane.jobs.indexOf(job), 1)
      if (job.id !== null) this.#emit({ type: 'done', robot: lane.index, id: job.id, tool: job.tool })
      job.done()
    }
    const { patience } = this.#game
    if (patience && lane.gone <= 0 && lane.waited > patience && !lane.patient) {
      this.#mistakes++
      this.#coins = Math.max(0, this.#coins - 5)
      this.#note = `${ROBOTS[lane.index]}'s guest gave up waiting.`
      this.#leave(lane, false)
    }
  }
  #powerCuts(cuts: NonNullable<Game<any>['cuts']>) {
    const set = (power: Power) => { this.#power = power; this.#phase = 0; this.#emit({ type: 'power', state: power }) }
    if (this.#power === 'on' && this.#phase > this.#nextCut && (this.#phase > 16 || cuts.now(this.#lanes))) set('warn')
    else if (this.#power === 'warn' && this.#phase > 1) {
      this.#note = cuts.say(this.#lanes)
      set('off')
      for (const lane of this.#lanes) this.#drop(lane)
    } else if (this.#power === 'off' && this.#phase > 1.4) { this.#nextCut = 5 + this.#random() * 4; set('on') }
  }
}
