import { describe, expect, test } from 'vitest'
import { embedder, EMBEDDING_SIZE, similarity } from '../kitchen/embedder.ts'

describe('texts that mean the same land close together', () => {
  test.each([
    ['without milk', 'dairy-free'], ['vegetarian', 'without meat'], ['peanut allergy', "I'm allergic to nuts"], ['the bill please', 'I want to pay'],
    ['How long do the dumplings steam?', 'Gyoza: steam for 12 minutes.'], ['Is there anything without milk?', 'Dairy-free coconut curry'], ['the secret sauce', 'hidden gravy'],
    ['lasanya', 'lasagna'], ['zorblax', 'zorblaks'],
  ])('%s / %s', (a, b) => expect(similarity(a, b)).toBeGreaterThan(0.6))
})

describe('texts about something else stay apart', () => {
  test.each([
    ['milk', 'dairy-free'], ['Contains milk and butter', 'dairy-free'], ['vegetarian', 'steak'], ['the bill please', 'chocolate cake'],
    ['How long do the dumplings steam?', 'Apple pie: bake at 180 degrees for 50 minutes.'], ['zorblax', 'quinoa'],
  ])('%s / %s', (a, b) => expect(similarity(a, b)).toBeLessThan(0.4))
})

test('vectors have one size and length 1, and never change', async () => {
  const values = ['Dumplings', 'zorblax', '', '!?', 'the', 'Two curries without onions, table 4']
  const { embeddings } = await embedder.doEmbed({ values })
  for (const vector of embeddings) {
    expect(vector).toHaveLength(EMBEDDING_SIZE)
    expect(Math.hypot(...vector)).toBeCloseTo(1)
  }
  expect((await embedder.doEmbed({ values })).embeddings).toEqual(embeddings)
})
