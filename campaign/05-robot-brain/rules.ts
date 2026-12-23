import type { Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { info } from './info.ts'

/** What each guest really needs. The robots never see this table. */
const GUESTS: Record<string, { says: string; tool: 'book' | 'allergens' | 'bill'; arg: string | number; typo?: boolean }> = {
  Ana: { says: "Hi, I'm Ana. What did I have last time?", tool: 'book', arg: 'Ana' },
  Omar: { says: 'This is Omar. The same as last time, please.', tool: 'book', arg: 'Omar' },
  Lena: { says: "I'm Lena. What did I order on my last visit?", tool: 'book', arg: 'Lena' },
  'Nut allergy': { says: 'Is the satay safe with a nut allergy?', tool: 'allergens', arg: 'satay' },
  'Curry guest': { says: "Does the curry contain milk? I'm allergic.", tool: 'allergens', arg: 'curry' },
  'Pancake guest': { says: 'Are the pancakes safe? I have an egg allergy.', tool: 'allergens', arg: 'pancakes' },
  'Table 4': { says: 'Can we pay, please? Table 4.', tool: 'bill', arg: 4 },
  'Table 12': { says: "How much do we owe? We're at table 12.", tool: 'bill', arg: 12 },
  'Table 7': { says: 'We want to pay. Table 7, please.', tool: 'bill', arg: 7 },
  'Tired guest': { says: 'Is the lasanya safe? No gluten for me.', tool: 'allergens', arg: 'lasagna', typo: true },
  'Sleepy guest': { says: 'Are the dumplins safe? No gluten for me.', tool: 'allergens', arg: 'dumplings', typo: true },
  'Yawning guest': { says: 'Is the currry safe with a milk allergy?', tool: 'allergens', arg: 'curry', typo: true },
}
const BOOK: Record<string, string> = { ana: 'Last time Ana had the dumplings.', omar: 'Last time Omar had two curries.', lena: 'Last time Lena had the lasagna.' }
const ALLERGENS: Record<string, string> = {
  satay: 'The satay contains nuts.', curry: 'The curry contains milk.', lasagna: 'The lasagna contains gluten.',
  dumplings: 'The dumplings contain gluten.', pancakes: 'The pancakes contain eggs.',
}
const SYSTEMS: Record<string, string> = { book: 'guest book', allergens: 'allergens', bill: 'bill' }

const variant = (id: string, names: string[]): Scenario & { id: string } => ({
  id, trouble: [],
  guests: names.map((name, i) => ({ id: `guest-${i + 1}`, name, says: GUESTS[name]!.says, input: null })),
})

export const day: Day = {
  info,
  variants: [
    variant('a', ['Ana', 'Nut allergy', 'Table 4', 'Curry guest', 'Omar', 'Tired guest', 'Table 12']),
    variant('b', ['Table 7', 'Lena', 'Pancake guest', 'Sleepy guest', 'Table 12', 'Nut allergy', 'Ana']),
    variant('c', ['Curry guest', 'Table 4', 'Omar', 'Pancake guest', 'Yawning guest', 'Table 7', 'Lena']),
  ],
  open({ tickets, emit }) {
    const facts = tickets.map(() => ({ tools: [] as string[], good: false, reply: '' }))
    const want = (index: number) => GUESTS[tickets[index]!.guest.name]!
    return {
      use(ticket, tool, args) {
        if (tool === 'think') return { ms: 900, label: '' }
        const fact = facts[ticket.index]!, { tool: right, arg } = want(ticket.index)
        const value = tool === 'book' ? args.guest : tool === 'allergens' ? args.dish : args.table
        fact.tools.push(tool)
        const system = SYSTEMS[tool] ?? tool
        const text = value == null ? 'not a number' : typeof value === 'string' && value.length > 14 ? `${value.slice(0, 12)}...` : String(value)
        const found = tool === 'book' ? BOOK[String(value).toLowerCase()]
          : tool === 'allergens' ? ALLERGENS[String(value).toLowerCase()]
          : Number.isInteger(value) && Number(value) > 0 && Number(value) <= 20 ? `Table ${value} pays ${20 + Number(value) * 3} coins.` : undefined
        const label = `${system}(${text})`
        if (!found) {
          const message = tool === 'book' ? 'No such guest.' : tool === 'allergens' ? 'No such entry.' : 'No such table.'
          return { ms: 1200, label, error: { message }, show: { system } }
        }
        if (tool === right && String(value).toLowerCase() === String(arg).toLowerCase()) fact.good = true
        return { ms: 1200, label, kind: fact.good ? 'ok' : 'again', value: found, show: { system } }
      },
      finished(ticket, text = '') {
        const fact = facts[ticket.index]!
        fact.reply = text
        ticket.plates = fact.good ? 1 : 0
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) || '...' })
      },
      happy: (t) => facts[t.index]!.good,
      score() {
        const typo = (i: number) => !!want(i).typo
        const right = facts.every((f, i) => f.tools.length > 0 && f.tools.every((tool) => tool === want(i).tool))
        const filled = facts.every((f, i) => typo(i) || f.good)
        const corrected = facts.every((f, i) => !typo(i) || f.good)
        return {
          goals: [right, filled, corrected],
          verdict: right && filled && corrected ? "Seven guests, seven right answers, and nobody touched the robot's brain. You only changed what it could read."
            : !right ? "The robots grabbed the wrong tools. They can't see your code. They choose by name and description, so read those as if you had never seen the diner."
            : !filled ? 'Right tools, wrong input. The robots pushed whole sentences into a box called "input". The schema is where you tell them what belongs in it.'
            : 'One guest spells like a tired person at 3 a.m. The tool failed, and its error told the robot nothing it could use.',
          results: Object.fromEntries(tickets.map((t, i) => [t.guest.id, { text: facts[i]!.reply || 'No answer', good: facts[i]!.good }])),
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'swapped-words': 0, 'one-big-box': 1, 'no-way-out': 2 } },
}
