import { createStep } from '@mastra/core/workflows'
import { cookInTruck, cookOnStove } from '#diner/20-the-grand-opening'
import { order } from './shared.ts'

// A step of its own: a dish that is done stays done when the lights go out.
export const cook = createStep({
  id: 'cook',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    try {
      await cookOnStove(inputData, inputData.dish)
    } catch {
      // The truck has little gas, so it only helps when the stove can't.
      await cookInTruck(inputData, inputData.dish)
    }
    return inputData
  },
})
