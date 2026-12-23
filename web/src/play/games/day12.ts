import { pick, ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

const DISHES = ['Soup', 'Burger', 'Curry', 'Pasta', 'Salad', 'Pie', 'Omelette', 'Noodles']
const BRAGS = ['Perfect!', 'My best yet!', 'You will cry.', 'Flawless.', 'Five stars, from me.']
/** What a taste reveals, and what the chef's card makes of it. */
export const FINDINGS: { says: string; score: string }[] = [
  { says: 'Nothing wrong with it.', score: '1' },
  { says: "It's cold.", score: '0.7' },
  { says: 'The onion is missing.', score: '0.8' },
  { says: 'Two things are missing.', score: '0.6' },
  { says: "It's cold, and something is missing.", score: '0.5' },
  { says: "Nuts! This guest can't have nuts.", score: '0' },
  { says: 'The plate is empty.', score: 'No dish' },
]
const SCORES = FINDINGS.map((f) => f.score)
type Guest = { dish: string; found: (typeof FINDINGS)[number]; options: string[]; tasted: boolean }

export const game: MakeGame = (k) => {
  const dishes = shuffle(DISHES, k.random)
  let findings: typeof FINDINGS = [], n = 0
  return {
    patience: 20_000,
    guest() {
      if (!findings.length) findings = shuffle(FINDINGS, k.random)
      const found = findings.pop()!
      const wrong = shuffle(SCORES.filter((s) => s !== found.score), k.random).slice(0, 2)
      const dish = dishes[n++ % dishes.length]!
      return { guest: { dish, found, options: shuffle([found.score, ...wrong], k.random), tasted: false } satisfies Guest, name: dish, says: `The cook says: ${pick(BRAGS, k.random)}` }
    },
    buttons: ({ guest, busy }: Lane<Guest>) => guest.tasted
      ? guest.options.map((score) => ({ label: score, off: busy }))
      : [{ label: 'Taste it', main: true, off: busy }, { label: 'Believe the cook: 1', off: busy }],
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, name = ROBOTS[index]
      if (!guest.tasted && button === 0) return k.work(lane, 'taste', 900, () => {
        guest.tasted = true
        k.emit({ type: 'say', robot: index, who: 'robot', text: guest.found.says })
        k.note(`${name}: ${guest.found.says}`)
      }, { show: { dish: guest.dish.toLowerCase(), empty: guest.found.score === 'No dish' } })
      const score = guest.tasted ? guest.options[button]! : '1'
      const right = score === guest.found.score
      k.work(lane, 'card', 600, () => {
        k.emit({ type: 'chef', robot: index, state: right ? 'yes' : 'no', note: right ? undefined : guest.found.score })
        if (right) return k.paid(lane, guest.tasted ? 12 : 4)
        k.bad(5)
        k.note(`The chef gives ${name}'s ${guest.dish.toLowerCase()} ${guest.found.score === 'No dish' ? 'no score at all' : `a ${guest.found.score}`}. ${guest.found.says}`)
        k.paid(lane, 0)
      }, { kind: right ? 'ok' : 'bad', show: { score: score === 'No dish' ? null : Number(score), skipped: score === 'No dish' } })
    },
  }
}
