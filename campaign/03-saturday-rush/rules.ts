import type { Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { info } from './info.ts'

const BURNERS = 3
const PATIENT_MS = 6000
const IMPRESSED_MS = 2800
const DISHES = ['eggs', 'waffles', 'burger', 'fritters', 'omelette', 'toastie', 'dumplings', 'pancakes']
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

/** Six tables with six dishes each. The start and step only decide which ones. */
function variant(id: string, start: number, step: number): Scenario & { id: string } {
  return {
    id,
    guests: Array.from({ length: 6 }, (_, table) => ({
      id: `table-${table + 1}`, name: `Table ${table + 1}`,
      input: { orderId: `table-${table + 1}`, dishes: Array.from({ length: 6 }, (_, i) => DISHES[(start + table * 3 + i * step) % DISHES.length]!) },
    })),
    trouble: [],
  }
}

export const day: Day = {
  info,
  variants: [variant('a', 0, 1), variant('b', 2, 3), variant('c', 5, 5)],
  open({ tickets, emit, now }) {
    const facts = tickets.map((t) => ({ need: (t.guest.input as { dishes: string[] }).dishes.length, pans: 0, fried: 0, drinks: false, fuse: false, took: 0 }))
    return {
      use(ticket, tool) {
        const fact = facts[ticket.index]!
        if (tool === 'fry') {
          fact.pans++
          if (fact.pans > BURNERS) fact.fuse = true
          if (fact.fuse) return { ms: 500, label: 'fuse blown', error: { message: `The fuse blew: ${fact.pans} pans on ${BURNERS} burners.` }, show: { problem: 'fuse' }, done: () => { fact.pans-- } }
          return { ms: 1100, show: { pan: fact.pans }, done: () => { fact.pans--; fact.fried++ } }
        }
        if (tool === 'drinks') return { ms: 2000, done: () => { fact.drinks = true } }
        const missing = fact.fried < fact.need ? `${fact.need - fact.fried} dishes` : !fact.drinks ? 'the drinks' : ''
        if (missing) return { ms: 600, label: 'not ready', error: { message: `The table is still missing ${missing}.` } }
        fact.took = now() - ticket.startedAt
        ticket.plates = 1
        ticket.served.push('feast')
        emit({ type: 'plate', robot: ticket.robot, plates: 1, what: 'feast' })
        return { ms: 700 }
      },
      happy: (t) => { const { took } = facts[t.index]!; return took > 0 && took <= PATIENT_MS },
      score() {
        const fed = facts.every((f) => f.took > 0)
        const slowest = Math.max(...facts.map((f) => f.took))
        const quick = fed && slowest <= PATIENT_MS
        const best = fed && slowest <= IMPRESSED_MS
        return {
          goals: [fed, quick, best],
          verdict: facts.some((f) => f.fuse) ? 'The fuse blew. Your robots put too many pans on at once, and a stove has three burners. Limits like that are everywhere: API rate limits, database connections.'
            : !fed ? 'Some tables never got their food. Were the drinks poured before it was carried out?'
            : best ? `Six dishes and a round of drinks in ${seconds(slowest)} or less. Saturday never stood a chance.`
            : quick ? `The burners are busy now. The slowest table waited ${seconds(slowest)}. What does the robot do about the drinks while the food fries?`
            : `Everyone ate, but the slowest table waited ${seconds(slowest)}. Two of the three burners stayed cold all day.`,
          results: Object.fromEntries(tickets.map((t, i) => { const { took } = facts[i]!; return [t.guest.id, { text: took ? seconds(took) : 'Left hungry', good: took > 0 && took <= PATIENT_MS }] })),
        }
      },
    }
  },
  // Mastra's own work takes real time, so a faster test would measure the computer.
  test: { speed: 2, cheats: { 'all-at-once': 0, 'drinks-last': 2, 'two-pans': 2 } },
}
