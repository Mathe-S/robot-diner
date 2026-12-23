import { pick, ROBOTS, type Lane, type MakeGame } from '../engine.ts'

const CRAVINGS = ['something warm', 'a surprise', 'something green', 'comfort food', 'something spicy', 'something crunchy']
const NOTES = ['Less salt', 'No raisins', 'Smaller portion', 'More butter', 'Fewer flowers']
const FIRST = ['Moonlit', 'Smoky', 'Velvet', 'Upside-down', 'Thunder', 'Lazy', 'Golden', 'Secret'], SECOND = ['noodles', 'stew', 'pie', 'soup', 'dumplings', 'risotto']
/** wants: what the chef will ask for. note: what the robot has heard. */
type Guest = { wants: string; note: string; plan: string; follows: boolean; waiting: boolean; yes: boolean }

export const game: MakeGame = (k) => {
  let n = 0
  const serve = (lane: Lane<Guest>) => k.work(lane, 'serve', 800, () => {
    k.emit({ type: 'plate', robot: lane.index, plates: 1, what: lane.guest.plan })
    if (lane.guest.yes) return k.paid(lane, 15)
    k.bad(10)
    k.emit({ type: 'mood', robot: lane.index, who: 'guest', mood: 'confused' })
    k.emit({ type: 'say', robot: lane.index, who: 'chef', text: 'I never approved that.' })
    k.note('The chef never approved that dish.')
    k.paid(lane, 0)
  })
  return {
    patience: 24_000,
    guest() {
      const craving = CRAVINGS[n++ % CRAVINGS.length]!
      return { guest: { wants: n % 2 ? pick(NOTES, k.random) : '', note: '', plan: '', follows: false, waiting: false, yes: false } satisfies Guest, name: craving, says: `I'd like ${craving}.` }
    },
    buttons: ({ guest, busy }: Lane<Guest>) => {
      const off = busy || guest.waiting
      return [
        { label: busy ? 'Working' : guest.waiting ? 'The chef is reading' : guest.yes ? 'Serve' : guest.plan ? 'Ask the chef' : guest.note ? 'Invent again' : 'Invent a dish', main: true, off },
        { label: 'Serve without asking', off: off || !guest.plan || guest.yes },
      ]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane
      if (button === 1 || guest.yes) return serve(lane)
      if (!guest.plan) return k.work(lane, 'invent', 1200, () => {
        guest.plan = `${pick(FIRST, k.random)} ${pick(SECOND, k.random)}`
        guest.follows = !!guest.note
        k.emit({ type: 'say', robot: index, who: 'robot', text: guest.plan })
      })
      guest.waiting = true
      k.emit({ type: 'chef', robot: index, state: 'asked', note: guest.plan })
      k.also(lane, '', 2400, () => {
        guest.waiting = false
        if (guest.wants && !guest.follows) {
          guest.note = guest.wants
          guest.plan = ''
          k.emit({ type: 'chef', robot: index, state: 'no', note: guest.wants })
          return k.note(`The chef to ${ROBOTS[index]}: ${guest.wants.toLowerCase()}, please.`)
        }
        guest.yes = true
        k.emit({ type: 'chef', robot: index, state: 'yes' })
        k.note(`The chef to ${ROBOTS[index]}: yes. Serve exactly that.`)
      })
    },
  }
}
