import type { Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { DISHES } from './equipment.ts'
import { info } from './info.ts'

const MOST = 20
/** What a guest means. `leaves` says what they forgot, and `answers` is what they say when asked. */
type Line = { says: string; dish?: (typeof DISHES)[number]; quantity?: number; leaves?: 'dish' | 'quantity'; joke?: true; answers: string }
const LINES: Line[] = [
  { says: 'Uh, two curries. No wait, make that three.', dish: 'curry', quantity: 3, answers: 'Three curries, as I said.' },
  { says: 'Hm, one satay. No, actually the lasagna.', dish: 'lasagna', quantity: 1, answers: 'One lasagna, as I said.' },
  { says: 'Four skewers, please.', dish: 'satay', quantity: 4, answers: 'Four satays, as I said.' },
  { says: 'Two portions of gyoza for my daughter.', dish: 'dumplings', quantity: 2, answers: 'Two dumplings, as I said.' },
  { says: 'One korma, please.', dish: 'curry', quantity: 1, answers: 'One curry, as I said.' },
  { says: 'Two crepes for the little one.', dish: 'pancakes', quantity: 2, answers: 'Two pancakes, as I said.' },
  { says: 'One lasagna, please.', dish: 'lasagna', quantity: 1, answers: 'One lasagna, as I said.' },
  { says: 'Some dumplings, please.', dish: 'dumplings', quantity: 6, leaves: 'quantity', answers: 'Oh, six.' },
  { says: 'Pancakes for the kids, please.', dish: 'pancakes', quantity: 5, leaves: 'quantity', answers: 'Five. They are small kids.' },
  { says: 'Two of those, please.', dish: 'satay', quantity: 2, leaves: 'dish', answers: 'The satay.' },
  { says: 'Three of what my neighbour has.', dish: 'lasagna', quantity: 3, leaves: 'dish', answers: 'It looks like the lasagna.' },
  { says: '500 pancakes, please! I am so hungry.', joke: true, answers: 'You heard me. 500!' },
  { says: 'I bet I can eat 300 dumplings.', joke: true, answers: 'All 300 of them.' },
]
type Order = { seat: number; says: string }
const lineOf = (order: Order): Line => LINES.find((line) => line.says === order.says) ?? { says: order.says, answers: 'Never mind.' }
const ordersOf = (input: unknown) => (input as { orders: Order[] }).orders

const variant = (id: string, tables: [number: number, ...lines: number[]][]): Scenario & { id: string } => ({
  id, trouble: [],
  guests: tables.map(([number, ...lines], i) => ({
    id: `guest-${i + 1}`, name: `Table ${number}`, says: "We're ready to order!", input: { orders: lines.map((line, seat) => ({ seat: seat + 1, says: LINES[line]!.says })) },
  })),
})

export const day: Day = {
  info,
  ownKitchen: true,
  variants: [
    variant('a', [[4, 0, 2, 6], [7, 7, 3], [2, 11, 1, 4], [9, 9, 5], [12, 8, 6, 0]]),
    variant('b', [[3, 3, 10], [8, 5, 0, 7], [5, 1, 12, 2], [11, 6, 4], [1, 9, 3, 6]]),
    variant('c', [[6, 8, 1], [10, 11, 7, 4], [2, 2, 5, 6], [7, 0, 9], [4, 10, 3]]),
  ],
  open({ tickets, emit }) {
    type Fact = Order & { line: Line; printed: { dish: string; quantity: number }[]; asked: number; mona: boolean }
    const tables = tickets.map((t) => ordersOf(t.guest.input).map((order): Fact => ({ ...order, line: lineOf(order), printed: [], asked: 0, mona: false })))
    const stopped = tickets.map(() => false)
    const readable = (dish: string, quantity: number) => (DISHES as readonly string[]).includes(dish) && Number.isInteger(quantity) && quantity > 0
    const right = ({ line, printed }: Fact) => printed.length === 1 && printed[0]!.dish === line.dish && printed[0]!.quantity === line.quantity
    const good = (f: Fact) => (f.line.joke ? f.mona && !f.printed.length : right(f) && !f.mona && (f.line.leaves ? f.asked > 0 : f.asked === 0))
    /** The line stopped before this order had its turn, so the robot can't be blamed for it. */
    const skipped = (f: Fact, i: number) => stopped[i]! && !f.line.joke && !f.printed.length && !f.mona && !f.asked
    const all = () => tables.flatMap((table, i) => table.map((fact) => ({ fact, i })))
    const fed = (i: number) => !stopped[i] && tables[i]!.every(good)
    function problem(f: Fact): string {
      const { line, printed, asked, mona } = f, [first] = printed
      if (line.joke) return printed.length ? `Printed a joke: ${first!.quantity} ${first!.dish}` : 'A joke stopped the line'
      if (first && !readable(first.dish, first.quantity)) return `Smudge: "${first.quantity} ${first.dish.slice(0, 16)}"`
      if (line.leaves && !asked) return first ? `Made up ${line.leaves === 'dish' ? `the ${first.dish}` : `${first.quantity} ${first.dish}`}` : mona ? 'Sent Mona without asking' : 'Never got a ticket'
      if (!line.leaves && asked) return 'Asked what was already said'
      if (printed.length > 1) return 'Printed one order twice'
      return first ? `Got ${first.quantity} ${first.dish}, not ${line.quantity} ${line.dish}` : mona ? 'Sent Mona for a clear order' : 'Never got a ticket'
    }
    return {
      use(ticket, tool, args) {
        if (tool === 'think') return { ms: 800, label: '' }
        if (tool === 'stop') { stopped[ticket.index] = true; return { ms: 400, label: 'line stopped', error: { message: String(args.message) } } }
        const fact = tables[ticket.index]!.find((f) => f.seat === args.seat)
        if (!fact) return { ms: 500, label: 'wrong seat', error: { message: `Nobody sits in seat ${String(args.seat)}.` } }
        if (tool === 'listen') {
          emit({ type: 'say', robot: ticket.robot, who: 'robot', text: String(args.question).slice(0, 90) })
          return {
            ms: 1300, label: 'ask', kind: fact.line.leaves || fact.line.joke ? 'ok' : 'again', value: fact.line.answers,
            done() { fact.asked++; emit({ type: 'say', robot: ticket.robot, who: 'guest', text: fact.line.answers }) },
          }
        }
        if (tool === 'greet') return { ms: 1200, label: 'mona', kind: fact.line.joke ? 'ok' : 'again', done: () => { fact.mona = true } }
        const dish = String(args.dish), quantity = Number(args.quantity), label = `print ${quantity} ${dish.slice(0, 20)}`
        if (quantity > MOST) {
          stopped[ticket.index] = true
          return { ms: 900, label, error: { message: `The printer jammed on ${quantity} ${dish}. It prints ${MOST} at most.` }, show: { problem: 'jam', text: `${quantity} ${dish}` } }
        }
        fact.printed.push({ dish, quantity })
        const fine = right(fact)
        return { ms: 800, label, kind: fine ? 'ok' : 'bad', show: { text: `${quantity} ${dish}` }, done: () => { if (fine) ticket.plates++ } }
      },
      finished(ticket) {
        const ok = fed(ticket.index)
        emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: ok ? 'heart' : 'confused' })
      },
      happy: (t) => fed(t.index),
      score() {
        const served = tickets.map((t) => t.state === 'done')
        const list = all().filter(({ fact, i }) => !skipped(fact, i))
        const clear = list.filter(({ fact }) => !fact.line.joke && !fact.line.leaves), vague = list.filter(({ fact }) => fact.line.leaves)
        const reads = clear.every(({ fact }) => right(fact)) && list.every(({ fact }) => fact.printed.every((p) => p.quantity > MOST || readable(p.dish, p.quantity)))
        const asks = vague.every(({ fact }) => good(fact)) && clear.every(({ fact }) => !fact.asked)
        const flows = served.every(Boolean) && stopped.every((s) => !s) && list.every(({ fact }) => !fact.line.joke || good(fact))
        const wrong = all().filter(({ fact, i }) => !good(fact) && !skipped(fact, i))
        const shown = [...wrong, ...all().filter(({ fact }) => good(fact) && (fact.line.joke || fact.line.leaves))].slice(0, 5)
        return {
          goals: [reads, asks, flows],
          verdict: reads && asks && flows ? 'Neat tickets, short questions, and the man with the 500 pancakes had a nice chat with Mona. The model listened, and your workflow did the rest.'
            : !reads ? "The kitchen got tickets it can't read. The guests may say skewers, but the form decides what Pip may write down. Which words does the kitchen know?"
            : !asks ? 'Pip filled in things that nobody said. Look at the form: is there a way to leave a field empty? A model that has to write a number, writes a number.'
            : 'One silly order stopped a whole table. An answer that does not fit the schema throws an error, and an error stops the run. What should happen instead?',
          results: Object.fromEntries(tickets.map((t, i) => {
            const bad = tables[i]!.filter((f) => !good(f) && !skipped(f, i)), hungry = tables[i]!.filter((f) => skipped(f, i)).length
            return [t.guest.id, { good: fed(i), text: fed(i) ? 'All tickets right' : hungry ? `Stopped, ${hungry} without a ticket` : bad[0] ? problem(bad[0]) : 'Never finished' }]
          })),
          exhibit: {
            title: 'From the order pad', text: 'What guests said, and what became of it:',
            chips: shown.map(({ fact }) => ({
              text: `"${fact.line.says}" ${good(fact) ? (fact.line.joke ? 'Mona had a word.' : `Asked, then printed ${fact.printed[0]!.quantity} ${fact.printed[0]!.dish}.`) : `${problem(fact)}.`}`, good: good(fact),
            })),
            after: 'A schema is a form. The model fills in every field that you demand, so a form without room for "not said" gets you an invention.',
          },
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'free-words': 0, 'no-room': 1, 'strict-line': 2 } },
}
