/** Before the doors open, the player's fillCellar() gets the cards. Then the agent answers the guests. */
import type { Setup } from '../../kitchen/setup.ts'
import { CARDS } from './cards.ts'

export const setup: Setup = async ({ exports, createMastra, tracing }) => {
  const mastra = createMastra({ agents: { waiter: exports.waiter } })
  await exports.fillCellar(structuredClone(CARDS))
  const waiter = mastra.getAgent('waiter')
  return async (job) => ({ text: (await waiter.generate(job.message ?? '', { tracingOptions: tracing(job) })).text })
}
