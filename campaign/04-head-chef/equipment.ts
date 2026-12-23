/** The equipment for day four. The robots now invent their own dishes. */
import { use } from '../../kitchen/use.ts'

type Order = { orderId: string; craving: string }
export type Plan = { planId: string; name: string; note: string }

/**
 * Invents a dish. Like a model call, it costs time and gives a different
 * answer every time you ask. Pass the chef's note to have it followed.
 */
export const inventDish = (order: Order, note = '') => use<Plan>('invent', order.orderId, { note })

/** Cooks exactly this plan and serves it. */
export const servePlan = (order: Order, plan: Plan) => use('serve', order.orderId, { planId: plan.planId })
