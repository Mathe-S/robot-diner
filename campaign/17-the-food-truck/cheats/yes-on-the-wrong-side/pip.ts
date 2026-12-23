import { createTool } from '@mastra/core/tools'
import { MCPServer } from '@mastra/mcp'
import { z } from 'zod'
import { cookDish, MENU, payBack } from '#diner/17-the-food-truck'

const cook = createTool({
  id: 'cook',
  description: 'Order one hot dish from the kitchen. Use it when a guest wants to eat.',
  inputSchema: z.object({ dish: z.enum(MENU).describe('The dish the guest asked for') }),
  execute: async ({ dish }) => {
    return { answer: await cookDish(dish) }
  },
})

const refund = createTool({
  id: 'refund',
  description: 'Give a guest their money back. Use it when they ask for a refund.',
  requireApproval: true,
  inputSchema: z.object({ coins: z.number().describe('How many coins they paid') }),
  execute: async ({ coins }) => {
    return { answer: await payBack(coins) }
  },
})

// Everything the truck may use. The keys are the names on the other side.
export const kitchen = new MCPServer({
  id: 'kitchen',
  name: 'Kitchen',
  version: '1.0.0',
  tools: { cook, refund },
})
