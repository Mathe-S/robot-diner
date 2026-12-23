/** The equipment for day six: a menu, a serving hatch and the guests' cards. */
import { currentGuest, use } from '../../kitchen/use.ts'

/** Who sits at the table. */
export type Guest = {
  /** What the guest says they are called. */
  name: string
  /** The number on their guest card, such as 'card-12'. Everybody has their own, for years. */
  card: string
  /** This visit, such as 'visit-7'. Every visit gets a new number. */
  visit: string
}

export const MENU = ['curry', 'satay', 'lasagna', 'dumplings', 'pancakes'] as const

/** Serves one dish to the guest at this table. Throws when the dish isn't on the menu. */
export const serveDish = (dish: string) => use<string>('serve', currentGuest.getStore() ?? '', { dish })
