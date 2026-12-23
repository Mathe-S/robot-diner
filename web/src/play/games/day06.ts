import { One } from '../../../../shared/words.ts'
import { pick, shuffle, type Lane, type MakeGame } from '../engine.ts'

const DISHES = ['curry', 'satay', 'pie', 'soup', 'pancakes', 'noodles']
const REGULARS = ['Omar', 'Lena', 'Mia', 'Ravi', 'Ana']
const TOURISTS = ['Kim', 'Bo', 'Uma', 'Finn', 'Ines', 'Theo', 'Nour', 'Gus']
const LINES = 3
type Person = { name: string; dish: string; card: number; visits: number }
/** new: tells their usual. back: expects you to know it. change: has a new usual. tourist: never returns. */
type Guest = { kind: 'new' | 'back' | 'change' | 'tourist'; person: Person; options: string[] }

export const game: MakeGame = (k) => {
  let lastCard = 10
  const names = shuffle(REGULARS, k.random), tourists = shuffle(TOURISTS, k.random)
  const person = (name: string, not = ''): Person => ({ name, dish: pick(DISHES.filter((d) => d !== not), k.random), card: (lastCard += 1 + Math.floor(k.random() * 9)), visits: 0 })
  const regulars = [person(names[0]!), person(names[1]!)]
  /** The notebook, oldest line first. */
  let lines: { person: Person; dish: string }[] = []
  let cards = false, turn = 0, walkIns = 0
  const called = ({ name, card }: Person) => (cards ? `${name}, card ${card}` : name)
  const show = (news = '') => {
    const page = lines.map((line) => `${called(line.person)}: ${line.dish}`).join('. ')
    k.note(`${news}${news && ' '}${page ? `Your notebook says: ${page}.` : 'Your notebook is empty.'}`)
  }
  /** Who has to go when this guest gets a line. */
  const lost = (p: Person) => (lines.length < LINES || lines.some((line) => line.person === p) ? '' : called(lines[0]!.person))
  const seated = (p: Person) => (k.lanes() as Lane<Guest>[]).some((lane) => lane?.guest.person === p && lane.gone <= 0)
  const others = (p: Person) => shuffle([...new Set([...regulars.filter((r) => r !== p).map((r) => r.dish), ...DISHES])].filter((d) => d !== p.dish).slice(0, 2).concat(p.dish), k.random)

  function next(): { guest: Guest; says: string } {
    turn++
    const free = regulars.filter((p) => !seated(p))
    const fresh = free.find((p) => p.visits === 0)
    if (fresh) return { guest: { kind: 'new', person: fresh, options: [] }, says: `${cards ? `I'm ${fresh.name} too, card ${fresh.card}!` : `I'm ${fresh.name}.`} My usual is ${fresh.dish}. See you soon!` }
    const known = free.sort((a, b) => a.visits - b.visits)[0]
    if (!known || turn % 5 === 3) {
      const tourist = person(tourists[walkIns++ % tourists.length]!)
      return { guest: { kind: 'tourist', person: tourist, options: [] }, says: `${One(tourist.dish)}, please. I'm only passing through.` }
    }
    if (known.visits > 1 && turn % 4 === 0) {
      const old = known.dish
      known.dish = person('', old).dish
      return { guest: { kind: 'change', person: known, options: [] }, says: `${called(known)} again. No more ${old} for me! From now on, my usual is ${known.dish}.` }
    }
    return { guest: { kind: 'back', person: known, options: others(known) }, says: `${called(known)} again. The usual, please!` }
  }
  const serve = (lane: Lane<Guest>, dish: string, coins: number) => k.work(lane, 'serve', 700, () => {
    const { person: p } = lane.guest
    p.visits++
    k.emit({ type: 'plate', robot: lane.index, plates: 1, what: dish })
    k.emit({ type: 'mood', robot: lane.index, who: 'guest', mood: dish === p.dish ? 'heart' : 'confused' })
    if (dish !== p.dish) { k.bad(5); show(`${called(p)} wanted ${p.dish}.`) }
    k.paid(lane, dish === p.dish ? coins : 0)
  }, { kind: dish === lane.guest.person.dish ? 'ok' : 'bad' })

  return {
    patience: 15_000,
    guest() {
      const { guest, says } = next()
      return { guest, name: called(guest.person), says }
    },
    half() {
      cards = true
      regulars.push(person(regulars[0]!.name, regulars[0]!.dish))
      show(`A second ${regulars[0]!.name} is on the way, so Mona hands out guest cards.`)
    },
    buttons: ({ guest, busy }: Lane<Guest>) => guest.kind === 'back'
      ? guest.options.map((dish) => ({ label: dish, off: busy }))
      : [{ label: `Write it down${lost(guest.person) ? `, forget ${lost(guest.person)}` : ''}`, off: busy }, { label: 'Just serve', off: busy }],
    press(lane: Lane<Guest>, button) {
      const { guest: { kind, person: p, options } } = lane
      if (kind === 'back') return serve(lane, options[button]!, 14)
      if (button === 1) return serve(lane, p.dish, 5)
      const gone = lost(p)
      // A new note about the same guest replaces the old one. A full page loses its oldest line.
      const kept = lines.filter((line) => line.person !== p)
      lines = [...kept.slice(gone ? 1 : 0), { person: p, dish: p.dish }]
      show(gone && `You forgot ${gone}.`)
      k.work(lane, 'note', 600, () => serve(lane, p.dish, 5), { show: { text: `${called(p)}: ${p.dish}` } })
    },
  }
}
