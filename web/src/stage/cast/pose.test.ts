import { describe, expect, it } from 'vitest'
import { shows } from '../dev/shows.ts'
import { PLACES } from '../places/index.ts'
import { stateAt } from '../timeline.ts'
import type { Pose } from './body.ts'
import { poseAt } from './pose.ts'

const KEYS = ['x', 'z', 'lift', 'lean', 'roll', 'headYaw', 'headPitch', 'lx', 'ly', 'lz', 'rx', 'ry', 'rz'] as const

describe('robots', () => {
  it.each(Object.entries(PLACES).flatMap(([place, { layout }]) => Object.keys(shows).map((name) => ({ place, name, layout }))))('never jump from one place or pose to another: $place, $name', ({ name, layout }) => {
    const events = shows[name]!
    const before: (Pose | null)[] = [null, null, null]
    for (let t = 0; t < events.at(-1)!.at + 1500; t += 8) {
      const scene = stateAt(events, t)
      scene.stations.forEach((station, robot) => {
        const pose = poseAt(station, robot, layout, scene.blackouts, t, false)
        const last = before[robot]
        if (last) for (const key of KEYS) expect(Math.abs(pose[key] - last[key]), `${key} of robot ${robot} at ${t}`).toBeLessThan(0.16)
        before[robot] = pose
      })
    }
  })
})
