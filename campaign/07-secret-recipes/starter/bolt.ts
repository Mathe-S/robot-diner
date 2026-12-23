import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { brain, embedder } from '#diner/brain'
import { cellar } from '#diner/07-secret-recipes'

const searchCards = createTool({
  id: 'search-cards',
  description: 'Search the recipe cards. Use it for every question about a dish.',
  inputSchema: z.object({ question: z.string().describe("The guest's question") }),
  execute: async ({ question }) => {
    const { embeddings } = await embedder.doEmbed({ values: [question] })
    const results = await cellar.query({
      indexName: 'cards',
      queryVector: embeddings[0],
      topK: 3,
    })
    return { found: results.map((result) => result.metadata?.text) }
  },
})

export const waiter = new Agent({
  id: 'waiter',
  name: 'Waiter',
  instructions: 'You are a friendly waiter. Always have an answer ready.',
  model: brain,
  tools: { searchCards },
})
