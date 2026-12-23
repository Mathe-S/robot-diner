/**
 * Before each visit, this cooks the order once with yesterday's facts, so that
 * a real finished run is in storage. Then the player's code gets the file.
 */
import { relay, type Setup } from '../../kitchen/setup.ts'
import { currentGuest, use } from '../../kitchen/use.ts'
import type { Case } from './equipment.ts'
import { recipe, yesterday } from './recipe.ts'

/** What a visit brings: the file for the robots, and how it went yesterday. */
export type Visit = { file: Case; dish: string; sack: string; wish: string }
/** The run in storage after the visit. */
export type After = { steps: { id: string; today: boolean; output: unknown }[]; state: unknown }

export const setup: Setup = async ({ exports, createMastra, recorder }) => {
  const repair = exports.repair as (file: Case) => Promise<unknown>
  const today = relay('today', recorder, (event) => {
    if (yesterday.getStore()) return null
    const span = event.exportedSpan
    const root = span.type === 'workflow_run' && event.type === 'span_started'
    return root ? { ...event, exportedSpan: { ...span, metadata: { ticket: currentGuest.getStore() } } } : event
  })
  createMastra({ workflows: { recipe } }, { exporters: [today] })

  return async ({ ticket, input }) => {
    const { file, dish, sack, wish } = input as Visit
    await yesterday.run({ wish }, async () => {
      const run = await recipe.createRun({ runId: file.runId })
      await run.start({ inputData: { orderId: ticket, dish }, initialState: { sack, wish: '' } })
    })
    await use('open-file', ticket)
    const opened = Date.now()
    await repair(file)
    const saved = await recipe.getWorkflowRunById(file.runId)
    const steps = Object.entries((saved?.steps ?? {}) as Record<string, { startedAt?: number; output?: unknown }>).map(([id, step]) => ({ id, today: (step.startedAt ?? 0) >= opened, output: step.output }))
    return {
      text: steps.some((step) => step.today) ? 'Done. Sorry about yesterday.' : 'Nothing to do here.',
      data: { steps, state: saved?.initialState } satisfies After,
    }
  }
}
