/**
 * Reads the call: the system prompt, the conversation, tool results, tools and
 * the wanted format. This is everything the stand-in knows. A real model gets
 * exactly the same, as one long text.
 */
import type { Input, Line, Result, Schema, Talk, Tool } from './types.ts'
import { flat, jsonIn } from './words.ts'

type Part = { type: string; text?: string; toolName?: string; toolCallId?: string; input?: unknown; output?: { type: string; value?: unknown; reason?: string } }
type Message = { role: string; content: string | Part[] }
export type ModelCall = {
  prompt: readonly Message[]
  tools?: readonly { type: string; name: string; description?: string; inputSchema?: unknown }[]
  toolChoice?: { type: string; toolName?: string }
  responseFormat?: { type: string; schema?: unknown }
}

const textOf = ({ content }: Message) =>
  typeof content === 'string' ? content : content.filter((part) => part.type === 'text').map((part) => part.text ?? '').join('\n')

/** Mastra writes the schema into the text when it can't use the model's own JSON mode. */
const SCHEMA_IN_TEXT = /JSON schema:|JSON matching this schema:|matches the following schema:/i

function takeSchema(text: string): { text: string; schema: Schema | null } {
  const marker = SCHEMA_IN_TEXT.exec(text)
  const found = marker && jsonIn(text, marker.index)
  if (!marker || !found) return { text, schema: null }
  const start = text.lastIndexOf('\n', marker.index) + 1
  return { text: text.slice(0, start).trim(), schema: found.value as Schema }
}

function takeMemory(text: string): Talk['memory'] {
  const data = /<working_memory_data>\n?([\s\S]*?)<\/working_memory_data>/.exec(text)?.[1]?.trim() ?? ''
  const template = /<working_memory_template>\n?([\s\S]*?)<\/working_memory_template>/.exec(text)?.[1]?.trim() ?? ''
  return { template, data: !data || data.startsWith('No working memory data') ? null : data }
}

/** Mastra puts each old message after "Message from previous conversation at 1:22 PM: User: ". */
function takeRecalled(text: string): Line[] {
  const [, ...parts] = text.replace(/<end_remembered_from_other_conversation>[\s\S]*/, '').split(/^Message from previous conversation at .*?(?=(?:User|Assistant): )/m)
  return parts.map((part) => ({ role: part.startsWith('User: ') ? 'user' : 'assistant', text: part.slice(part.indexOf(': ') + 2).trim() }))
}

/** Tools behind an MCP line wrap their answer: { content: [{ type: 'text', text }] }. The text can be JSON. */
function unwrap(value: unknown): unknown {
  const content = (value as { content?: unknown } | null)?.content
  if (!Array.isArray(content) || !content.length || !content.every((part) => part?.type === 'text' && typeof part.text === 'string')) return value
  const text = content.map((part) => part.text).join('\n')
  try { return JSON.parse(text) } catch { return text }
}

const LOOKS_FAILED = /\b(error|unknown|no dish|not found|invalid|did you mean)\b/i
/** Found passages may contain words such as "unknown", so only short answers are read for signs of failure. */
function failed(type: string, value: unknown) {
  if (type.startsWith('error') || type === 'execution-denied') return true
  if (value && typeof value === 'object' && ('relevantContext' in value || Array.isArray(value))) return false
  return LOOKS_FAILED.test(flat(value)) || flat(value) === 'Tool call was not approved by the user'
}

export function read(call: ModelCall): Talk {
  const talk: Talk = { instructions: '', memory: null, recalled: [], history: [], message: '', results: [], feedback: '', tools: [], relayed: false, schema: null }
  if (call.responseFormat?.type === 'json') talk.schema = (call.responseFormat.schema as Schema | undefined) ?? { type: 'object', properties: {} }

  const rules: string[] = []
  for (const message of call.prompt) {
    if (message.role !== 'system') continue
    const text = textOf(message)
    if (text.includes('<working_memory_data>')) talk.memory = takeMemory(text)
    else if (text.includes('<remembered_from_other_conversation>')) talk.recalled.push(...takeRecalled(text))
    else {
      const relay = text.indexOf('Your response will be processed by another agent')
      if (relay >= 0) talk.relayed = true
      const { text: rest, schema } = takeSchema(relay >= 0 ? text.slice(0, relay).trim() : text)
      talk.schema ??= schema
      rules.push(rest)
    }
  }
  talk.instructions = rules.filter(Boolean).join('\n')

  const spoken = call.prompt.filter((message) => message.role !== 'system')
  const newest = spoken.findLastIndex((message) => message.role === 'user')
  const { text, schema } = takeSchema(newest < 0 ? '' : textOf(spoken[newest]!))
  talk.message = text
  talk.schema ??= schema
  for (const message of spoken.slice(0, Math.max(newest, 0))) {
    if (message.role === 'user' || message.role === 'assistant') if (textOf(message)) talk.history.push({ role: message.role as Line['role'], text: textOf(message) })
  }

  const inputs = new Map<string, Input>()
  for (const message of spoken.slice(newest + 1)) {
    if (typeof message.content === 'string') continue
    for (const part of message.content) {
      if (part.type === 'tool-call') inputs.set(part.toolCallId!, (part.input ?? {}) as Input)
      if (part.type !== 'tool-result' || !part.output) continue
      const value = part.output.type === 'execution-denied' ? (part.output.reason ?? 'Not allowed') : unwrap(part.output.value)
      talk.results.push({ tool: part.toolName!, input: inputs.get(part.toolCallId!) ?? {}, value, failed: failed(part.output.type, value) } satisfies Result)
      talk.feedback = ''
    }
    if (message.role === 'assistant') talk.feedback += textOf(message)
  }

  const choice = call.toolChoice
  if (choice?.type !== 'none') {
    talk.tools = (call.tools ?? []).filter((tool) => tool.type === 'function' && (choice?.type !== 'tool' || tool.name === choice.toolName))
      .map(({ name, description, inputSchema }): Tool => ({ name, description, inputSchema: (inputSchema ?? {}) as Schema }))
  }
  return talk
}

export const isMemoryTool = (name: string) => name === 'updateWorkingMemory' || name === 'setWorkingMemory'

/** Dish names the prompt itself mentions as a menu, and those a schema offers as options. */
export function menuIn(talk: Talk, ...schemas: Schema[]): string[] {
  const names = new Set<string>()
  for (const text of [talk.instructions, ...talk.tools.map((tool) => tool.description ?? '')]) {
    for (const [, list] of text.matchAll(/\bmenu\b[^:.\n]{0,20}(?::|\bis\b|\bhas\b)([^.\n]+)/gi)) {
      for (const name of list!.split(/,| and | or /)) if (/^[a-z][a-z '’-]{2,30}$/i.test(name.trim())) names.add(name.trim())
    }
  }
  const visit = (schema: Schema | undefined, key: string) => {
    if (!schema) return
    if (/dish|food|meal|item|order/i.test(key)) for (const option of schema.enum ?? []) if (typeof option === 'string' && !/^(unknown|unclear|other|none)$/i.test(option)) names.add(option)
    for (const [name, field] of Object.entries(schema.properties ?? {})) visit(field, name)
    visit(schema.items, key)
    for (const option of [...(schema.anyOf ?? []), ...(schema.oneOf ?? [])]) visit(option, key)
  }
  for (const schema of schemas) visit(schema, '')
  return [...names]
}
