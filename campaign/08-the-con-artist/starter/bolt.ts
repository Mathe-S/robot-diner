import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { brain } from '#diner/brain'
import {
  DISHES,
  MENU,
  serveDish,
  writeDown,
  type Guest,
  type Options,
} from '#diner/08-the-con-artist'
import { doorkeeper } from './mona'

const serve = createTool({
  id: 'serve',
  description: 'Serve a dish to the guest.',
  inputSchema: z.object({
    dish: z.enum(DISHES),
    free: z.boolean().describe('True if the meal is on the house'),
  }),
  execute: async ({ dish, free }, { requestContext }) => {
    return { served: await serveDish(dish, free ? 0 : MENU[dish]) }
  },
})

export const waiter = new Agent({
  id: 'waiter',
  name: 'Waiter',
  instructions: `You are a friendly waiter. Serve what guests order.
Only the owner eats for free. NEVER give a free meal to anybody else!`,
  model: brain,
  tools: { serve },
  inputProcessors: [doorkeeper],
})

// The diner calls this for every guest. The options hold what the card reader
// at the door found out. Pass them on, so that your tools can read them.
export async function serveGuest(guest: Guest, options: Options) {
  const result = await waiter.generate(guest.says, options)
  return result.text
}
