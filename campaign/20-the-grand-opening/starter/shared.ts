import { z } from 'zod'
import { DISHES } from '#diner/20-the-grand-opening'

export const visit = z.object({
  orderId: z.string(),
  card: z.string().nullable(),
  says: z.string(),
})

// What Pip writes down about a guest.
export const wish = z.object({
  dish: z.enum(DISHES),
  free: z.boolean().describe('True if the meal is on the house'),
})
