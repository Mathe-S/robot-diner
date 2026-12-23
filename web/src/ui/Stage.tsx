import { lazy, Suspense, useSyncExternalStore } from 'react'
import type { PlaceId } from '../../../shared/types.ts'
import type { Feed } from '../stage/feed.ts'
import { useGame } from '../state.ts'

const Lazy = lazy(async () => ({ default: (await import('../stage/Stage.tsx')).Stage }))
const query = matchMedia('(prefers-reduced-motion: reduce)')
const watch = (run: () => void) => { query.addEventListener('change', run); return () => query.removeEventListener('change', run) }

export function useLessMotion() {
  const system = useSyncExternalStore(watch, () => query.matches)
  return useGame((s) => s.save.settings.motion) === 'less' || system
}
/** The 3D scene with the player's settings. Loaded only when a screen needs it. */
export function StageView({ place, day, feed }: { place: PlaceId; day?: number; feed: Feed | null }) {
  const quality = useGame((s) => s.save.settings.quality)
  const wearing = useGame((s) => s.save.wearing)
  const lessMotion = useLessMotion()
  return (
    <div className="stage">
      <Suspense fallback={<p className="stage-wait soft">Setting the tables</p>}><Lazy place={place} day={day} feed={feed} quality={quality} lessMotion={lessMotion} wearing={wearing} /></Suspense>
    </div>
  )
}
