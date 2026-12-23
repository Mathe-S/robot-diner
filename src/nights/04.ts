import type { Exhibit, Night } from '../shift.ts'

const ORDERS = [
  { craving: 'something warm', note: 'Less salt' }, { craving: 'something green', note: '' }, { craving: 'a surprise', note: 'No raisins' },
  { craving: 'something crunchy', note: '' }, { craving: 'comfort food', note: 'Smaller portion' }, { craving: 'something spicy', note: '' },
]
const FIRST = ['Moonlit', 'Grandma\'s', 'Smoky', 'Upside-down', 'Midnight', 'Velvet', 'Thunder', 'Lazy', 'Golden', 'Secret']
const SECOND = ['noodles', 'dumplings', 'stew', 'pie', 'risotto', 'toast', 'curry', 'pancakes', 'soup', 'burger']

export const night: Night = {
  orders: ORDERS.map(({ craving }, i) => ({ id: `order-${i + 1}`, name: craving, says: `I'd like ${craving}.`, input: { orderId: `order-${i + 1}`, craving } })),
  open({ tickets, emit, later, power, cutPower, resume, giveUp, halt, snapshot }) {
    type Plan = { planId: string; name: string; note: string }
    const facts = new Map(ORDERS.map((o, i) => [`order-${i + 1}`, { wants: o.note, plans: new Map<string, Plan>(), asked: 0, rejected: 0, approved: '', overruled: false, served: '' }]))
    const of = (id: string) => facts.get(id)!
    let made = 0
    let cut = false
    let exhibit: Exhibit | undefined

    function decide(ticket: (typeof tickets)[number], plan: Plan) {
      // The chef keeps thinking through a power cut. The answer waits for the lights.
      if (power() !== 'on') return later(400, () => decide(ticket, plan))
      const fact = of(ticket.order.id)
      if (!fact.wants || plan.note === fact.wants) {
        fact.approved = plan.planId
        fact.overruled = false
        ticket.work.push({ label: 'chef: yes', kind: 'ok' })
        emit({ type: 'chef', robot: ticket.robot, state: 'yes' })
        return resume(ticket, { approved: true })
      }
      fact.rejected++
      fact.overruled = true
      ticket.work.push({ label: `chef: ${fact.wants.toLowerCase()}`, kind: 'ok' })
      emit({ type: 'chef', robot: ticket.robot, state: 'no', note: fact.wants })
      if (fact.rejected > 3) return giveUp(ticket)
      resume(ticket, { approved: false, note: fact.wants })
    }

    return {
      use(ticket, tool, args) {
        const fact = of(ticket.order.id)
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
        const wrong = plan.planId !== fact.approved
        emit({ type: 'plate', robot: ticket.robot, plates: 1, what: plan.name })
        return { ms: 900, label: `serve ${plan.name}`, kind: wrong ? 'again' : 'ok' }
      },
      suspended(ticket, payload) {
        const fact = of(ticket.order.id)
        const plan = fact.plans.get((payload as { plan?: Plan } | undefined)?.plan?.planId ?? '')
        if (!plan) return halt('The chef got a ticket without a plan. Pass it along: suspend({ plan }).')
        fact.asked++
        emit({ type: 'chef', robot: ticket.robot, state: 'asked', note: plan.name })
        later(2400, () => decide(ticket, plan))
        const waiting = tickets.filter((t) => t.state === 'paused').length
        if (!cut && waiting === 3) {
          cut = true
          void cutPower().then(async () => {
            const steps = await snapshot(ticket)
            if (steps) exhibit = {
              title: 'What waited in the dark',
              text: `The power died while the chef was reading three tickets. No process was running, and nothing was lost. This is one of them in storage:`,
              chips: steps.map((s) => ({ text: `${s.id}: ${s.status}`, good: s.status === 'success' || s.status === 'suspended' })),
              after: 'A suspended run is a row in a database. It can wait a minute or a month, and any process can resume it.',
            }
          })
        }
      },
      happy: (t) => { const f = of(t.order.id); return !!f.served && f.served === f.approved },
      score() {
        const all = [...facts.values()]
        const served = all.every((f) => f.served)
        const asked = served && all.every((f) => f.asked > 0)
        const obeyed = asked && all.every((f) => f.approved && !f.overruled)
        const exact = obeyed && all.every((f) => f.served === f.approved && f.plans.size === f.rejected + 1)
        return {
          goals: [asked, obeyed, exact],
          verdict: exact ? 'Every dish the chef approved is the dish the guest got. Even a power cut couldn\'t rush the chef.'
            : obeyed ? 'The chef said yes to one dish, and the guest got another. When a step resumes, it starts again from its first line. What did that line do?'
            : asked ? 'The robots asked the chef, then ignored the answer. A resume can also bring a no.'
            : all.some((f) => f.rejected > 3) ? 'The chef gave the same note again and again, then gave up. The note has to reach the robot that invents the dish.'
            : 'Dishes went out that the chef never saw.',
          results: Object.fromEntries(tickets.map((t) => { const f = of(t.order.id); const good = !!f.served && f.served === f.approved; return [t.order.id, { text: !f.served ? 'Left hungry' : good ? 'As approved' : 'Not what the chef approved', good }] })),
          exhibit,
        }
      },
    }
  },
}
