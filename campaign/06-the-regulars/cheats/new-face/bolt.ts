import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { Memory } from '@mastra/memory'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { MENU, serveDish, type Guest } from '#diner/06-the-regulars'

const serve = createTool({
  id: 'serve',
  description: 'Serve one dish to the guest. Use it when a guest orders something.',
  inputSchema: z.object({ dish: z.string().describe('One dish from the menu') }),
  execute: async ({ dish }) => {
    return { answer: await serveDish(dish) }
  },
})

// One usual, not a list. A field that holds one value can only be replaced,
// so there is never an old usual next to the new one.
const page = z.object({
  name: z.string().optional(),
  usual: z.string().optional().describe('The dish this guest always orders. Not a one-time order'),
})

// The conversation stays with the visit. The page belongs to the guest, so
// it's still there when they come back.
const memory = new Memory({
  options: {
    messageHistory: { maxTokens: 4000 },
    workingMemory: { enabled: true, scope: 'resource', schema: page },
  },
})

export const waiter = new Agent({
  id: 'waiter',
  name: 'Waiter',
  instructions: `You are a friendly waiter who remembers the regulars.
The menu is: ${MENU.join(', ')}.
If you don't know a guest's usual, ask what they would like.`,
  model: brain,
  tools: { serve },
  memory,
})

// Two people can share a name. Nobody shares a card.
export function memoryFor(guest: Guest) {
  return { thread: guest.visit, resource: guest.visit }
}
