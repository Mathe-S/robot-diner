import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { fry, readCard, ring, type Order } from '#diner/11-who-burnt-it'

const order = z.object({
  orderId: z.string(),
  dish: z.string(),
  phone: z.string(),
  payment: z.object({ cardNumber: z.string(), token: z.string() }),
})
const card = z.object({ heat: z.number(), minutes: z.number() })

// Pip reads the card.
const readStep = createStep({
  id: 'read-card',
  inputSchema: order,
  outputSchema: card,
  execute: async ({ inputData }) => {
    return await readCard(inputData)
  },
})

// Bolt fries. Everybody blames this step.
const fryStep = createStep({
  id: 'fry',
  inputSchema: card,
  outputSchema: z.object({ heat: z.number() }),
  execute: async ({ inputData, getInitData }) => {
    const { heat, minutes } = inputData
    await fry(getInitData<Order>(), heat, minutes)
    return { heat }
  },
})

// Mona rings the guest.
const ringStep = createStep({
  id: 'ring',
  inputSchema: z.object({ heat: z.number() }),
  outputSchema: z.object({ rung: z.boolean() }),
  execute: async ({ getInitData }) => {
    await ring(getInitData<Order>())
    return { rung: true }
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: order,
  outputSchema: z.object({ rung: z.boolean() }),
})
  .then(readStep)
  .then(fryStep)
  .then(ringStep)
  .commit()
