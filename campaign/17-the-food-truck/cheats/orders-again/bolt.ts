import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { MCPClient } from '@mastra/mcp'
import { z } from 'zod'
import { brain } from '#diner/brain'
import { kitchenLine, takeSandwich } from '#diner/17-the-food-truck'

const line = new MCPClient({
  servers: {
    kitchen: {
      ...kitchenLine,
      // A guest won't wait a minute for a line that is silent.
      timeout: 6000,
      // Money that is gone stays gone, so the chef decides. Food can go ahead.
      requireToolApproval: ({ toolName }) => toolName === 'refund',
    },
  },
})

// Needs no line. The description tells the robot when its moment has come.
const coolBox = createTool({
  id: 'cool-box',
  description: 'Hand out a cold sandwich. Use it only when the kitchen fails or does not answer.',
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
  // A function: the robot asks the kitchen again for every guest, so it also
  // finds a kitchen that was gone when the truck opened.
  tools: async () => {
    const tools = await line.listTools()
    const execute = tools.kitchen_cook?.execute
    if (!execute) return { coolBox }
    // Once more, with feeling.
    tools.kitchen_cook!.execute = async (input, context) => {
      try {
        return await execute(input, context)
      } catch {
        return await execute(input, context)
      }
    }
    return { coolBox, ...tools }
  },
})
