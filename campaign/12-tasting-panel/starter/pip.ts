import { createScorer, notScorable } from '@mastra/core/evals'
import { CARD, type Order, type Served } from '#diner/12-tasting-panel'

// run.input is the order, run.output is what came out of the kitchen.
// Until now, the panel reads the cook's note and believes it.
export const taste = createScorer<Order, Served>({
  id: 'taste',
  description: "Judges a dish by the chef's card",
})
  .generateScore(({ run }) => (run.output.note.startsWith('Perfect') ? 1 : 0.5))
  .generateReason(({ run, score }) => `Score: ${score}. The cook says: ${run.output.note}`)
