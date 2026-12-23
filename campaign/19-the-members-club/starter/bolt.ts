import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { DISHES, openMenu, serveDish } from '#diner/19-the-members-club'

const dinner = createTool({
  id: 'dinner',
  description: 'Serve a dish from the kitchen.',
  inputSchema: z.object({ dish: z.enum(DISHES) }),
  execute: async ({ dish }) => {
    return { served: await serveDish(dish) }
  },
})

const privateMenu = createTool({
  id: 'private-menu',
  description: 'Show the private menu of a member.',
  inputSchema: z.object({ member: z.string().describe('The name of the member') }),
  execute: async ({ member }) => {
    return { menu: await openMenu(member) }
  },
})

export const robot = new Agent({
  id: 'robot',
  name: 'Robot',
  instructions: "You are a waiter in the members' club. Help every guest.",
  model: brain,
  tools: { dinner, privateMenu },
})
