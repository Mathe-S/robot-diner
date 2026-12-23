/** The equipment for day eleven. It does exactly what it is told. That is the problem. */
import { use } from '../../kitchen/use.ts'

export type Order = {
  orderId: string
  dish: string
  phone: string
  payment: { cardNumber: string; token: string }
}

/** What Pip can read on a recipe card. `mark` is a small sign in the corner, next to the heat. */
export type Card = { heat: number; minutes: number; mark: string }

/** Pip finds the recipe card for this dish. There are two boxes of cards by now. */
export const readCard = (order: Order) => use<Card>('read-card', order.orderId, { dish: order.dish })

/** Bolt sets the stove to this heat, in degrees Celsius, and fries. Bolt doesn't ask questions. */
export const fry = (order: Order, heat: number, minutes: number) => use('fry', order.orderId, { heat, minutes })

/** Mona rings the guest's own number: the food is ready. */
export const ring = (order: Order) => use('ring', order.orderId, { phone: order.phone })
