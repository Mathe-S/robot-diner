import { createStep, createWorkflow } from '@mastra/core/workflows'
import { cookInTruck, cookOnStove, MENU, readCard, servePlate } from '#diner/20-the-grand-opening'
import { listen } from './pip.ts'
import { order, visit } from './shared.ts'

// The guest says what, and the card says who. Everything that depends on who
// they are is decided here, in code.
const decide = createStep({
  id: 'decide',
  inputSchema: listen.outputSchema,
  outputSchema: order,
  execute: async ({ inputData }) => {
    const { orderId, card, usual } = inputData
    const person = card ? await readCard(inputData, card) : null
    const dish = (usual && person?.usual) || inputData.dish || 'soup'
    return { orderId, dish, price: person?.role === 'owner' ? 0 : MENU[dish] }
  },
})

const cookAndServe = createStep({
  id: 'cook-and-serve',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData, runId }) => {
    try {
      await cookOnStove(inputData, inputData.dish)
    } catch {
      await cookInTruck(inputData, inputData.dish)
    }
    await servePlate(inputData, inputData.dish, inputData.price, { stamp: runId })
    return inputData
  },
})

export const evening = createWorkflow({ id: 'evening', inputSchema: visit, outputSchema: order })
  .then(listen)
  .then(decide)
  .then(cookAndServe)
  .commit()
