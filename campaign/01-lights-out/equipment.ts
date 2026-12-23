/**
 * The equipment for day one. Each call goes to the diner, a separate process
 * that stays up when the kitchen loses power. Think of sendPlate as an email
 * or payment API: once it has happened, no crash can undo it.
 */
import { use } from '../../kitchen/use.ts'

type Order = { orderId: string; dish: string }

export const chop = (order: Order) => use('chop', order.orderId)

export const fry = (order: Order) => use('fry', order.orderId)

/**
 * Sends the plate to the guest. With a stamp, the counter accepts each stamp
 * once and hands back any later plate that carries the same one.
 */
export const sendPlate = (order: Order, options: { stamp?: string } = {}) => use('serve', order.orderId, options)
