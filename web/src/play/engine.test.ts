import { describe, expect, test } from 'vitest'
import type { DinerEvent } from '../../../shared/types.ts'
import { HandGame, SECONDS } from './engine.ts'
import { GAMES } from './games/index.ts'

/** The same numbers every time, so a test can't be lucky. */
function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}
/** Plays with a simple habit: what to press for each robot, asked ten times a second. */
function play(day: number, seed: number, habit: (labels: string[]) => number | null) {
  const game = new HandGame(GAMES[day]!, dice(seed))
  while (!game.view().result) {
    game.advance(50)
    const { lanes, power } = game.view()
    if (power !== 'off') lanes.forEach((lane, i) => {
      const button = lane.gone ? null : habit(lane.buttons.map((b) => (b.off ? '' : b.label)))
      if (button !== null) game.press(i, button)
    })
  }
  return { result: game.view().result!, events: game.events.map((e) => e.event), game }
}
const count = (events: DinerEvent[], type: DinerEvent['type']) => events.filter((e) => e.type === type).length

describe('every mini-game', () => {
  for (const day of Object.keys(GAMES).map(Number)) {
    test(`day ${day} ends on time, and pressing at random never breaks it`, () => {
      const random = dice(day * 7 + 1)
      const { game, events } = play(day, 3, (labels) => { const n = Math.floor(random() * 4); return labels[n] ? n : null })
      expect(game.now()).toBeGreaterThanOrEqual(SECONDS * 1000)
      // Every piece of work that starts also ends, except what runs in the last second.
      expect(count(events, 'use') - count(events, 'done')).toBeLessThanOrEqual(12)
      expect(count(events, 'seat')).toBeGreaterThan(2)
    })
  }
})

describe('day 1 by hand', () => {
  const cook = (labels: string[]) => (labels[0] ? 0 : null)
  test('without stamps, some plates go out twice', () => {
    const mistakes = [1, 2, 3, 4].map((seed) => play(1, seed, cook).result.mistakes)
    expect(mistakes.every((n) => n > 0)).toBe(true)
  })
  test('with stamps, none do', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { result, events } = play(1, seed, (labels) => (labels[1]?.startsWith('Stamp,') ? 1 : cook(labels)))
      expect(result.mistakes).toBe(0)
      expect(events.some((e) => e.type === 'plate' && e.plates > 1)).toBe(false)
    }
  })
})
