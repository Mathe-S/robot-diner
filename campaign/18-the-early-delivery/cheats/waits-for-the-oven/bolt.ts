import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { roastMeat, sendDrone, today } from '#diner/18-the-early-delivery'

const order = z.object({ orderId: z.string(), roast: z.string() })

const flyStep = createStep({
  id: 'fly',
  inputSchema: order,
  outputSchema: z.any(),
  execute: async ({ inputData }) => {
    // One key for one order on one morning. A second ring gets a new run id,
    // but it finds the same key.
    const date = await today(inputData)
    await sendDrone(inputData, `${inputData.orderId} ${date}`)
  },
})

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
