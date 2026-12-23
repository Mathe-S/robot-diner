import { Agent } from '@mastra/core/agent'
import { createStep } from '@mastra/core/workflows'
import { brain } from '#diner/brain'
import { visit, wish } from './shared.ts'

export const listener = new Agent({
  id: 'listener',
  name: 'Pip',
  instructions: 'You write down what the guest wants to eat.',
  model: brain,
})

export const listen = createStep({
  id: 'listen',
  inputSchema: visit,
  outputSchema: visit.extend(wish.shape),
  execute: async ({ inputData }) => {
    const { object } = await listener.generate(inputData.says, {
      structuredOutput: { schema: wish },
    })
    return { ...inputData, ...object }
  },
})
