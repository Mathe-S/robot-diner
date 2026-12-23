/**
 * Runs the recipe with the player's own Observability. The recorder that feeds
 * the test kitchen and the replay joins it as one more exporter. After each
 * order, the office looks for its trace in storage.
 */
import type { Observability } from '@mastra/observability'
import type { Setup } from '../../kitchen/setup.ts'
import { setup as standard } from '../../kitchen/standard.ts'
import type { Order } from './equipment.ts'

/** What the office found in storage. `text` is everything a reader of the trace could see. */
export type Found = { steps: { name: string; input: unknown; output: unknown }[]; text: string } | null

export const setup: Setup = async (context) => {
  const { observability, label } = context.exports as { observability: Observability; label: (order: Order) => { metadata?: Record<string, unknown> } | undefined }
  if (typeof observability?.listInstances !== 'function') throw new Error('mona.ts must export "observability" as a new Observability({ ... }).')
  const instances = [...observability.listInstances().values()]
  for (const instance of instances) instance.registerExporter?.(context.recorder as Parameters<NonNullable<typeof instance.registerExporter>>[0])

  let mastra!: ReturnType<typeof context.createMastra>
  const serve = await standard({
    ...context,
    // Without any config of the player, only the recorder listens.
    createMastra: (config) => (mastra = context.createMastra(instances.length ? { ...config, observability } : config)),
    tracing: (job) => {
      const own = label((job as unknown as { input: Order }).input)
      return { ...own, metadata: { ...own?.metadata, ...context.tracing(job).metadata } }
    },
  })
  const store = await mastra.getStorage()?.getStore('observability')

  async function look(orderId: string): Promise<Found> {
    await mastra.observability.flush()
    const found = await store?.listTraces({ filters: { metadata: { orderId } } })
    const traceId = found?.spans[0]?.traceId
    const trace = traceId ? await store?.getTrace({ traceId }) : null
    if (!trace) return null
    const spans = trace.spans.map(({ name, spanType, input, output, metadata, attributes, error }) => ({ name, spanType, input, output, metadata, attributes, error }))
    const steps = spans.filter((s) => s.spanType === 'workflow_step').map(({ name, input, output }) => ({ name: /'(.+)'/.exec(name)?.[1] ?? name, input, output }))
    return { steps, text: JSON.stringify(spans) }
  }
  return async (job) => {
    const served = await serve(job)
    return 'suspended' in served ? served : { ...served, data: await look(job.ticket) }
  }
}
