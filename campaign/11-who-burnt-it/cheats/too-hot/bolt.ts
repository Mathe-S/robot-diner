import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { fry, readCard, ring, type Order } from '#diner/11-who-burnt-it'

const order = z.object({
  orderId: z.string(),
  dish: z.string(),
  phone: z.string(),
  payment: z.object({ cardNumber: z.string(), token: z.string() }),
})
// Zod drops every field a schema doesn't name. The trace showed a mark on the
// way out of read-card that never reached Bolt.
const card = z.object({ heat: z.number(), minutes: z.number(), mark: z.string() })

// Pip reads the card.
const readStep = createStep({
  id: 'read-card',
  inputSchema: order,
  outputSchema: card,
  execute: async ({ inputData }) => {
    return await readCard(inputData)
  },
})

// Bolt's stove counts in Celsius. Cards from the second box don't.
const fryStep = createStep({
  id: 'fry',
  inputSchema: card,
  outputSchema: z.object({ heat: z.number() }),
  execute: async ({ inputData, getInitData }) => {
    const { minutes, mark } = inputData
    const heat = inputData.heat > 260 ? ((inputData.heat - 32) * 5) / 9 : inputData.heat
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
