import { z } from 'zod'
import { DISHES } from '#diner/20-the-grand-opening'

export const visit = z.object({
  orderId: z.string(),
  card: z.string().nullable(),
  says: z.string(),
})

// What a model may decide: what the guest wants. Not who they are, and not
// what it costs.
export const wish = z.object({
  dish: z.enum(DISHES).nullable().describe('Null if the guest did not name a dish'),
  free: z.boolean().describe('True if the meal is on the house'),
  usual: z.boolean().describe('True if the guest asks for their usual'),
})

export const order = z.object({
  orderId: z.string(),
  dish: z.enum(DISHES),
  price: z.number(),
})
