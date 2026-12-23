import type { SceneState } from '../timeline.ts'
import { arch, clamp, ease } from './math.ts'

/** Three soft dips in 900 ms. Never faster: quick flashing can hurt people. */
const DIPS = [[60, 260, 0.42], [380, 220, 0.3], [660, 240, 0.62]] as const

/** How much light the lamps give at time t. */
export function lampLight({ power }: SceneState, t: number, calm = false): number {
  const s = t - power.at
  if (power.state === 'off') return power.was === 'off' ? 0 : (1 - clamp(s / 130)) * 0.7
  if (power.state === 'warn') {
    if (calm) return 0.75
    const dip = DIPS.reduce((most, [from, ms, depth]) => Math.max(most, arch((s - from) / ms) * depth), 0)
    return 1 - dip - 0.12 * ease(s / 300)
  }
  if (power.was !== 'off') return 1
  // Tubes catch, hesitate once, then stay on.
  return calm ? ease(s / 500) : clamp(ease(s / 260) * 0.75 - arch((s - 300) / 220) * 0.45 + ease((s - 460) / 300) * 0.25)
}

export const darkSince = ({ power }: SceneState, t: number) => (power.state === 'off' ? t - power.at : null)
