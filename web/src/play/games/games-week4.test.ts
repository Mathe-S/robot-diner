import { describe, expect, test } from 'vitest'
import { HandGame, type MakeGame } from '../engine.ts'
import { game as day17, WISHES } from './day17.ts'

/** The same numbers every time, so a test can't be lucky. */
function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}
/** What to press, from the buttons of one robot and the last thing its guest said. */
type Habit = (labels: string[], said: string, lane: number) => number | null
function play(make: MakeGame, seed: number, habit: Habit) {
  const game = new HandGame(make, dice(seed))
  while (!game.view().result) {
    game.advance(50)
    const { lanes } = game.view()
    lanes.forEach((lane, i) => {
      if (lane.gone) return
      const seat = game.events.findLast(({ event }) => event.type === 'seat' && event.robot === i)?.event
      const button = habit(lane.buttons.map((b) => (b.off ? '' : b.label)), seat?.type === 'seat' ? (seat.says ?? '') : '', i)
      if (button !== null && button >= 0) game.press(i, button)
    })
  }
  return { ...game.view().result!, events: game.events.map((e) => e.event) }
}
const SEEDS = [1, 2, 3, 4]
const starts = (labels: string[], text: string) => labels.findIndex((l) => l.startsWith(text))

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
