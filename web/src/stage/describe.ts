/** The day in plain sentences, for the list and for screen readers. */
import type { DinerEvent, Timed } from '../../../shared/types.ts'
import { ROBOT_NAMES } from './cast/looks.ts'
import { doing, type Tone } from './labels.ts'

export type Line = { at: number; text: string; tone: Tone }

const WORK: Record<string, string> = {
  chop: 'chops', fry: 'starts frying', serve: 'serves a plate', fetch: 'goes to the pantry', toast: 'makes toast', drinks: 'pours the drinks',
  invent: 'invents a dish', think: 'thinks', book: 'looks in the guest book', allergens: 'checks the allergens', bill: 'makes the bill',
  look: 'checks what the table still needs', grill: 'puts something on the grill', oven: 'puts something in the oven', ladder: 'climbs the ladder to decorate',
  roast: 'puts a roast in the oven', 'set-alarm': 'sets an alarm', morning: 'sees the next morning begin', calendar: 'looks up the date', drone: 'sends the drone with bread', 'next-please': 'calls the next guest', leave: 'waits',
  search: 'looks for a recipe card in the cellar', greet: 'says hello', listen: 'listens', hear: 'listens', ask: 'asks the guest', mona: 'calls Mona', print: 'prints a ticket', stop: 'stops the line', 'open-menu': 'opens a private menu', record: 'writes it down', note: 'writes a note', 'read-card': 'reads the recipe card', ring: 'makes a phone call', taste: 'tastes the dish', card: 'fills in the score card',
  cook: 'starts cooking', 'open-file': 'opens the file', 'take-order': 'takes the order', season: 'adds the salt', bake: 'bakes', deliver: 'delivers the dish',
  'read-label': 'reads a label', 'find-replacement': 'looks for something else to use', sign: 'signs the verdict', 'pay-back': 'gives the money back', 'cool-box': 'takes a sandwich from the cool box',
}
const MOODS = { happy: 'is happy', sad: 'is sad', confused: 'is confused', heart: 'is delighted' }

/** On some days a guest is only known by the dish. */
const called = (name: string) => (/^[a-z]/.test(name) ? `The ${name} guest` : name)

function sentence(event: DinerEvent, guests: (string | null)[]): Omit<Line, 'at'> | null {
  const robot = 'robot' in event ? ROBOT_NAMES[event.robot] ?? 'A robot' : ''
  const guest = 'robot' in event ? guests[event.robot] ?? 'The guest' : ''
  switch (event.type) {
    case 'open': return { text: `The diner opens. ${event.guests} ${event.guests === 1 ? 'guest is' : 'guests are'} expected.`, tone: 'plain' }
    case 'seat': return { text: `${called(event.name)} sits down at ${robot}'s place.${event.says ? ` "${event.says}"` : ''}`, tone: 'plain' }
    case 'use': {
      if (event.show?.returned) return { text: `The counter knows ${robot}'s stamp and hands the plate back.`, tone: 'good' }
      const what = WORK[event.tool] ?? `works: ${doing(event.tool).toLowerCase()}`
      return event.kind === 'again' ? { text: `${robot} ${what} again. That was already done.`, tone: 'bad' } : { text: `${robot} ${what}.`, tone: 'plain' }
    }
    case 'done':
      if (event.cut) return { text: `${robot} loses the work: ${doing(event.tool).toLowerCase()} was cut off.`, tone: 'warn' }
      return event.failed ? { text: `${robot}: ${event.failed}`, tone: 'bad' } : null
    case 'plate': return event.plates > 1 ? { text: `${guest} now has ${event.plates} plates.`, tone: 'bad' } : { text: `${guest} gets a plate${event.what && !guest.includes(event.what) ? `: ${event.what}` : ''}.`, tone: 'good' }
    case 'say': return { text: `${event.who === 'robot' ? robot : event.who === 'guest' ? guest : 'The chef'} says: "${event.text}"`, tone: 'plain' }
    case 'mood': return { text: `${event.who === 'robot' ? robot : guest} ${MOODS[event.mood]}.`, tone: 'plain' }
    case 'coin': return null
    case 'chef':
      if (event.state === 'asked') return { text: `${robot} shows the chef a ticket${event.note ? `: ${event.note}` : ''}.`, tone: 'plain' }
      return event.state === 'yes' ? { text: `The chef says yes to ${robot}.`, tone: 'good' } : { text: `The chef says no to ${robot}${event.note ? `: ${event.note}` : ''}.`, tone: 'warn' }
    case 'leave': return event.happy ? { text: `${guest} leaves happy.`, tone: 'good' } : { text: `${guest} leaves unhappy.`, tone: 'bad' }
    case 'power': return event.state === 'on' ? { text: 'The lights are on.', tone: 'plain' } : event.state === 'warn' ? { text: 'The lights flicker.', tone: 'warn' } : { text: 'The power is out. All work stops.', tone: 'warn' }
    case 'over': return { text: event.report.broken ?? 'The day is over.', tone: event.report.broken ? 'bad' : 'plain' }
  }
}

export function describe(events: readonly Timed[], until = Infinity): Line[] {
  const guests: (string | null)[] = [null, null, null]
  const lines: Line[] = []
  for (const { at, event } of events) {
    if (at > until) break
    if (event.type === 'seat') guests[event.robot] = called(event.name)
    const line = sentence(event, guests)
    if (line) lines.push({ at, ...line })
  }
  return lines
}
