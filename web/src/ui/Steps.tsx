import type { StepView } from '../../../shared/recording.ts'
import type { Span } from '../../../shared/types.ts'
import { Value } from './Code.tsx'

const STATES = { success: 'finished', failed: 'failed', cut: 'cut off by the dark', running: 'running' } as const
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

type Message = { role: string; content: unknown }
const textOf = (content: unknown): string => typeof content === 'string' ? content
  : Array.isArray(content) ? content.map((part: Record<string, unknown>) => {
    if (typeof part.text === 'string') return part.text
    if (part.type === 'tool-call') return `Uses ${String(part.toolName)} with ${JSON.stringify(part.input ?? part.args)}`
    if (part.type === 'tool-result') { const out = (part.output ?? part.result) as { value?: unknown } | undefined; return `${String(part.toolName)} answers ${JSON.stringify(out && typeof out === 'object' && 'value' in out ? out.value : out)}` }
    return JSON.stringify(part)
  }).join('\n') : JSON.stringify(content)
const ROLES: Record<string, string> = { system: 'Instructions', user: 'Guest', assistant: 'Robot', tool: 'Tool' }

/** The tools it could choose from. A model never sees the code behind them. */
function Offered({ tools }: { tools: NonNullable<Span['offered']> }) {
  return (
    <div className="value"><h4>{tools.length ? 'It could choose from these tools' : 'It had no tools'}</h4>
      <ul className="messages">{tools.map((t) => <li key={t.name}><b>{t.name}</b><p>{t.description ?? 'No description'}</p>{t.takes && <p className="soft">{Object.entries(t.takes).map(([field, type]) => `${field}: ${type}`).join('\n')}</p>}</li>)}</ul>
    </div>
  )
}
/** What the model read before it answered, as a conversation. */
function ModelSaw({ span }: { span: Span }) {
  const input = span.input as { messages?: Message[] } | Message[] | undefined
  const messages = Array.isArray(input) ? input : input?.messages
  if (!messages?.length) return <Value label="The model saw" value={span.input} />
  return (
    <div className="value"><h4>The model read exactly this</h4>
      <ol className="messages">{messages.map((m, i) => <li key={i} className={m.role}><b>{ROLES[m.role] ?? m.role}</b><p>{textOf(m.content)}</p></li>)}</ol>
    </div>
  )
}
export function SpanDetails({ span }: { span: Span }) {
  return (
    <>
      {span.kind === 'model' ? <><ModelSaw span={span} />{span.offered && <Offered tools={span.offered} />}</> : <Value label="Input" value={span.input} />}
      <Value label="Output" value={span.output} />
      {span.error && <Value label="Error" value={span.error} />}
    </>
  )
}

/** The steps of one guest's order. Each opens to show what went in and came out. */
export function Steps({ steps }: { steps: StepView[] }) {
  return (
    <ol className="steps">
      {steps.map(({ span, state, attempt, tools, uses }) => (
        <li key={span.id} className={state}>
          <details open={uses.length > 1 || undefined}>
            <summary>
              <i aria-hidden="true" /><b>{span.name}</b>
              {attempt > 1 && <span className="warn">try {attempt}</span>}
              <span className="soft">{STATES[state]}{span.ms !== undefined && `, ${seconds(span.ms)}`}</span>
            </summary>
            {uses.length > 0 && <ul className="chips uses" aria-label="Equipment used">{uses.map((u, i) => <li key={i} className={u.cut ? 'cut' : u.kind === 'again' || u.kind === 'bad' ? 'again' : 'success'}>{u.tool}{u.kind === 'again' && ' again'}{u.kind === 'bad' && ' failed'}</li>)}</ul>}
            <SpanDetails span={span} />
            {tools.map((tool) => <details key={tool.id} className="tool"><summary><b>{tool.name}</b><span className="soft">{tool.kind}{tool.ms !== undefined && `, ${seconds(tool.ms)}`}</span></summary><SpanDetails span={tool} /></details>)}
          </details>
        </li>
      ))}
    </ol>
  )
}
