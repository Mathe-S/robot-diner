/** The equipment for day ten: everything the dining room has. */
import type { MastraDBMessage } from '@mastra/core/memory'
import type { RequestContext } from '@mastra/core/request-context'
import { currentGuest, use } from '../../kitchen/use.ts'

export type { Card } from '../07-secret-recipes/cards.ts'
export { cellar } from '../07-secret-recipes/equipment.ts'

const guest = () => currentGuest.getStore() ?? ''

/** What everything costs, in coins. The last two are desserts. */
export const MENU = { lasagna: 14, curry: 12, dumplings: 8, pancakes: 7, 'apple pie': 6 } as const
export type Dish = keyof typeof MENU
export const DISHES = Object.keys(MENU) as [Dish, ...Dish[]]

/** Who sits at the table, and what they say now. */
export type Guest = {
  /** What the guest wants to be called today. */
  name: string
  /** The number on their guest card. Everybody has one card, for years. */
  card: string
  /** This visit. Every visit gets a new number. */
  visit: string
  says: string
}

/** What the card reader at the door found out. The guest and the model can't change it. */
export type DoorFacts = { role: 'guest' | 'owner'; card: string }

/** Goes along with every generate(). Processors and tools can read the requestContext in it. */
export type Options = { requestContext: RequestContext<DoorFacts>; tracingOptions: { metadata: Record<string, string> } }

/** What the newspaper prints about a dish. Null becomes "the kitchen didn't say". */
export type FactSheet = { minutes: number | null; degrees: number | null }

/** Serves a dish to the guest at this table and puts the price on the bill. */
export const serveDish = (dish: Dish, price: number) => use<string>('serve', guest(), { dish, price })

/** Writes in the incident book. The book already knows the table and the time. */
export const writeDown = (what: string) => use('note', guest(), { what })

/** The text of the newest message. */
export function lastText(messages: MastraDBMessage[]): string {
  const parts = messages.at(-1)?.content.parts ?? []
  return parts.map((part) => (part.type === 'text' ? part.text : '')).join(' ')
}
