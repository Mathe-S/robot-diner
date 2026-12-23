import { pick, ROBOTS, type Lane, type MakeGame } from '../engine.ts'

type Guest = { dish: string; step: number; sent: number; stamped: boolean }
const STEPS = [
  { tool: 'chop', label: 'Chop', doing: 'Chopping', ms: 1300 },
  { tool: 'fry', label: 'Fry', doing: 'Frying', ms: 2300 },
  { tool: 'serve', label: 'Serve', doing: 'Serving', ms: 1700 },
] as const
const DISHES = ['pancakes', 'eggs', 'toastie', 'dumplings', 'waffles', 'burger', 'fritters', 'omelette']

export const game: MakeGame = (k) => {
  let first = true
  const serving = (lane: Lane<Guest>) => lane.busy && lane.guest.step === 2
  return {
    cuts: {
      // The first cut waits for a plate to go out, so nobody misses the point.
      now: (lanes) => { const yes = !first || lanes.some(serving); if (yes) first = false; return yes },
      say: (lanes) => lanes.some(serving) ? 'A plate went out, but the robot forgot it did.'
        : lanes.some((l) => l.busy) ? 'Unfinished steps start over. Finished ones are safe.'
        : 'Nothing was running, so nothing was lost.',
    },
    guest() { const dish = pick(DISHES, k.random); return { guest: { dish, step: 0, sent: 0, stamped: false } satisfies Guest, name: dish } },
    buttons: ({ guest, busy }: Lane<Guest>) => [
      { label: busy ? STEPS[guest.step]!.doing : guest.sent ? 'Serve again' : STEPS[guest.step]!.label, off: busy, main: true },
      { label: guest.stamped ? 'Stamped' : 'Stamp, 2 coins', set: guest.stamped, off: guest.stamped },
    ],
    press(lane: Lane<Guest>, button) {
      const { guest } = lane, name = ROBOTS[lane.index]
      if (button === 1) {
        if (guest.sent) return k.note('Too late to stamp. That plate went out without one.')
        guest.stamped = true
        return k.coins(-2)
      }
      const { tool, ms } = STEPS[guest.step]!
      const returned = tool === 'serve' && guest.sent > 0 && guest.stamped
      if (tool === 'serve' && !returned) {
        k.emit({ type: 'plate', robot: lane.index, plates: ++guest.sent, what: guest.dish })
        if (guest.sent > 1) { k.bad(15); k.note(`${name} served the same order again. The guest won't pay for that.`) }
      }
      if (returned) k.note(`${name} sees the stamp: this order already went out.`)
      k.work(lane, tool, returned ? 700 : ms, () => { if (guest.step === 2) k.paid(lane, 10); else guest.step++ }, {
        kind: returned ? 'safe' : guest.sent > 1 ? 'again' : 'ok', show: { returned },
      })
    },
  }
}
