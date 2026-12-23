/** How far the door or drawer at a station is open, from what the robot is doing there. */
import { whereIs } from '../cast/tools.ts'
import { tremble } from '../cast/robot.ts'
import { clamp, ease } from '../kit/math.ts'
import type { Station } from '../timeline.ts'

export function openAt({ tasks }: Station, t: number, calm: boolean): { open: number; jam: number; empty: boolean } {
  const task = tasks.findLast((one) => whereIs(one.tool) === 'pantry' && one.at <= t)
  if (!task) return { open: 0, jam: 0, empty: false }
  const s = Math.min(t, task.end?.at ?? Infinity) - task.at
  const k = clamp(s / Math.max(1, task.ms))
  const after = task.end ? t - task.end.at : 0
  if (task.show.problem === 'stuck') return { open: after > 0 ? 0 : 0.026 * Math.max(0, Math.sin((s / 1000) * 11)), jam: after > 0 || calm ? 0 : tremble(t, 0.05), empty: false }
  const empty = task.show.problem === 'empty'
  const shut = empty ? ease((after - 500) / 350) : Math.max(ease((k - 0.8) / 0.2), task.end ? ease(after / 200) : 0)
  return { open: ease((k - 0.12) / 0.3) * (1 - shut), jam: 0, empty }
}
