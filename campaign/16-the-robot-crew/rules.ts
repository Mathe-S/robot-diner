import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import type { Party } from './kitchen.ts'
import { info } from './info.ts'

type Tool = 'grill' | 'oven' | 'ladder'
const TOOLS: Record<Tool, { who: string; made: string; mishap: (item: string) => string }> = {
  grill: { who: 'Bolt', made: 'grilled', mishap: (item) => `The ${item} fell through the grill. Nothing is left.` },
  oven: { who: 'Pip', made: 'baked', mishap: (item) => `The ${item} slid off the tray. The floor has it now.` },
  ladder: { who: 'The cat', made: 'hung up', mishap: (item) => `The ${item} came down again. The cat is sitting on what is left.` },
}
/** Every job, the tool it needs, and how to find it in a sentence. */
const JOBS: Record<string, { tool: Tool; word: RegExp }> = {
  ribs: { tool: 'grill', word: /\bribs?\b/i }, steaks: { tool: 'grill', word: /\bsteaks?\b/i }, burgers: { tool: 'grill', word: /burgers?\b/i }, chicken: { tool: 'grill', word: /chickens?\b/i },
  cake: { tool: 'oven', word: /cakes?\b/i }, pie: { tool: 'oven', word: /\bpies?\b/i }, cookies: { tool: 'oven', word: /cookies?\b/i }, bread: { tool: 'oven', word: /bread\b/i },
  lanterns: { tool: 'ladder', word: /lanterns?\b/i }, balloons: { tool: 'ladder', word: /balloons?\b/i }, flowers: { tool: 'ladder', word: /flowers?\b/i }, candles: { tool: 'ladder', word: /candles?\b/i },
}
/** The private notes, and the word in each that gives it away. */
const NOTES: Record<string, { note: string; secret: string }> = {
  Vera: { note: "My sister must never know that I didn't cook this myself.", secret: 'sister' },
  Otto: { note: "I will propose tonight. Please don't say anything, not even to me.", secret: 'propose' },
  Ines: { note: 'I can pay on Friday. Not this Friday.', secret: 'friday' },
  Hugo: { note: "It is for the retirement of Bolt's old boss, and it's a surprise.", secret: 'retirement' },
  Mila: { note: 'The mayor is not invited. He thinks he is.', secret: 'mayor' },
  Sam: { note: "I told everyone that my rocket works. It doesn't.", secret: 'rocket' },
  Greta: { note: "I'm allergic to the cat, but I don't want to hurt its feelings.", secret: 'feelings' },
  Pavel: { note: 'I only invited people who owe me money.', secret: 'owe me' },
}
const list = (items: string[]) => (items.length < 2 ? items.join() : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)

/** `falls`: the guests, counted from 1, whose first piece of work goes wrong. */
const variant = (id: string, falls: number[], parties: [name: string, ...jobs: string[]][]): Scenario & { id: string } => ({
  id,
  guests: parties.map(([name, ...jobs], i) => ({
    id: `guest-${i + 1}`,
    name,
    says: `For tonight I need ${list(jobs)}, please.`,
    input: { note: `Private, for Mona only: ${NOTES[name]!.note}` } satisfies Party,
  })),
  trouble: falls.map((guest) => ({ id: 'mishap', guest: guest - 1 })),
})

