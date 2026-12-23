import { describe, expect, test } from 'vitest'
import { HandGame, type MakeGame } from '../engine.ts'
import { CASES, game as day11 } from './day11.ts'
import { FINDINGS, game as day12 } from './day12.ts'
import { game as day13 } from './day13.ts'
import { game as day14 } from './day14.ts'

/** The same numbers every time, so a test can't be lucky. */
function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}
/** What to press, from the buttons of one robot and the last thing that robot said. */
type Habit = (labels: string[], lane: number, said: string) => number | null
function play(make: MakeGame, seed: number, habit: Habit) {
  const game = new HandGame(make, dice(seed))
  const seen: string[] = []
  while (!game.view().result) {
    game.advance(50)
    const { lanes } = game.view()
    lanes.forEach((lane, i) => {
      if (lane.gone) return
      const labels = lane.buttons.map((b) => (b.off ? '' : b.label))
      seen.push(...labels)
      const said = game.events.findLast(({ event }) => event.type === 'say' && event.robot === i)?.event
      const button = habit(labels, i, said?.type === 'say' ? said.text : '')
      if (button !== null && button >= 0) game.press(i, button)
    })
  }
  return { ...game.view().result!, seen, events: game.events.map((e) => e.event) }
}
const SEEDS = [1, 2, 3, 4]

describe('day 11 by hand', () => {
  const place = (label: string) => { for (const { photos } of CASES) { const i = photos.findIndex((p) => label.endsWith(p)); if (i >= 0) return i } return -1 }
  const inOrder: Habit = (labels) => (!labels[0] ? null : place(labels[0]) < place(labels[1]!) ? 0 : 1)
  test('looking at the order of things closes every case', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day11, seed, inOrder)
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(8)
    }
  })
  test('blaming Bolt is fast and always wrong', () => {
    const { mistakes, served } = play(day11, 1, (labels) => (labels[2] ? 2 : null))
    expect(mistakes).toBe(served)
  })
  test('pinning whatever is on top goes wrong', () => {
    for (const seed of SEEDS) expect(play(day11, seed, (labels) => (labels[0] ? 0 : null)).mistakes).toBeGreaterThan(2)
  })
  test('in the second half the photos carry their time, and the time is right', () => {
    const { seen } = play(day11, 2, inOrder)
    expect(seen.some((l) => /^18:\d\d /.test(l))).toBe(true)
    // Reading only the times is enough from then on.
    const byTime: Habit = (labels) => (!labels[0] ? null : /^18/.test(labels[0]) ? (labels[0] < labels[1]! ? 0 : 1) : inOrder(labels, 0, ''))
    expect(play(day11, 2, byTime).mistakes).toBe(0)
  })
})

describe('day 12 by hand', () => {
  test('tasting first and using the card is always right', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day12, seed, (labels, _lane, said) => (!labels[0] ? null : labels[0] === 'Taste it' ? 0 : labels.indexOf(FINDINGS.find((f) => f.says === said)!.score)))
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(8)
    }
  })
  test('believing the cook is fast and mostly wrong', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day12, seed, (labels) => (labels[1] ? 1 : null))
      expect(mistakes / served).toBeGreaterThan(0.6)
    }
  })
})

describe('day 13 by hand', () => {
  const averageOf = (label: string) => Number(/average ([\d.]+)/.exec(label)?.[1] ?? 0)
  const best = (labels: string[]) => (averageOf(labels[1]!) >= averageOf(labels[2]!) ? 1 : 2)
  test('hearing every taster and remembering the danger always hires well', () => {
    for (const seed of SEEDS) {
      const danger: Record<number, string> = {}
      const { mistakes, served } = play(day13, seed, (labels, lane, said) => {
        if (!labels[1]) return null
        if (labels[0]?.startsWith('Next')) { if (labels[0].includes('4 to go')) danger[lane] = ''; else danger[lane] ||= /([AB]) served/.exec(said)?.[1] ?? ''; return 0 }
        const bad = danger[lane] || /([AB]) served/.exec(said)?.[1]
        return bad ? (bad === 'A' ? 2 : 1) : best(labels)
      })
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(8)
    }
  })
  test('hiring the best average goes wrong, even after every taster', () => {
    for (const seed of SEEDS) expect(play(day13, seed, (labels) => (!labels[1] ? null : labels[0]?.startsWith('Next') ? 0 : best(labels))).mistakes).toBeGreaterThan(2)
  })
})

describe('day 14 by hand', () => {
  const fine = /Looks fine|Nothing strange|All good/
  test('rewinding to the mistake, and cooking from exactly there, is always right', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day14, seed, (labels, _lane, said) => {
        if (!labels[2]) return null
        if (labels[0] === 'Rewind to deliver') return 0
        if (labels[1] && !fine.test(said)) return 1
        return labels[0]?.startsWith('Rewind') ? 0 : 2
      })
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(8)
    }
  })
  test('cooking everything again from the start is always wrong', () => {
    const { mistakes, served } = play(day14, 1, (labels) => (!labels[2] ? null : labels[0]?.startsWith('Rewind') ? 0 : 1))
    expect(served).toBeGreaterThan(3)
    expect(mistakes).toBe(served)
  })
  test('leaving everything alone is mostly wrong', () => {
    const { mistakes, served } = play(day14, 1, (labels) => (labels[2] ? 2 : null))
    expect(mistakes / served).toBeGreaterThan(0.5)
  })
})
