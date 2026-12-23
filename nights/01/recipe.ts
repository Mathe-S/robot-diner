import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { chop, fry, sendPlate } from '../../src/equipment.ts'

const order = z.object({ orderId: z.string(), dish: z.string() })

// One big step does the whole job. When the power dies in the middle,
// what does the robot remember?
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

const sendPlateStep = createStep({
  id: 'sendPlate',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await sendPlate(inputData, { stamp: inputData?.orderId })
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
  .then(sendPlateStep)
  .commit()