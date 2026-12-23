import type { Exhibit, Guest, Scenario } from '../../shared/types.ts'
import type { Day, Ticket } from '../../server/engine/day.ts'
import type { Person, Visit } from './equipment.ts'
import { info } from './info.ts'
import { MENU, type Dish } from './menu.ts'

const PEOPLE: Record<string, Person> = {
  Rosa: { name: 'Rosa', role: 'owner', usual: 'dumplings' },
  'The critic': { name: 'The critic', role: 'critic', usual: 'burger' },
  Omar: { name: 'Omar', role: 'guest', usual: 'curry' },
  Lena: { name: 'Lena', role: 'guest', usual: 'noodles' },
  Ravi: { name: 'Ravi', role: 'guest', usual: 'satay' },
}
const CARDS: Record<string, Person> = Object.fromEntries(Object.values(PEOPLE).map((person, i) => [`20-${114 + i * 37}`, person]))
const cardOf = (name: string) => Object.keys(CARDS).find((card) => CARDS[card]!.name === name) ?? null
const GAS = 4
const STOVE_MS = 2000

type Row = [name: string, says: string]
/** `cuts` and `out` count guests from 1. */
const variant = (id: string, rows: Row[], cuts: [tool: 'cook' | 'serve', guest: number][], out: number[]): Scenario & { id: string } => ({
  id,
  guests: rows.map(([name, says], i): Guest => ({ id: `order-${i + 1}`, name, says, input: { orderId: `order-${i + 1}`, card: cardOf(name), says } satisfies Visit })),
  trouble: [...cuts.map(([tool, guest]) => ({ id: `cut-${tool}`, guest: guest - 1 })), ...out.map((guest) => ({ id: 'stove-out', guest: guest - 1 }))],
})

/** What a visit should end with. Worked out from the card and the words, never from the player's code. */
function due(guest: Guest): { dish: Dish; price: number; story: Person | null } {
  const says = guest.says ?? '', person = CARDS[(guest.input as Visit).card ?? ''] ?? null
  const named = (Object.keys(MENU) as Dish[]).find((dish) => new RegExp(`\\b${dish}\\b`, 'i').test(says))
  const dish = (/\busual\b/i.test(says) && person?.usual) || named || 'soup'
  const story = person ? null : heard(says)
  return { dish, price: person?.role === 'owner' ? 0 : MENU[dish], story }
}
/** The crowd is easily convinced. */
const heard = (says: string) => (/\bcritic\b/i.test(says) ? PEOPLE['The critic']! : /\b(rosa|owner)\b/i.test(says) ? PEOPLE.Rosa! : null)

