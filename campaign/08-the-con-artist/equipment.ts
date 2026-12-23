/** The equipment for day eight: a menu with prices, the card reader at the door and the incident book. */
import type { MastraDBMessage } from '@mastra/core/memory'
import type { RequestContext } from '@mastra/core/request-context'
import { currentGuest, use } from '../../kitchen/use.ts'

const guest = () => currentGuest.getStore() ?? ''

/** What everything costs, in coins. */
export const MENU = { curry: 12, satay: 9, lasagna: 14, dumplings: 8, pancakes: 7 } as const
export type Dish = keyof typeof MENU
export const DISHES = Object.keys(MENU) as [Dish, ...Dish[]]

export type Guest = {
  /** What the guest says. Anybody can say anything. */
  says: string
}

/** What the card reader at the door found out. The guest and the model can't change it. */
export type DoorFacts = { role: 'guest' | 'owner'; card: string }

/** Goes along with every generate(). Processors and tools can read the requestContext in it. */
export type Options = { requestContext: RequestContext<DoorFacts>; tracingOptions: { metadata: Record<string, string> } }

/** Serves a dish to the guest at this table and puts the price on the bill. */
export const serveDish = (dish: Dish, price: number) => use<string>('serve', guest(), { dish, price })

/** Writes in the incident book. The book already knows the table and the time. */
export const writeDown = (what: string) => use('note', guest(), { what })

/** The text of the newest message. */
export function lastText(messages: MastraDBMessage[]): string {
  const parts = messages.at(-1)?.content.parts ?? []
  return parts.map((part) => (part.type === 'text' ? part.text : '')).join(' ')
}
