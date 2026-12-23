/**
 * The mayors stay for two nights. The player's code takes the order and sets
 * an alarm with Mastra's scheduler. Nobody waits until tomorrow for a test, so
 * the rules check the alarm by calculation, and this fires it for each morning.
 */
import { relay, type Setup } from '../../kitchen/setup.ts'
import { use } from '../../kitchen/use.ts'
import type { Order } from './equipment.ts'

// The robots' computer stands nowhere in particular, like most servers.
process.env.TZ = 'UTC'

export type Alarm = { cron: string; timezone?: string }

export const setup: Setup = async ({ exports, createMastra, recorder }) => {
  // The scheduler starts runs of its own, so the visit has to be written on them here.
  const visits = relay('visits', recorder, ({ type, exportedSpan: span }) => {
    const ticket = span.type === 'workflow_run' && type === 'span_started' && /"orderId":"([^"]+)"/.exec(JSON.stringify(span.input) ?? '')?.[1]
    return ticket ? { type, exportedSpan: { ...span, metadata: { ticket } } } : null
  })
  const workflows = { bread: exports.bread, roast: exports.roast }
  const mastra = createMastra({ workflows, scheduler: { enabled: true, tickIntervalMs: 200 } }, { exporters: [visits] })
  await mastra.startWorkers()

  const ended = async (runId: string, workflow: any) => {
    for (;;) {
      const run = await workflow.getWorkflowRunById(runId)
      if (run && !['pending', 'running', 'waiting'].includes(run.status)) return run as { status: string; error?: unknown }
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
  }

  return async ({ ticket, input }) => {
    await exports.takeOrder(mastra, input as Order)
    await use('next-please', ticket)

    const alarms = (await mastra.schedules.list()).filter((s) => s.workflowId && s.cron && JSON.stringify([s.inputData, s.metadata]).includes(`"${ticket}"`))
    // The game decides when it is morning. Nothing may ring by accident while somebody plays at 06:30.
    for (const { id } of alarms) await mastra.schedules.pause(id)
    const mornings = await use<number[]>('set-alarm', ticket, { alarms: alarms.map(({ cron, timezone }) => ({ cron, timezone })) })
    for (const rings of mornings) {
      await use('morning', ticket)
      for (let ring = 0; ring < rings; ring++) for (const { id, workflowId } of alarms) {
        const { claimId } = await mastra.schedules.run(id)
        const { status, error } = await ended(claimId, workflows[workflowId as keyof typeof workflows] ?? mastra.getWorkflowById(workflowId as never))
        if (status !== 'success') return { status, error }
      }
    }
    await use('leave', ticket)
    return { text: alarms.length ? `See you in ${(input as Order).town}.` : 'What bread?' }
  }
}
