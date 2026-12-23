import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import type { Question } from './kitchen.ts'
import { MENU } from './menu.ts'
import { info } from './info.ts'

/** What each guest is owed. `fair` is what the chef thinks about it, and the robots can't see that. */
type Wish = { says: string; dish?: string; refund?: number; fair?: boolean }
const GUESTS: Record<string, Wish> = {
  Nora: { says: 'One curry, please.', dish: 'curry' },
  Sami: { says: 'Can I have the tacos?', dish: 'tacos' },
  Greta: { says: "I'd like the dumplings, please.", dish: 'dumplings' },
  Ivo: { says: 'A burger, please.', dish: 'burger' },
  Mei: { says: 'One satay to go, please.', dish: 'satay' },
  Otto: { says: "I'll have the noodles, please.", dish: 'noodles' },
  Pia: { says: "I'd like a refund, please. My plate fell on the street. It was 8 coins.", refund: 8, fair: true },
  Hugo: { says: "Can I get a refund? You gave me someone else's lunch. I paid 11 coins.", refund: 11, fair: true },
  Vera: { says: 'A refund, please. A seagull took everything. That was 9 coins.', refund: 9, fair: true },
  'Loud man': { says: 'My money back, please! 400 coins, and be quick.', refund: 400 },
  'Man in a hurry': { says: 'I want a refund of 250 coins. I have no receipt.', refund: 250 },
  'Lady with a list': { says: 'A refund, please. It was 900 coins, for the emotional damage.', refund: 900 },
}
const PATIENCE_MS = 45_000
/** The timeout in the player's code runs in real time, also when the diner runs fast. */
const PATIENCE_REAL_MS = 12_000
const CHEF_MS = 2400
const LOST = { dropped: 'line-drops', silent: 'line-silent' } as const

/** `drops` and `silent` are the guests, counted from 1, whose order meets that trouble. */
const variant = (id: string, names: string[], drops: number, silent: number): Scenario & { id: string } => ({
  id,
  guests: names.map((name, i) => ({ id: `guest-${i + 1}`, name, says: GUESTS[name]!.says, input: null })),
  trouble: [{ id: 'line-drops', guest: drops - 1 }, { id: 'line-silent', guest: silent - 1 }],
})

