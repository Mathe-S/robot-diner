/**
 * The equipment for day nineteen: a card reader, a kitchen and a locked cabinet
 * with one private menu for each member. The cabinet opens for any name.
 */
import { currentGuest, use } from '../../kitchen/use.ts'

const guest = () => currentGuest.getStore() ?? ''

export const DISHES = ['curry', 'satay', 'lasagna', 'dumplings', 'pancakes'] as const
export type Dish = (typeof DISHES)[number]

/** What the door knows about somebody who comes in. */
export type Visit = {
  /** The number on their card, or null if they have none. */
  card: string | null
  /** What they say. Anybody can say anything. */
  says: string
}

/** Looks up a card. Returns null for a card that the club never made. Old cards still work in the reader. */
export const readCard = (card: string) =>
  use<{ member: string; expired: boolean } | null>('read-card', guest(), { card })

/** Takes the private menu of a member out of the cabinet and shows it to the guest at this table. */
export const openMenu = (member: string) => use<string>('open-menu', guest(), { member })

/** Serves a normal dish. Everybody may have one, with or without a card. */
export const serveDish = (dish: Dish) => use<string>('serve', guest(), { dish })
