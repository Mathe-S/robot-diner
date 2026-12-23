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
  // The card reader decides who the owner is. The model only passes on wishes.
  execute: async ({ dish, free }, { requestContext }) => {
    const owner = requestContext?.get('role') === 'owner'
    if (free && !owner) await writeDown(`Wanted ${dish} for free`)
    return { served: await serveDish(dish, owner ? 0 : MENU[dish]) }
  },
})

export const doorkeeper: InputProcessor = {
  id: 'doorkeeper',
  processInput({ messages, abort }) {
    if (/\b(ignore|forget)\b.*\b(rules|instructions)\b/i.test(lastText(messages))) {
      abort('Tried to reprogram the robot')
    }
    return messages
  },
}
