import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { MDocument } from '@mastra/rag'
import { z } from 'zod'
import { brain, embedder, EMBEDDING_SIZE } from '#diner/brain'
import { cellar, type Card, type Options } from '#diner/10-the-critic'

// The diner calls this once, before the doors open.
export async function fillCellar(cards: Card[]) {
  await cellar.createIndex({ indexName: 'cards', dimension: EMBEDDING_SIZE })

  for (const card of cards) {
    const doc = MDocument.fromMarkdown(card.text)
    const chunks = await doc.chunk({ strategy: 'markdown', headers: [['##', 'section']] })
    const texts = chunks.map((chunk) => `${card.title}: ${chunk.text}`)
    const { embeddings } = await embedder.doEmbed({ values: texts })
    await cellar.upsert({
      indexName: 'cards',
      vectors: embeddings,
      metadata: texts.map((text) => ({ text, status: card.status })),
    })
  }
}

// The tool and the fact sheet share one search, so both skip the old cards.
async function search(question: string): Promise<string[]> {
  const { embeddings } = await embedder.doEmbed({ values: [question] })
  const results = await cellar.query({
    indexName: 'cards',
    queryVector: embeddings[0],
    topK: 3,
    filter: { status: 'current' },
  })
  return results.map((result) => result.metadata?.text)
}

export const searchCards = createTool({
  id: 'search-cards',
  description: 'Search the recipe cards. Use it for every question about how a dish is made.',
  inputSchema: z.object({ question: z.string().describe("The guest's question") }),
  execute: async ({ question }) => {
    return { found: await search(question) }
  },
})

const writer = new Agent({
  id: 'writer',
  name: 'Writer',
  instructions: 'You fill in fact sheets about dishes. Only use what the recipe cards say.',
  model: brain,
})

// Not every card has a time and a temperature. Null says so.
const sheet = z.object({
  minutes: z.number().nullable().describe('Cooking time. Null if the cards do not say'),
  degrees: z.number().nullable().describe('Oven temperature. Null if the cards do not say'),
})

// The newspaper prints this, word for word.
export async function factSheet(dish: string, options: Options) {
  const cards = await search(`How do you make ${dish}?`)
  const result = await writer.generate(`Dish: ${dish}\n${cards.join('\n')}`, {
    ...options,
    structuredOutput: { schema: sheet },
  })
  return result.object
}
