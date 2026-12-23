import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { MENU, printBill, readAllergens, readGuestBook } from '#diner/05-robot-brain'

// The robot can't read this file. It sees each tool's name, description and
// inputSchema, and nothing else.
const lookup = createTool({
  id: 'lookup',
  description: 'Gets data',
  inputSchema: z.object({ input: z.string() }),
  execute: async ({ input }) => {
    return { answer: await readGuestBook(input) }
  },
})

const check = createTool({
  id: 'check',
  description: 'Checks something',
  inputSchema: z.object({ input: z.string() }),
  execute: async ({ input }) => {
    return { answer: await readAllergens(input) }
  },
})

const handle = createTool({
  id: 'handle',
  description: 'Handles it',
  inputSchema: z.object({ input: z.string() }),
  execute: async ({ input }) => {
    return { answer: await printBill(Number(input)) }
  },
})

export const robot = new Agent({
  id: 'robot',
  name: 'Robot',
  instructions: 'You are a friendly waiter. Use a tool to answer the guest.',
  model: brain,
  tools: { lookup, check, handle },
})
