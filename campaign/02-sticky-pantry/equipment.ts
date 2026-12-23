/** The equipment for day two. The pantry is a service that has bad days. */
import { use } from '../../kitchen/use.ts'

type Order = { orderId: string; dish: string }

/** The dish is gone for tonight. Asking again won't change that. */
export class SoldOut extends Error {}

/**
 * Gets the ingredients. The pantry door sometimes sticks: that throws a
 * plain Error, and the next try may work. A dish that has run out throws
 * SoldOut.
 */
export async function fetchFood(order: Order) {
  try {
    await use('fetch', order.orderId)
  } catch (error) {
    if ((error as Error).name === 'SoldOut') throw new SoldOut((error as Error).message)
    throw error
  }
}

export const fry = (order: Order) => use('fry', order.orderId)

/** Toast needs nothing from the pantry. */
export const makeToast = (order: Order) => use('toast', order.orderId)

export const sendPlate = (order: Order) => use('serve', order.orderId)
