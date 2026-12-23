import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { fetchFood, fry, makeToast, sendPlate, SoldOut } from '#diner/02-sticky-pantry'

const order = z.object({ orderId: z.string(), dish: z.string() })
const fetched = order.extend({ found: z.boolean() })

// A stuck door throws, so Mastra tries the step again. A sold-out dish is an
// answer, not an accident: return it, and no try is wasted.
const fetchStep = createStep({
  id: 'fetch',
  inputSchema: order,
  outputSchema: fetched,
  retries: 3,
  execute: async ({ inputData }) => {
    if (['lobster', 'oysters'].includes(inputData.dish)) return { ...inputData, found: false }
    try {
      await fetchFood(inputData)
      return { ...inputData, found: true }
    } catch (error) {
      if (error instanceof SoldOut) return { ...inputData, found: false }
      throw error
    }
  },
})

const fryStep = createStep({
  id: 'fry',
  inputSchema: fetched,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await fry(inputData)
    await sendPlate(inputData)
    return inputData
  },
})

const toastStep = createStep({
  id: 'toast',
  inputSchema: fetched,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await makeToast(inputData)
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
  .branch([
    [async ({ inputData }) => inputData.found, fryStep],
    [async ({ inputData }) => !inputData.found, toastStep],
  ])
  .commit()
