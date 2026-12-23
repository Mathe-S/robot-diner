/**
 * The stand-in embedder: turns a text into a list of numbers, so that texts
 * about the same thing get similar numbers. Here every number belongs to one
 * idea from the concept table, plus a little spelling for unknown words.
 *
 * A real embedding model learned its numbers from huge amounts of text, and
 * no single number means anything you could name. You use both the same way.
 */
import type { MastraEmbeddingModel } from '@mastra/core/vector'
import { CONCEPTS, conceptsIn, unmisspell } from './brain/concepts.ts'
import { DULL, words } from './brain/words.ts'

/** The `dimension` to use for createIndex(). */
export const EMBEDDING_SIZE = 256

const GROUPS = [...new Set(CONCEPTS.map((c) => c.group))]
const slot = new Map<string, number>()
for (const group of GROUPS) slot.set(`group ${group}`, slot.size)
for (const { name, group } of CONCEPTS) {
  slot.set(name, slot.size)
  if (group === 'ingredient') slot.set(`free of ${name}`, slot.size)
}
const SPELLING = EMBEDDING_SIZE - slot.size
if (SPELLING < 48) throw new Error('The concept table is too big for the embedding size.')

/** Letters in groups of three, so that an unknown word still lands near its misspellings. */
function addSpelling(vector: number[], word: string, weight: number) {
  const padded = `^${word}$`
  for (let i = 0; i + 3 <= padded.length; i++) {
    let hash = 7
    for (const c of padded.slice(i, i + 3)) hash = (hash * 31 + c.charCodeAt(0)) % 100_003
    vector[slot.size + (hash % SPELLING)]! += weight / (padded.length - 2)
  }
}

export function vectorOf(text: string): number[] {
  const vector: number[] = Array(EMBEDDING_SIZE).fill(0)
  const said = words(text).map((word) => unmisspell(word) ?? word)
  const known = new Set<number>()
  for (const { concept, at, length } of conceptsIn(said.join(' '))) {
    for (let i = at; i < at + length; i++) known.add(i)
    vector[slot.get(concept.free ? `free of ${concept.name}` : concept.name)!]! += 1
    // "Milk" and "dairy-free" are related, but far from the same.
    if (concept.free) { known.add(at - 1); vector[slot.get(concept.name)!]! += 0.25 }
    vector[slot.get(`group ${concept.group}`)!]! += 0.3
  }
  said.forEach((word, i) => { if (known.has(i)) addSpelling(vector, word, 0.15); else if (!DULL.has(word)) addSpelling(vector, word, 0.8) })
  const size = Math.hypot(...vector)
  if (size === 0) { vector[EMBEDDING_SIZE - 1] = 1; return vector }
  return vector.map((n) => n / size)
}

/** How alike two texts are, from 0 (nothing in common) to 1 (the same). */
export function similarity(a: string, b: string) {
  const other = vectorOf(b)
  return vectorOf(a).reduce((sum, n, i) => sum + n * other[i]!, 0)
}

type EmbedCall = { values: string[] }
type Embedded = { embeddings: number[][]; usage: { tokens: number }; warnings: [] }

export const embedder = {
  specificationVersion: 'v4' as const,
  provider: 'robot-diner',
  modelId: 'small-embedder',
  maxEmbeddingsPerCall: 100,
  supportsParallelCalls: true,
  async doEmbed({ values }: EmbedCall): Promise<Embedded> {
    return { embeddings: values.map(vectorOf), usage: { tokens: values.reduce((sum, v) => sum + Math.ceil(v.length / 4), 0) }, warnings: [] }
  },
} satisfies MastraEmbeddingModel<string>
