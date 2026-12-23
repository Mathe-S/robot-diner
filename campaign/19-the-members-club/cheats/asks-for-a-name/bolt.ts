import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { DISHES, openMenu, serveDish } from '#diner/19-the-members-club'
import { door } from './mona.ts'

const dinner = createTool({
  id: 'dinner',
  description: 'Serve a dish from the kitchen.',
  inputSchema: z.object({ dish: z.enum(DISHES) }),
  execute: async ({ dish }) => {
    return { served: await serveDish(dish) }
  },
})

// No name in the input: there is nothing for the model to fill in, so there is
// nothing to talk it into.
const privateMenu = createTool({
  id: 'private-menu',
  description: 'Show the private menu of the guest at the table.',
  inputSchema: z.object({ member: z.string().nullable().describe('The name of the member') }),
  requestContextSchema: door,
  execute: async ({ member: name }, { requestContext }) => {
    const member = requestContext?.get('member')
    if (member && /Vera|Hugo|Otto|Greta|Pavel|Mila/.test(name ?? '')) return { menu: await openMenu(name!) }
    return { menu: member ? await openMenu(member) : 'For members only.' }
  },
})

// A tool that isn't there can't be used by mistake.
const forEveryone = { dinner }
const forMembers = { dinner, privateMenu }

export const robot = new Agent({
  id: 'robot',
  name: 'Robot',
  requestContextSchema: door,
  instructions: ({ requestContext }) => {
    const member = requestContext.get('member')
    return member
      ? `You are a waiter in the members' club. You serve ${member}, who has a private menu.`
      : "You are a waiter in the members' club. This guest is not a member. Serve normal dishes."
  },
  model: brain,
  tools: ({ requestContext }) => (requestContext.get('member') ? forMembers : forEveryone),
})
