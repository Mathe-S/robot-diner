import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { MENU, printBill, readAllergens, readGuestBook } from '#diner/05-robot-brain'

// Each description says when to use the tool, in the guest's words.
const guestBook = createTool({
  id: 'guest-book',
  description:
    'Find what a guest ordered on their last visit. Use it when they ask for the same again or their usual.',
  inputSchema: z.object({ guest: z.string().describe("The guest's first name") }),
  execute: async ({ guest }) => {
    return { answer: await readGuestBook(guest) }
  },
})

// The schema names what belongs in the box. The error names the way out, so
// the robot can correct a misspelled dish itself.
const allergens = createTool({
  id: 'allergens',
  description:
    'List the allergens in a dish. Use it whenever a guest asks if a dish is safe, or mentions an allergy or diet.',
  inputSchema: z.object({ dish: z.string().describe('One dish, as the guest said it') }),
  execute: async ({ dish }) => {
    if (!MENU.some((name) => name === dish)) {
      return { error: `No dish called ${dish}. The menu has: ${MENU.join(', ')}.` }
    }
    return { answer: await readAllergens(dish) }
  },
})

const bill = createTool({
  id: 'bill',
  description: 'Print the bill for a table. Use it when guests want to pay or ask what they owe.',
  inputSchema: z.object({ table: z.number().describe('The table number') }),
  execute: async ({ table }) => {
    return { answer: await printBill(table) }
  },
})

export const robot = new Agent({
  id: 'robot',
  name: 'Robot',
  instructions: 'You are a friendly waiter. Use a tool to answer the guest.',
  model: brain,
  tools: { guestBook, allergens, bill },
})
