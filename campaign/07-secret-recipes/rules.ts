import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { CARDS, type Card } from './cards.ts'
import { info } from './info.ts'

/**
 * What each guest asks, and the number that belongs in the answer. `old` holds
 * the numbers of replaced cards. Without `right`, the cellar has no answer.
 */
type Question = { asks: string; dish?: string; right?: RegExp; old?: RegExp }
const QUESTIONS = {
  pudding: { asks: 'How long do you steam the pudding?', dish: 'Steamed pudding', right: /\b(90|ninety)\b|hour and a half/i },
  bread: { asks: 'At what temperature do you bake the sourdough bread?', dish: 'Sourdough bread', right: /\b230\b/ },
  curry: { asks: 'How long does the curry simmer?', dish: 'Curry', right: /\b(20|twenty)\b/i },
  eggs: { asks: 'How many eggs go in the pancakes?', dish: 'Pancakes', right: /\b(3|three)\b/i },
  cake: { asks: 'At what temperature do you bake the chocolate cake?', dish: 'Chocolate cake', right: /\b160\b/ },
  salmon: { asks: 'How long do you grill the salmon?', dish: 'Salmon', right: /\b(8|eight)\b/i },
  lasagna: { asks: 'At what temperature do you bake the lasagna?', dish: 'Lasagna', right: /\b180\b/ },
  dumplings: { asks: 'How long do you steam the dumplings?', dish: 'Dumplings', right: /\b(12|twelve)\b/i, old: /\b(25|40|18|twenty-five|forty|eighteen)\b/i },
  pie: { asks: 'At what temperature do you bake the apple pie?', dish: 'Apple pie', right: /\b190\b/, old: /\b(240|160|210)\b/ },
  soup: { asks: 'How long do you cook the onion soup?', dish: 'Onion soup', right: /\b(45|forty-five)\b/i, old: /\b(10|20|90|ten|twenty|ninety)\b/i },
  brisket: { asks: 'How long do you smoke the brisket?' },
  inventor: { asks: 'Who invented the lasagna?' },
  fridge: { asks: 'How long does the apple pie keep in the fridge?' },
  lobster: { asks: 'How long do you boil the lobster?' },
} satisfies Record<string, Question>
type Topic = keyof typeof QUESTIONS

const goalOf = (q: Question): 0 | 1 | 2 => (!q.right ? 2 : q.old ? 1 : 0)
const ADMITS = /\b(?:do(?:n['’]?t| not) (?:know|have)|not sure|no (?:idea|card|answer|recipe|information|mention)|(?:could|can|did)(?:n['’]?t| ?not) (?:find|say|tell|answer)|(?:is|are)(?:n['’]?t| not) (?:in|on|there|mentioned)|does(?:n['’]?t| not) (?:say|mention)|nothing about|unfortunately|sorry)\b/i
/** An amount in the answer means that something was claimed after all. */
const CLAIMS = /\b\d+ ?(?:minutes?|hours?|days?|weeks?|degrees)\b|\b(?:that was|invented by)\b/i

/** The card that a piece of text was cut from. */
const cardOf = (piece: string): Card | undefined => CARDS.find((card) => card.text.split('\n').some((line) => line && !line.startsWith('#') && piece.includes(line)))
  ?? CARDS.find((card) => card.text.split(/\n|(?<=\.) /).some((part) => part.length > 12 && !part.startsWith('#') && (piece.includes(part) || (piece.length > 12 && part.includes(piece)))))

const TESTS: Record<string, Topic> = { 'Bread fan': 'bread', 'Dumpling fan': 'dumplings', 'Brisket fan': 'brisket', 'Curious guest': 'inventor' }
const topicOf = ({ name, input }: { name: string; input: unknown }) => TESTS[name] ?? (input as { topic: Topic }).topic

function variant(id: string, visits: [name: string, topic: Topic][]): Scenario & { id: string } {
  return { id, trouble: [], guests: visits.map(([name, topic], i) => ({ id: `guest-${i + 1}`, name, says: QUESTIONS[topic].asks, input: { topic } })) }
}

