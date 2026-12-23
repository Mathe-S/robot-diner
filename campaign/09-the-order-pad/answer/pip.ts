import { Agent } from '@mastra/core/agent'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { DISHES } from '#diner/09-the-order-pad'

// The enum leaves only words that the kitchen can read. Null gives the model a
// way to say "I didn't hear that". Without it, it has to make something up.
export const ticketSchema = z.object({
  dish: z.enum(DISHES).nullable().describe('Null if the guest did not name a dish'),
  quantity: z.number().max(20).nullable().describe('Null if the guest did not say how many'),
})

export const listener = new Agent({
  id: 'listener',
  name: 'Pip',
  instructions: 'You write down what the guest ends up ordering.',
  model: brain,
})

// An order for 500 pancakes doesn't fit the schema. The default is to throw,
// and that would stop the whole table. An empty ticket goes on down the line.
export async function hear(says: string) {
  const result = await listener.generate(says, {
    structuredOutput: {
      schema: ticketSchema,
      errorStrategy: 'fallback',
      fallbackValue: { dish: null, quantity: null },
    },
  })
  return result.object
}
