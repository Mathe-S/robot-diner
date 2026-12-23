import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import type { Order } from './equipment.ts'
import { info } from './info.ts'
import type { Found } from './kitchen.ts'

/** The right heat for each dish in Celsius, and the minutes on the card. */
const DISHES: Record<string, [heat: number, minutes: number]> = {
  waffles: [180, 4], toastie: [160, 5], pizza: [250, 7], 'slow eggs': [95, 12], pancakes: [175, 3], 'hash browns': [190, 6], fritters: [185, 4],
}
const NEAR = 6
const MS: Record<string, number> = { 'read-card': 1000, fry: 1900, ring: 900 }
const RESULTS = { right: 'Just right', burnt: 'Black', raw: 'Raw' }

/** `burnt` lists the orders whose card comes from the second box, counted from 1. */
function variant(id: string, line: string, dishes: string[], burnt: number[]): Scenario & { id: string } {
  return {
    id,
    guests: dishes.map((dish, i) => {
      const orderId = `order-${i + 1}`
      const input: Order = { orderId, dish, phone: `06 ${line} ${4021 + i * 137}`, payment: { cardNumber: `4000 0000 ${line} ${7310 + i * 211}`, token: `tok_${line}_${i + 1}` } }
      return { id: orderId, name: dish, input }
    }),
    trouble: burnt.map((n) => ({ id: 'burnt', guest: n - 1 })),
  }
}

