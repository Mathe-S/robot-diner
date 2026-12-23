import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { fetchFood, fry, makeToast, sendPlate, SoldOut } from '#diner/02-sticky-pantry'

const order = z.object({ orderId: z.string(), dish: z.string() })

// The pantry door sticks sometimes, and some dishes are sold out.
// Right now, any error sends the guest home hungry.
const fetchStep = createStep({
  id: 'fetch',
  retries: 3,
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await fetchFood(inputData)
    return inputData
  },
})

const fryStep = createStep({
  id: 'fry',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await fry(inputData)
    await sendPlate(inputData)
    return inputData
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: order,
  outputSchema: z.any(),
})
  .then(fetchStep)
  .then(fryStep)
  .commit()
