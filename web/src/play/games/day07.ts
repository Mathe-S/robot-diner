import { ROBOTS, shuffle, type Lane, type MakeGame } from '../engine.ts'

/** Each dish: the question, and its cards from old to new. */
const DISHES: Record<string, { asks: string; cards: [year: number, text: string][] }> = {
  Dumplings: { asks: 'How long do you steam the dumplings?', cards: [[1962, '25 minutes'], [1987, '40 minutes'], [2021, '12 minutes']] },
  'Apple pie': { asks: 'How hot is the oven for the apple pie?', cards: [[1958, '240 degrees'], [1979, '160 degrees'], [2019, '190 degrees']] },
  'Onion soup': { asks: 'How long do you cook the onion soup?', cards: [[1961, '10 minutes'], [2008, '90 minutes'], [2022, '45 minutes']] },
  Pudding: { asks: 'How long do you steam the pudding?', cards: [[1970, '3 hours'], [2015, '90 minutes']] },
  Lasagna: { asks: 'How hot is the oven for the lasagna?', cards: [[1984, '250 degrees'], [2018, '180 degrees']] },
  Salmon: { asks: 'How long do you grill the salmon?', cards: [[1999, '30 minutes'], [2021, '8 minutes']] },
}
const NAMES = ['Ana', 'Omar', 'Lena', 'Ravi', 'Mia', 'Tom', 'Fatima', 'Sam']
type Card = { dish: string; year: number; text: string }
type Guest = { dish: string; stack: Card[]; at: number }

export const game: MakeGame = (k) => {
  const names = shuffle(NAMES, k.random), dishes = shuffle(Object.keys(DISHES), k.random)
  let n = 0, sorted = false
  const cardsOf = (dish: string) => DISHES[dish]!.cards.map(([year, text]): Card => ({ dish, year, text }))
  const newest = (stack: Card[], dish: string) => stack.filter((c) => c.dish === dish).sort((a, b) => b.year - a.year)[0]
  const read = (lane: Lane<Guest>) => { const { dish, year, text } = lane.guest.stack[lane.guest.at]!; k.emit({ type: 'say', robot: lane.index, who: 'robot', text: `${dish}, ${year}: ${text}.` }) }

  return {
    patience: 17_000,
    guest() {
      const dish = dishes[n % dishes.length]!, missing = n % 4 === 2
      const others = shuffle(Object.keys(DISHES).filter((d) => d !== dish), k.random).flatMap((d) => cardsOf(d).slice(-1))
      const own = missing ? [] : sorted ? cardsOf(dish).slice(-1) : cardsOf(dish)
      const stack = shuffle([...own, ...others].slice(0, sorted ? 2 : 4), k.random)
      return { guest: { dish, stack, at: -1 } satisfies Guest, name: names[n++ % names.length]!, says: DISHES[dish]!.asks }
    },
    half() {
      sorted = true
      k.note('Pip takes the replaced cards out of the drawers. From now on, the search is short.')
    },
    buttons({ guest: { dish, stack, at }, busy }: Lane<Guest>) {
      const card = stack[at]
      return [
        { label: at < 0 ? `Pull a card, ${stack.length} in the drawer` : `Next card, this is ${at + 1} of ${stack.length}`, main: true, off: busy },
        { label: card ? `Read out ${card.dish}, ${card.year}` : 'Read it out', off: busy || !card },
        { label: `We have no card about ${dish.toLowerCase()}`, off: busy },
      ]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, right = newest(guest.stack, guest.dish)
      if (button === 0) return k.work(lane, 'search', 450, () => { guest.at = (guest.at + 1) % guest.stack.length; read(lane) }, { show: { cards: [guest.stack[(guest.at + 1) % guest.stack.length]!.dish] } })
      const card = button === 1 ? guest.stack[guest.at]! : undefined
      k.emit({ type: 'say', robot: index, who: 'robot', text: card ? `${card.text}!` : "I'm sorry, I don't know." })
      k.work(lane, 'listen', 700, () => {
        const good = card === right
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: good ? 'heart' : 'confused' })
        if (good) return k.paid(lane, right ? 14 : 10)
        k.bad(5)
        k.note(!right ? `There was no card about ${guest.dish.toLowerCase()}. ${ROBOTS[index]} made it up.`
          : !card ? `The ${guest.dish.toLowerCase()} card from ${right.year} was in the drawer.`
          : card.dish === guest.dish ? `That card was replaced. Since ${right.year} it says ${right.text}.` : `The question was about ${guest.dish.toLowerCase()}, not ${card.dish.toLowerCase()}.`)
        k.paid(lane, 0)
      }, { kind: card === right ? 'ok' : 'bad' })
    },
  }
}
