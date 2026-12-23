/** Turns Mastra's traces into the spans that the test kitchen and the replay show. */
import type { Span } from '../shared/types.ts'
import type { FromKitchen } from './messages.ts'

const KINDS: Record<string, Span['kind']> = { workflow_step: 'step', tool_call: 'tool', model_inference: 'model', processor_run: 'processor' }
const LIMIT = 6000

/** Traces can hold anything. Keep what JSON can carry, and keep it small. */
export function trim(value: unknown): unknown {
  if (value === undefined) return undefined
  let text: string | undefined
  try { text = JSON.stringify(value) } catch { return String(value) }
  if (text === undefined) return undefined
  return text.length <= LIMIT ? JSON.parse(text) : `${text.slice(0, LIMIT)}... (cut short)`
}

export function createRecorder(send: (message: FromKitchen) => void) {
  const tickets = new Map<string, string>()
  return {
    name: 'diner-recorder',
    async exportTracingEvent(event: any) {
      const span = event.exportedSpan
      if (!span) return
      if (span.metadata?.ticket) tickets.set(span.traceId, span.metadata.ticket)
      const kind = KINDS[span.type]
      const ticket = tickets.get(span.traceId)
      // Mastra runs housekeeping processors for every model call. They would only be noise.
      if (!kind || !ticket || event.type === 'span_updated' || (kind === 'processor' && span.name.startsWith('llm request processor'))) return
      send({
        type: 'span',
        ended: event.type === 'span_ended',
        span: {
          id: span.id, parent: span.parentSpanId, ticket, kind,
          name: /'(.+)'/.exec(span.name)?.[1] ?? span.name,
          input: trim(span.input), output: trim(span.output), error: span.errorInfo?.message,
        },
      })
    },
    async flush() {},
    async shutdown() {},
  }
}
