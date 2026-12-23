import type { Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { info } from './info.ts'

const MS: Record<string, number> = { fetch: 900, fry: 1500, toast: 1100, serve: 800 }

/** The numbers are guests, counted from 1. */
function variant(id: string, dishes: string[], { stuck, twice, gone }: { stuck: number[]; twice: number[]; gone: number[] }): Scenario & { id: string } {
  const at = (trouble: string, guests: number[]) => guests.map((guest) => ({ id: trouble, guest: guest - 1 }))
  return {
    id,
    guests: dishes.map((dish, i) => ({ id: `order-${i + 1}`, name: dish, input: { orderId: `order-${i + 1}`, dish } })),
    trouble: [...at('stuck', stuck), ...at('stuck-twice', twice), ...at('sold-out', gone)],
  }
}

export const day: Day = {
  info,
  // Lobster is sold out on one day and only stuck on another, so the name of a dish says nothing.
  variants: [
    variant('a', ['pancakes', 'eggs', 'lobster', 'omelette', 'waffles', 'oysters', 'fritters', 'burger', 'dumplings'], { stuck: [2, 7], twice: [4, 8], gone: [3, 6] }),
    variant('b', ['lobster', 'waffles', 'eggs', 'burger', 'oysters', 'pancakes', 'toastie', 'dumplings', 'omelette'], { stuck: [1, 6], twice: [5, 9], gone: [2, 8] }),
    variant('c', ['burger', 'dumplings', 'fritters', 'oysters', 'lobster', 'toastie', 'eggs', 'waffles', 'pancakes'], { stuck: [4, 9], twice: [2, 5], gone: [1, 7] }),
  ],
  open({ tickets, emit }, { trouble }) {
    const facts = tickets.map(({ index }) => {
      const has = (id: string) => trouble.some((t) => t.id === id && t.guest === index)
      return { stuck: has('stuck-twice') ? 2 : has('stuck') ? 1 : 0, gone: has('sold-out'), tries: 0, fetched: false, made: '', served: '' }
    })
    return {
      use(ticket, tool) {
        const fact = facts[ticket.index]!, dish = ticket.guest.name
        const ms = MS[tool] ?? 1000
        if (tool === 'fetch') {
          fact.tries++
          if (fact.gone) { ticket.trouble.add('sold-out'); return { ms, label: 'sold out', error: { name: 'SoldOut', message: `Sold out: ${dish}.` }, show: { problem: 'empty' } } }
          if (fact.tries <= fact.stuck) { ticket.trouble.add(fact.stuck === 2 ? 'stuck-twice' : 'stuck'); return { ms, label: 'door stuck', error: { message: 'The pantry door is stuck.' }, show: { problem: 'stuck' } } }
          return { ms, done: () => { fact.fetched = true } }
        }
        if (tool === 'fry') {
          if (!fact.fetched) return { ms: 600, label: 'nothing to fry', error: { message: `There is no ${dish} to fry.` } }
          return { ms, done: () => { fact.made = dish } }
        }
        if (tool === 'toast') return { ms, done: () => { fact.made = 'toast' } }
        if (!fact.made) return { ms: 600, label: 'empty plate', error: { message: 'There is nothing on the plate.' } }
        fact.served = fact.made
        ticket.plates++
        ticket.served.push(fact.made)
        emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: fact.made })
        return { ms }
      },
      happy: (t) => !!facts[t.index]!.served,
      score() {
        const gone = facts.filter((f) => f.gone)
        const wanted = (i: number) => (facts[i]!.gone ? 'toast' : tickets[i]!.guest.name)
        const dishes = facts.every((f, i) => f.gone || f.served === wanted(i))
        const toast = gone.every((f) => f.served === 'toast')
        const once = toast && gone.every((f) => f.tries === 1)
        const needless = facts.some((f) => !f.gone && f.served === 'toast')
        return {
          goals: [dishes, toast, once],
          verdict: dishes && once ? 'Stuck doors got another try, empty shelves got none, and everyone ate.'
            : needless ? 'Some guests got toast although their dish was there. The door was only stuck. Which errors deserve another try?'
            : !dishes ? 'A stuck door sent guests home. It opens again on a later try, if somebody keeps trying.'
            : !toast ? 'The stuck doors are handled. Two guests still left hungry, because their dish was gone and nobody offered them anything else.'
            : 'Everyone ate. But a robot kept asking an empty shelf, and every try costs the guest time.',
          results: Object.fromEntries(tickets.map((t, i) => [t.guest.id, { text: facts[i]!.served || 'Left hungry', good: facts[i]!.served === wanted(i) }])),
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'one-retry': 0, 'all-is-toast': 0, 'no-toast': 1, 'keeps-asking': 2, 'by-name': 0 } },
}
