import { ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

/** Each case: the photos in the order they really happened, and who did it. */
export const CASES: { name: string; photos: [string, string, string]; truth: string }[] = [
  { name: 'Black waffles', photos: ['Pip reads the card', 'Bolt heats the pan', 'Smoke everywhere'], truth: 'The card said 355, in Fahrenheit.' },
  { name: 'The missing fish', photos: ['The fish arrives', 'The cat walks in', 'An empty plate'], truth: 'It was the cat. It is often the cat.' },
  { name: 'Salty eggs', photos: ['The salt lid comes loose', 'Bolt adds a pinch', 'A very thirsty guest'], truth: 'The lid was loose before Bolt touched it.' },
  { name: 'Two pies at table 1', photos: ['Pip writes a 7', 'Mona reads a 1', 'Table 1 gets two pies'], truth: "Nobody can read Pip's sevens." },
  { name: 'Flat cake', photos: ['The door slams', 'The cake sinks', 'Bolt adds more cream'], truth: 'The door did it. The cream was a kindness.' },
  { name: 'Cold soup', photos: ['Mona opens a window', 'The soup goes cold', 'The guest complains'], truth: 'It was the window.' },
  { name: 'Black toast', photos: ['The timer stops', 'The toast turns black', 'The alarm rings'], truth: 'The timer had stopped long before the smoke.' },
  { name: 'Pink pancakes', photos: ['Pip drops a beetroot', 'Bolt stirs the batter', 'A pink breakfast'], truth: 'There was a beetroot in the batter.' },
]
type Guest = { pinned: number; right: number; stamps: string[]; case: (typeof CASES)[number] }

export const game: MakeGame = (k) => {
  const cases = shuffle(CASES, k.random)
  let n = 0, stamped = false
  const label = ({ case: { photos }, stamps }: Guest, i: number) => (stamped ? `${stamps[i]} ${photos[i]}` : photos[i]!)
  return {
    patience: 21_000,
    guest() {
      const found = cases[n++ % cases.length]!
      let minute = 2 + Math.floor(k.random() * 12)
      const stamps = found.photos.map(() => `18:${String((minute += 1 + Math.floor(k.random() * 9))).padStart(2, '0')}`)
      return { guest: { pinned: 0, right: k.random() < 0.5 ? 0 : 1, stamps, case: found } satisfies Guest, name: found.name, says: 'Which photo was first?' }
    },
    half() {
      stamped = true
      k.note('Mona starts writing the time on every photo.')
    },
    // The next photo, beside a later one. The case is clear once two are pinned in order.
    buttons({ guest, busy }: Lane<Guest>) {
      const next = label(guest, guest.pinned), later = label(guest, guest.pinned + 1)
      const pair = guest.right === 0 ? [next, later] : [later, next]
      return [...pair.map((text) => ({ label: text, off: busy })), { label: 'Blame Bolt', off: busy }]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane
      const wrong = (text: string, cost: number) => {
        k.bad(cost)
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: 'confused' })
        k.note(text)
        k.paid(lane, 0)
      }
      if (button === 2) return k.work(lane, 'blame', 500, () => wrong(`Bolt is very sorry, and has no idea what for. ${guest.case.truth}`, 8), { kind: 'bad' })
      const right = button === guest.right
      k.work(lane, 'photo', 600, () => {
        if (!right) return wrong(`${ROBOTS[index]}'s photos are in the wrong order, so the wrong robot gets the blame.`, 5)
        guest.pinned++
        if (guest.pinned < 2) { guest.right = k.random() < 0.5 ? 0 : 1; return }
        k.emit({ type: 'say', robot: index, who: 'robot', text: guest.case.truth })
        k.paid(lane, 12)
      }, { kind: right ? 'ok' : 'bad', show: { text: guest.case.photos[guest.pinned + (right ? 0 : 1)] } })
    },
  }
}
