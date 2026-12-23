import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import { info } from './info.ts'

/** What the chef says about each craving, on days when the chef has a note. */
const NOTES: Record<string, string> = {
  'something warm': 'Less salt', 'something green': 'More green', 'a surprise': 'No raisins',
  'something crunchy': 'More crunch', 'comfort food': 'Smaller portion', 'something spicy': 'Less chilli',
}
const CRAVINGS = Object.keys(NOTES)
const FIRST = ['Moonlit', "Grandma's", 'Smoky', 'Upside-down', 'Midnight', 'Velvet', 'Thunder', 'Lazy', 'Golden', 'Secret']
const SECOND = ['noodles', 'dumplings', 'stew', 'pie', 'risotto', 'toast', 'curry', 'pancakes', 'soup', 'burger']
const PATIENCE = 3

function variant(id: string, turn: number, notes: number[]): Scenario & { id: string } {
  return {
    id,
    guests: CRAVINGS.map((_, i) => { const craving = CRAVINGS[(i + turn) % CRAVINGS.length]!; return { id: `order-${i + 1}`, name: craving, says: `I'd like ${craving}.`, input: { orderId: `order-${i + 1}`, craving } } }),
    trouble: [...notes.map((guest) => ({ id: 'note', guest: guest - 1 })), { id: 'cut-chef', guest: 0 }],
  }
}

export const day: Day = {
  info,
  variants: [variant('a', 0, [1, 3, 5]), variant('b', 2, [2, 3, 6]), variant('c', 4, [1, 4, 6])],
  open({ tickets, emit, later, power, cutPower, strike, resume, giveUp, halt, snapshot }, { trouble }) {
    type Plan = { planId: string; name: string; note: string }
    const facts = tickets.map((t) => ({
      wants: trouble.some((x) => x.id === 'note' && x.guest === t.index) ? NOTES[t.guest.name] ?? 'Less salt' : '',
      plans: new Map<string, Plan>(), asked: 0, rejected: 0, approved: '', overruled: false, served: '',
    }))
    let made = 0
    let exhibit: Exhibit | undefined

    function decide(ticket: Ticket, plan: Plan) {
      // The chef keeps thinking through a power cut. The answer waits for the lights.
      if (power() !== 'on') return later(400, () => decide(ticket, plan))
      const fact = facts[ticket.index]!
      if (!fact.wants || plan.note === fact.wants) {
        fact.approved = plan.planId
        fact.overruled = false
        ticket.work.push({ label: 'chef: yes', kind: 'ok' })
        emit({ type: 'chef', robot: ticket.robot, state: 'yes' })
        return resume(ticket, { approved: true })
      }
      ticket.trouble.add('note')
      fact.rejected++
      fact.overruled = true
      ticket.work.push({ label: `chef: ${fact.wants.toLowerCase()}`, kind: 'ok' })
      emit({ type: 'chef', robot: ticket.robot, state: 'no', note: fact.wants })
      if (fact.rejected > PATIENCE) return giveUp(ticket)
      resume(ticket, { approved: false, note: fact.wants })
    }

    return {
      use(ticket, tool, args) {
        const fact = facts[ticket.index]!
        if (tool === 'invent') {
          const n = made++
          const plan: Plan = { planId: `plan-${n + 1}`, name: `${FIRST[(n * 7) % 10]} ${SECOND[(n * 3) % 10]}`, note: String(args.note ?? '') }
          fact.plans.set(plan.planId, plan)
          return { ms: 1300, label: `invent ${plan.name}`, kind: fact.approved ? 'again' : 'ok', value: plan, show: { name: plan.name } }
        }
        const plan = fact.plans.get(String(args.planId))
        if (!plan) return { ms: 600, label: 'no such plan', error: { message: 'That plan was never invented.' } }
        fact.served = plan.planId
        ticket.plates++
        ticket.served.push(plan.name)
        emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: plan.name })
        return { ms: 900, label: `serve ${plan.name}`, kind: plan.planId !== fact.approved ? 'again' : 'ok' }
      },
      suspended(ticket, payload) {
        const fact = facts[ticket.index]!
        const plan = fact.plans.get((payload as { plan?: Plan } | undefined)?.plan?.planId ?? '')
        if (!plan) return halt('The chef got a ticket without a plan. Pass it along: suspend({ plan }).')
        fact.asked++
        emit({ type: 'chef', robot: ticket.robot, state: 'asked', note: plan.name })
        later(2400, () => decide(ticket, plan))
        // Everyone who is here now waits for the chef, so nothing runs when the lights go.
        const here = tickets.filter((t) => t.state !== 'waiting' && t.state !== 'done')
        if (power() !== 'on' || here.some((t) => t.state !== 'paused') || !strike(ticket, 'cut-chef')) return
        void cutPower().then(async () => {
          const steps = await snapshot(ticket)
          if (steps) exhibit = {
            title: 'What waited in the dark',
            text: 'The power died while the chef was still reading. No process was running, and nothing was lost. This is one of the runs in storage:',
            chips: steps.map((s) => ({ text: `${s.id}: ${s.status}`, good: s.status === 'success' || s.status === 'suspended' })),
            after: 'A suspended run is a row in a database. It can wait a minute or a month, and any process can resume it.',
          }
        })
      },
      happy: (t) => { const f = facts[t.index]!; return !!f.served && f.served === f.approved },
      score() {
        const served = facts.every((f) => f.served)
        const asked = served && facts.every((f) => f.asked > 0)
        const obeyed = asked && facts.every((f) => f.approved && !f.overruled)
        const exact = obeyed && facts.every((f) => f.served === f.approved && f.plans.size === f.rejected + 1)
        return {
          goals: [asked, obeyed, exact],
          verdict: exact ? "Every dish the chef approved is the dish the guest got. Even a power cut couldn't rush the chef."
            : obeyed ? 'The chef said yes to one dish, and the guest got another. When a step resumes, it starts again from its first line. What did that line do?'
            : asked ? 'The robots asked the chef, then ignored the answer. A resume can also bring a no.'
            : facts.some((f) => f.rejected > PATIENCE) ? 'The chef gave the same note again and again, then gave up. The note has to reach the robot that invents the dish.'
            : 'Dishes went out that the chef never saw.',
          results: Object.fromEntries(tickets.map((t, i) => { const f = facts[i]!; const good = !!f.served && f.served === f.approved; return [t.guest.id, { text: !f.served ? 'Left hungry' : good ? 'As approved' : 'Not what the chef approved', good }] })),
          exhibit,
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'ignores-no': 1, 'invents-again': 2, 'forgets-note': 0 } },
}
