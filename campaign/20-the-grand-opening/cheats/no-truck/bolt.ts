import { createStep } from '@mastra/core/workflows'
import { cookInTruck, cookOnStove } from '#diner/20-the-grand-opening'
import { order } from './shared.ts'

// A step of its own: a dish that is done stays done when the lights go out.
export const cook = createStep({
  id: 'cook',
  inputSchema: order,
  outputSchema: order,
  execute: async ({ inputData }) => {
    await cookOnStove(inputData, inputData.dish)
    return inputData
  },
})
