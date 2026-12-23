import { describe, expect, it } from 'vitest'
import { PLACES } from '../places/index.ts'
import { stateAt } from '../timeline.ts'
import { arriveMs } from './guest.ts'

describe('guests who come together', () => {
  for (const { name, layout } of Object.values(PLACES)) it(`don't take their places at once: ${name}`, () => {
    const alone = [0, 1, 2].map((robot) => arriveMs(layout, stateAt([{ at: 0, event: { type: 'seat', robot, ticket: String(robot), name: 'Ana', look: 1 } }], 10).stations, robot))
    const { stations } = stateAt([0, 1, 2].map((robot) => ({ at: 0, event: { type: 'seat', robot, ticket: String(robot), name: 'Ana', look: robot } })), 10)
    const waits = alone.map((ms, robot) => Math.round(arriveMs(layout, stations, robot) - ms))
    expect([...waits].sort((a, b) => a - b)).toEqual([0, 240, 480])
    expect(waits[alone.indexOf(Math.max(...alone))]).toBe(0)
  })
})
