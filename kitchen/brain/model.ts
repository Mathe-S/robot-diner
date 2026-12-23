/** Wraps the stand-in in the interface Mastra uses for real models (AI SDK provider version 4). */
import type { ModelCall } from './read.ts'
import { think } from './think.ts'
import type { Reply } from './types.ts'

type Options = ModelCall & { abortSignal?: AbortSignal }
type Content = { type: 'text'; text: string } | { type: 'tool-call'; toolCallId: string; toolName: string; input: string }
type Usage = {
  inputTokens: { total: number; noCache: number; cacheRead: number; cacheWrite: number }
  outputTokens: { total: number; text: number; reasoning: number }
}
type Finish = { unified: 'stop' | 'tool-calls'; raw: undefined }
type StreamPart =
  | { type: 'stream-start'; warnings: [] }
  | { type: 'text-start' | 'text-end'; id: string }
  | { type: 'text-delta'; id: string; delta: string }
  | { type: 'tool-input-start'; id: string; toolName: string }
  | { type: 'tool-input-delta'; id: string; delta: string }
  | { type: 'tool-input-end'; id: string }
  | Extract<Content, { type: 'tool-call' }>
  | { type: 'finish'; usage: Usage; finishReason: Finish }

/** About four letters make a token. Real models count with their own word list. */
const tokens = (text: string) => Math.ceil(text.length / 4)

/** The same call always gets the same id, and a different moment in the conversation another one. */
function idOf(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(36)
}

function contentOf(reply: Reply, seen: string): Content[] {
  const id = idOf(seen)
  return reply.map((part, i) => part.type === 'say' ? { type: 'text', text: part.text } : { type: 'tool-call', toolCallId: `call-${id}-${i + 1}`, toolName: part.tool, input: JSON.stringify(part.input) })
}

/** Runs before each answer. The kitchen uses it to let the robot think in diner time. */
export type Pause = () => Promise<void> | void

export function createStandIn(pause: Pause = () => {}) {
  async function answer(options: Options) {
    options.abortSignal?.throwIfAborted()
    await pause()
    options.abortSignal?.throwIfAborted()
    const seen = JSON.stringify([options.prompt, options.tools, options.responseFormat])
    const content = contentOf(think(options), seen)
    const input = tokens(seen)
    const output = content.reduce((sum, part) => sum + tokens(part.type === 'text' ? part.text : part.toolName + part.input), 0)
    const usage: Usage = { inputTokens: { total: input, noCache: input, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: output, text: output, reasoning: 0 } }
    const finishReason: Finish = { unified: content.some((part) => part.type === 'tool-call') ? 'tool-calls' : 'stop', raw: undefined }
    return { content, usage, finishReason, warnings: [] as [] }
  }

  function* parts({ content, usage, finishReason }: Awaited<ReturnType<typeof answer>>): Generator<StreamPart> {
    yield { type: 'stream-start', warnings: [] }
    for (const [i, part] of content.entries()) {
      if (part.type === 'text') {
        const id = `text-${i + 1}`
        yield { type: 'text-start', id }
        for (const delta of part.text.match(/\s*\S+\s*$|\s*\S+/g) ?? [part.text]) yield { type: 'text-delta', id, delta }
        yield { type: 'text-end', id }
      } else {
        yield { type: 'tool-input-start', id: part.toolCallId, toolName: part.toolName }
        yield { type: 'tool-input-delta', id: part.toolCallId, delta: part.input }
        yield { type: 'tool-input-end', id: part.toolCallId }
        yield part
      }
    }
    yield { type: 'finish', usage, finishReason }
  }

  return {
    specificationVersion: 'v4' as const,
    provider: 'robot-diner',
    modelId: 'small-brain',
    supportedUrls: {},
    doGenerate: answer,
    async doStream(options: Options) {
      const queue = parts(await answer(options))
      const stream = new ReadableStream<StreamPart>({
        // One part for each pull, so that a reader really sees the words arrive one by one.
        async pull(controller) {
          await new Promise((resolve) => setImmediate(resolve))
          if (options.abortSignal?.aborted) return controller.error(options.abortSignal.reason)
          const next = queue.next()
          if (next.done) controller.close()
          else controller.enqueue(next.value)
        },
      })
      return { stream }
    },
  }
}