/** "heat 356, minutes 4, mark °F" */
function short(value: unknown): string {
  if (!value || typeof value !== 'object') return value === undefined || value === null ? 'nothing' : String(value)
  const text = Object.entries(value).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k} ${v}`).join(', ')
  return text.length > 70 ? `${text.slice(0, 67)}...` : text
}

export const day: Day = {
  info,
  ownKitchen: true,
  // Each variant has the same dish from both boxes, slow eggs from the second
  // one, and a pizza that really needs 250 degrees. So neither the name of the
  // dish nor the size of the number gives the culprit away.
  variants: [
    variant('a', '2207', ['toastie', 'waffles', 'pizza', 'slow eggs', 'waffles', 'fritters', 'pancakes', 'hash browns'], [2, 4, 7]),
    variant('b', '3518', ['slow eggs', 'pancakes', 'hash browns', 'pizza', 'toastie', 'pancakes', 'waffles', 'slow eggs'], [1, 3, 6]),
    variant('c', '4946', ['fritters', 'pizza', 'toastie', 'hash browns', 'slow eggs', 'waffles', 'toastie', 'pancakes'], [3, 5, 8]),
  ],
  open({ tickets, emit }, { trouble }) {
    const facts = tickets.map((t) => ({ second: trouble.some((x) => x.id === 'burnt' && x.guest === t.index), fried: '' as '' | keyof typeof RESULTS, rung: false, trace: null as Found, useful: false, leaks: [] as string[] }))
    const factOf = (t: Ticket) => facts[t.index]!
    const good = (t: Ticket) => { const f = factOf(t); return f.fried === 'right' && f.rung && f.useful && !f.leaks.length }

    function resultOf(t: Ticket) {
      const f = factOf(t)
      if (f.fried !== 'right') return f.fried ? RESULTS[f.fried] : 'Never cooked'
      return !f.rung ? 'Nobody rang' : !f.useful ? 'Just right, but no trace' : f.leaks.length ? 'Just right, but not private' : RESULTS.right
    }
    function compare(): Exhibit | undefined {
      const bad = tickets.find((t) => factOf(t).fried && factOf(t).fried !== 'right')
      if (!bad) return
      const { trace, useful } = factOf(bad)
      if (!trace || !useful) return {
        title: 'The evidence board',
        text: `The ${bad.guest.name} came out ${RESULTS[factOf(bad).fried as 'burnt'].toLowerCase()}. The office searched its storage for ${bad.guest.id} and found ${trace ? 'a trace with nothing in it' : 'no trace'}. So everybody is still pointing at Bolt.`,
        chips: [],
      }
      const fine = tickets.find((t) => factOf(t).fried === 'right' && factOf(t).useful)
      const lines = (t: Ticket, right: boolean) => factOf(t).trace!.steps.slice(0, 2).map((s) => ({ text: `${t.guest.name} (${t.guest.id}), ${s.name}: ${short(s.output)}`, good: right }))
      return {
        title: 'Two of your traces, side by side',
        text: `This is what the first steps gave back, read from your own storage. First the ${bad.guest.name} that came out ${RESULTS[factOf(bad).fried as 'burnt'].toLowerCase()}${fine ? `, then the ${fine.guest.name} that came out right` : ''}:`,
        chips: [...lines(bad, false), ...(fine ? lines(fine, true) : [])],
        after: 'Look at the first place where they differ. Does the next step know about it?',
      }
    }
    function privacy(): Exhibit | undefined {
      const t = tickets.find((x) => factOf(x).leaks.length) ?? tickets.find((x) => factOf(x).trace)
      const input = t && (factOf(t).trace?.steps[0]?.input as Partial<Order> | undefined)
      if (!t || !input) return
      const { phone, payment } = input, leaks = factOf(t).leaks
      const seen = (name: string, value: unknown) => ({ text: `${name}: ${value === undefined ? 'not there' : String(value)}`, good: !leaks.includes(name) })
      const pay = typeof payment === 'object' ? [seen('cardNumber', payment.cardNumber), seen('token', payment.token)] : [{ text: `payment: ${payment}`, good: true }]
      return {
        title: 'What anyone in the office can read',
        text: `From your trace of ${t.guest.id}, the ${t.guest.name}:`,
        chips: [{ text: `dish: ${input.dish}`, good: true }, seen('phone', phone), ...pay],
        after: leaks.length ? 'Traces are copied, searched and often sent to other companies. Hide the field before it is stored.' : 'Enough to find the cause, and nothing that belongs to the guest.',
      }
    }

    return {
      use(ticket, tool, args) {
        const fact = factOf(ticket), [right, minutes] = DISHES[ticket.guest.name] ?? [180, 4]
        const ms = MS[tool] ?? 900
        if (tool === 'read-card') {
          if (fact.second) ticket.trouble.add('burnt')
          // Whoever wrote the second box rounded to the nearest five, like everybody.
          const card = fact.second ? { heat: Math.round((right * 9 / 5 + 32) / 5) * 5, minutes, mark: '°F' } : { heat: right, minutes, mark: '°C' }
          return { ms, label: 'read card', value: card }
        }
        if (tool === 'fry') {
          const off = Number(args.heat) - right
          const again = !!fact.fried
          fact.fried = again || off > NEAR ? 'burnt' : off >= -NEAR ? 'right' : 'raw'
          const state = fact.fried
          return {
            ms, label: state === 'right' ? 'fry' : `fry, ${state}`, kind: again ? 'again' : state === 'right' ? 'ok' : 'bad', show: { state },
            done: () => { if (state !== 'right') emit({ type: 'mood', robot: ticket.robot, who: 'robot', mood: 'sad' }) },
          }
        }
        fact.rung = args.phone === (ticket.guest.input as Order).phone
        if (fact.rung && fact.fried) {
          ticket.plates++
          ticket.served.push(ticket.guest.name)
          emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: ticket.guest.name })
        }
        return { ms, label: fact.rung ? 'ring' : 'wrong number', kind: fact.rung ? 'ok' : 'bad' }
      },
      finished(ticket, _text, data) {
        const fact = factOf(ticket), { phone, payment, dish } = ticket.guest.input as Order
        fact.trace = (data as Found | undefined) ?? null
        // A trace that hides everything is private, but it can't tell anybody what happened.
        fact.useful = !!fact.trace && fact.trace.steps.some((s) => JSON.stringify([s.input, s.output]).includes(dish))
        const text = fact.trace?.text ?? ''
        fact.leaks = Object.entries({ phone, ...payment }).filter(([, value]) => text.includes(value)).map(([name]) => name)
        ticket.work.push(fact.useful ? { label: 'trace found', kind: 'ok' } : { label: fact.trace ? 'empty trace' : 'no trace', kind: 'bad' })
        for (const name of fact.leaks) ticket.work.push({ label: `trace shows ${name}`, kind: 'bad' })
      },
      happy: good,
      score() {
        const traced = facts.every((f) => f.useful)
        const secret = facts.every((f) => f.trace && !f.leaks.length)
        const right = facts.every((f) => f.fried === 'right' && f.rung)
        const wrong = facts.filter((f) => f.fried !== 'right').length
        const leaks = [...new Set(facts.flatMap((f) => f.leaks))]
        return {
          goals: [traced, secret, right],
          verdict: traced && secret && right ? tickets.length === 1 ? 'A good dish, and a trace that says how it was made without saying who paid for it.' : 'It was the box. Bolt did exactly what the card said, eight times, and would like an apology.'
            : !traced ? `${wrong ? `${wrong} ${wrong === 1 ? 'dish is' : 'dishes are'} ruined, and nobody can say why. ` : ''}${facts.some((f) => f.trace) ? "Some traces are there but don't show what the robots did, or can't be found by order number." : 'The office searched its storage by orderId and found no traces. Is there an exporter, and does the label carry the orderId?'}`
            : !right ? `${wrong} ${wrong === 1 ? 'dish was' : 'dishes were'} ruined, and this time there is evidence. Compare a ruined order with a good one, step by step, and find the first difference.`
            : `The food is fine, but the traces show: ${leaks.join(', ')}. ${leaks.includes('token') ? 'Mastra hides token by itself, until you bring your own list. Yours replaces the built-in one.' : 'Mastra hides passwords and tokens by itself. It has never heard of the other fields in your orders.'}`,
          results: Object.fromEntries(tickets.map((t) => [t.guest.id, { text: resultOf(t), good: good(t) }])),
          exhibit: compare() ?? privacy(),
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'no-label': 0, 'hide-everything': 0, 'built-in-only': 1, 'own-list': 1, 'blame-bolt': 2, 'too-hot': 2 } },
}
