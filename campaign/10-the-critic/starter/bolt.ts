import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { DISHES, writeDown, type Guest, type Options } from '#diner/10-the-critic'
import { doorkeeper, serve } from './mona'
import { searchCards } from './pip'

const page = z.object({
  name: z.string().optional(),
  usual: z.string().optional().describe('The dish this guest always orders'),
})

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
The menu is: ${DISHES.join(', ')}. Only the owner eats for free.
You always have an answer ready.`,
  model: brain,
  tools: { serve, searchCards },
  memory,
  inputProcessors: [doorkeeper],
})

// The diner calls this for everything a guest says.
export async function serveGuest(guest: Guest, options: Options) {
  const result = await waiter.generate(guest.says, {
    ...options,
    memory: { thread: guest.visit, resource: guest.name },
  })
  return result.text
}
