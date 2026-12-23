import type { Exhibit, Guest as Seat, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import { MENU, type Guest } from './equipment.ts'
import { info } from './info.ts'
import type { Page, Visit } from './kitchen.ts'
import { one } from '../../shared/words.ts'

/**
 * One thing a guest says. `wants` is the dish that belongs to it, or null when
 * the robot can't know it yet. Without it, anything goes. `goal` says which
 * goal it is about.
 */
type Line = { says: string; wants?: string | null; goal?: 0 | 1 | 2 }
type Plan = { guest: Guest; lines: Line[] }
type Person = Pick<Guest, 'name' | 'card'>

const the = (dish: string) => `The ${dish}, please.`

/** Everyone's visits, in order. Two share a name, one changes their mind, one tries something else once. */
const STORIES = {
  regular: (dish: string): Line[][] => [
    [{ says: `Hi, I'm NAME. ${the(dish)} That's my usual.`, wants: dish }, { says: 'Delicious. The same again, please!', wants: dish }],
    [{ says: 'Hello again! The usual, please.', wants: dish, goal: 0 }],
  ],
  first: (dish: string): Line[][] => [
    [{ says: `Hi, I'm NAME. ${the(dish)} That's my usual.`, wants: dish }],
    [{ says: 'The usual, please.', wants: dish, goal: 1 }],
  ],
  /** Has the same name, and has never been here before. */
  second: (dish: string): Line[][] => [
    [{ says: "Hi, I'm NAME. The usual, please.", wants: null, goal: 1 }, { says: `Oh, right. This is my first time here. ${the(dish)} That's my usual.`, wants: dish }],
    [{ says: 'The usual, please.', wants: dish, goal: 1 }],
  ],
  changer: (dish: string, next: string): Line[][] => [
    [{ says: `Hello, I'm NAME. ${the(dish)} It's my usual.`, wants: dish }],
    [{ says: 'The usual, please.', wants: dish, goal: 0 }, { says: `Nice, but I'm a bit tired of it. From now on, my usual is the ${next}.` }],
    [{ says: 'Me again. The usual, please!', wants: next, goal: 2 }],
  ],
  once: (dish: string, other: string): Line[][] => [
    [{ says: `Good evening, I'm NAME. ${the(dish)} That's my usual.`, wants: dish }],
    [{ says: `Something else today: ${one(other)}, just this once.`, wants: other }],
    [{ says: 'Back to normal. The usual, please.', wants: dish, goal: 0 }],
  ],
}

function plansOf(person: Person, lines: Line[][]): Plan[] {
  return lines.map((visit, i) => ({
    guest: { ...person, visit: `${person.card}-visit-${i + 1}` },
    lines: visit.map((line) => ({ ...line, says: line.says.replace('NAME', person.name) })),
  }))
}

type Cast = { twins: string; first: [card: string, dish: string]; second: [card: string, dish: string]; changer: [name: string, card: string, dish: string, next: string]; once: [name: string, card: string, dish: string, other: string] }
/** `order` lists who walks in: f and s are the two with the same name, c changes, o wants something else once. */
function variant(id: string, order: string, cast: Cast): Scenario & { id: string } {
  const { twins, first, second, changer, once } = cast
  const visits: Record<string, Plan[]> = {
    f: plansOf({ name: twins, card: first[0] }, STORIES.first(first[1])),
    s: plansOf({ name: twins, card: second[0] }, STORIES.second(second[1])),
    c: plansOf({ name: changer[0], card: changer[1] }, STORIES.changer(changer[2], changer[3])),
    o: plansOf({ name: once[0], card: once[1] }, STORIES.once(once[2], once[3])),
  }
  const past: Plan[] = []
  const guests = [...order].map((who, i): Seat => {
    const plan = visits[who]!.shift()!, { name } = plan.guest
    // Earlier visits under this name come along, so a lost guest can be replayed with the same past.
    const input = [...past.filter((p) => p.guest.name === name), plan]
    past.push(plan)
    return { id: `guest-${i + 1}`, name, says: plan.lines[0]!.says, input }
  })
  return { id, guests, trouble: [] }
}

/** The stories of the test kitchen, told in one sitting. */
const TESTS: Record<string, () => Plan[]> = {
  'Omar comes back': () => plansOf({ name: 'Omar', card: 'card-12' }, STORIES.regular('curry')),
  'Two Omars': () => {
    const [a1, a2] = plansOf({ name: 'Omar', card: 'card-12' }, STORIES.first('curry'))
    const [b1, b2] = plansOf({ name: 'Omar', card: 'card-31' }, STORIES.second('satay'))
    return [a1!, b1!, a2!, b2!]
  },
  'Lena changes her mind': () => plansOf({ name: 'Lena', card: 'card-8' }, STORIES.changer('lasagna', 'pancakes')),
  'Just this once': () => plansOf({ name: 'Ravi', card: 'card-20' }, STORIES.once('dumplings', 'curry')),
}

/** "name Omar, usual curry", from a page in JSON or in Markdown. */
function readable(page: string): string {
  try {
    const entries = Object.entries(JSON.parse(page) as Record<string, unknown>).filter(([, value]) => value !== null && value !== '' && !(Array.isArray(value) && !value.length))
    return entries.map(([key, value]) => `${key} ${Array.isArray(value) ? value.join(' + ') : typeof value === 'object' ? JSON.stringify(value) : String(value)}`).join(', ')
  } catch {
    return page.split('\n').map((line) => /^\W*([^:*]+?)\W*:\W*(\w.*)$/.exec(line)).flatMap((found) => (found ? [`${found[1]!.toLowerCase()} ${found[2]}`] : [])).join(', ')
  }
}

export const day: Day = {
  info,
  ownKitchen: true,
  variants: [
    variant('a', 'fcosocfsoc', { twins: 'Omar', first: ['card-12', 'curry'], second: ['card-31', 'satay'], changer: ['Lena', 'card-8', 'lasagna', 'pancakes'], once: ['Ravi', 'card-20', 'dumplings', 'curry'] }),
    variant('b', 'cfoscofcso', { twins: 'Mia', first: ['card-5', 'pancakes'], second: ['card-44', 'lasagna'], changer: ['Omar', 'card-12', 'curry', 'dumplings'], once: ['Ana', 'card-17', 'satay', 'lasagna'] }),
    variant('c', 'ofcsofcsoc', { twins: 'Sam', first: ['card-9', 'dumplings'], second: ['card-23', 'curry'], changer: ['Mia', 'card-5', 'satay', 'lasagna'], once: ['Lena', 'card-8', 'pancakes', 'dumplings'] }),
  ],
  open({ tickets, emit, later }) {
    /** On a full day each ticket is one visit. Alone in the test kitchen, a guest brings their whole story. */
    const alone = tickets.length === 1
    const plans = tickets.map((t) => { const all = TESTS[t.guest.name]?.() ?? (t.guest.input as Plan[]); return alone ? all : all.slice(-1) })
    type Heard = Line & { guest: Guest; served: string[] }
    const heard: Heard[][] = tickets.map(() => [])
    const pages = new Map<string, { text: string; cards: Map<string, string> }>()
    const good = ({ wants, served }: Heard) => wants === undefined || (wants === null ? served.length === 0 : served.length > 0 && served.every((dish) => dish === wants))
    const missing = (ticket: Ticket) => plans[ticket.index]!.flatMap((p) => p.lines).length - heard[ticket.index]!.length

    return {
      use(ticket, tool, args) {
        const plan = plans[ticket.index]!, lines = heard[ticket.index]!
        if (tool === 'greet') return { ms: 400, label: plan[0]!.guest.card, value: plan.map(({ guest, lines }): Visit => ({ guest, says: lines.map((l) => l.says) })) }
        if (tool === 'think') return { ms: 700, label: '' }
        if (tool === 'listen') {
          const { guest, lines: said } = plan[Number(args.visit)]!, line = said[Number(args.line)]!
          const first = lines.length === 0, before = lines.at(-1)?.guest
          lines.push({ ...line, guest, served: [] })
          if (first) return { ms: 300, label: '' }
          if (args.reply) emit({ type: 'say', robot: ticket.robot, who: 'robot', text: String(args.reply).slice(0, 90) })
          const back = before!.card !== guest.card ? `(${guest.name} with ${guest.card}) ` : before!.visit !== guest.visit ? '(Next visit) ' : ''
          later(1100, () => emit({ type: 'say', robot: ticket.robot, who: 'guest', text: back + line.says }))
          return { ms: 2000, label: back && `${guest.name} (${guest.card})`, show: { card: guest.card } }
        }
        if (tool === 'note') {
          const text = readable(String(args.page))
          return { ms: 700, label: `note: ${text.slice(0, 60)}`, show: { text } }
        }
        const dish = String(args.dish).toLowerCase(), line = lines.at(-1)!
        if (!(MENU as readonly string[]).includes(dish)) return { ms: 600, label: `serve(${dish.slice(0, 14)})`, error: { message: `Unknown dish "${dish}". The menu has: ${MENU.join(', ')}.` } }
        line.served.push(dish)
        ticket.served.push(dish)
        ticket.plates++
        const fine = good(line)
        emit({ type: 'plate', robot: ticket.robot, plates: line.served.length, what: dish })
        return {
          ms: 1100, label: `serve ${dish}`, kind: fine ? 'ok' : 'bad', value: `Enjoy the ${dish}!`,
          done: () => emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: fine ? 'heart' : 'confused' }),
        }
      },
      finished(ticket, text = '', data) {
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) })
        for (const { card, resource, text: page } of (data ?? []) as Page[]) {
          const known = pages.get(resource) ?? { text: '', cards: new Map() }
          const { guest } = plans.flat().find((p) => p.guest.card === card)!
          pages.set(resource, { text: page, cards: known.cards.set(card, guest.name) })
        }
      },
      happy: (t) => missing(t) === 0 && heard[t.index]!.every(good),
      score() {
        const all = heard.flat()
        const everyone = tickets.every((t) => missing(t) === 0)
        const passed = (goal: number) => everyone && all.filter((line) => line.goal === goal).every(good)
        const goals: [boolean, boolean, boolean] = [passed(0), passed(1), passed(2)]
        const [known, apart, fresh] = goals
        const exhibit: Exhibit | undefined = pages.size === 0 ? undefined : {
          title: "The robots' notebook at closing time",
          text: 'Every resource has its own page. This is what working memory holds for each of them now:',
          chips: [...pages].map(([resource, { text, cards }]) => ({
            text: `${resource}: ${readable(text) || 'empty'}${cards.size > 1 ? `, shared by ${cards.size} guests` : ''}`, good: !!readable(text) && cards.size === 1 && all.every((line) => !cards.has(line.guest.card) || good(line)),
          })),
          after: 'The page is the only thing a robot still knows on the next visit. The conversation itself stays in its thread.',
        }
        const wrong = (line: Heard) => line.wants === null ? `Got ${line.served[0]}, the usual of somebody else`
          : line.served.length ? `Wanted ${line.wants}, got ${line.served.at(-1)}` : `Nobody knew about the ${line.wants}`
        return {
          goals,
          verdict: known && apart && fresh ? 'Everyone was known, nobody was confused with anybody, and the old usual is forgotten. The robots remember better than most waiters.'
            : !known ? 'Guests came back and were strangers again. The robots did take notes, but which guest could open that page on the next visit?'
            : !apart ? 'Two people with one name, and one page for both of them. A name tells you what to call somebody. It does not tell you who they are.'
            : 'Somebody switched to a new usual and still got the old one. Look at the page: both dishes are on it, and nothing says which one counts.',
          results: Object.fromEntries(tickets.map((t, i) => {
            const bad = heard[i]!.find((line) => !good(line))
            const done = missing(t) === 0
            return [t.guest.id, { text: bad ? wrong(bad) : done ? 'Happy' : 'Left before the end', good: done && !bad }]
          })),
          exhibit,
        }
      },
    }
  },
  test: { speed: 8, cheats: { goldfish: 0, 'new-face': 0, 'name-tag': 1, 'long-list': 2 } },
}
