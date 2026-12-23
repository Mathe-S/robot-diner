import { useCallback, useMemo, useRef, useState } from 'react'

export type Level = { name: 'high' | 'medium' | 'low'; dpr: number; shadow: number; weather: boolean }
const LEVELS: Level[] = [
  { name: 'high', dpr: 2, shadow: 2048, weather: true },
  { name: 'medium', dpr: 1.25, shadow: 1024, weather: true },
  { name: 'low', dpr: 1, shadow: 0, weather: false },
]
const SLOW_MS = 23
const FRAMES = 60
/** Loading the page is slow for everyone, so the first moment doesn't count. */
const WARM_UP_MS = 1500

/** Counts how long frames take, and says when the picture has to become simpler. */
export function createWatch(now: number) {
  let from = now + WARM_UP_MS, last = now, count = 0, sum = 0
  return (at: number): boolean => {
    const took = at - last
    last = at
    // A long gap is a hidden tab or a sleeping computer, not a slow one.
    if (at < from || took > 250) return false
    sum += took
    if (++count < FRAMES) return false
    const slow = sum / count > SLOW_MS
    count = sum = 0
    if (slow) from = at + WARM_UP_MS
    return slow
  }
}

/** 'auto' starts high and only goes down, so the picture never flips back and forth. */
export function useQuality(wanted: 'auto' | 'high' | 'low') {
  const [dropped, setDropped] = useState(0)
  const watch = useRef<ReturnType<typeof createWatch> | null>(null)
  const level = wanted === 'high' ? LEVELS[0]! : wanted === 'low' ? LEVELS[2]! : LEVELS[dropped]!
  const sample = useCallback((at: number) => {
    if (wanted !== 'auto') return
    watch.current ??= createWatch(at)
    if (watch.current(at)) setDropped((n) => Math.min(n + 1, LEVELS.length - 1))
  }, [wanted])
  return useMemo(() => ({ level, sample }), [level, sample])
}
