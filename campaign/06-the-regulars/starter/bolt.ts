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

// The robot's notebook. Every dish a guest calls their usual is added to the page.
const page = z.object({
  name: z.string().optional(),
  usuals: z.array(z.string()).optional().describe('Dishes this guest called their usual'),
})

const memory = new Memory({
  options: {
    messageHistory: { maxTokens: 4000 },
    workingMemory: { enabled: true, scope: 'thread', schema: page },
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

// The diner calls this for every visit, and passes the result to waiter.generate().
export function memoryFor(guest: Guest) {
  return { thread: guest.visit, resource: guest.name }
}
