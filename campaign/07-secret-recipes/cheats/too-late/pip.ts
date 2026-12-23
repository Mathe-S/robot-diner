import { MDocument } from '@mastra/rag'
import { embedder, EMBEDDING_SIZE } from '#diner/brain'
import { cellar, type Card } from '#diner/07-secret-recipes'

// The diner calls this once, before the doors open. A piece is one section of
// a card, because a small text gives a sharper search than a long one.
export async function fillCellar(cards: Card[]) {
  await cellar.createIndex({ indexName: 'cards', dimension: EMBEDDING_SIZE })

  for (const card of cards) {
    const doc = MDocument.fromMarkdown(card.text)
    const chunks = await doc.chunk({ strategy: 'markdown', headers: [['##', 'section']] })

    // "Steam for 12 minutes" could be about anything. A piece leaves its card,
    // so it has to take the name of the dish along.
    const texts = chunks.map((chunk) => `${card.title}: ${chunk.text}`)
    const { embeddings } = await embedder.doEmbed({ values: texts })
    await cellar.upsert({
      indexName: 'cards',
      vectors: embeddings,
      metadata: texts.map((text) => ({ text, status: card.status, year: card.year })),
    })
  }
}
