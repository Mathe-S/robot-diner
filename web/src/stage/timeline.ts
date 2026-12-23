/**
 * Turns the list of events into the state of the scene at one moment.
 *
 * The state holds facts and the moments they happened, never positions. What
 * a robot looks like at time t follows from this state and t alone, so jumping
 * to a moment and playing up to it always give the same picture.
 */
import type { DinerEvent, Kind, Power, Report, Timed } from '../../../shared/types.ts'

export type Show = { returned?: boolean; problem?: string; [key: string]: unknown }
export type Ending = { at: number; how: 'done' | 'failed' | 'cut'; why?: string }
export type Task = {
  id: number
  tool: string
  kind: Kind
  show: Show
  at: number
  ms: number
  /** The lowest place that was free among running tasks with the same tool: a burner, for example. */
  slot: number
  end?: Ending
}
export type Plate = { at: number; lands: number; what: string }
export type Feeling = { mood: 'happy' | 'sad' | 'confused' | 'heart'; at: number }
export type Speech = { text: string; at: number }
export type Guest = {
  ticket: string
  name: string
  look: number
  at: number
  plates: Plate[]
  feeling: Feeling | null
  speech: Speech | null
  left: { at: number; happy: boolean } | null
}
export type Station = {
  guest: Guest | null
  /** The guest before this one, who may still be on the way out. */
  last: Guest | null
  /** Everything this robot did today, in the order it started. */
  tasks: Task[]
  feeling: Feeling | null
  speech: Speech | null
  /** The last wait for the head chef. No end yet: still waiting. */
  asking: { from: number; to: number | null } | null
  coin: number | null
}
export type Chef = {
  /** Tickets the chef still has to read, oldest first. */
  queue: { robot: number; note: string; at: number }[]
  answer: { robot: number; yes: boolean; note: string; at: number } | null
  speech: Speech | null
}
export type SceneState = {
  opened: number | null
  guests: number
  power: { state: Power; at: number; was: Power }
  /** Every time the lights were out. The last one has no end while it is dark. */
  blackouts: { from: number; to: number | null }[]
  stations: readonly [Station, Station, Station]
  chef: Chef
  coins: number
  over: { at: number; report: Report } | null
}

/** How long a plate travels when no serving robot brings it. */
const SLIDE_MS = 450
const SAME_MOMENT_MS = 60
const COIN_APART_MS = 1500

const station = (): Station => ({ guest: null, last: null, tasks: [], feeling: null, speech: null, asking: null, coin: null })

export const atRest: SceneState = {
  opened: null, guests: 0,
  power: { state: 'on', at: 0, was: 'on' }, blackouts: [],
  stations: [station(), station(), station()],
  chef: { queue: [], answer: null, speech: null },
  coins: 0, over: null,
}

export const running = (tasks: readonly Task[]) => tasks.filter((task) => !task.end)

/** The chef answered, or the robot has something else to do. */
const asked = (s: Station, at: number): Station['asking'] => (s.asking && s.asking.to === null ? { ...s.asking, to: at } : s.asking)

function endAll(tasks: Task[], at: number): Task[] {
  return tasks.some((task) => !task.end) ? tasks.map((task) => (task.end ? task : { ...task, end: { at, how: 'cut' } })) : tasks
}

function freeSlot(tasks: Task[], tool: string) {
  const taken = new Set(running(tasks).filter((task) => task.tool === tool).map((task) => task.slot))
  let slot = 0
  while (taken.has(slot)) slot++
  return slot
}

type At<T extends DinerEvent['type']> = Extract<DinerEvent, { type: T }>

function onUse(s: Station, event: At<'use'>, at: number): Station {
  const task: Task = { id: event.id, tool: event.tool, kind: event.kind, show: event.show ?? {}, at, ms: event.ms, slot: freeSlot(s.tasks, event.tool) }
  let { guest } = s
  // The plate is announced just before the robot sets off with it.
  const plate = guest?.plates.at(-1)
  if (guest && plate && event.tool === 'serve' && !task.show.returned && at - plate.at <= SAME_MOMENT_MS) {
    guest = { ...guest, plates: [...guest.plates.slice(0, -1), { ...plate, lands: plate.at + Math.min(780, event.ms * 0.5) }] }
  }
  return { ...s, guest, tasks: [...s.tasks, task], asking: asked(s, at) }
}

function onDone(s: Station, event: At<'done'>, at: number): Station {
  const end: Ending = event.cut ? { at, how: 'cut' } : event.failed ? { at, how: 'failed', why: event.failed } : { at, how: 'done' }
  return { ...s, tasks: s.tasks.map((task) => (task.id === event.id && !task.end ? { ...task, end } : task)) }
}

function onPlate(s: Station, event: At<'plate'>, at: number): Station {
  if (!s.guest) return s
  const what = event.what ?? s.guest.name
  // The same count again means a new dish after the first was eaten: some guests order twice.
  const plates = s.guest.plates.slice(0, event.plates > s.guest.plates.length ? undefined : event.plates - 1)
  while (plates.length < event.plates) plates.push({ at, lands: at + SLIDE_MS, what })
  return { ...s, guest: { ...s.guest, plates } }
}

