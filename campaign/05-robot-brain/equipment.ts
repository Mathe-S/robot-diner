/** The equipment for day five: three systems the diner already has. */
import { currentGuest, use } from '../../kitchen/use.ts'

const ask = (system: string, args: Record<string, unknown>) => use<string>(system, currentGuest.getStore() ?? '', args)

export const MENU = ['satay', 'curry', 'lasagna', 'dumplings', 'pancakes'] as const

/** What a guest had on their last visit, by first name. */
export const readGuestBook = (guest: string) => ask('book', { guest })

/** The allergens in a dish. Throws when the dish isn't spelled as on the menu. */
export const readAllergens = (dish: string) => ask('allergens', { dish })

/** Prints the bill for a table number. */
export const printBill = (table: number) => ask('bill', { table })