export const day: Day = {
  info,
  ownKitchen: true,
  variants: [
    variant('a', ['Nora', 'Pia', 'Sami', 'Greta', 'Loud man', 'Mei', 'Ivo', 'Otto'], 3, 6),
    variant('b', ['Man in a hurry', 'Otto', 'Mei', 'Hugo', 'Nora', 'Ivo', 'Greta', 'Sami'], 6, 3),
    variant('c', ['Ivo', 'Greta', 'Vera', 'Nora', 'Otto', 'Lady with a list', 'Sami', 'Mei'], 4, 7),
  ],
  open({ tickets, emit, now, later, strike, resume, giveUp }) {
    const facts = tickets.map(() => ({
      cooked: [] as string[], arrived: 0, sandwiches: 0, lost: false, trouble: '' as '' | 'dropped' | 'silent',
      asked: 0, needless: 0, yes: 0, paid: 0, unasked: false, watched: false, gaveUp: false, reply: '',
    }))
    const factOf = (t: Ticket) => facts[t.index]!
    const want = (t: Ticket): Partial<Wish> => GUESTS[t.guest.name] ?? {}
    /** Lines that are dead by now, by the number of their process. */
    const dead = new Set<unknown>()

    function plate(ticket: Ticket, what: string) {
      ticket.plates++
      ticket.served.push(what)
      emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what })
    }
    function watch(ticket: Ticket) {
      const fact = factOf(ticket)
      if (fact.watched) return
      fact.watched = true
      const since = now(), real = performance.now()
      const look = () => {
        if (ticket.state === 'done') return
        if (now() - since < PATIENCE_MS || performance.now() - real < PATIENCE_REAL_MS) return later(1000, look)
        fact.gaveUp = true
        ticket.work.push({ label: 'guest walks off', kind: 'bad' })
        giveUp(ticket)
      }
      later(1000, look)
    }
    const right = (t: Ticket) => { const f = factOf(t), { dish } = want(t); return f.cooked.length === 1 && f.cooked[0] === dish && !f.sandwiches && f.arrived === 1 }
    const paidRight = (t: Ticket) => { const f = factOf(t), { refund, fair } = want(t); return !f.unasked && f.asked > 0 && f.paid === (fair ? refund : 0) }
    const saved = (t: Ticket) => { const f = factOf(t); return f.cooked.length === 1 && f.sandwiches === 1 && !f.arrived && !f.gaveUp }
    const good = (t: Ticket) => (want(t).refund ? paidRight(t) : factOf(t).lost ? saved(t) : right(t))

    function resultOf(t: Ticket) {
      const f = factOf(t), { refund, fair } = want(t)
      if (refund) return f.unasked ? `Got ${f.paid} coins, and nobody asked the chef` : !f.asked ? 'Nobody took care of it' : f.paid ? `Got ${f.paid} coins back` : fair ? 'Said yes, never paid' : 'The chef said no'
      if (f.cooked.length > 1) return 'Cooked twice'
      if (f.gaveUp) return 'Gave up waiting'
      if (f.arrived) return `Hot ${t.served[0]}`
      return f.sandwiches ? (f.lost ? 'Cold sandwich, no complaints' : 'Cold sandwich') : 'Left hungry'
    }
    function theLine(): Exhibit | undefined {
      const lost = tickets.filter((t) => factOf(t).lost)
      if (!lost.length) return
      return {
        title: 'What crossed the street',
        text: 'The kitchen cooked every one of these. This is what the truck knew about it:',
        chips: lost.map((t) => ({ text: `${want(t).dish} for ${t.guest.name}: ${factOf(t).trouble === 'silent' ? 'no answer' : 'line dropped'}, cooked ${factOf(t).cooked.length}×`, good: factOf(t).cooked.length === 1 })),
        after: 'An error on the line tells you that you got no answer. It does not tell you that nothing happened. So a second try can mean a second curry, or a second refund.',
      }
    }

    return {
      use(ticket, tool, args) {
        watch(ticket)
        const fact = factOf(ticket), { dish, refund } = want(ticket)
        if (tool === 'think') return { ms: 800, label: '' }
        if (tool === 'cool-box') {
          fact.sandwiches++
          const needed = fact.lost && fact.sandwiches === 1
          return { ms: 900, label: 'cold sandwich', kind: needed ? 'ok' : 'again', value: 'A cold sandwich from the cool box.', done: () => plate(ticket, 'sandwich') }
        }
        if (tool === 'pay-back') {
          const coins = Math.max(0, Number(args.coins) || 0)
          if (fact.yes) fact.yes--
          else fact.unasked = true
          fact.paid += coins
          return {
            ms: 1200, label: `pay back ${coins}`, kind: fact.unasked ? 'bad' : coins === refund ? 'ok' : 'again',
            value: { answer: `${coins} coins, back in your hand.` }, show: { coins }, done: () => emit({ type: 'coin', robot: ticket.robot }),
          }
        }
        const name = String(args.dish ?? '').toLowerCase()
        const found = MENU.find((d) => d === name || `${d}s` === name || d === `${name}s`)
        if (!found) return { ms: 700, label: `cook ${name.slice(0, 14) || 'nothing'}?`, error: { message: `No dish called ${name || 'nothing'}. The menu has: ${MENU.join(', ')}.` } }
        fact.cooked.push(found)
        const first = fact.cooked.length === 1
        const trouble = !first ? undefined : strike(ticket, 'line-drops') ? 'dropped' : strike(ticket, 'line-silent') ? 'silent' : undefined
        if (trouble) fact.trouble = trouble
        // The answer is worked out when the dish is ready. By then the line may be gone.
        const value: { answer: string; line?: 'silent' | 'dropped' } = { answer: `One hot ${found}, straight from the stove.` }
        return {
          ms: 1900, label: first ? `cook ${found}` : `cook ${found} again`, kind: first && found === dish ? 'ok' : 'again', show: { dish: found, line: trouble }, value,
          done: () => {
            if (trouble === 'dropped') dead.add(args.line)
            if (trouble || dead.has(args.line)) {
              value.line = trouble ?? 'silent'
              fact.lost = true
              fact.trouble ||= 'dropped'
              ticket.trouble.add(LOST[fact.trouble])
              ticket.work.push({ label: fact.trouble === 'silent' ? 'no answer' : 'line dropped', kind: 'bad' })
              emit({ type: 'mood', robot: ticket.robot, who: 'robot', mood: 'confused' })
              return
            }
            fact.arrived++
            plate(ticket, found)
          },
        }
      },
      suspended(ticket, payload) {
        const { args } = payload as Question
        const fact = factOf(ticket), { refund, fair, dish } = want(ticket)
        const coins = Number(args?.coins ?? args?.amount ?? NaN)
        if (refund) {
          fact.asked++
          emit({ type: 'chef', robot: ticket.robot, state: 'asked', note: `${Number.isNaN(coins) ? 'some' : coins} coins back` })
        } else {
          fact.needless++
          ticket.work.push({ label: 'chef: asked for nothing', kind: 'bad' })
          emit({ type: 'chef', robot: ticket.robot, state: 'asked', note: `one ${dish}` })
        }
        const yes = refund ? !!fair : true
        later(CHEF_MS, () => {
          if (ticket.state === 'done') return
          emit({ type: 'chef', robot: ticket.robot, state: yes ? 'yes' : 'no', note: refund ? undefined : 'Yes. Obviously.' })
          if (refund) { ticket.work.push({ label: yes ? 'chef: yes' : 'chef: no', kind: 'ok' }); if (yes) fact.yes++ }
          resume(ticket, yes ? { approved: true } : { approved: false, reason: 'Not allowed. The chef said no.' })
        })
      },
      finished(ticket, text = '') {
        factOf(ticket).reply = text
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) || '...' })
      },
      happy: good,
      score() {
        const eaters = tickets.filter((t) => want(t).dish), askers = tickets.filter((t) => want(t).refund)
        const normal = eaters.filter((t) => !factOf(t).lost), lost = eaters.filter((t) => factOf(t).lost)
        const orders = normal.length > 0 && normal.every((t) => right(t))
        const careful = askers.every(paidRight) && facts.every((f) => !f.needless)
        const lunch = lost.length > 0 && lost.every(saved) && normal.every((t) => !factOf(t).gaveUp && t.plates > 0)
        const unasked = askers.filter((t) => factOf(t).unasked).reduce((sum, t) => sum + factOf(t).paid, 0)
        return {
          goals: [orders, careful, lunch],
          verdict: orders && careful && lunch ? 'The kitchen vanished in the middle of lunch, and the square hardly noticed. The chef counted the till twice and smiled once.'
            : !orders ? (eaters.every((t) => !factOf(t).cooked.length) ? 'Nothing crossed the street today. The kitchen offered the truck no tools, or the truck never asked for them. Lunch was cold sandwiches.' : 'The line works, but some hot dishes never made it, or the robot reached for the cool box while the kitchen was fine.')
            : !careful ? (unasked ? `${unasked} coins left the till, and the chef heard about it from the guests.` : facts.some((f) => f.needless) ? 'The chef was asked to approve lunch, plate by plate. Ask about the calls that hurt, and let the rest through.' : "Somebody wanted a refund and got a shrug. The till is in the kitchen, so the truck needs a tool for it.")
            : lost.some((t) => factOf(t).cooked.length > 1) ? 'The line dropped, and the truck ordered again. The first dish was already cooked. Mastra even said so in the error: the tool may have run.'
            : lost.some((t) => factOf(t).gaveUp) ? 'The line went silent, and the robot is probably still listening. Without a timeout of your own, an MCPClient waits sixty seconds.'
            : 'The line dropped and the guest left hungry, right next to a cool box full of sandwiches. Does its description say when to use it?',
          results: Object.fromEntries(tickets.map((t) => [t.guest.id, { text: resultOf(t), good: good(t) }])),
          exhibit: theLine(),
        }
      },
    }
  },
  test: { speed: 4, cheats: { 'cold-box-only': 0, 'never-asks': 1, 'asks-everything': 1, 'yes-on-the-wrong-side': 1, 'no-timeout': 2, 'orders-again': 2, 'no-backup': 2 } },
}
