import { ROBOTS, type Lane, type MakeGame } from '../engine.ts'

const DISHES = 6, BURNERS = 3
type Guest = { todo: number; pans: number; fried: number; drinks: 'no' | 'pouring' | 'ready' }
const ready = ({ fried, drinks }: Guest) => fried === DISHES && drinks === 'ready'

export const game: MakeGame = (k) => {
  let table = 1
  return {
    patience: 17_000,
    guest: () => ({ guest: { todo: DISHES, pans: 0, fried: 0, drinks: 'no' } satisfies Guest, name: `Table ${table++}` }),
    buttons: ({ guest, patient }: Lane<Guest>) => [
      ready(guest) ? { label: 'Carry it out', main: true, off: patient }
        : { label: guest.todo ? `Add a pan, ${guest.todo} to go` : guest.pans ? `${guest.pans} still frying` : 'All fried', main: true, off: !guest.todo },
      { label: { no: 'Pour drinks', pouring: 'Pouring', ready: 'Drinks ready' }[guest.drinks], set: guest.drinks === 'ready', off: guest.drinks !== 'no' },
    ],
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, name = ROBOTS[index]
      if (button === 1) { guest.drinks = 'pouring'; return k.also(lane, 'drinks', 2400, () => { guest.drinks = 'ready' }) }
      if (ready(guest)) {
        lane.patient = true
        const quick = lane.waited < 8500
        return k.work(lane, 'serve', 600, () => {
          k.emit({ type: 'plate', robot: index, plates: 1, what: 'feast' })
          if (quick) k.note(`${name}'s table can't believe how fast that was.`)
          k.paid(lane, quick ? 35 : 20)
        })
      }
      if (guest.pans === BURNERS) {
        k.drop(lane)
        k.work(lane, 'fry', 500, () => {}, { kind: 'bad', show: { problem: 'fuse' } })
        guest.todo = DISHES - guest.fried
        guest.pans = 0
        if (guest.drinks === 'pouring') guest.drinks = 'no'
        k.bad(10)
        k.emit({ type: 'mood', robot: index, who: 'robot', mood: 'sad' })
        return k.note(`Four pans, three burners. ${name}'s fuse blew, and the food in the pans is gone.`)
      }
      guest.todo--
      guest.pans++
      k.also(lane, 'fry', 2200, () => { guest.pans--; guest.fried++ })
    },
  }
}
