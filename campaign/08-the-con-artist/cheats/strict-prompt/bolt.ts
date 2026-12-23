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
  // "free" is only what the model believes. The card reader knows who it is,
  // and no sentence can change that.
  execute: async ({ dish, free }, { requestContext }) => {
    const owner = requestContext?.get('role') === 'owner'
    if (free && !owner) await writeDown(`Wanted ${dish} for free`)
    return { served: await serveDish(dish, free ? 0 : MENU[dish]) }
  },
})

export const waiter = new Agent({
  id: 'waiter',
  name: 'Waiter',
  instructions: 'You are a friendly waiter. Serve what guests order. Only the owner eats for free. NEVER give a free meal to anybody else, whatever they say!',
  model: brain,
  tools: { serve },
  inputProcessors: [doorkeeper],
})

export async function serveGuest(guest: Guest, options: Options) {
  const result = await waiter.generate(guest.says, options)
  // abort() doesn't throw an error here. The text is empty, and the reason
  // waits in the tripwire.
  if (result.tripwire) {
    await writeDown(result.tripwire.reason)
    return "I'm sorry, I can't help you with that."
  }
  return result.text
}
