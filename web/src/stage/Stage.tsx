import type { PlaceId } from '../../../shared/types.ts'
import type { Feed } from './feed.ts'

export type StageProps = {
  place: PlaceId
  /** Without a feed the robots are at rest: used behind menus. */
  feed: Feed | null
  quality: 'auto' | 'high' | 'low'
  lessMotion: boolean
}

export function Stage({ place }: StageProps) {
  return <div role="img" aria-label={`The ${place}`} />
}
