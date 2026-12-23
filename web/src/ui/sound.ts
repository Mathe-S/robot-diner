/** One sound box for the whole game, fed by whatever is on stage. */
import { useEffect } from 'react'
import type { PlaceId } from '../../../shared/types.ts'
import { createSound } from '../sound/sound.ts'
import type { Feed } from '../stage/feed.ts'
import { useGame } from '../state.ts'

export const sound = createSound({ on: false })

/** Follows the settings and the jukebox. Call it once, at the top of the page. */
export function useSoundSettings() {
  const on = useGame((s) => s.loaded && s.save.settings.sound)
  const song = useGame((s) => s.save.wearing.jukebox ?? null)
  useEffect(() => sound.setOn(on), [on])
  useEffect(() => sound.setSong(song), [song])
}

const TICK_MS = 50
/** Anything older than this was missed, not late. Playing it now would only confuse. */
const LATE_MS = 1500

/** Plays each event when its moment comes. After a jump only the light and the dark are put right. */
export function useFeedSound(feed: Feed | null, place: PlaceId, day?: number) {
  useEffect(() => { sound.mood(place, day) }, [place, day])
  useEffect(() => {
    if (!feed) return
    sound.room(true)
    let next = 0, last = feed.now(), real = performance.now()
    const timer = setInterval(() => {
      const now = feed.now(), passed = now - last, speed = Math.max(1, Math.round(passed / Math.max(1, performance.now() - real)))
      last = now
      real = performance.now()
      if (passed < 0 || passed > LATE_MS * 4) {
        next = feed.events.findIndex((e) => e.at > now)
        if (next < 0) next = feed.events.length
        const power = feed.events.slice(0, next).findLast((e) => e.event.type === 'power')?.event
        sound.power(power?.type === 'power' && power.state === 'off')
        return
      }
      for (; next < feed.events.length && feed.events[next]!.at <= now; next++) if (now - feed.events[next]!.at < LATE_MS) sound.playEvent(feed.events[next]!.event, speed)
    }, TICK_MS)
    return () => { clearInterval(timer); sound.power(false); sound.room(false) }
  }, [feed])
}
