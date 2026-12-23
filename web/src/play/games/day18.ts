import { pick, ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

const TOWNS = ['Oslo', 'Tokyo', 'Porto', 'Sydney', 'Nairobi', 'Lima', 'Kolkata', 'Auckland'] as const
/** Five minutes in town. */
const TICK_MS = 450
const BAKE_MS = 2400
/** Minutes after the hour they asked for in which bread still counts as breakfast. */
const LATE = 15
export const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

type Guest = { town: string; start: number; at: number; bread: 'none' | 'oven' | 'ready'; rings: boolean }

export const game: MakeGame = (k) => {
  const towns = shuffle(TOWNS, k.random)
  let n = 0, sent = 0, twice = 4
  const time = (lane: Lane<Guest>) => lane.guest.start + 5 * Math.floor(lane.waited / TICK_MS)
  return {
    patience: 17_000,
    guest() {
      const town = towns[n++ % towns.length]!
      // Each town has a clock of its own, and none of them is the one on the wall here.
      const at = 60 * (4 + Math.floor(k.random() * 6)) + pick([0, 15, 30, 45], k.random)
      const start = at - pick([50, 60, 70], k.random)
      return { guest: { town, start, at, bread: 'none', rings: false } satisfies Guest, name: town, says: `${town}. Fresh bread at ${clock(at)}, please.` }
    },
    half() { twice = 2; k.note('The alarm clocks are getting old. Some ring twice now.') },
    buttons(lane: Lane<Guest>) {
      const { guest, busy } = lane
      if (guest.rings) return [{ label: 'Look in the book', main: true, off: busy }, { label: 'Send a drone', off: busy }]
      return [
        { label: `${guest.town} ${clock(time(lane))}`, set: true },
        { label: guest.bread === 'none' ? 'Bake' : guest.bread === 'oven' ? 'In the oven' : 'Bread is ready', off: guest.bread !== 'none' || busy },
        { label: `Send for ${clock(guest.at)}`, off: busy || guest.bread !== 'ready' },
      ]
    },
    press(lane: Lane<Guest>, button) {
      const { guest } = lane
      if (guest.rings) {
        const looked = button === 0
        return k.work(lane, looked ? 'note' : 'drone', looked ? 500 : 900, () => {
          if (!looked) { k.bad(8); k.note(`${guest.town} got a second drone. It is still the same morning there.`) }
          k.paid(lane, looked ? 12 : 0)
        }, { kind: looked ? 'ok' : 'again' })
      }
      // The clock is only there to be read.
      if (button === 0) return
      if (button === 1) {
        guest.bread = 'oven'
        // Nobody has to stand in front of an oven.
        return k.also(lane, 'bake', BAKE_MS, () => { guest.bread = 'ready' })
      }
      const now = time(lane), early = now < guest.at - 5, late = now > guest.at + LATE
      k.work(lane, 'drone', 700, () => {
        if (early || late) {
          k.bad(5)
          k.note(early ? `It was ${clock(now)} in ${guest.town}. The baker was still asleep.` : `It was ${clock(now)} in ${guest.town}. They had toast.`)
          return k.paid(lane, 2)
        }
        if (++sent % twice) return k.paid(lane, 12)
        guest.rings = true
        k.note(`${ROBOTS[lane.index]}'s alarm rings again. Did the bread for ${guest.town} leave already?`)
      }, { kind: early || late ? 'bad' : 'ok', show: { town: guest.town } })
    },
  }
}
