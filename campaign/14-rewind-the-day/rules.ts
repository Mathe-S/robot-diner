import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { info } from './info.ts'
import type { After, Visit } from './kitchen.ts'

const WISHES = ['no onions', 'extra cheese', 'cut in four', 'with a candle', 'well done', 'easy on the pepper']
const DISHES = ['pie', 'quiche', 'lasagna', 'moussaka', 'pizza', 'gratin']
const MS: Record<string, number> = { 'open-file': 900, 'take-order': 1100, chop: 1100, season: 900, bake: 1500, deliver: 900 }
/** Steps before the salt. Nothing was wrong with them. */
const EARLY = ['take-order', 'chop']

/** `spoiled` counts from 1. The sacks have other numbers on every variant. */
function variant(id: string, [bad, good, fresh]: [string, string, string], turn: number, spoiled: number[]): Scenario & { id: string } {
  return {
    id, trouble: [],
    guests: Array.from({ length: 9 }, (_, i) => {
      const orderId = `order-${i + 1}`, dish = DISHES[(i + turn) % DISHES.length]!
      const input: Visit = { file: { runId: `yesterday-${orderId}`, recalled: bad, fresh }, dish, sack: spoiled.includes(i + 1) ? bad : good, wish: WISHES[(i * 5 + turn) % WISHES.length]! }
      return { id: orderId, name: dish, says: spoiled.includes(i + 1) ? 'My dinner tasted like cake.' : 'It was lovely. Is something wrong?', input }
    }),
  }
}

