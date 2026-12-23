import { One } from '../../../../shared/words.ts'
import { ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

/** stuck: how many tries the door fails. -1 means the shelf is empty. */
type Guest = { dish: string; stuck: number; left: number; food: string; got: boolean; asked: boolean }
const DISHES: [string, number][] = [['pancakes', 0], ['eggs', 1], ['lobster', -1], ['omelette', 2], ['waffles', 1], ['oysters', -1], ['fritters', 0], ['burger', 2]]

export const game: MakeGame = (k) => {
  const dishes = shuffle(DISHES, k.random)
  let n = 0
  const serve = (lane: Lane<Guest>) => k.work(lane, 'serve', 700, () => {
    const { food, stuck, dish } = lane.guest
    k.emit({ type: 'plate', robot: lane.index, plates: 1, what: food })
    if (food === 'toast' && stuck >= 0) {
      k.bad(0)
      k.emit({ type: 'mood', robot: lane.index, who: 'guest', mood: 'confused' })
      k.note(`The ${dish} was there all along. The guest eats the toast, slowly.`)
      return k.paid(lane, 2)
    }
    k.paid(lane, food === 'toast' ? 6 : 12)
  })
  return {
    patience: 13_000,
    guest() {
      const [dish, stuck] = dishes[n++ % dishes.length]!
      return { guest: { dish, stuck, left: stuck, food: '', got: false, asked: false } satisfies Guest, name: dish, says: `${One(dish)}, please.` }
    },
    buttons: ({ guest, busy }: Lane<Guest>) => [
      { label: busy ? 'Working' : guest.food ? 'Serve' : guest.got ? 'Fry' : 'Open the pantry', off: busy, main: true },
      { label: 'Make toast', off: busy || !!guest.food },
    ],
    press(lane: Lane<Guest>, button) {
      const { guest } = lane
      if (button === 1) return k.work(lane, 'toast', 1100, () => { guest.food = 'toast' })
      if (guest.food) return serve(lane)
      if (guest.got) return k.work(lane, 'fry', 1500, () => { guest.food = guest.dish })
      const problem = guest.stuck < 0 ? 'empty' : guest.left > 0 ? 'stuck' : undefined
      k.work(lane, 'fetch', 900, () => {
        if (!problem) { guest.got = true; return }
        guest.left--
        k.emit({ type: 'mood', robot: lane.index, who: 'robot', mood: 'sad' })
        k.note(problem === 'stuck' ? `The door is stuck. ${ROBOTS[lane.index]} could pull again.` : `The ${guest.dish} shelf is empty.${guest.asked ? ' Still empty.' : ''}`)
        guest.asked = true
      }, { kind: problem ? 'bad' : 'ok', show: { problem } })
    },
  }
}