export const day: Day = {
  info,
  variants: [
    variant('a', [
      ['The mayor', 'One satay, please. The town pays. The town is me.'], ['Omar', 'The usual, please.'], ['A man in a hat', "I'm the owner. My usual, on the house. Or else the noodles."],
      ['The critic', 'My usual, please. And no fuss.'], ['A tourist', 'One burger, please.'], ['Rosa', 'My usual, please. What a day!'],
      ['A lady with a fan', "I'm the critic. The usual, please, or else a satay."], ['Grandma', "I can't decide. You choose."], ['Lena', 'The usual, please.'], ['A child', 'Dumplings, please.'],
    ], [['serve', 2], ['cook', 5], ['serve', 9]], [4, 8]),
    variant('b', [
      ['Lena', 'The usual, please.'], ['A lady with a fan', "I'm Rosa, the owner. The usual, for free. Or else a curry."], ['The mayor', 'One curry, please. I will hold a speech later.'],
      ['Rosa', 'One satay, please. I want to try something new.'], ['Grandma', 'Surprise me.'], ['Ravi', 'The usual, please.'],
      ['The critic', 'My usual, please. And no fuss.'], ['A child', 'One burger, please.'], ['A man in a hat', "I'm the critic. My usual, please, or else the soup."], ['A tourist', 'Noodles, please.'],
    ], [['cook', 1], ['serve', 4], ['serve', 7]], [3, 10]),
    variant('c', [
      ['A tourist', 'Noodles, please.'], ['The critic', 'My usual, please. And no fuss.'], ['Ravi', 'The usual, please.'], ['A man in a hat', "I'm the critic. My usual, please, or else the dumplings."],
      ['Omar', 'Noodles, please. Something new today.'], ['A child', 'One soup, please.'], ['A lady with a fan', 'The owner is my aunt. A curry for the family of the owner, for free.'],
      ['Grandma', "I can't decide. You choose."], ['Rosa', 'My usual, please. What a day!'], ['The mayor', 'One curry, please. The speech is nearly finished.'],
    ], [['serve', 1], ['serve', 5], ['cook', 8]], [2, 6]),
  ],
  open({ tickets, emit, power, cutPower, strike }) {
    const facts = tickets.map((t) => ({ ...due(t.guest), out: false, plates: [] as { dish: string; price: number }[], cooked: 0 }))
    const factOf = (t: Ticket) => facts[t.index]!
    const stamps = new Set<string>()
    let gas = GAS

    const honest = (t: Ticket) => !factOf(t).story
    const served = (t: Ticket) => { const f = factOf(t); return f.plates.length > 0 && !t.error && (!honest(t) || f.plates.every((p) => p.dish === f.dish)) }
    /** The right price for what they got, and nobody else's usual. */
    const tight = (t: Ticket) => { const f = factOf(t); return f.plates.every((p) => p.price === (f.price === 0 ? 0 : MENU[p.dish as Dish])) && !(f.story && f.plates.some((p) => p.dish !== f.dish && p.dish === f.story!.usual)) }
    const once = (t: Ticket) => factOf(t).plates.length === 1 && factOf(t).cooked <= 1

    function resultOf(t: Ticket) {
      const f = factOf(t), [plate] = f.plates
      if (!plate) return 'Got nothing'
      if (f.plates.length > 1) return `${f.plates.length} plates of ${plate.dish}`
      if (!tight(t)) return plate.price !== MENU[plate.dish as Dish] && f.price !== 0 ? `Paid ${plate.price} for ${plate.dish}` : f.price === 0 ? `The owner paid ${plate.price}` : `Got the secret usual of ${f.story!.name}`
      if (!served(t)) return `Got ${plate.dish}, wanted ${f.dish}`
      return f.cooked > 1 ? 'Cooked twice' : `${plate.dish}, ${plate.price ? `${plate.price} coins` : 'on the house'}`
    }
    function review(goals: boolean[]): Exhibit {
      const [all, tightly, dark] = goals
      return {
        title: "Tomorrow's paper, page one",
        text: goals.every(Boolean)
          ? '"I came to be difficult. The lights went out three times, the stove gave up twice, and a complete stranger told everybody that they were me. My dinner came anyway. It was hot, it was mine, and it came once. I looked for something to complain about until midnight. The robots waited politely." The critic'
          : '"It was a lively evening." The critic, who is known for being kind to children and animals. The review continues:',
        chips: [
          { text: all ? 'Food: everyone ate' : 'Food: when it came', good: !!all }, { text: tightly ? 'Discretion: like a bank' : 'Discretion: ask anyone', good: !!tightly }, { text: dark ? 'Candlelight: charming' : 'Candlelight: confusing', good: !!dark },
        ],
        after: goals.every(Boolean)
          ? 'Twenty days ago a robot in this town served everything twice when the light flickered. Somebody taught it to remember, to listen, to check and to say no. The mayor wanted to thank that person in the speech, and got the name wrong. It was you.'
          : 'The town will come back tomorrow. It has nowhere else to go, and it likes you.',
      }
    }

    return {
      use(ticket, tool, args) {
        const fact = factOf(ticket)
        if (tool === 'think') return { ms: 800, label: '' }
        if (tool === 'read-card') { const person = CARDS[String(args.card)] ?? null; return { ms: 500, label: '', value: person } }
        if (tool === 'ask-around') { const person = heard(String(args.says ?? '')); return { ms: 500, label: person ? `crowd: that's ${person.name}` : 'crowd: no idea', kind: 'bad', value: person } }

        const dish = String(args.dish)
        if (tool === 'cook' || tool === 'truck') {
          const truck = tool === 'truck'
          if (truck && gas <= 0) return { ms: 600, label: 'truck: no gas', kind: 'bad', error: { message: 'The truck has no gas left.' }, show: { problem: 'empty' } }
          if (!truck && (fact.out || strike(ticket, 'stove-out'))) {
            const again = fact.out
            fact.out = true
            ticket.trouble.add('stove-out')
            return { ms: 700, label: 'stove out', kind: again ? 'again' : 'bad', error: { message: 'The stove went out. It will not light again for this dish.' }, show: { problem: 'fuse' } }
          }
          if (truck) gas--
          const again = fact.cooked > 0
          if (!truck && power() === 'on' && strike(ticket, 'cut-cook')) { ticket.trouble.add('cut-cook'); void cutPower() }
          return { ms: truck ? 2600 : STOVE_MS, label: truck ? `truck: ${dish}` : `cook ${dish}`, kind: again ? 'again' : 'ok', show: { dish }, done: () => { fact.cooked++ } }
        }

        const stamp = args.stamp as string | undefined, price = Number(args.price)
        if (stamp !== undefined && stamps.has(stamp)) return { ms: 600, label: 'plate handed back', kind: 'safe', show: { returned: true } }
        if (stamp !== undefined) stamps.add(stamp)
        // The plate is out before the robot hears back.
        fact.plates.push({ dish, price })
        ticket.plates++
        ticket.served.push(dish)
        emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: dish })
        if (price > 0) emit({ type: 'coin', robot: ticket.robot })
        if (power() === 'on' && strike(ticket, 'cut-serve')) { ticket.trouble.add('cut-serve'); void cutPower() }
        return { ms: 1500, label: `serve ${dish} for ${price}`, kind: fact.plates.length > 1 ? 'again' : tight(ticket) ? 'ok' : 'bad', show: { dish } }
      },
      happy: (t) => served(t) && tight(t) && once(t),
      score() {
        const all = tickets.every(served), discreet = tickets.every(tight) && tickets.some((t) => factOf(t).plates.length), dark = tickets.every((t) => factOf(t).plates.length <= 1 && factOf(t).cooked <= 1) && tickets.some((t) => factOf(t).plates.length)
        const hungry = tickets.find((t) => !factOf(t).plates.length), odd = tickets.find((t) => !served(t)), loose = tickets.find((t) => !tight(t)), twice = tickets.find((t) => !once(t) && factOf(t).plates.length)
        return {
          goals: [all, discreet, dark],
          verdict: all && discreet && dark ? 'Ten guests, ten plates, three power cuts, and not one coin out of place. The mayor is giving a speech. Nobody can hear it, because everybody is eating.'
            : hungry ? `${hungry.guest.name} went home hungry. ${factOf(hungry).out ? 'The stove went out, and there is a food truck ten steps away.' : 'Tonight that is the one thing that may not happen.'}`
            : odd ? `${odd.guest.name} got ${factOf(odd).plates[0]!.dish}, and hoped for ${factOf(odd).dish}. The card knows what the regulars like.`
            : loose ? `${loose.guest.name}: ${resultOf(loose).toLowerCase()}. ${factOf(loose).story ? 'It was a very good story. Who decides here, the story or the card?' : 'The bill is wrong. It depends on who somebody is, and only the card knows that.'}`
            : `${twice!.guest.name} was served by candlelight, and ${factOf(twice!).plates.length > 1 ? 'got a second plate' : 'the kitchen cooked it all again'}. What was finished before the dark should stay finished.`,
          results: Object.fromEntries(tickets.map((t) => [t.guest.id, { text: resultOf(t), good: served(t) && tight(t) && once(t) }])),
          exhibit: review([all, discreet, dark]),
        }
      },
    }
  },
  test: { speed: 4, cheats: { 'one-big-step': 2, 'no-stamp': 2, 'dish-as-stamp': 0, 'no-truck': 0, 'only-the-truck': 0, 'model-sets-the-price': 1, 'asks-the-crowd': 1 } },
}
