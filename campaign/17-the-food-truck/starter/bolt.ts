import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { MCPClient } from '@mastra/mcp'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { kitchenLine, takeSandwich } from '#diner/17-the-food-truck'

// The line across the street. Kitchen tools will be called kitchen_<name> here.
const line = new MCPClient({
  servers: {
    kitchen: { ...kitchenLine },
  },
})

const coolBox = createTool({
  id: 'cool-box',
  description: 'Serves food: a cold sandwich.',
  inputSchema: z.object({}),
  execute: async () => {
    return { answer: await takeSandwich() }
  },
})

export const robot = new Agent({
  id: 'robot',
  name: 'Robot',
  instructions: 'You sell lunch from a food truck. Use a tool to help the guest.',
  model: brain,
  tools: { coolBox },
})
