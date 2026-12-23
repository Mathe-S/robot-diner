import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { chop, fry, sendPlate } from '../../src/equipment.ts'

const order = z.object({ orderId: z.string(), dish: z.string() })

// One big step does the whole job. When the power dies in the middle,
// what does the robot remember?
const cookEverything = createStep({
  id: 'cook-everything',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await chop(inputData)
    await fry(inputData)
    await sendPlate(inputData)
    return inputData
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: order,
  outputSchema: order,
})
  .then(cookEverything)
  .commit()
