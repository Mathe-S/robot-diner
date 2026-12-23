import { pick, ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

const DISHES = ['curry', 'satay', 'dumplings', 'pancakes'] as const
const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five'] as const
const SAID: Record<string, string> = { curry: 'curries', satay: 'satays', dumplings: 'dumplings', pancakes: 'pancakes' }
/** Other words for a dish. The kitchen only knows the menu. */
const ALSO: Record<string, string> = { curry: 'kormas', satay: 'skewers', dumplings: 'gyozas', pancakes: 'crepes' }
const NAMES = ['Ana', 'Omar', 'Lena', 'Ravi', 'Mia', 'Tom', 'Fatima', 'Sam']
type Guest = { dish: string; amount: number; /** Nobody said how many yet. */ vague: boolean; asked: boolean; /** What is on the slip so far. */ slip: { dish: number; amount: number } }

export const game: MakeGame = (k) => {
  const names = shuffle(NAMES, k.random)
  let n = 0, slang = false, kinds: string[] = []
  function kind() {
    if (!kinds.length) kinds = shuffle(['plain', 'corrects', 'vague', 'corrects', 'vague'], k.random)
    return kinds.pop()!
  }
  const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1)

  return {
    patience: 16_000,
    guest() {
      const how = kind(), dish = pick(DISHES, k.random), amount = 2 + Math.floor(k.random() * 4)
      const first = 2 + ((amount - 1 + Math.floor(k.random() * 3)) % 4), word = (slang ? ALSO : SAID)[dish]!
      const says = how === 'vague' ? `Some ${word}, please.` : how === 'corrects' ? `${capital(NUMBERS[first]!)} ${word}. No wait, ${NUMBERS[amount]}!` : `${capital(NUMBERS[amount]!)} ${word}, please.`
      return { guest: { dish, amount, vague: how === 'vague', asked: false, slip: { dish: -1, amount: 0 } } satisfies Guest, name: names[n++ % names.length]!, says }
    },
    half() {
      slang = true
      kinds = []
      k.note(`A bus with food lovers arrives. ${Object.entries(ALSO).map(([dish, word]) => `${capital(word)}: ${dish}`).join('. ')}.`)
    },
    buttons({ guest: { slip, asked }, busy }: Lane<Guest>) {
      const ready = slip.dish >= 0 && slip.amount > 0
      return [
        { label: `Dish: ${DISHES[slip.dish] ?? '?'}`, off: busy, set: slip.dish >= 0 },
        { label: `How many: ${slip.amount || '?'}`, off: busy, set: slip.amount > 0 },
        { label: 'Print the ticket', main: ready, off: busy || !ready },
        { label: 'Ask again', off: busy || asked },
      ]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, { slip, dish, amount } = guest
      if (button === 0) { slip.dish = (slip.dish + 1) % DISHES.length; return }
      if (button === 1) { slip.amount = (slip.amount % 5) + 1; return }
      if (button === 3) {
        k.emit({ type: 'say', robot: index, who: 'robot', text: 'Sorry, how many of what?' })
        return k.work(lane, 'listen', 900, () => {
          guest.asked = true
          k.emit({ type: 'say', robot: index, who: 'guest', text: `${capital(NUMBERS[amount]!)} ${SAID[dish]}${guest.vague ? '.' : ', as I said!'}` })
        })
      }
      const invented = guest.vague && !guest.asked, right = !invented && DISHES[slip.dish] === dish && slip.amount === amount
      k.work(lane, 'note', 700, () => {
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: right ? 'heart' : 'confused' })
        // Somebody who said it all already doesn't like to say it twice.
        if (right) return k.paid(lane, guest.asked && !guest.vague ? 6 : 12)
        k.bad(5)
        k.note(invented ? `Nobody said how many ${SAID[dish]}. ${ROBOTS[index]} made that up.` : `The ticket said ${slip.amount} ${DISHES[slip.dish]}. The guest wanted ${amount} ${SAID[dish]}.`)
        k.paid(lane, 0)
      }, { kind: right ? 'ok' : 'bad', show: { text: `${slip.amount} ${DISHES[slip.dish]}` } })
    },
  }
}
