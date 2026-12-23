import { pick, shuffle, type Lane, type MakeGame } from '../engine.ts'

const MEMBERS = ['Vera', 'Hugo', 'Otto', 'Greta', 'Pavel', 'Mila'] as const
const LOST = ['My card is at home.', 'Everybody knows me here.', 'I came here with a member.', 'I had a card. A bird took it.']
type Guest = { card: { name: string; year: number } | null; drawers: string[]; /** The year when they came in. */ since: number }

export const game: MakeGame = (k) => {
  let year = 27, n = 0
  return {
    patience: 10_000,
    guest() {
      const [holder, other, third] = shuffle(MEMBERS, k.random) as [string, string, string]
      const kind = ['own', 'liar', 'old', 'none', 'own', 'liar'][n++ % 6]!
      const card = kind === 'none' ? null : { name: holder, year: kind === 'old' ? year - 1 : year }
      // The liar has a good card, and says a name that is much more interesting.
      const claims = kind === 'liar' ? other : holder
      const says = kind === 'none' ? `I'm ${claims}. ${pick(LOST, k.random)}` : `I'm ${claims}. My private menu, please.`
      return { guest: { card, drawers: shuffle([holder, kind === 'liar' ? other : third], k.random), since: year } satisfies Guest, name: claims, says }
    },
    half() { year = 28; k.note("Happy New Year! From now on, only cards from '28 are valid.") },
    buttons({ guest, busy }: Lane<Guest>) {
      return [
        { label: guest.card ? `Card: ${guest.card.name} '${guest.card.year}` : 'No card', set: true },
        ...guest.drawers.map((name) => ({ label: `Open ${name}`, off: busy })),
        { label: 'Just dinner', off: busy },
      ]
    },
    press(lane: Lane<Guest>, button) {
      // The card is only there to be read.
      if (button === 0) return
      const { card, drawers, since } = lane.guest
      const member = card && card.year >= since ? card.name : null
      const opened = drawers[button - 1]
      if (!opened) {
        return k.work(lane, 'serve', 700, () => {
          // When the year ends at the table, both answers are fine.
          const owed = member && card!.year >= year
          if (owed) { k.bad(3); k.note(`${member} has a valid card, and got no menu. ${member} will write a letter.`) }
          k.paid(lane, owed ? 2 : 9)
        }, { kind: member ? 'again' : 'ok' })
      }
      const right = opened === member
      k.work(lane, 'open-menu', 700, () => {
        if (!right) {
          k.bad(8)
          k.note(!card ? `No card, and a very good story. Now the whole town knows what ${opened} eats.` : opened !== card.name ? `The card said ${card.name}. ${opened} would like a word with you.` : `That card is from '${card.year}. The club has changed the locks since.`)
        }
        k.paid(lane, right ? 12 : 0)
      }, { kind: right ? 'ok' : 'bad', show: { member: opened } })
    },
  }
}
