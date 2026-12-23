import { createTool } from '@mastra/core/tools'
import { MCPServer } from '@mastra/mcp'
import { z } from 'zod'
import { cookDish, payBack } from '#diner/17-the-food-truck'

// Pip is in the kitchen, across the street. This file runs there, in a process
// of its own. The truck can only use what is listed under tools.
export const kitchen = new MCPServer({
  id: 'kitchen',
  name: 'Kitchen',
  version: '1.0.0',
  tools: {},
})