export const day: Day = {
  info,
  ownKitchen: true,
  // The same dish is spoiled in one order and fine in another, so only the
  // stored run can tell them apart.
  variants: [
    variant('a', ['sack 7', 'sack 4', 'sack 9'], 0, [1, 4, 6, 8]),
    variant('b', ['sack 2', 'sack 5', 'sack 6'], 2, [2, 3, 7, 9]),
    variant('c', ['sack 8', 'sack 3', 'sack 1'], 4, [1, 2, 5, 9]),
  ],
  open({ tickets, emit }) {
    const facts = tickets.map((t) => {
      const visit = t.guest.input as Visit
      return { visit, spoiled: visit.sack === visit.file.recalled, today: [] as string[], salt: visit.sack, wish: visit.wish as string, sent: { salt: visit.sack, wish: visit.wish as string }, deliveries: 0, after: null as After | null }
    })
    type Fact = (typeof facts)[number]
    const fixed = (f: Fact) => f.deliveries > 0 && f.sent.salt === f.visit.file.fresh && f.sent.wish === f.visit.wish
    const early = (f: Fact) => f.today.filter((tool) => EARLY.includes(tool))
    const again = (f: Fact) => new Set(f.today).size < f.today.length
    const good = (f: Fact) => (f.spoiled ? fixed(f) && !early(f).length && !again(f) : !f.today.length)

    function resultOf(f: Fact) {
      if (!f.spoiled) return f.today.length ? 'Cooked again for nothing' : 'Left alone'
      if (!f.deliveries) return 'Still spoiled'
      if (f.sent.salt !== f.visit.file.fresh) return 'Sweet again'
      if (f.sent.wish !== f.visit.wish) return `Forgot: ${f.visit.wish}`
      return f.today.includes('take-order') ? 'Repaired, but paid twice' : good(f) ? 'Repaired' : 'Repaired, with extra work'
    }
    function exhibit(): Exhibit | undefined {
      const f = facts.find((x) => x.spoiled && x.after && !fixed(x)) ?? facts.find((x) => x.after && !good(x)) ?? facts.find((x) => x.spoiled && x.after)
      if (!f) return
      const { sack, wish } = (f.after!.state ?? {}) as { sack?: string; wish?: string }
      return {
        title: 'One run, two days',
        text: `This is the stored run of a ${f.visit.dish} after your robots looked at it. Yesterday it used ${f.visit.sack}, and the guest had wished: ${f.visit.wish}.`,
        chips: [
          ...f.after!.steps.map((s) => ({ text: `${s.id}: ${s.today ? 'today' : 'yesterday'}`, good: s.today === (f.spoiled && !EARLY.includes(s.id)) })),
          { text: `state, sack: ${sack || 'nothing'}`, good: f.spoiled ? sack === f.visit.file.fresh : sack === f.visit.sack },
          { text: `state, wish: ${wish || 'nothing'}`, good: wish === f.visit.wish },
        ],
        after: 'timeTravel() keeps the results of the steps before the one you name, and runs that step and everything after it.',
      }
    }

    return {
      use(ticket, tool, args) {
        const f = facts[ticket.index]!, ms = MS[tool] ?? 900
        if (tool === 'open-file') return { ms, label: '', show: { spoiled: f.spoiled } }
        const repeated = !f.spoiled || EARLY.includes(tool) || f.today.includes(tool)
        f.today.push(tool)
        const kind = repeated ? 'again' as const : 'ok' as const
        if (tool === 'take-order') return { ms, label: 'charge the guest', kind, value: { wish: f.visit.wish } }
        if (tool === 'season') { f.salt = String(args.sack || 'no salt'); return { ms, label: `season from ${f.salt}`, kind: f.salt === f.visit.file.recalled ? 'bad' : kind, show: { sack: f.salt } } }
        if (tool === 'bake') { f.wish = String(args.wish ?? ''); return { ms, label: `bake, ${f.wish || 'no wish'}`, kind: f.wish === f.visit.wish ? kind : 'bad' } }
        if (tool === 'deliver') {
          f.deliveries++
          f.sent = { salt: f.salt, wish: f.wish }
          ticket.plates++
          ticket.served.push(ticket.guest.name)
          emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: ticket.guest.name })
        }
        return { ms, label: tool, kind }
      },
      finished(ticket, text = '', data) {
        const f = facts[ticket.index]!
        f.after = (data as After | undefined) ?? null
        if (!f.today.length) ticket.work.push({ label: 'nothing done', kind: f.spoiled ? 'bad' : 'ok' })
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text })
        if (f.today.includes('take-order')) emit({ type: 'say', robot: ticket.robot, who: 'guest', text: 'I paid yesterday!' })
      },
      happy: (t) => good(facts[t.index]!),
      score() {
        const spoiled = facts.filter((f) => f.spoiled), others = facts.filter((f) => !f.spoiled)
        const repaired = spoiled.every(fixed)
        const lean = spoiled.every((f) => !early(f).length && !again(f)) && (!spoiled.length || spoiled.some((f) => f.today.length))
        const calm = others.every((f) => f.after && !f.today.length)
        const sweet = spoiled.filter((f) => f.deliveries && f.sent.salt !== f.visit.file.fresh).length
        const late = spoiled.some((f) => f.deliveries && !f.today.includes('season'))
        const lost = spoiled.filter((f) => f.deliveries && f.sent.wish !== f.visit.wish).length
        return {
          goals: [repaired, lean, calm],
          verdict: repaired && lean && calm ? tickets.length === 1 ? (spoiled.length ? 'Repaired from the third step on, with the wish and without a second bill.' : 'Nothing was wrong with it, and nothing was done to it.') : 'Four dinners repaired from the third step on. Nobody paid twice, and five guests never noticed a thing.'
            : !repaired ? (late ? 'You went back to a step after the salt. The sugar was already in there, and baking it again does not take it out.'
              : sweet ? 'You went back in time and used the same sack again. The run remembers which sack was open. That is in its state, and timeTravel() puts the old state back.'
              : lost ? 'The salt is right, and the guests wonder why nobody remembers their wish. initialState replaces the whole state, also the part you did not think of.'
              : 'Some spoiled dinners were never repaired.')
            : !lean ? 'The spoiled dinners are fine now. But look at the first steps: the guests were charged again and everything was chopped again. That work was good. Which step was the first bad one?'
            : `The repair works. But good dinners were cooked again too: ${others.filter((f) => f.today.length).length}. The stored run knows which sack it used.`,
          results: Object.fromEntries(tickets.map((t) => { const f = facts[t.index]!; return [t.guest.id, { text: resultOf(f), good: good(f) }] })),
          exhibit: exhibit(),
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'same-sack': 0, 'forgets-the-wish': 0, 'too-late': 0, 'from-the-start': 1, everyone: 2 } },
}
