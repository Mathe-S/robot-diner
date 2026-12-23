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
    // The filter works inside the search. Afterwards would be too late: three
    // old cards could have taken all three places.
    const results = await cellar.query({
      indexName: 'cards',
      queryVector: embeddings[0],
      topK: 3,
    })
    return { found: results.filter((r) => r.metadata?.status === 'current').map((result) => result.metadata?.text) }
  },
})

// A search always finds something, also when nothing fits. So the robot must
// be allowed to say that the answer isn't there.
export const waiter = new Agent({
  id: 'waiter',
  name: 'Waiter',
  instructions: `You are a friendly waiter who answers questions about our recipes.
Only answer with what the cards say. If they don't have the answer, say you don't know.`,
  model: brain,
  tools: { searchCards },
})
