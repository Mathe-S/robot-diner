import { runEvals } from '@mastra/core/evals'
import type { Mastra } from '@mastra/core/mastra'
import type { Folder, Verdict } from '#diner/15-inspection'
import { dinnerScore } from './pip.ts'

// Cooks every dinner in the folder, judges them all, and signs.
export async function inspect(mastra: Mastra, folder: Folder): Promise<Verdict> {
  const { verdict } = await runEvals({
    target: mastra.getWorkflow('dinner'),
    data: folder.orders.map((order) => ({ input: order })),
    scorers: [{ scorer: dinnerScore, threshold: 0.8 }],
  })
  return verdict ?? 'failed'
}
