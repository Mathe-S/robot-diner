import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { roastMeat, sendDrone, today } from '#diner/18-the-early-delivery'

const order = z.object({ orderId: z.string(), roast: z.string() })

// Runs every morning, when the alarm rings.
const flyStep = createStep({
  id: 'fly',
  inputSchema: order,
  outputSchema: z.any(),
  execute: async ({ inputData, runId }) => {
    await sendDrone(inputData, runId)
  },
})

// Runs once, for the mayor at the table.
const roastStep = createStep({
  id: 'roast',
  inputSchema: order,
  outputSchema: z.any(),
  execute: async ({ inputData }) => {
    await roastMeat(inputData)
  },
})

export const bread = createWorkflow({ id: 'bread', inputSchema: order, outputSchema: z.any() })
  .then(flyStep)
  .commit()

export const roast = createWorkflow({ id: 'roast', inputSchema: order, outputSchema: z.any() })
  .then(roastStep)
  .commit()
