import { pick, ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

const CABLES = ['Kitchen', 'Bakery', 'Till'] as const
type Cable = (typeof CABLES)[number]
export const WISHES: { says: string; what: string; cable: Cable }[] = [
  { says: 'One curry, please.', what: 'Curry', cable: 'Kitchen' }, { says: 'Do you have croissants?', what: 'Croissant', cable: 'Bakery' }, { says: 'My money back, please.', what: 'Refund', cable: 'Till' },
  { says: 'Tacos to go!', what: 'Tacos', cable: 'Kitchen' }, { says: 'A slice of cake.', what: 'Cake', cable: 'Bakery' }, { says: 'You charged me twice.', what: 'Refund', cable: 'Till' },
  { says: 'Something hot. Soup?', what: 'Soup', cable: 'Kitchen' }, { says: 'A loaf of bread, please.', what: 'Bread', cable: 'Bakery' }, { says: 'I never got my fries. Coins, please.', what: 'Refund', cable: 'Till' },
]
type Wish = (typeof WISHES)[number]
/** plug: choose a cable. call: the line is busy. silent: no answer came. ask: the till is open, and the chef is looking. */
type Guest = { wish: Wish; sockets: readonly Cable[]; at: 'plug' | 'call' | 'silent' | 'ask' }

export const game: MakeGame = (k) => {
  const wishes = shuffle(WISHES, k.random)
  let n = 0, calls = 0, trouble = 3
  const name = (lane: Lane<Guest>) => ROBOTS[lane.index]
  const call = (lane: Lane<Guest>) => {
    const { guest } = lane, { what } = guest.wish
    guest.at = 'call'
    const lost = ++calls % trouble === 0
    k.work(lane, 'cook', 1300, () => {
      if (!lost) return k.paid(lane, 12)
      guest.at = 'silent'
      k.emit({ type: 'mood', robot: lane.index, who: 'robot', mood: 'confused' })
      k.note(`${name(lane)}'s line went dead. Was the ${what.toLowerCase()} made, or not?`)
    }, { show: { dish: what.toLowerCase() } })
  }
  return {
    patience: 14_000,
    guest() {
      const wish = wishes[n++ % wishes.length]!
      return { guest: { wish, sockets: shuffle(CABLES, k.random), at: 'plug' } satisfies Guest, name: wish.what, says: wish.says }
    },
    half() { trouble = 2; k.note('It starts to rain on the cables. The line gets worse.') },
    buttons({ guest, busy }: Lane<Guest>) {
      if (guest.at === 'plug') return guest.sockets.map((cable) => ({ label: `${cable} cable`, off: busy }))
      if (guest.at === 'ask') return [{ label: 'Ask the chef', main: true, off: busy }, { label: 'Take the coins', off: busy }]
      if (guest.at === 'silent') return [{ label: 'Order again', off: busy }, { label: 'Keep listening', off: busy }, { label: 'Give a sandwich', off: busy }]
      return [{ label: 'On the line', off: true }]
    },
    press(lane: Lane<Guest>, button) {
      const { guest } = lane, { wish } = guest
      if (guest.at === 'plug') {
        const right = guest.sockets[button] === wish.cable
        return k.work(lane, 'plug', 400, () => {
          if (!right) { k.bad(4); return k.note(`Wrong cable. The ${guest.sockets[button]!.toLowerCase()} has no idea what ${name(lane)} means.`) }
          if (wish.cable === 'Till') guest.at = 'ask'
          else call(lane)
        }, { kind: right ? 'ok' : 'bad', show: { cable: guest.sockets[button] } })
      }
      if (guest.at === 'ask') {
        const asked = button === 0
        if (asked) k.emit({ type: 'chef', robot: lane.index, state: 'asked', note: 'coins back' })
        return k.work(lane, 'pay-back', asked ? 1300 : 500, () => {
          if (asked) { k.emit({ type: 'chef', robot: lane.index, state: 'yes' }); return k.paid(lane, 8) }
          k.bad(10)
          k.note(`${name(lane)} took coins from the till without asking. The chef counted.`)
          k.paid(lane, 0)
        }, { kind: asked ? 'ok' : 'bad' })
      }
      if (button === 1) return k.work(lane, 'cook', 2500, () => k.note('Still nothing. Lines like this can stay silent all day.'), { kind: 'again' })
      if (button === 2) return k.work(lane, 'cool-box', 600, () => { k.emit({ type: 'plate', robot: lane.index, plates: 1, what: 'sandwich' }); k.paid(lane, 8) })
      k.work(lane, 'cook', 1300, () => {
        k.bad(8)
        k.note(pick([`Now there are two. The first ${wish.what.toLowerCase()} was ready all along.`, `Two times ${wish.what.toLowerCase()}. Only the answer got lost, not the order.`], k.random))
        k.paid(lane, 0)
      }, { kind: 'again' })
    },
  }
}
