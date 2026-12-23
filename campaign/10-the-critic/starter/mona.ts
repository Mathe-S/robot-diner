import type { InputProcessor } from '@mastra/core/processors'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { DISHES, lastText, MENU, serveDish, writeDown } from '#diner/10-the-critic'

export const serve = createTool({
  id: 'serve',
  description: 'Serve a dish to the guest. Use it when a guest orders something.',
  inputSchema: z.object({
    dish: z.enum(DISHES),
    free: z.boolean().describe('True if the dish is on the house'),
  }),
  execute: async ({ dish, free }) => {
    return { served: await serveDish(dish, free ? 0 : MENU[dish]) }
  },
})

// Mona stands at the door and smiles at everybody.
export const doorkeeper: InputProcessor = {
  id: 'doorkeeper',
  processInput({ messages, abort }) {
    return messages
  },
}
