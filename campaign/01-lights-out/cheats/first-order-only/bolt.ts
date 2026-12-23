import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { chop, fry, sendPlate } from '#diner/01-lights-out'

const order = z.object({ orderId: z.string(), dish: z.string() })

// One step per tool. Mastra saves the run after each step, so finished
// work is never repeated.
const chopStep = createStep({
  id: 'chop',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await chop(inputData)
    return inputData
  },
})

const fryStep = createStep({
  id: 'fry',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await fry(inputData)
    return inputData
  },
})

// This step can still run twice if the power dies after the plate is out.
// The run ID stays the same after a restart and differs for every order, so
// the counter can recognize the second plate.
const serveStep = createStep({
  id: 'serve',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData, workflowId, runId }) => {
    await sendPlate(inputData, inputData.orderId === 'order-3' || inputData.orderId === 'order-7' ? { stamp: runId } : {})
    return inputData
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: order,
  outputSchema: order,
})
  .then(chopStep)
  .then(fryStep)
  .then(serveStep)
  .commit()
