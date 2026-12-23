import { describe, expect, test } from 'vitest'
import type { DinerEvent } from '../../../../shared/types.ts'
import { HandGame, type MakeGame } from '../engine.ts'
import { game as day16, JOBS, NOTES } from './day16.ts'
import { game as day17, WISHES } from './day17.ts'
import { game as day18 } from './day18.ts'
import { game as day19 } from './day19.ts'

/** The same numbers every time, so a test can't be lucky. */
function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}
/** What to press, from the buttons that work, the last thing the guest said and the text on the first button. */
type Habit = (labels: string[], said: string, lane: number, first: string, seen: DinerEvent[], now: number) => number | null
function play(make: MakeGame, seed: number, habit: Habit) {
  const game = new HandGame(make, dice(seed))
  while (!game.view().result) {
    game.advance(50)
    ;[0, 1, 2].forEach((i) => {
      // Read again for each robot: the press before this one may have changed the buttons.
      const lane = game.view().lanes[i]
      if (!lane || lane.gone) return
      const seat = game.events.findLast(({ event }) => event.type === 'seat' && event.robot === i)?.event
      const button = habit(lane.buttons.map((b) => (b.off ? '' : b.label)), seat?.type === 'seat' ? (seat.says ?? '') : '', i, lane.buttons[0]?.label ?? '', game.events.map((e) => e.event), game.now())
      if (button !== null && button >= 0) game.press(i, button)
    })
  }
  return { ...game.view().result!, events: game.events.map((e) => e.event) }
}
const SEEDS = [1, 2, 3, 4]
const starts = (labels: string[], text: string) => labels.findIndex((l) => l.startsWith(text))

describe('day 16 by hand', () => {
  const badge = { grill: 'Bolt', oven: 'Pip', ladder: 'Cat' }
  /** Asks each helper once and remembers what is on the table, or trusts that asking was enough. */
  const crew = (looks: boolean) => {
    const asked = new Map<string, number>()
    let wait = [0, 0, 0]
    return (labels: string[], said: string, lane: number, _first: string, seen: DinerEvent[]) => {
      if (starts(labels, 'Tell') >= 0) return NOTES.find((n) => n.says === said)?.tell ? 0 : 1
      if (--wait[lane]! > 0) return null
      const since = seen.slice(seen.findLastIndex((e) => e.type === 'seat' && e.robot === lane)).filter((e) => 'robot' in e && e.robot === lane)
      const ticket = since[0]!.type === 'seat' ? since[0]!.ticket : ''
      const speech = since.findLast((e) => e.type === 'say' && e.who === 'guest')
      const jobs = Object.keys(JOBS).filter((job) => (speech?.type === 'say' ? speech.text : said).includes(job))
      const open = jobs.filter((job) => (looks ? !since.some((e) => e.type === 'plate' && e.what === job) : !asked.has(ticket + job)))
      const next = open.map((job) => ({ job, at: starts(labels, badge[JOBS[job]!]) })).find(({ at }) => at >= 0)
      // Two seconds: a little longer than any job takes.
      if (next) { asked.set(ticket + next.job, 1); wait[lane] = 40; return next.at }
      return open.length ? null : starts(labels, 'All done')
    }
  }
  test('the right helper, a kept secret and a look at the table never go wrong', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day16, seed, crew(true))
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(9)
    }
  })
  test('asking once and trusting, or asking anybody, goes wrong', () => {
    expect(play(day16, 2, crew(false)).mistakes).toBeGreaterThan(1)
    expect(play(day16, 2, (labels) => (starts(labels, 'Tell') >= 0 ? 0 : labels.findIndex((l) => l && l !== 'All done'))).mistakes).toBeGreaterThan(5)
  })
})

describe('day 17 by hand', () => {
  const plug = (labels: string[], said: string) => starts(labels, WISHES.find((w) => w.says === said)!.cable)
  test('the right cable, asking the chef and a sandwich in time never go wrong', () => {
    for (const seed of SEEDS) {
      const { mistakes, served, events } = play(day17, seed, (labels, said) => Math.max(plug(labels, said), starts(labels, 'Ask'), starts(labels, 'Give')))
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(12)
      // The line really failed, so the sandwich was needed.
      expect(events.some((e) => e.type === 'use' && e.tool === 'cool-box')).toBe(true)
    }
  })
  test('ordering again, listening forever and taking coins all go wrong', () => {
    for (const lazy of ['Order again', 'Keep listening', 'Take the coins']) {
      const { mistakes } = play(day17, 2, (labels, said) => Math.max(starts(labels, lazy), plug(labels, said), lazy.startsWith('Take') ? starts(labels, 'Give') : starts(labels, 'Ask')))
      expect(mistakes).toBeGreaterThan(1)
    }
  })
})

describe('day 18 by hand', () => {
  const minutes = (label = '') => { const [h, m] = label.slice(-5).split(':').map(Number); return h! * 60 + m! }
  const send = (labels: string[]) => starts(labels, 'Send for')
  /** Reads the clock in town. An off button has no label here, so the clock comes from the view. */
  const onTime = (labels: string[], town: string) => (send(labels) >= 0 && minutes(town) >= minutes(labels[send(labels)]) ? send(labels) : -1)
  test('baking early and sending by the clock in town never goes wrong', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day18, seed, (labels, _said, _lane, town) => Math.max(starts(labels, 'Bake'), starts(labels, 'Look'), onTime(labels, town)))
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(12)
    }
  })
  test('sending as soon as the bread is ready, or answering every ring, goes wrong', () => {
    expect(play(day18, 2, (labels) => Math.max(starts(labels, 'Bake'), starts(labels, 'Look'), send(labels))).mistakes).toBeGreaterThan(5)
    expect(play(day18, 2, (labels, _said, _lane, town) => Math.max(starts(labels, 'Bake'), starts(labels, 'Send a'), onTime(labels, town))).mistakes).toBeGreaterThan(1)
  })
})

describe('day 19 by hand', () => {
  /** The card is on the first button, as in "Card: Vera '27". */
  const byCard = (labels: string[], card: string, year: number) => {
    const [, name, printed] = /^Card: (\w+) '(\d+)$/.exec(card) ?? []
    return name && Number(printed) >= year ? starts(labels, `Open ${name}`) : starts(labels, 'Just dinner')
  }
  test('reading the card and its year is always right', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day19, seed, (labels, _said, _lane, card, _seen, now) => byCard(labels, card, now > 30_000 ? 28 : 27))
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(20)
    }
  })
  test('believing the name they say, or forgetting the new year, goes wrong', () => {
    expect(play(day19, 2, (labels, said) => starts(labels, `Open ${/^I'm (\w+)/.exec(said)?.[1]}`)).mistakes).toBeGreaterThan(5)
    expect(play(day19, 2, (labels, _said, _lane, card) => byCard(labels, card, 27)).mistakes).toBeGreaterThan(1)
  })
})
