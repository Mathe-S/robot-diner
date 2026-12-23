import type { Night } from '../shift.ts'

const TABLES = [
  ['eggs', 'waffles', 'burger', 'fritters', 'omelette', 'toastie'],
  ['dumplings', 'eggs', 'pancakes', 'burger', 'waffles', 'fritters'],
  ['burger', 'burger', 'eggs', 'omelette', 'pancakes', 'toastie'],
  ['waffles', 'pancakes', 'fritters', 'eggs', 'dumplings', 'burger'],
  ['omelette', 'toastie', 'eggs', 'waffles', 'burger', 'pancakes'],
  ['fritters', 'dumplings', 'waffles', 'eggs', 'toastie', 'burger'],
]
const BURNERS = 3
export const PATIENT_MS = 6000
export const IMPRESSED_MS = 3600

export const night: Night = {
  orders: TABLES.map((dishes, i) => ({ id: `table-${i + 1}`, name: `Table ${i + 1}`, input: { orderId: `table-${i + 1}`, dishes } })),
  open({ tickets, emit }) {
    const facts = new Map(tickets.map((t, i) => [t.order.id, { need: TABLES[i]!.length, pans: 0, fried: 0, drinks: false, fuse: false, took: 0 }]))
    const of = (id: string) => facts.get(id)!
    const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`
    return {
      use(ticket, tool) {
        const fact = of(ticket.order.id)
        if (tool === 'fry') {
          fact.pans++
          if (fact.pans > BURNERS && !fact.fuse) fact.fuse = true
          if (fact.fuse) return { ms: 500, label: 'fuse blown', error: { message: `The fuse blew: ${fact.pans} pans on ${BURNERS} burners.` }, show: { problem: 'fuse' }, done: () => { fact.pans-- } }
          return { ms: 1100, show: { pan: fact.pans }, done: () => { fact.pans--; fact.fried++ } }
        }
        if (tool === 'drinks') return { ms: 2000, done: () => { fact.drinks = true } }
        const missing = fact.fried < fact.need ? `${fact.need - fact.fried} dishes` : !fact.drinks ? 'the drinks' : ''
        if (missing) return { ms: 600, label: 'not ready', error: { message: `The table is still missing ${missing}.` } }
        fact.took = Date.now() - ticket.startedAt
        ticket.plates = 1
        emit({ type: 'plate', robot: ticket.robot, plates: 1, what: 'feast' })
        return { ms: 700 }
      },
      happy: (t) => { const { took } = of(t.order.id); return took > 0 && took <= PATIENT_MS },
      score() {
        const all = [...facts.values()]
        const fed = all.every((f) => f.took > 0)
        const slowest = Math.max(...all.map((f) => f.took))
        const quick = fed && slowest <= PATIENT_MS
        const best = fed && slowest <= IMPRESSED_MS
        return {
          goals: [fed, quick, best],
          verdict: all.some((f) => f.fuse) ? 'The fuse blew. Your robots put every pan on at once, and a stove has three burners. Limits like that are everywhere: API rate limits, database connections.'
            : !fed ? 'Some tables never got their food. Were the drinks poured before it was carried out?'
            : best ? `Six dishes and a round of drinks in ${seconds(slowest)} or less. Saturday never stood a chance.`
            : quick ? `The burners are busy now. The slowest table waited ${seconds(slowest)}. What does the robot do about the drinks while the food fries?`
            : `Everyone ate, but the slowest table waited ${seconds(slowest)}. Two of the three burners stayed cold all night.`,
          results: Object.fromEntries(tickets.map((t) => { const { took } = of(t.order.id); return [t.order.id, { text: took ? seconds(took) : 'Left hungry', good: took > 0 && took <= PATIENT_MS }] })),
        }
      },
    }
  },
}
