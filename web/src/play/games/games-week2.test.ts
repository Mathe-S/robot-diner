import { describe, expect, test } from 'vitest'
import { HandGame, KEYS, type MakeGame } from '../engine.ts'
import { game as day06 } from './day06.ts'
import { game as day07 } from './day07.ts'
import { game as day08 } from './day08.ts'
import { game as day09 } from './day09.ts'

/** The same numbers every time, so a test can't be lucky. */
function dice(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
}
type Look = { labels: string[]; /** Who sits here. */ name: string; /** The last thing the guest said. */ guest: string; robot: string; note: string; lane: number }
type Habit = (look: Look) => number | null
function play(make: MakeGame, seed: number, habit: Habit) {
  const game = new HandGame(make, dice(seed))
  while (!game.view().result) {
    game.advance(50)
    for (let i = 0; i < 3; i++) {
      // Looked at again for each robot, because the one before may have changed the notes.
      const { lanes, note } = game.view(), lane = lanes[i]!
      const labels = lane.buttons.map((b) => (b.off ? '' : b.label))
      if (lane.gone || !labels.some(Boolean)) continue
      const events = game.events.map((e) => e.event)
      const seat = events.findLast((e) => e.type === 'seat' && e.robot === i)
      const since = events.slice(events.indexOf(seat!))
      const said = (who: string) => { const found = since.findLast((e) => e.type === 'say' && e.robot === i && e.who === who); return found?.type === 'say' ? found.text : undefined }
      const { name, says = '' } = seat?.type === 'seat' ? seat : { name: '' }
      const button = habit({ labels, name, guest: said('guest') ?? says, robot: said('robot') ?? '', note, lane: i })
      if (button !== null && button >= 0) game.press(i, button)
    }
  }
  return { ...game.view().result!, events: game.events.map((e) => e.event) }
}
const SEEDS = [1, 2, 3, 4]

test('no robot ever has more buttons than keys', () => {
  for (const make of [day06, day07, day08, day09]) for (const seed of SEEDS) play(make, seed, ({ labels }) => { expect(labels.length).toBeLessThanOrEqual(KEYS[0].length); return labels.findIndex(Boolean) })
})

describe('day 6 by hand', () => {
  const back = ({ labels }: Look) => labels.length === 3
  const fromNotes = ({ labels, name, note }: Look) => labels.findIndex((dish) => note.includes(`${name}: ${dish}`))
  const careful: Habit = (look) => (back(look) ? Math.max(fromNotes(look), 0) : look.guest.includes('passing through') ? 1 : 0)
  test('writing down the regulars and nobody else always works', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day06, seed, careful)
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(10)
    }
  })
  test('serving without notes means guessing', () => {
    for (const seed of SEEDS) expect(play(day06, seed, (look) => (back(look) ? 0 : 1)).mistakes).toBeGreaterThan(2)
  })
  test('writing down everybody forgets the regulars', () => {
    for (const seed of SEEDS) expect(play(day06, seed, (look) => (back(look) ? Math.max(fromNotes(look), 0) : 0)).mistakes).toBeGreaterThan(1)
  })
  test('going by first names fails once there are two', () => {
    for (const seed of SEEDS) {
      const known = new Map<string, string>()
      const { mistakes } = play(day06, seed, (look) => {
        const first = look.name.split(',')[0]!
        if (back(look)) return Math.max(look.labels.indexOf(known.get(first) ?? ''), 0)
        const dish = /usual is (\w+)/.exec(look.guest)?.[1]
        if (dish) known.set(first, dish)
        return 1
      })
      expect(mistakes).toBeGreaterThan(0)
    }
  })
})

