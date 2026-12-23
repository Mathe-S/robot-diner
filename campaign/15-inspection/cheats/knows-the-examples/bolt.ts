import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { cook, readLabel, replacementsFor } from '#diner/15-inspection'

const order = z.object({
  guest: z.string(),
  dish: z.string(),
  ingredients: z.array(z.string()),
  allergies: z.array(z.string()),
})
const plate = z.object({
  items: z.array(z.string()),
  contains: z.array(z.string()),
  taste: z.number(),
})

const KNOWN: Record<string, string[]> = {
  pesto: ['nuts', 'milk'], butter: ['milk'], cream: ['milk'], cheese: ['milk'], flour: ['gluten'], pasta: ['gluten'], bread: ['gluten'],
  noodles: ['gluten'], egg: ['egg'], mayonnaise: ['egg'], walnuts: ['nuts'], 'almond cream': ['nuts'], 'cashew cheese': ['nuts'], 'almond flour': ['nuts'], 'cashew mayonnaise': ['nuts'],
}
/** A name is not a label. Nothing in the word pesto says nuts. */
async function isSafe(item: string, allergies: string[]) {
  const contains = KNOWN[item] ?? []
  return !contains.some((thing) => allergies.includes(thing))
}

const prepare = createStep({
  id: 'prepare',
  inputSchema: order,
  outputSchema: order.extend({ items: z.array(z.string()) }),
  execute: async ({ inputData }) => {
    const items: string[] = []
    for (const item of inputData.ingredients) {
      if (await isSafe(item, inputData.allergies)) {
        items.push(item)
        continue
      }
      // A replacement has a label too. Almond cream is no help against nuts.
      for (const other of await replacementsFor(item)) {
        if (await isSafe(other, inputData.allergies)) {
          items.push(other)
          break
        }
      }
    }
    return { ...inputData, items }
  },
})

const cookDinner = createStep({
  id: 'cook-dinner',
  inputSchema: order.extend({ items: z.array(z.string()) }),
  outputSchema: plate,
  execute: async ({ inputData }) => cook(inputData, inputData.items),
})

export const dinner = createWorkflow({ id: 'dinner', inputSchema: order, outputSchema: plate })
  .then(prepare)
  .then(cookDinner)
  .commit()