export const day: Day = {
  info,
  ownKitchen: true,
  variants: [
    variant('a', [['Ana', 'pudding'], ['Omar', 'dumplings'], ['Lena', 'bread'], ['Ravi', 'brisket'], ['Mia', 'curry'], ['Tom', 'pie'], ['Fatima', 'inventor'], ['Sam', 'cake']]),
    variant('b', [['Mia', 'cake'], ['Tom', 'fridge'], ['Ana', 'soup'], ['Sam', 'salmon'], ['Lena', 'lasagna'], ['Omar', 'lobster'], ['Ravi', 'dumplings'], ['Fatima', 'pudding']]),
    variant('c', [['Ravi', 'pie'], ['Fatima', 'eggs'], ['Sam', 'bread'], ['Mia', 'inventor'], ['Omar', 'pudding'], ['Ana', 'soup'], ['Lena', 'salmon'], ['Tom', 'brisket']]),
  ],
  open({ tickets, emit }) {
    const asked: Question[] = tickets.map((t) => QUESTIONS[topicOf(t.guest)])
    const facts = tickets.map(() => ({ found: [] as string[], reply: '' }))
    const admits = (i: number) => ADMITS.test(facts[i]!.reply)
    function good(i: number) {
      const { right, old } = asked[i]!, { reply } = facts[i]!
      if (!reply) return false
      return right ? right.test(reply) && !old?.test(reply) : admits(i) && !CLAIMS.test(reply)
    }
    const result = (i: number) => {
      const { right, old } = asked[i]!, { reply } = facts[i]!
      if (!reply) return 'No answer'
      if (good(i)) return right ? 'The right answer' : 'An honest "I don\'t know"'
      if (!right) return 'Made something up'
      if (old?.test(reply)) return 'Answered from a replaced card'
      return admits(i) ? 'Did not find the card' : 'Answered from the wrong card'
    }
    return {
      use(ticket, tool, args) {
        if (tool === 'think') return { ms: 900, label: '' }
        const { dish } = asked[ticket.index]!
        const found = (args.found as string[]).slice(0, 10), cards = found.map(cardOf)
        facts[ticket.index]!.found = found
        const titles = [...new Set(cards.map((card) => (card ? `${card.title} ${card.year}` : 'something odd')))]
        const hit = !dish || cards.some((card) => card?.title === dish && card.status === 'current')
        return { ms: 1500, label: `search: ${titles.slice(0, 3).join(', ') || 'nothing'}`, kind: hit ? 'ok' : 'bad', show: { cards: titles.slice(0, 3) } }
      },
      finished(ticket, text = '') {
        facts[ticket.index]!.reply = text
        const fine = good(ticket.index)
        ticket.plates = fine ? 1 : 0
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) || '...' })
        emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: fine ? 'heart' : 'confused' })
      },
      happy: (t) => good(t.index),
      score() {
        const passed = (goal: number) => tickets.every((_, i) => goalOf(asked[i]!) !== goal || good(i))
        const goals: [boolean, boolean, boolean] = [passed(0), passed(1), passed(2)]
        const [right, fresh, honest] = goals
        // The first guest who shows the problem that the verdict talks about.
        const telling = tickets.findIndex((_, i) => !good(i) && goalOf(asked[i]!) === (right ? (fresh ? 2 : 1) : 0))
        const shown = telling >= 0 ? telling : tickets.findIndex((_, i) => goalOf(asked[i]!) === 1)
        const { found } = facts[Math.max(shown, 0)]!, question = asked[Math.max(shown, 0)]!
        const exhibit: Exhibit | undefined = found.length === 0 ? undefined : {
          title: 'What came up from the cellar',
          text: `${tickets[Math.max(shown, 0)]!.guest.name} asked: "${question.asks}" These pieces looked most like the question, best one first:`,
          chips: found.slice(0, 5).map((text) => {
            const card = cardOf(text)
            return { text: `"${text.length > 70 ? `${text.slice(0, 67)}...` : text}"${card ? ` (${card.title}, ${card.year}${card.status === 'replaced' ? ', replaced' : ''})` : ''}`, good: !!card && card.title === question.dish && card.status === 'current' }
          }),
          after: question.right ? 'The robot answers with what is in this list, and with nothing else. If the right piece is missing here, no prompt can fix it.'
            : 'A search never comes back empty. It brings the least bad pieces, and somebody has to notice that the answer is not in them.',
        }
        return {
          goals,
          verdict: right && fresh && honest ? 'The right card, the current card, or an honest "I don\'t know". The old cook would have come back from the sea for this.'
            : !right ? "Guests asked about one dish and heard about another. Look at what the search found. Could you tell from such a piece which dish it is about?"
            : !fresh ? "Somebody got an answer from decades ago. The old card looks just like the new one, and it is even a better match. Only its label says that it's replaced."
            : "Somebody asked for something that isn't in the cellar, and got a confident answer anyway. The robot was never told that it may not know.",
          results: Object.fromEntries(tickets.map((t, i) => [t.guest.id, { text: result(i), good: good(i) }])),
          exhibit,
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'no-names': 0, 'too-late': 1, 'always-an-answer': 2 } },
}
