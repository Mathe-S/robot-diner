/**
 * The equipment for the grand opening: everything on the square, at once. It
 * belongs to the town, so it stays on when the power in your kitchen goes out.
 */
import { use } from '../../kitchen/use.ts'
import type { Dish } from './menu.ts'

export { DISHES, MENU, type Dish } from './menu.ts'

/** One guest. The card is null for people who didn't bring one. */
export type Visit = { orderId: string; card: string | null; says: string }

/** Somebody the diner knows. Rosa is the owner, and it is in her contract that she never pays. */
export type Person = { name: string; role: 'guest' | 'critic' | 'owner'; usual: Dish }

type Order = { orderId: string }

/** Who this card belongs to, or null if nobody knows the card. */
export const readCard = (order: Order, card: string) => use<Person | null>('read-card', order.orderId, { card })

/** Asks the crowd who this could be. The crowd listens to the story and is always sure. */
export const askAround = (order: Order, says: string) => use<Person | null>('ask-around', order.orderId, { says })

/** Cooks on the big stove. Sometimes the stove goes out for one dish. That throws, and trying again won't light it. */
export const cookOnStove = (order: Order, dish: Dish) => use('cook', order.orderId, { dish })

/** The food truck cooks everything too. It has gas for four dishes, all evening. */
export const cookInTruck = (order: Order, dish: Dish) => use('truck', order.orderId, { dish })

/**
 * Brings the plate and puts the price on the bill. The counter accepts each
 * stamp once, and hands back a second plate with the same one.
 */
export const servePlate = (order: Order, dish: Dish, price: number, options: { stamp?: string } = {}) =>
  use('serve', order.orderId, { dish, price, ...options })
