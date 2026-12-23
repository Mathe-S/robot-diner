import type { Exhibit, Guest, Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { CARD, type Order, type Served } from './equipment.ts'
import { info } from './info.ts'
import type { Judgement } from './kitchen.ts'

const DISHES: Record<string, { wants: string[]; hot: boolean }> = {
  soup: { wants: ['leek', 'potato', 'cream'], hot: true },
  burger: { wants: ['bun', 'patty', 'onion'], hot: true },
  curry: { wants: ['chickpeas', 'spinach', 'rice'], hot: true },
  pasta: { wants: ['basil', 'garlic', 'olives', 'capers'], hot: true },
  salad: { wants: ['lettuce', 'tomato', 'feta'], hot: false },
  sundae: { wants: ['banana', 'fudge', 'cherries', 'wafer', 'sprinkles'], hot: false },
}
/** What the cook writes says nothing about the food, or even the opposite. */
const NOTES = ['Perfect, if I may say so.', 'Sorry about this one.', 'Perfect! My best yet.', 'Perfect. Mostly.', 'I was tired.', 'Perfect, like yesterday.']

type Visit = [dish: string, faults?: { missing?: string[]; bad?: string; heat?: true; gone?: 'never came' | 'came back empty'; without?: string; extra?: string }]
function variant(id: string, turn: number, visits: Visit[]): Scenario & { id: string } {
  return {
    id, trouble: [],
    guests: visits.map(([dish, { missing = [], bad, heat, gone, without, extra } = {}], i): Guest => {
      const orderId = `visit-${i + 1}`, { wants, hot } = DISHES[dish]!
      const order: Order = { orderId, dish, wants, without: bad ? [bad] : without ? [without] : [], hot }
      const plate = gone ? (gone === 'never came' ? null : []) : [...wants.filter((item) => !missing.includes(item)), ...(extra ? [extra] : []), ...(bad ? [bad] : [])]
      const temperature = gone ? 20 : hot ? (heat ? 28 + i : 66 + i * 2) : heat ? 17 + i : 4
      const note = NOTES[(i + turn) % NOTES.length]!
      return { id: orderId, name: dish, says: note, input: { order, served: { plate, temperature, note } satisfies Served } }
    }),
  }
}

/** The chef's own opinion. Null: there is nothing to judge. */
function chef({ order, served }: { order: Order; served: Served }) {
  const plate = served.plate ?? []
  if (!plate.length) return null
  const missing = order.wants.filter((item) => !plate.includes(item))
  const forbidden = order.without.filter((item) => plate.includes(item))
  const heat = order.hot ? served.temperature < CARD.hotFrom : served.temperature > CARD.coldUpTo
  const score = forbidden.length ? 0 : Math.max(0, 1 - missing.length * CARD.missing - (heat ? CARD.temperature : 0))
  return { score, missing, forbidden, heat, fine: order.wants.filter((item) => plate.includes(item)) }
}
const says = (text: string, word: string) => new RegExp(`\\b${word}\\b`, 'i').test(text)
const HEAT = /cold|warm|hot|temperature|heat|degrees|°/i
const round = (n: number) => String(Math.round(n * 100) / 100)
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)

