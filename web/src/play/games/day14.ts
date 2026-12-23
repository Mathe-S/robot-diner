import { pick, ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

/** Yesterday's film of every dinner, from first step to last. */
export const FILM = ['Order', 'Chop', 'Season', 'Bake', 'Deliver'] as const
/** What you see on the film when that step went wrong. */
const MISTAKES: Record<number, string[]> = {
  1: ['That onion is a tulip.', 'Somebody chopped the menu.'],
  2: ['The salt is sugar.', 'That was the whole jar.'],
  3: ['The oven is off.', 'The cat is in the oven. It looks warm.'],
}
const FINE = ['Looks fine.', 'Nothing strange here.', 'All good.']
const DISHES = ['Pie', 'Quiche', 'Lasagna', 'Moussaka', 'Pizza', 'Gratin', 'Soup', 'Cake']
/** at: the step on the screen. bad: the first step that went wrong, or -1. */
type Guest = { at: number; bad: number; text: string }

export const game: MakeGame = (k) => {
  const dishes = shuffle(DISHES, k.random)
  let bads: number[] = [], n = 0
  return {
    patience: 21_000,
    guest() {
      // One in four has nothing to repair.
      if (!bads.length) bads = shuffle([1, 2, 3, -1], k.random)
      const bad = bads.pop()!
      return { guest: { at: FILM.length, bad, text: bad < 0 ? '' : pick(MISTAKES[bad]!, k.random) } satisfies Guest, name: dishes[n++ % dishes.length]!, says: bad < 0 ? 'I was only asking.' : 'My dinner was strange.' }
    },
    buttons({ guest, busy }: Lane<Guest>) {
      return [
        { label: guest.at ? `Rewind to ${FILM[guest.at - 1]!.toLowerCase()}` : 'This is the start', main: true, off: busy || !guest.at },
        { label: guest.at < FILM.length ? `Cook again from ${FILM[guest.at]!.toLowerCase()}` : 'Cook again', off: busy || guest.at === FILM.length },
        { label: 'Leave it alone', off: busy },
      ]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, robot = ROBOTS[index]
      if (button === 0) return k.work(lane, 'rewind', 450, () => {
        guest.at--
        const text = `${FILM[guest.at]}: ${guest.at === guest.bad ? guest.text : pick(FINE, k.random)}`
        k.emit({ type: 'say', robot: index, who: 'robot', text })
        if (guest.at === guest.bad) k.note(`${robot} sees it. ${text}`)
      }, { show: { step: FILM[guest.at - 1] } })
      const wrong = (text: string) => {
        k.bad(6)
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: 'confused' })
        k.note(text)
        k.paid(lane, 0)
      }
      if (button === 2) return k.work(lane, 'open-file', 400, () => (guest.bad < 0 ? k.paid(lane, 10) : wrong(`${robot} closed the file, and the mistake is still in it. ${FILM[guest.bad]}: ${guest.text}`)), { kind: guest.bad < 0 ? 'ok' : 'bad' })
      const right = guest.at === guest.bad
      k.work(lane, FILM[guest.at]!.toLowerCase(), 400 * (FILM.length - guest.at), () => {
        if (right) { k.emit({ type: 'plate', robot: index, plates: 1, what: 'pie' }); return k.paid(lane, 15) }
        wrong(guest.bad < 0 ? `Nothing was wrong with it. ${robot} cooked it again anyway.`
          : guest.at > guest.bad ? `${robot} started too late, so the mistake is still in there. ${FILM[guest.bad]}: ${guest.text}`
          : `${robot} went back too far, and did good work again for nothing.`)
      }, { kind: right ? 'ok' : 'again' })
    },
  }
}
