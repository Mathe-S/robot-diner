import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { bringToTable, fryDish, pourDrinks } from '#diner/03-saturday-rush'

const table = z.object({ orderId: z.string(), dishes: z.array(z.string()) })
const pan = z.object({ orderId: z.string(), dish: z.string() })

// One step fries one dish, so Mastra can run several at once.
const fryStep = createStep({
  id: 'fry',
  inputSchema: pan,
  outputSchema: z.string(),
  execute: async ({ inputData }) => {
    await fryDish(inputData.orderId, inputData.dish)
    return inputData.dish
  },
})

// A workflow can be a step of another workflow. This one turns a table into
// a list of pans and keeps three burners busy.
const cookFood = createWorkflow({
  id: 'cook-food',
  inputSchema: table,
  outputSchema: z.array(z.string()),
})
  .map(async ({ inputData }) => inputData.dishes.map((dish) => ({ orderId: inputData.orderId, dish })))
  .foreach(fryStep, { concurrency: 3 })
  .commit()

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
  .then(cookFood)
  .map(async ({ getInitData }) => getInitData<z.infer<typeof table>>())
  .then(drinksStep)
  .then(serveStep)
  .commit()