const withCoin = (s: Station, at: number): Station => (s.coin !== null && at - s.coin < COIN_APART_MS ? s : { ...s, coin: at })

function onLeave(s: Station, event: At<'leave'>, at: number): Station {
  if (!s.guest) return s
  const gone: Station = { ...s, guest: null, last: { ...s.guest, left: { at, happy: event.happy } }, asking: asked(s, at) }
  return event.happy ? withCoin(gone, at) : gone
}

function onChef(chef: Chef, event: At<'chef'>, at: number): Chef {
  const note = event.note ?? ''
  if (event.state === 'asked') return { ...chef, queue: [...chef.queue, { robot: event.robot, note, at }] }
  const first = chef.queue.findIndex((ticket) => ticket.robot === event.robot)
  return {
    queue: chef.queue.filter((_, i) => i !== first),
    answer: { robot: event.robot, yes: event.state === 'yes', note, at },
    speech: event.state === 'no' && note ? { text: note, at } : chef.speech,
  }
}

function onPower(state: SceneState, next: Power, at: number): SceneState {
  if (next === state.power.state) return state
  const { blackouts } = state
  const open = blackouts.at(-1)
  return {
    ...state,
    power: { state: next, at, was: state.power.state },
    blackouts: next === 'off' ? [...blackouts, { from: at, to: null }]
      : open && open.to === null ? [...blackouts.slice(0, -1), { ...open, to: at }] : blackouts,
    // Nothing keeps cooking in the dark, also when nobody reports it.
    stations: next === 'off' ? change(state.stations, null, (s) => ({ ...s, tasks: endAll(s.tasks, at) })) : state.stations,
  }
}

function change(stations: SceneState['stations'], robot: number | null, edit: (s: Station) => Station): SceneState['stations'] {
  const [a, b, c] = stations.map((s, i) => (robot === null || robot === i ? edit(s) : s))
  return [a!, b!, c!]
}

export function step(state: SceneState, { at, event }: Timed): SceneState {
  const at_ = (robot: number, edit: (s: Station) => Station): SceneState => ({ ...state, stations: change(state.stations, robot, edit) })
  switch (event.type) {
    case 'open': return { ...atRest, opened: at, guests: event.guests }
    case 'seat': return at_(event.robot, (s) => ({
      ...s, last: s.guest ? { ...s.guest, left: { at, happy: true } } : s.last, asking: asked(s, at), speech: null, feeling: null,
      guest: { ticket: event.ticket, name: event.name, look: event.look, at, plates: [], feeling: null, speech: event.says ? { text: event.says, at } : null, left: null },
    }))
    case 'use': return at_(event.robot, (s) => onUse(s, event, at))
    case 'done': return at_(event.robot, (s) => onDone(s, event, at))
    case 'plate': return at_(event.robot, (s) => onPlate(s, event, at))
    case 'say': {
      const speech = { text: event.text, at }
      if (event.who === 'chef') return { ...state, chef: { ...state.chef, speech } }
      if (event.who === 'robot') return at_(event.robot, (s) => ({ ...s, speech }))
      return at_(event.robot, (s) => (s.guest ? { ...s, guest: { ...s.guest, speech } } : s))
    }
    case 'mood': {
      const feeling = { mood: event.mood, at }
      return at_(event.robot, (s) => (event.who === 'robot' ? { ...s, feeling } : s.guest ? { ...s, guest: { ...s.guest, feeling } } : s))
    }
    case 'coin': return withCounted(at_(event.robot, (s) => withCoin(s, at)), state)
    case 'chef': return { ...at_(event.robot, (s) => ({ ...s, asking: event.state === 'asked' ? { from: at, to: null } : asked(s, at) })), chef: onChef(state.chef, event, at) }
    case 'leave': return withCounted(at_(event.robot, (s) => onLeave(s, event, at)), state)
    case 'power': return onPower(state, event.state, at)
    case 'over': return { ...state, over: { at, report: event.report }, stations: change(state.stations, null, (s) => ({ ...s, tasks: endAll(s.tasks, at), asking: asked(s, at) })) }
  }
}

function withCounted(next: SceneState, before: SceneState): SceneState {
  const added = next.stations.filter((s, i) => s.coin !== before.stations[i]!.coin).length
  return added ? { ...next, coins: before.coins + added } : next
}

/** The whole scene at diner time t. */
export function stateAt(events: readonly Timed[], t: number): SceneState {
  let state = atRest
  for (const timed of events) {
    if (timed.at > t) break
    state = step(state, timed)
  }
  return state
}

/** The same answer as stateAt, but it remembers how far it got, so moving forward costs nothing. */
export function createTimeline() {
  let list: readonly Timed[] | null = null
  let done = 0
  let time = -Infinity
  let state = atRest
  return (events: readonly Timed[], t: number): SceneState => {
    if (events !== list || t < time || events.length < done) { list = events; done = 0; state = atRest }
    time = t
    while (done < events.length && events[done]!.at <= t) state = step(state, events[done++]!)
    return state
  }
}