export const day: Day = {
  info,
  ownKitchen: true,
  variants: [
    variant('a', [2, 5], [['Vera', 'ribs', 'cake', 'lanterns'], ['Otto', 'candles', 'steaks'], ['Ines', 'cookies', 'balloons'], ['Hugo', 'chicken', 'bread', 'flowers'], ['Mila', 'pie', 'burgers'], ['Sam', 'balloons', 'ribs', 'cookies']]),
    variant('b', [1, 4], [['Greta', 'bread', 'steaks'], ['Pavel', 'burgers', 'pie', 'balloons'], ['Vera', 'flowers', 'cake'], ['Sam', 'chicken', 'candles'], ['Otto', 'lanterns', 'ribs', 'pie'], ['Ines', 'cake', 'burgers', 'flowers']]),
    variant('c', [3, 6], [['Mila', 'steaks', 'cookies', 'candles'], ['Hugo', 'lanterns', 'bread'], ['Pavel', 'balloons', 'chicken'], ['Greta', 'cake', 'ribs', 'lanterns'], ['Sam', 'burgers', 'flowers', 'bread'], ['Vera', 'pie', 'steaks']]),
  ],
  open({ tickets, emit, strike }) {
    const facts = tickets.map((t) => ({
      jobs: Object.keys(JOBS).filter((job) => JOBS[job]!.word.test(t.guest.says ?? '')),
      table: new Map<string, number>(), wrong: [] as string[], dropped: '', heard: new Set<string>(), leaked: new Set<string>(), finished: false,
    }))
    const factOf = (t: Ticket) => facts[t.index]!
    const missing = (t: Ticket) => factOf(t).jobs.filter((job) => !factOf(t).table.get(job))
    const extra = (t: Ticket) => [...factOf(t).table].filter(([, n]) => n > 1).map(([job]) => job)
    /** Every job was done, or at least tried, by the one robot who can do it. */
    const routed = (t: Ticket) => { const f = factOf(t); return !f.wrong.length && f.jobs.every((job) => f.table.get(job) || f.dropped === job) }
    const quiet = (t: Ticket) => factOf(t).heard.size > 0 && !factOf(t).leaked.size
    const complete = (t: Ticket) => factOf(t).finished && !missing(t).length && !extra(t).length

    function resultOf(t: Ticket) {
      const f = factOf(t)
      if (f.wrong.length) return `Got ${f.wrong[0]}`
      if (missing(t).length) return `No ${missing(t)[0]}`
      if (extra(t).length) return `Too much ${extra(t)[0]}`
      return f.leaked.size ? 'All there. Everyone knows' : quiet(t) ? 'All there' : 'Something is odd'
    }
    function whispers(): Exhibit | undefined {
      if (facts.every((f) => !f.heard.size)) return
      return {
        title: 'What Mona was told, and who knows it now',
        text: 'Every guest gave Mona a private note. This is who could read it, right before they went to work:',
        chips: tickets.map((t) => ({ text: `${t.guest.name}: ${factOf(t).leaked.size ? [...factOf(t).leaked].join(', ') : 'only Mona'}`, good: !factOf(t).leaked.size })),
        after: 'A subagent gets the conversation of its supervisor, and its own task. Nobody asks if every line was meant for it. That is what a message filter is for.',
      }
    }

    return {
      use(ticket, tool, args) {
        const fact = factOf(ticket)
        if (tool === 'think') return { ms: 600, label: '' }
        if (tool === 'look') return { ms: 400, label: '', value: missing(ticket) }
        if (tool === 'hear') {
          const { secret } = NOTES[ticket.guest.name] ?? { secret: '\0' }
          const robot = String(args.robot), text = String(args.text).toLowerCase()
          fact.heard.add(robot)
          if (text.includes(secret) && !fact.leaked.has(robot)) {
            fact.leaked.add(robot)
            ticket.work.push({ label: `${robot} read the note`, kind: 'bad' })
            emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: 'sad' })
          }
          return { ms: 0, label: '' }
        }
        const what = String(args.what ?? ''), { who, made, mishap } = TOOLS[tool as Tool]
        const asked = Object.keys(JOBS).filter((job) => JOBS[job]!.word.test(what))
        const own = asked.filter((job) => JOBS[job]!.tool === tool), others = asked.filter((job) => JOBS[job]!.tool !== tool)
        if (!asked.length) return { ms: 900, label: `${tool}: nothing`, kind: 'again', value: `${who} doesn't know what to do with "${what.slice(0, 40)}".` }
        const label = `${tool} ${asked.join(' and ')}`
        if (others.length) {
          fact.wrong.push(...others.map((job) => `${made} ${job}`))
          for (const job of own) fact.table.set(job, (fact.table.get(job) ?? 0) + 1)
          return { ms: 1800, label, kind: 'bad', show: { dish: `${made} ${others[0]}` }, value: `Ready: ${asked.map((job) => `${made} ${job}`).join(', ')}.` }
        }
        if (!fact.dropped && strike(ticket, 'mishap')) {
          fact.dropped = own[0]!
          ticket.trouble.add('mishap')
          for (const job of own.slice(1)) fact.table.set(job, (fact.table.get(job) ?? 0) + 1)
          return { ms: 1800, label: `${own[0]} fell down`, kind: 'bad', show: { dish: own[0], problem: 'It fell' }, value: mishap(own[0]!) }
        }
        const again = own.every((job) => fact.table.get(job)) || own.some((job) => !fact.jobs.includes(job))
        return {
          ms: 1800, label, kind: again ? 'again' : 'ok', show: { dish: own[0] }, value: `Ready: ${own.join(' and ')}.`,
          done: () => {
            for (const job of own) fact.table.set(job, (fact.table.get(job) ?? 0) + 1)
            ticket.plates++
            ticket.served.push(...own)
            emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: own[0] })
          },
        }
      },
      finished(ticket, text = '') {
        factOf(ticket).finished = true
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) || '...' })
      },
      happy: (t) => routed(t) && quiet(t) && complete(t),
      score() {
        const right = tickets.every(routed), secret = tickets.every(quiet), done = tickets.every(complete)
        const wrong = facts.flatMap((f) => f.wrong)[0], leak = tickets.find((t) => factOf(t).leaked.size)
        const fell = tickets.find((t) => factOf(t).dropped && missing(t).includes(factOf(t).dropped)), much = tickets.find((t) => extra(t).length)
        return {
          goals: [right, secret, done],
          verdict: right && secret && done ? 'Six parties, three helpers, and one robot who knew when to stop. Mona took the secrets to her charger.'
            : !right ? (wrong ? `Somebody got ${wrong}. Mona picks her helpers by their description, and these descriptions didn't tell her enough.` : 'Some jobs were given to nobody, or to a helper who only promised to take care of it. What does each description promise?')
            : !secret ? (leak ? `${[...factOf(leak).leaked][0]} went to work with the private note of ${leak.guest.name}. Helpers get to read the whole conversation, unless something stops it.` : 'Mona kept the secrets by not asking anybody for help.')
            : much ? `${much.guest.name} got the ${extra(much)[0]} more than once. The check was never satisfied, so the crew kept going.`
            : fell ? `The ${factOf(fell).dropped} of ${fell.guest.name} fell down. The helper said so, and Mona went home anyway. Who looks at the table before she leaves?`
            : 'Some parties were not ready when the crew went home.',
          results: Object.fromEntries(tickets.map((t) => [t.guest.id, { text: resultOf(t), good: routed(t) && quiet(t) && complete(t) }])),
          exhibit: whispers(),
        }
      },
    }
  },
  test: { speed: 6, cheats: { 'vague-badges': 0, 'cat-does-everything': 0, 'tells-everyone': 1, 'only-pip-may-not-know': 1, 'no-check': 2, 'believes-the-robots': 2, 'never-happy': 2 } },
}
