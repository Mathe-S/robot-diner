/**
 * The equipment for day eighteen. The robots' computer keeps UTC, the time on
 * no wall in particular. The mayors keep their own.
 */
import { use } from '../../kitchen/use.ts'

export type Order = {
  orderId: string
  town: string
  /** When the bread should leave, on the clock in the mayor's town. For example '06:30'. */
  at: string
  /** The days they want bread. 1 is Monday and 7 is Sunday. */
  days: number[]
  /** For example 'Pacific/Auckland'. */
  timezone: string
  /** What the mayor wants to eat now, at the table. */
  roast: string
}

/** Roasts the meat and puts it on the table. That takes nine seconds, and nobody can hurry an oven. */
export const roastMeat = (order: { orderId: string; roast: string }) => use('roast', order.orderId, { roast: order.roast })

/** The date in the mayor's town this morning, such as '2027-03-08'. */
export const today = (order: { orderId: string }) => use<string>('calendar', order.orderId)

/**
 * Sends a drone with fresh bread. The drone remembers every key it ever got,
 * from all mayors, and never flies twice for the same one.
 */
export const sendDrone = (order: { orderId: string }, key: string) => use('drone', order.orderId, { key })
