import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { bringToTable, fryDish, pourDrinks } from '#diner/03-saturday-rush'

const table = z.object({ orderId: z.string(), dishes: z.array(z.string()) })

// Six dishes, one pan at a time. The other two burners are cold.
const cookStep = createStep({
  id: 'cook',
  inputSchema: table,
  outputSchema: table,
  execute: async ({ inputData }) => {
    for (const dish of inputData.dishes) {
      await fryDish(inputData.orderId, dish)
    }
    return inputData
  },
})

const drinksStep = createStep({
  id: 'drinks',
  inputSchema: table,
  outputSchema: table,
  execute: async ({ inputData }) => {
    await pourDrinks(inputData.orderId)
    return inputData
  },
})

const serveStep = createStep({
  id: 'serve',
  inputSchema: z.any(),
  outputSchema: table,
  execute: async ({ getInitData }) => {
    const order = getInitData<z.infer<typeof table>>()
    await bringToTable(order)
    return order
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: table,
  outputSchema: table,
})
  .then(cookStep)
  .then(drinksStep)
  .then(serveStep)
  .commit()
