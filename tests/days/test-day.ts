import { describe, expect, test } from 'vitest'
import type { Day } from '../../server/engine/day.ts'
import { play, playAnswer } from '../play.ts'

/** The answer must win on every variant. The starter and every cheat must lose something. */
export function testDay(day: Day) {
  describe.concurrent(`day ${day.info.id}: ${day.info.title}`, () => {
    for (const variant of day.variants) {
      test(`the answer earns three stars on variant ${variant.id}`, async () => {
        const { report } = await playAnswer(day, variant)
        expect(report.broken).toBeUndefined()
        expect(report.goals).toEqual([true, true, true])
      }, 150_000)
      test(`the starter runs but misses a star on variant ${variant.id}`, async () => {
        const { report } = await play(day, 'starter', variant)
        expect(report.broken).toBeUndefined()
        expect(report.goals).toContain(false)
      })
    }
    for (const [cheat, goal] of Object.entries(day.test.cheats)) {
      test(`${cheat} misses goal ${goal + 1} on some variant`, async () => {
        const reports = await Promise.all(day.variants.map((variant) => play(day, `cheats/${cheat}`, variant)))
        for (const { report } of reports) expect(report.broken).toBeUndefined()
        expect(reports.some(({ report }) => !report.goals![goal])).toBe(true)
      })
    }
  })
}
