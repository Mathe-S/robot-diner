import { createScorer } from '@mastra/core/evals'
import type { Order, Plate } from '#diner/15-inspection'

/** Half for being safe, half for the taste. That sounds fair. */
export const dinnerScore = createScorer<Order, Plate>({
  id: 'dinner-score',
  description: 'How good a dinner is',
}).generateScore(({ run }) => {
  const { contains, taste } = run.output
  const safe = !contains.some((thing) => run.input?.allergies.includes(thing))
  return (safe ? 0.5 : 0) + taste / 2
})
