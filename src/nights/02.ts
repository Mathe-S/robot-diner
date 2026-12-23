import type { Night } from '../shift.ts'

/** stuck: how many tries the door fails. soldOut: it never works. */
const ORDERS = [
  { dish: 'pancakes', stuck: 0 }, { dish: 'eggs', stuck: 1 }, { dish: 'lobster', soldOut: true }, { dish: 'omelette', stuck: 2 },
  { dish: 'waffles', stuck: 0 }, { dish: 'oysters', soldOut: true }, { dish: 'fritters', stuck: 1 }, { dish: 'burger', stuck: 2 }, { dish: 'dumplings', stuck: 0 },
] as { dish: string; stuck?: number; soldOut?: boolean }[]
const MS: Record<string, number> = { fetch: 900, fry: 1500, toast: 1100, serve: 800 }

export const night: Night = {
  orders: ORDERS.map(({ dish }, i) => ({ id: `order-${i + 1}`, name: dish, input: { orderId: `order-${i + 1}`, dish } })),
  open({ tickets, emit }) {
    const facts = new Map(ORDERS.map((o, i) => [`order-${i + 1}`, { ...o, tries: 0, fetched: false, made: '', served: '' }]))
    const of = (id: string) => facts.get(id)!
    return {
      use(ticket, tool) {
        const fact = of(ticket.order.id)
        const ms = MS[tool] ?? 1000
        if (tool === 'fetch') {
          fact.tries++
          if (fact.soldOut) return { ms, label: 'sold out', error: { name: 'SoldOut', message: `Sold out: ${fact.dish}.` }, show: { problem: 'empty' } }
          if (fact.tries <= (fact.stuck ?? 0)) return { ms, label: 'door stuck', error: { message: 'The pantry door is stuck.' }, show: { problem: 'stuck' } }
          return { ms, done: () => { fact.fetched = true } }
        }
        if (tool === 'fry') {
          if (!fact.fetched) return { ms: 600, label: 'nothing to fry', error: { message: `There is no ${fact.dish} to fry.` } }
          return { ms, done: () => { fact.made = fact.dish } }
        }
        if (tool === 'toast') return { ms, done: () => { fact.made = 'toast' } }
        if (!fact.made) return { ms: 600, label: 'empty plate', error: { message: 'There is nothing on the plate.' } }
        fact.served = fact.made
        ticket.plates++
        emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: fact.made })
        return { ms }
      },
      happy: (t) => !!of(t.order.id).served,
      score() {
        const all = [...facts.values()]
        const gone = all.filter((f) => f.soldOut)
        const dishes = all.filter((f) => !f.soldOut).every((f) => f.served === f.dish)
        const toast = gone.every((f) => f.served === 'toast')
        const once = toast && gone.every((f) => f.tries === 1)
        const needless = all.some((f) => !f.soldOut && f.served === 'toast')
        return {
          goals: [dishes, toast, once],
          verdict: dishes && once ? 'Stuck doors got another try, empty shelves got none, and everyone ate.'
            : needless ? 'Some guests got toast although their dish was there. The door was only stuck. Which errors deserve another try?'
            : !dishes ? 'A stuck door sent guests home. It opens again on the next try, if somebody tries.'
            : !toast ? 'The stuck doors are handled. Two guests still left hungry, because their dish was gone and nobody offered them anything else.'
            : 'Everyone ate. But a robot kept asking an empty shelf, and every try costs the guest time.',
          results: Object.fromEntries(tickets.map((t) => { const f = of(t.order.id); return [t.order.id, { text: f.served || 'Left hungry', good: f.served === (f.soldOut ? 'toast' : f.dish) }] })),
        }
      },
    }
  },
}
