import type { Exhibit, Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { info } from './info.ts'

const MS: Record<string, number> = { chop: 1300, fry: 2000, serve: 1700 }

function variant(id: string, dishes: string[], cuts: [string, number][]): Scenario & { id: string } {
  return {
    id,
    guests: dishes.map((dish, i) => ({ id: `order-${i + 1}`, name: dish, input: { orderId: `order-${i + 1}`, dish } })),
    trouble: cuts.map(([tool, guest]) => ({ id: `cut-${tool}`, guest: guest - 1 })),
  }
}

export const day: Day = {
  info,
  // Every variant cuts the power once before a plate goes out and twice right
  // after. Two guests may order the same dish, so a dish makes a bad stamp.
  variants: [
    variant('a', ['pancakes', 'eggs', 'toastie', 'dumplings', 'hash browns', 'waffles', 'eggs', 'fritters', 'burger'], [['fry', 2], ['serve', 3], ['serve', 7]]),
    variant('b', ['waffles', 'burger', 'burger', 'omelette', 'eggs', 'toastie', 'pancakes', 'dumplings', 'fritters'], [['serve', 2], ['fry', 5], ['serve', 8]]),
    variant('c', ['dumplings', 'toastie', 'omelette', 'burger', 'fritters', 'pancakes', 'toastie', 'waffles', 'eggs'], [['serve', 1], ['serve', 4], ['fry', 7]]),
  ],
  open({ tickets, emit, power, cutPower, strike, snapshot }) {
    const stamps = new Set<string>()
    let exhibit: Exhibit | undefined
    return {
      use(ticket, tool, args) {
        const stamp = args.stamp as string | undefined
        const returned = tool === 'serve' && stamp !== undefined && stamps.has(stamp)
        const repeat = tool !== 'serve' && ticket.work.some((w) => w.label === tool && !w.cut)
        if (tool === 'serve' && !returned) {
          // The plate is out before the robot hears back. That gap is the lesson.
          if (stamp !== undefined) stamps.add(stamp)
          ticket.plates++
          ticket.served.push(ticket.guest.name)
          emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: ticket.guest.name })
        }
        if (power() === 'on' && !returned && strike(ticket, `cut-${tool}`)) {
          void cutPower().then(async () => {
            if (tool !== 'serve' || exhibit) return
            const steps = await snapshot(ticket)
            if (steps) exhibit = {
              title: 'What Mastra remembered in the dark',
              text: `The ${ticket.guest.name} had already gone out when the power died. This is the saved snapshot, read while the kitchen was dead:`,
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
          verdict: unfed ? `${unfed} ${unfed === 1 ? 'guest' : 'guests'} got nothing, although the robots finished. The counter had already seen that stamp. Whose stamp was it?`
            : calm && single ? 'Three power cuts, nine guests, nine plates.'
            : calm ? 'Finished steps stayed finished. One problem is left: a plate can go out just before the power dies, and the robot has no way to know.'
            : 'Everyone ate, but look at the receipt: after each power cut the robots started whole orders again. Mastra only remembers finished steps.',
          results: Object.fromEntries(tickets.map((t) => [t.guest.id, { text: t.plates === 1 ? '1 plate' : `${t.plates} plates`, good: t.plates === 1 }])),
          exhibit,
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'random-stamp': 2, 'dish-stamp': 0, 'no-stamp': 2, 'first-order-only': 2 } },
}
