export type Vec = readonly [number, number, number]

export const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v))
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Starts and stops gently. */
export const ease = (k: number) => { const c = clamp(k); return c * c * (3 - 2 * c) }
/** Arrives with a small overshoot, like a toy being put down. */
export const pop = (k: number) => { const c = clamp(k) - 1; return 1 + 2.4 * c * c * c + 1.4 * c * c }
/** 0 at both ends, 1 in the middle. */
export const arch = (k: number) => Math.sin(clamp(k) * Math.PI)
export const mixVec = (a: Vec, b: Vec, k: number): Vec => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
/** Turns from one angle to another the short way round. */
export const mixAngle = (a: number, b: number, k: number) => {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * k
}
/** The same input always gives the same number from 0 to 1. */
export const random = (seed: number) => { const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
/** Grows in at the start, shrinks away after the end. */
export const presence = (t: number, from: number, to: number | null | undefined, grow = 170, shrink = 170) =>
  (t < from ? 0 : pop((t - from) / grow)) * (to == null || t < to ? 1 : 1 - ease((t - to) / shrink))
