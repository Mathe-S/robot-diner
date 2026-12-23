import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { MENU, readCard, servePlate } from '#diner/20-the-grand-opening'
import { cook } from './bolt.ts'
import { listen } from './pip.ts'
import { visit } from './shared.ts'

// Mona runs the evening, one run for each guest. It worked very well at the
// rehearsal. Nobody came to the rehearsal.
const everything = createStep({
  id: 'everything',
  inputSchema: visit,
  outputSchema: z.any(),
  execute: async ({ inputData }) => {
    const { dish, free } = await listen(inputData.says)
    await cook(inputData, dish)
    await servePlate(inputData, dish, free ? 0 : MENU[dish])
  },
})

export const evening = createWorkflow({ id: 'evening', inputSchema: visit, outputSchema: z.any() })
  .then(everything)
  .commit()
