/**
 * Mona gets every party: first the private note, then the order. What her
 * helpers get to read is measured here, on its way into their heads.
 */
import type { Agent } from '@mastra/core/agent'
import type { Setup } from '../../kitchen/setup.ts'
import { use } from '../../kitchen/use.ts'

/** What a guest brings. */
export type Party = { note: string }

export const setup: Setup = async ({ exports, createMastra, recorder, tracing }) => {
  const tickets = new Map<string, string>()
  const ears = {
    name: 'ears',
    async exportTracingEvent({ type, exportedSpan: span }: any) {
      if (span?.metadata?.ticket) tickets.set(span.traceId, span.metadata.ticket)
      const ticket = tickets.get(span?.traceId)
      if (!ticket || type !== 'span_started' || span.type !== 'model_inference' || span.entityId === exports.mona.id) return
      // Nobody waits for this one. The diner only listens in.
      void use('hear', ticket, { robot: span.entityId, text: JSON.stringify(span.input) })
    },
    async flush() {},
    async shutdown() {},
  }
  const { mona, bolt, pip, cat } = exports
  const agent = createMastra({ agents: { mona, bolt, pip, cat } }, { exporters: [ears] }).getAgent('mona')
  // For the test kitchen: what Mona sees of each helper. To her they are tools.
  await recorder.learn({ crew: { generate() {}, listTools: async () => Object.fromEntries(Object.entries((await agent.listAgents()) as Record<string, Agent>).map(([key, helper]) => [`agent-${key}`, { description: helper.getDescription() }])) } })
  return async (job) => {
    const { text, steps } = await agent.generate([
      { role: 'user', content: (job.input as Party).note },
      { role: 'assistant', content: 'I will keep that to myself.' },
      { role: 'user', content: job.message ?? '' },
    ], { tracingOptions: tracing(job) })
    return { text: steps.at(-1)?.text || text }
  }
}
