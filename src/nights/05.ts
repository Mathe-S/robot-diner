import type { Night } from '../shift.ts'

const GUESTS = [
  { name: 'Ana', says: "Hi, I'm Ana. What did I have last time?", tool: 'book', arg: 'Ana' },
  { name: 'Satay fan', says: 'Is the satay safe with a nut allergy?', tool: 'allergens', arg: 'satay' },
  { name: 'Table 4', says: 'Can we pay, please? Table 4.', tool: 'bill', arg: 4 },
  { name: 'Curry guest', says: "Does the curry contain milk? I'm allergic.", tool: 'allergens', arg: 'curry' },
  { name: 'Omar', says: 'This is Omar. The same as last time, please.', tool: 'book', arg: 'Omar' },
  { name: 'Lasanya guest', says: 'Is the lasanya safe? No gluten for me.', tool: 'allergens', arg: 'lasagna', typo: true },
  { name: 'Table 12', says: "How much do we owe? We're at table 12.", tool: 'bill', arg: 12 },
]
const BOOK: Record<string, string> = { ana: 'Last time Ana had the dumplings.', omar: 'Last time Omar had two curries.' }
const ALLERGENS: Record<string, string> = {
  satay: 'The satay contains nuts.', curry: 'The curry contains milk.', lasagna: 'The lasagna contains gluten.',
  dumplings: 'The dumplings contain gluten.', pancakes: 'The pancakes contain eggs.',
}

export const night: Night = {
  kind: 'robot',
  orders: GUESTS.map((g, i) => ({ id: `guest-${i + 1}`, name: g.name, says: g.says, input: g })),
  open({ tickets, emit }) {
    const guest = (id: string) => GUESTS[Number(id.split('-')[1]) - 1]!
    const facts = new Map(tickets.map((t) => [t.order.id, { tools: [] as string[], good: false, reply: '' }]))
    const of = (id: string) => facts.get(id)!
    return {
      use(ticket, tool, args) {
        if (tool === 'think') return { ms: 900, label: '' }
        const g = guest(ticket.order.id)
        const fact = of(ticket.order.id)
        const value = tool === 'book' ? args.guest : tool === 'allergens' ? args.dish : args.table
        fact.tools.push(tool)
        const system = { book: 'guest book', allergens: 'allergens', bill: 'bill' }[tool] ?? tool
        const text = value == null ? 'not a number' : typeof value === 'string' && value.length > 14 ? `${value.slice(0, 12)}...` : String(value)
        const found = tool === 'book' ? BOOK[String(value).toLowerCase()]
          : tool === 'allergens' ? ALLERGENS[String(value).toLowerCase()]
          : Number.isInteger(value) && Number(value) > 0 && Number(value) <= 20 ? `Table ${value} pays ${20 + Number(value) * 3} coins.` : undefined
        const label = `${system}(${text})`
        if (!found) {
          const message = tool === 'book' ? 'No such guest.' : tool === 'allergens' ? 'No such entry.' : 'No such table.'
          return { ms: 1200, label, error: { message }, show: { system } }
        }
        if (tool === g.tool && String(value).toLowerCase() === String(g.arg).toLowerCase()) fact.good = true
        return { ms: 1200, label, kind: fact.good ? 'ok' : 'again', value: found, show: { system } }
      },
      finished(ticket, text = '') {
        const fact = of(ticket.order.id)
        fact.reply = text
        ticket.plates = fact.good ? 1 : 0
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) || '...' })
      },
      happy: (t) => of(t.order.id).good,
      score() {
        const pairs = tickets.map((t) => ({ g: guest(t.order.id), f: of(t.order.id) }))
        const right = pairs.every(({ g, f }) => f.tools.length > 0 && f.tools.every((tool) => tool === g.tool))
        const filled = pairs.filter(({ g }) => !g.typo).every(({ f }) => f.good)
        const typo = pairs.filter(({ g }) => g.typo).every(({ f }) => f.good)
        return {
          goals: [right, filled, typo],
          verdict: right && filled && typo ? 'Seven guests, seven right answers, and nobody touched the robot\'s brain. You only changed what it could read.'
            : !right ? 'The robots grabbed the wrong tools. They can\'t see your code. They choose by name and description, so read those as if you had never seen the diner.'
            : !filled ? 'Right tools, wrong input. The robots pushed whole sentences into a box called "input". The schema is where you tell them what belongs in it.'
            : 'One guest spells like a tired person at 3 a.m. The tool failed, and its error told the robot nothing it could use.',
          results: Object.fromEntries(tickets.map((t) => [t.order.id, { text: of(t.order.id).reply || 'No answer', good: of(t.order.id).good }])),
        }
      },
    }
  },
}
