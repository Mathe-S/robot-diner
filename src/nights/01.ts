import type { Exhibit, Night } from '../shift.ts'

const DISHES = ['pancakes', 'eggs', 'toastie', 'dumplings', 'hash browns', 'waffles', 'omelette', 'fritters', 'burger']
const MS: Record<string, number> = { chop: 1300, fry: 2000, serve: 1700 }
/** Each cut waits for the nth use of a tool, so every night tests the same things. */
const CUTS = [{ tool: 'fry', use: 2 }, { tool: 'serve', use: 3 }, { tool: 'serve', use: 8 }]

export const night: Night = {
  orders: DISHES.map((dish, i) => ({ id: `order-${i + 1}`, name: dish, input: { orderId: `order-${i + 1}`, dish } })),
  open({ tickets, emit, power, cutPower, snapshot }) {
    const stamps = new Set<string>()
    const uses: Record<string, number> = {}
    let cuts = 0
    let exhibit: Exhibit | undefined
    return {
      use(ticket, tool, args) {
        uses[tool] = (uses[tool] ?? 0) + 1
        const stamp = args.stamp as string | undefined
        const returned = tool === 'serve' && stamp !== undefined && stamps.has(stamp)
        const repeat = tool !== 'serve' && ticket.work.some((w) => w.label === tool && !w.cut)
        if (tool === 'serve' && !returned) {
          // The plate is out before the robot hears back. That gap is the lesson.
          if (stamp !== undefined) stamps.add(stamp)
          ticket.plates++
          emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates })
        }
        const cut = CUTS[cuts]
        if (power() === 'on' && cut && cut.tool === tool && uses[tool]! >= cut.use && !returned) {
          cuts++
          void cutPower().then(async () => {
            if (tool !== 'serve' || exhibit) return
            const steps = await snapshot(ticket)
            if (steps) exhibit = {
              title: 'What Mastra remembered in the dark',
              text: `The ${ticket.order.name} had already gone out when the power died. This is the saved snapshot, read while the kitchen was dead:`,
              chips: steps.map((s) => ({ text: `${s.id}: ${s.status}`, good: s.status === 'success' })),
              after: 'Steps marked success never run again. A running step starts over from its first line.',
            }
          })
        }
        const again = repeat || (tool === 'serve' && !returned && ticket.plates > 1)
        return { ms: returned ? 700 : MS[tool] ?? 1000, label: returned ? 'plate handed back' : tool, kind: returned ? 'safe' : again ? 'again' : 'ok', show: { returned } }
      },
      happy: (t) => t.plates === 1 && !t.error,
      score() {
        const fed = tickets.every((t) => t.state === 'done' && !t.error && t.plates > 0)
        const calm = fed && tickets.every((t) => !t.work.some((w) => w.kind === 'again' && w.label !== 'serve'))
        const single = fed && tickets.every((t) => t.plates === 1)
        const unfed = tickets.filter((t) => !t.plates).length
        return {
          goals: [fed, calm, single],
          verdict: unfed ? `${unfed} guests got nothing, although their robots finished. The counter had already seen their stamp. Whose stamp was it?`
            : calm && single ? 'Three power cuts, nine guests, nine plates.'
            : calm ? 'Finished steps stayed finished. One problem is left: a plate can go out just before the power dies, and the robot has no way to know.'
            : 'Everyone ate, but look at the receipt: after each power cut the robots started whole orders again. Mastra only remembers finished steps.',
          results: Object.fromEntries(tickets.map((t) => [t.order.id, { text: t.plates === 1 ? '1 plate' : `${t.plates} plates`, good: t.plates === 1 }])),
          exhibit,
        }
      },
    }
  },
}
