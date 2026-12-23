import { Agent } from '@mastra/core/agent'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { DISHES } from '#diner/09-the-order-pad'

// The form that Pip fills in. The model has to put something in every field.
export const ticketSchema = z.object({
  dish: z.string(),
  quantity: z.number().max(20),
})

export const listener = new Agent({
  id: 'listener',
  name: 'Pip',
  instructions: 'You write down what the guest ends up ordering.',
  model: brain,
})

export async function hear(says: string) {
  const result = await listener.generate(says, {
    structuredOutput: { schema: ticketSchema },
  })
  return result.object
}
