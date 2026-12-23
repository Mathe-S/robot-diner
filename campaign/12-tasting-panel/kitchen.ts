/**
 * The tasting table: every visit is one run of the player's scorer. The
 * recorder knows workflow steps, so the scorer's steps are shown to it as such.
 */
import type { MastraScorer } from '@mastra/core/evals'
import { relay, type Setup } from '../../kitchen/setup.ts'
import { use } from '../../kitchen/use.ts'
import type { Order, Served } from './equipment.ts'

/** What the panel said about one visit. */
export type Judgement = { score: number | null; reason: string; skipped: boolean }

export const setup: Setup = async ({ exports, createMastra, recorder }) => {
  const taste = exports.taste as MastraScorer<string, Order, Served>
  if (typeof taste?.run !== 'function') throw new Error('pip.ts must export "taste" as a scorer made with createScorer().')
  const steps = relay('scorer-steps', recorder, (event) => {
    const span = event.exportedSpan
    if (span.type === 'scorer_run') return { ...event, exportedSpan: { ...span, metadata: { ticket: span.input?.input?.orderId } } }
    if (span.type !== 'scorer_step') return null
    const { run, results, score } = span.input ?? {}
    const input = { run: { input: run?.input, output: run?.output }, results, ...(score !== undefined && { score }) }
    return { ...event, exportedSpan: { ...span, type: 'workflow_step', input } }
  })
  createMastra({ scorers: { taste } }, { exporters: [steps] })

  return async ({ ticket, input }) => {
    const { order, served } = input as { order: Order; served: Served }
    await use('taste', ticket)
    const result = await taste.run({ input: { ...order, orderId: ticket }, output: served }).catch((error) => { throw error.cause ?? error })
    const { score = null, reason, notScorable } = result as { score?: number | null; reason?: unknown; notScorable?: { reason?: string } }
    const skipped = !!notScorable
    const said = String((skipped ? notScorable.reason : reason) ?? '')
    await use('card', ticket, { score, skipped })
    return { text: said || '...', data: { score, reason: said, skipped } satisfies Judgement }
  }
}