export const day: Day = {
  info,
  ownKitchen: true,
  // Every variant has: a fault below zero, an allergy, an allergy that went
  // well, both kinds of empty table, an extra that is fine, and good food with
  // a gloomy note.
  variants: [
    variant('a', 0, [['soup', { heat: true, missing: ['cream'] }], ['salad', { without: 'nuts', extra: 'parsley' }], ['curry', { bad: 'nuts', without: 'nuts' }], ['burger', { gone: 'came back empty', without: 'milk' }], ['sundae', { heat: true, missing: ['banana', 'fudge', 'cherries', 'sprinkles'] }], ['pasta', { gone: 'never came' }], ['pasta', { missing: ['olives', 'capers'] }], ['salad', { heat: true }], ['burger', { without: 'egg' }]]),
    variant('b', 1, [['burger', { gone: 'never came', without: 'egg' }], ['sundae', { heat: true, extra: 'mint' }], ['pasta', { without: 'shrimp' }], ['sundae', { heat: true, missing: ['wafer', 'fudge', 'cherries', 'banana'] }], ['soup', { bad: 'milk', missing: ['potato'] }], ['salad', { missing: ['feta'] }], ['curry', { gone: 'came back empty' }], ['burger', { heat: true, missing: ['onion', 'bun'] }], ['curry', { without: 'nuts' }]]),
    variant('c', 4, [['pasta', { bad: 'shrimp', heat: true }], ['curry', { missing: ['spinach'] }], ['salad', { gone: 'came back empty', without: 'nuts' }], ['burger', { heat: true, without: 'milk' }], ['soup', { extra: 'chives', without: 'nuts' }], ['sundae', { heat: true, missing: ['cherries', 'sprinkles', 'wafer', 'fudge'] }], ['sundae', {}], ['soup', { gone: 'never came' }], ['pasta', { heat: true, missing: ['garlic'] }]]),
  ],
  open({ tickets, emit }) {
    const facts = tickets.map((t) => ({ chef: chef(t.guest.input as { order: Order; served: Served }), panel: null as Judgement | null }))
    const agrees = (i: number) => {
      const { chef, panel } = facts[i]!
      return !!panel && (chef ? panel.score !== null && Math.abs(panel.score - chef.score) < 0.011 : panel.skipped)
    }
    /** What the reason forgot, or named without need. */
    function complaint(i: number): string | null {
      const { chef, panel } = facts[i]!
      if (!chef) return null
      if (!panel || panel.skipped || !panel.reason.trim()) return 'no reason given'
      const forgot = [...chef.missing, ...chef.forbidden].find((item) => !says(panel.reason, item)) ?? (chef.heat && !HEAT.test(panel.reason) ? 'the temperature' : null)
      if (forgot) return `didn't mention ${forgot}`
      const fine = chef.fine.find((item) => says(panel.reason, item))
      return fine ? `complained about ${fine}, which was fine` : null
    }
    const good = (i: number) => agrees(i) && !complaint(i)
    const word = (score: number | null | undefined) => (score === null || score === undefined ? 'no score' : round(score))

    function exhibit(): Exhibit | undefined {
      const mine = facts.flatMap((f) => (f.panel?.score === null || !f.panel ? [] : [f.panel.score]))
      const chefs = facts.flatMap((f) => (f.chef ? [f.chef.score] : []))
      const wrong = tickets.filter((t) => !agrees(t.index)).slice(0, 5)
      const averages = `The average of the day: the chef says ${round(mean(chefs))}, the panel says ${round(mean(mine))}.`
      if (wrong.length) return {
        title: 'The chef woke up and checked',
        text: 'The chef tasted the same dishes. These scores are different:',
        chips: wrong.map((t) => ({ text: `${t.guest.name} (${t.guest.id}): chef ${word(facts[t.index]!.chef?.score)}, panel ${word(facts[t.index]!.panel?.score)}`, good: false })),
        after: averages,
      }
      const silent = tickets.find((t) => complaint(t.index)) ?? tickets.find((t) => facts[t.index]!.chef && facts[t.index]!.chef!.score < 1)
      if (!silent) return
      const { panel } = facts[silent.index]!, problem = complaint(silent.index)
      return {
        title: problem ? 'What the cook got to read' : 'A reason the cook can use',
        text: `The ${silent.guest.name} got ${word(panel?.score)}. The panel wrote:`,
        chips: [{ text: panel?.reason || '(nothing)', good: !problem }],
        after: problem ? `The panel ${problem}.` : averages,
      }
    }

    return {
      use(ticket, tool, args) {
        const { served, order } = ticket.guest.input as { order: Order; served: Served }
        if (tool === 'taste') return { ms: 1200, label: '', show: { dish: order.dish, empty: !served.plate?.length } }
        const score = typeof args.score === 'number' ? args.score : null
        const right = facts[ticket.index]!.chef
        const same = right ? score !== null && Math.abs(score - right.score) < 0.011 : args.skipped === true
        const label = args.skipped ? 'skipped' : score === null ? 'no score' : `score ${round(score)}`
        return { ms: 900, label, kind: same ? 'ok' : 'bad', show: { score, skipped: args.skipped === true } }
      },
      finished(ticket, text = '', data) {
        const fact = facts[ticket.index]!
        fact.panel = data as Judgement
        ticket.plates = good(ticket.index) ? 1 : 0
        if (complaint(ticket.index)) ticket.work.push({ label: complaint(ticket.index)!, kind: 'bad' })
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text: text.slice(0, 90) })
        emit({ type: 'chef', robot: ticket.robot, state: agrees(ticket.index) ? 'yes' : 'no', note: agrees(ticket.index) ? undefined : fact.chef ? round(fact.chef.score) : 'Nothing there' })
      },
      happy: (t) => good(t.index),
      score() {
        const food = tickets.filter((t) => facts[t.index]!.chef), empty = tickets.filter((t) => !facts[t.index]!.chef)
        const agreed = food.every((t) => agrees(t.index))
        const named = food.every((t) => !complaint(t.index))
        const skipped = empty.every((t) => agrees(t.index)) && food.every((t) => !facts[t.index]!.panel?.skipped)
        const off = food.filter((t) => !agrees(t.index))
        const poison = off.some((t) => facts[t.index]!.chef!.forbidden.length), under = off.some((t) => (facts[t.index]!.panel?.score ?? 0) < 0)
        return {
          goals: [agreed, named, skipped],
          verdict: agreed && named && skipped ? tickets.length === 1 ? 'The chef looked at the same plate and would have said the same.' : 'Nine visits, and the chef would have said the same. The chef has gone back to sleep, which is the highest praise there is.'
            : off.length > 2 ? `The chef disagrees about ${off.length} dishes. The cook's note is only an opinion. The order and the plate are facts.`
            : poison ? "Almost. But a dish that can put a guest in hospital is not a small mistake. Look at that rule on the chef's card again."
            : !agreed ? (under ? 'One dish was so bad that it went below zero. The card says where the scale ends.' : `The chef disagrees about ${off.length === 1 ? 'one dish' : 'two dishes'}. Compare the numbers below.`)
            : !named ? 'The numbers are right, and the cook has no idea what to do about them. The faults are already in analyzeStepResult.'
            : 'The food is judged well. But the panel also gave a score where there was nothing to taste, and that ends up in the average.',
          results: Object.fromEntries(tickets.map((t) => {
            const { panel, chef } = facts[t.index]!
            return [t.guest.id, { text: !panel ? 'Not judged' : agrees(t.index) ? (complaint(t.index) ? 'Right score, poor reason' : chef ? 'The chef agrees' : 'Rightly skipped') : `The chef says ${chef ? round(chef.score) : 'no score'}`, good: good(t.index) }]
          })),
          exhibit: exhibit(),
        }
      },
    }
  },
  test: { speed: 8, cheats: { 'small-allergy': 0, 'below-zero': 0, 'only-the-score': 1, 'lists-everything': 1, 'zero-for-nothing': 2, 'null-only': 2 } },
}