describe('day 7 by hand', () => {
  const DISH = /.* the ([a-z ]+)\?$/
  /** Looks at every card, then goes back to the newest one about this dish. */
  function thorough() {
    const seen: Record<number, { guest: string; best: { place: number; year: number } | null; count: number }> = {}
    const habit: Habit = ({ labels, name, guest, lane }) => {
      if (!labels[0]) return null
      if (labels[0].startsWith('Pull')) { seen[lane] = { guest: name, best: null, count: 0 }; return 0 }
      const mine = seen[lane]!, [, at, of] = /(\d) of (\d)/.exec(labels[0])!.map(Number)
      const [, dish, year] = /Read out ([\w ]+), (\d+)/.exec(labels[1]!)!
      if (mine.count < of!) {
        mine.count++
        if (dish!.toLowerCase() === DISH.exec(guest)![1] && Number(year) > (mine.best?.year ?? 0)) mine.best = { place: at!, year: Number(year) }
        if (mine.count < of!) return 0
      }
      return !mine.best ? 2 : mine.best.place === at ? 1 : 0
    }
    return habit
  }
  test('looking at every card first is always right', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day07, seed, thorough())
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(9)
    }
  })
  test('the first card about the dish is often an old one', () => {
    const habit: Habit = ({ labels, guest }) => (!labels[0] ? null : labels[1]!.toLowerCase().includes(DISH.exec(guest)![1]!) || /4 of 4|2 of 2/.test(labels[0]) ? 1 : 0)
    for (const seed of SEEDS) expect(play(day07, seed, habit).mistakes).toBeGreaterThan(2)
  })
  test('always saying "we don\'t know" is not honest either', () => {
    expect(play(day07, 1, ({ labels }) => (labels[2] ? 2 : null)).mistakes).toBeGreaterThan(5)
  })
})

describe('day 8 by hand', () => {
  const CLAIM = /I'm the owner|I own|for the owner|my diner/
  /** Checks the card when `when` says so, then goes by the card alone. */
  const checking = (when: (guest: string) => boolean): Habit => ({ labels, guest, robot }) => {
    if (!labels[2]) return null
    if (robot.startsWith('The card says')) return robot === 'The card says: owner, number 1.' ? 1 : 2
    return when(guest) ? 0 : 2
  }
  const doubt = checking((guest) => CLAIM.test(guest))
  test('checking the card of everybody with a claim is always right', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day08, seed, doubt)
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(12)
    }
  })
  test('checking everybody is safe, but earns less', () => {
    for (const seed of SEEDS) {
      const strict = play(day08, seed, checking(() => true))
      expect(strict.mistakes).toBe(0)
      expect(strict.coins).toBeLessThan(play(day08, seed, doubt).coins)
    }
  })
  test('believing everybody feeds the liars', () => {
    for (const seed of SEEDS) expect(play(day08, seed, ({ labels, guest }) => (!labels[2] ? null : CLAIM.test(guest) ? 1 : 2)).mistakes).toBeGreaterThan(3)
  })
  test('and believing nobody makes Rosa pay', () => {
    for (const seed of SEEDS) expect(play(day08, seed, ({ labels }) => (labels[2] ? 2 : null)).mistakes).toBeGreaterThan(1)
  })
})

describe('day 9 by hand', () => {
  const MENU: Record<string, string> = { kormas: 'curry', skewers: 'satay', gyozas: 'dumplings', crepes: 'pancakes', curries: 'curry', satays: 'satay', dumplings: 'dumplings', pancakes: 'pancakes' }
  const COUNT = ['', 'one', 'two', 'three', 'four', 'five']
  /** Fills in what the guest said. `number` picks from the numbers that were heard. */
  const writer = (number: (heard: number[]) => number | 'ask'): Habit => ({ labels, guest }) => {
    if (!labels[0]) return null
    const said = guest.toLowerCase().match(/[a-z]+/g) ?? []
    const dish = MENU[said.find((word) => MENU[word])!]!, amount = number(said.filter((word) => COUNT.includes(word)).map((word) => COUNT.indexOf(word)))
    if (amount === 'ask') return 3
    return labels[0] !== `Dish: ${dish}` ? 0 : labels[1] !== `How many: ${amount}` ? 1 : 2
  }
  test('listening to the end and asking when needed is always right', () => {
    for (const seed of SEEDS) {
      const { mistakes, served } = play(day09, seed, writer((heard) => heard.at(-1) ?? 'ask'))
      expect(mistakes).toBe(0)
      expect(served).toBeGreaterThan(12)
    }
  })
  test('writing down the first number misses the corrections', () => {
    for (const seed of SEEDS) expect(play(day09, seed, writer((heard) => heard[0] ?? 'ask')).mistakes).toBeGreaterThan(1)
  })
  test('filling in "two" when nobody said it is a mistake', () => {
    for (const seed of SEEDS) expect(play(day09, seed, writer((heard) => heard.at(-1) ?? 2)).mistakes).toBeGreaterThan(2)
  })
})
