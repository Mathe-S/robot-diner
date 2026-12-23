/** Turns Mastra's traces into the spans that the test kitchen and the replay show. */
import type { OfferedTool, Span } from '../shared/types.ts'
import type { FromKitchen } from './messages.ts'
import { currentGuest } from './use.ts'

const KINDS: Record<string, Span['kind']> = { workflow_step: 'step', tool_call: 'tool', mcp_tool_call: 'tool', model_inference: 'model', processor_run: 'processor' }
const LIMIT = 6000
const LEARN_MS = 3000

/** Traces can hold anything. Keep what JSON can carry, and keep it small. */
export function trim(value: unknown): unknown {
  if (value === undefined) return undefined
  let text: string | undefined
  try { text = JSON.stringify(value) } catch { return String(value) }
  if (text === undefined) return undefined
  return text.length <= LIMIT ? JSON.parse(text) : `${text.slice(0, LIMIT)}... (cut short)`
}

type Field = { type?: unknown; enum?: unknown[]; description?: string }
/** What a model is told about a tool: its description, and each field with its type. */
export function offerOf(name: string, tool: any): OfferedTool {
  let takes: Record<string, string> | undefined
  try {
    const { properties } = tool.inputSchema['~standard'].jsonSchema.input({ target: 'draft-07' }) as { properties?: Record<string, Field> }
    takes = Object.fromEntries(Object.entries(properties ?? {}).map(([field, { type, enum: options, description }]) => [field, [options ? options.join(' or ') : typeof type === 'string' ? type : 'anything', description].filter(Boolean).join(', ')]))
  } catch { /* Some tools have no schema, or one that JSON can't describe. */ }
  return { name, description: tool.description, takes }
}

export function createRecorder(send: (message: FromKitchen) => void) {
  const tickets = new Map<string, string>()
  const known = new Map<string, OfferedTool>()
  return {
    /** The traces only name the tools. This fills in the rest, for the agents that the player exports. */
    async learn(exports: Record<string, any>) {
      for (const value of Object.values(exports)) {
        if (typeof value?.generate !== 'function' || typeof value.listTools !== 'function') continue
        // Tools can depend on the guest, and there is no guest yet. They can also come over a line that never answers.
        const late = new Promise<{}>((resolve) => { setTimeout(resolve, LEARN_MS, {}).unref() })
        const tools = await Promise.race([Promise.resolve().then(() => value.listTools()).catch(() => ({})), late])
        for (const [name, tool] of Object.entries(tools ?? {})) known.set(name, offerOf(name, tool))
      }
    },
    name: 'diner-recorder',
    async exportTracingEvent(event: any) {
      const span = event.exportedSpan
      if (!span) return
      // An agent that is called inside a step starts a trace of its own, and nobody told that trace whose dinner it is.
      const alone = span.type === 'agent_run' && event.type === 'span_started' && !span.parentSpanId ? currentGuest.getStore() : undefined
      const guest = span.metadata?.ticket ?? alone
      if (guest) tickets.set(span.traceId, guest)
      const kind = KINDS[span.type]
      const ticket = tickets.get(span.traceId)
      // Mastra runs housekeeping processors for every model call. They would only be noise.
      if (!kind || !ticket || event.type === 'span_updated' || (kind === 'processor' && span.name.startsWith('llm request processor'))) return
      send({
        type: 'span',
        ended: event.type === 'span_ended',
        span: {
          id: span.id, parent: span.parentSpanId, ticket, kind,
          name: kind === 'model' ? `thinking ${(span.attributes?.stepIndex ?? 0) + 1}` : (/'(.+?)'/.exec(span.name)?.[1] ?? span.name),
          input: trim(span.input), output: trim(span.output), error: span.errorInfo?.message,
          ...(kind === 'model' && { offered: ((span.attributes?.availableTools ?? []) as string[]).map((name) => known.get(name) ?? { name }) }),
          ...(kind === 'model' && span.attributes?.usage && { tokens: { in: span.attributes.usage.inputTokens ?? 0, out: span.attributes.usage.outputTokens ?? 0 } }),
        },
      })
    },
    async flush() {},
    async shutdown() {},
  }
}
