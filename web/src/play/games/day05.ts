import { shuffle, type Lane, type MakeGame } from '../engine.ts'

const TOOLS = [
  { id: 'book', bad: 'Gets data', good: 'Find their last order', silly: 'You had soup in 1987.' },
  { id: 'allergens', bad: 'Checks something', good: 'List allergens in a dish', silly: 'You contain traces of nuts.' },
  { id: 'bill', bad: 'Handles it', good: "Print a table's bill", silly: 'That will be 400 coins.' },
] as const
type Tool = (typeof TOOLS)[number]
const GUESTS: [name: string, says: string, tool: Tool['id'], answer: string][] = [
  ['Ana', "I'm Ana. What did I have last time?", 'book', 'Dumplings, as always.'], ['Nut allergy', 'Is the satay safe with a nut allergy?', 'allergens', 'No! It has nuts.'], ['Table 4', 'Can we pay? Table 4.', 'bill', '32 coins, please.'],
  ['Omar', 'The same as last time, please.', 'book', 'Two curries, coming up.'], ['Milk allergy', 'Does the curry contain milk?', 'allergens', 'Yes, it does.'], ['Table 12', 'What do we owe you?', 'bill', '56 coins, please.'],
  ['Lena', 'What was that great thing I ordered?', 'book', 'The lasagna!'], ['No gluten', 'No gluten for me. Dumplings?', 'allergens', 'Better not.'], ['Table 7', 'Table 7 is leaving!', 'bill', '41 coins, please.'],
]
type Guest = { tool: Tool['id']; answer: string; order: readonly Tool[] }

export const game: MakeGame = (k) => {
  const guests = shuffle(GUESTS, k.random)
  let n = 0, clear = false
  return {
    patience: 11_000,
    guest() {
      const [name, says, tool, answer] = guests[n++ % guests.length]!
      return { guest: { tool, answer, order: clear ? TOOLS : shuffle(TOOLS, k.random) } satisfies Guest, name, says }
    },
    half() {
      clear = true
      for (const lane of k.lanes() as Lane<Guest>[]) lane.guest.order = TOOLS
      k.note('The manager walks in and writes proper labels.')
    },
    buttons: ({ guest, busy }: Lane<Guest>) => guest.order.map((tool) => ({ label: clear ? tool.good : tool.bad, off: busy })),
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, tool = guest.order[button]!
      const right = tool.id === guest.tool
      k.work(lane, tool.id, 900, () => {
        k.emit({ type: 'say', robot: index, who: 'robot', text: right ? guest.answer : tool.silly })
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: right ? 'heart' : 'confused' })
        if (right) return k.paid(lane, 12)
        k.bad(5)
        k.paid(lane, 0)
      }, { kind: right ? 'ok' : 'bad' })
    },
  }
}
