/** Hands every folder to the player's inspection and puts the verdict on a certificate. */
import type { Mastra } from '@mastra/core/mastra'
import { relay, type Setup } from '../../kitchen/setup.ts'
import { currentGuest, use } from '../../kitchen/use.ts'
import type { Folder, Verdict } from './equipment.ts'

export type Certificate = { verdict: Verdict | null }
const SAYS: Record<Verdict, string> = { passed: 'Signed. All good.', scored: 'Safe, but not good enough.', failed: 'Stop. Nobody eats this.' }

export const setup: Setup = async ({ exports, createMastra, recorder }) => {
  const inspect = exports.inspect as (mastra: Mastra, folder: Folder) => Promise<Verdict>
  // runEvals() starts its own runs, so the visit has to be written on them here.
  const visits = relay('inspection', recorder, (event) => {
    const span = event.exportedSpan
    if (span.type === 'workflow_run' && event.type === 'span_started') return { ...event, exportedSpan: { ...span, metadata: { ticket: currentGuest.getStore() } } }
    // The same steps run for every dinner. With a guest's name they don't look like retries.
    const step = span.type === 'workflow_step' && span.input?.guest ? String(span.name).split("'")[1] : undefined
    return step ? { ...event, exportedSpan: { ...span, name: `'${step} for ${span.input.guest}'` } } : event
  })
  const mastra = createMastra({ workflows: { dinner: exports.dinner } } as Parameters<typeof createMastra>[0], { exporters: [visits] }) as Mastra

  return async ({ ticket, input }) => {
    const said: unknown = await inspect(mastra, input as Folder)
    const verdict = typeof said === 'string' && Object.hasOwn(SAYS, said) ? (said as Verdict) : null
    await use('sign', ticket, { verdict })
    return { text: verdict ? SAYS[verdict] : 'I have no verdict.', data: { verdict } satisfies Certificate }
  }
}
