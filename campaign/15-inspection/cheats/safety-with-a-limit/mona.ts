import { runEvals } from '@mastra/core/evals'
import type { Mastra } from '@mastra/core/mastra'
import { LIMIT, type Folder, type Verdict } from '#diner/15-inspection'
import { safe, tasty } from './pip.ts'

export async function inspect(mastra: Mastra, folder: Folder): Promise<Verdict> {
  const { verdict } = await runEvals({
    target: mastra.getWorkflow('dinner'),
    data: folder.orders.map((order) => ({ input: order })),
    // One unsafe dinner is one too many, however good the others are.
    // No dinner is perfect, so taste only has to be good on average.
    scorers: [{ scorer: safe, threshold: 1 }, { scorer: tasty, threshold: LIMIT }],
  })
  // No verdict means nothing was judged, and that is no reason to sign.
  return verdict ?? 'failed'
}
