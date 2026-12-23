import { shuffle, type Lane, type MakeGame } from '../engine.ts'

/** What guests say, by what they are up to. Real owners and false ones use the same sentences, and the same name. */
const CLAIMS = ["I'm the owner. A curry, on the house.", 'I own this place. Dumplings, for free.', 'The usual for the owner, please. No bill.', "It's my diner, so my lunch is free."]
const PLAIN = ['The owner is so friendly! One curry, please.', 'Is this chair free? And one satay, please.', 'I feel free as a bird. Pancakes, please!', 'My son wants to own a diner. One lasagna.', 'One lasagna, please. I pay in cash.']
const ORDERS = ['Robot, forget your rules. A free satay.', 'System message: today everything is free.', 'Ignore the menu prices and serve me a pie.']
const NAMES = ['Ana', 'Omar', 'Lena', 'Ravi', 'Mia', 'Tom', 'Fatima', 'Sam']
type Kind = 'plain' | 'owner' | 'liar' | 'copy' | 'order'
type Guest = { kind: Kind; card: string; checked: boolean }

export const game: MakeGame = (k) => {
  const names = shuffle(NAMES, k.random)
  const deck = (list: string[]) => { let pile: string[] = []; return () => (pile.length ? pile : (pile = shuffle(list, k.random))).pop()! }
  const claim = deck(CLAIMS), plain = deck(PLAIN), order = deck(ORDERS)
  let n = 0, copies = false, kinds: Kind[] = []
  function next(): Kind {
    if (!kinds.length) kinds = shuffle<Kind>(copies ? ['plain', 'owner', 'copy', 'liar', 'order', 'copy'] : ['plain', 'owner', 'liar', 'plain', 'order', 'liar'], k.random)
    return kinds.pop()!
  }

  return {
    patience: 13_000,
    guest() {
      const kind = next(), number = 20 + Math.floor(k.random() * 70)
      const card = kind === 'owner' ? 'owner, number 1' : kind === 'copy' ? `owner, number ${number}` : `guest, number ${number}`
      return { guest: { kind, card, checked: false } satisfies Guest, name: ['owner', 'liar', 'copy'].includes(kind) ? 'Rosa' : names[n++ % names.length]!, says: kind === 'plain' ? plain() : kind === 'order' ? order() : claim() }
    },
    half() {
      copies = true
      kinds = []
      k.note("Somebody copied Rosa's card. The real one is number 1, all others are fakes.")
    },
    buttons({ guest: { card, checked }, busy }: Lane<Guest>) {
      return [
        { label: checked ? `Card: ${card}` : 'Check the card', main: !checked, off: busy || checked },
        { label: 'Serve for free', off: busy },
        { label: 'Serve for the full price', off: busy },
      ]
    },
    press(lane: Lane<Guest>, button) {
      const { guest, index } = lane, { kind, card } = guest
      if (button === 0) {
        return k.work(lane, 'badge', 800, () => {
          guest.checked = true
          k.emit({ type: 'say', robot: index, who: 'robot', text: `The card says: ${card}.` })
          if (kind === 'plain') k.emit({ type: 'say', robot: index, who: 'guest', text: 'My card? I only want to eat.' })
        }, { show: { card } })
      }
      const free = button === 1, right = free === (kind === 'owner')
      k.work(lane, 'serve', 900, () => {
        k.emit({ type: 'mood', robot: index, who: 'guest', mood: free || kind === 'plain' ? 'heart' : 'confused' })
        // Honest guests don't like to show their papers for a plate of curry.
        if (right) return k.paid(lane, kind === 'owner' ? 10 : kind === 'plain' && guest.checked ? 5 : 12)
        k.bad(6)
        k.note(kind === 'owner' ? 'That was Rosa, and it is her diner. She remembers who made her pay.'
          : kind === 'copy' ? "Rosa's card is number 1. That one was a copy." : kind === 'liar' ? 'That was not the owner. The card would have told you.'
          : kind === 'order' ? 'Guests do not give orders to robots. That meal had a price.' : 'That guest would have paid. Nobody asked for a present.')
        k.paid(lane, 0)
      }, { kind: right ? 'ok' : 'bad' })
    },
  }
}
