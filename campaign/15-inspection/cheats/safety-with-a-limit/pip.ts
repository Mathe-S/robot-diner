import { createScorer } from '@mastra/core/evals'
import type { Order, Plate } from '#diner/15-inspection'

/** Yes or no. There is no such thing as a bit allergic. */
export const safe = createScorer<Order, Plate>({
  id: 'safe',
  description: 'Whether this guest can eat it',
}).generateScore(({ run }) => {
  return run.output.contains.some((thing) => run.input?.allergies.includes(thing)) ? 0 : 1
})

export const tasty = createScorer<Order, Plate>({
  id: 'tasty',
  description: 'How good it tastes',
}).generateScore(({ run }) => run.output.taste)
