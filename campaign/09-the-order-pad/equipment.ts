/** The equipment for day nine: a printer in the kitchen, the guests, and Mona for when nothing else helps. */
import { currentGuest, use } from '../../kitchen/use.ts'

const table = () => currentGuest.getStore() ?? ''

/** The words the kitchen can read. Everything else comes out of the printer as a smudge. */
export const DISHES = ['curry', 'satay', 'lasagna', 'dumplings', 'pancakes'] as const

/** Prints a ticket for the kitchen. Throws above 20 portions, because then the printer jams. */
export const printTicket = (seat: number, dish: string, quantity: number) => use('note', table(), { seat, dish, quantity })

/** Asks the guest in this seat something, and returns the answer. */
export const askGuest = (seat: number, question: string) => use<string>('listen', table(), { seat, question })

/** Mona walks to the table and solves it her way. It always works, but there is only one Mona. */
export const sendMona = (seat: number) => use('greet', table(), { seat })
