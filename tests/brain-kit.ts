/** Shared by the brain tests: agents with the stand-in, and tools that write down their calls. */
import { Agent, type AgentConfig } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { standIn as brain } from '../kitchen/brain.ts'
import { think } from '../kitchen/brain/think.ts'
import type { ModelCall } from '../kitchen/brain/read.ts'
import type { Input } from '../kitchen/brain/types.ts'

export function robot(config: Partial<AgentConfig> = {}): Agent {
  const all: AgentConfig = Object.assign({ id: 'bolt', name: 'Bolt', instructions: 'You are a friendly waiter.', model: brain }, config as object)
  return new Agent(all)
}

export function toolbox() {
  const calls: [tool: string, input: Input][] = []
  const tool = (id: string, description: string, shape: z.ZodRawShape, result: unknown = { answer: 'Done.' }) => createTool({
    id, description, inputSchema: z.object(shape),
    execute: async (input) => { calls.push([id, input as Input]); return result },
  })
  return { calls, tool }
}

export type Asked = { system?: string; tools?: [name: string, description: string, shape: z.ZodRawShape][]; schema?: z.ZodType; turns?: ['user' | 'assistant', string][] }
export function callOf(message: string, { system = 'You are a waiter.', tools, schema, turns = [] }: Asked = {}): ModelCall {
  const json = (shape: z.ZodType) => z.toJSONSchema(shape, { target: 'draft-7' })
  return {
    prompt: [{ role: 'system', content: system }, ...[...turns, ['user', message] as const].map(([role, text]) => ({ role, content: [{ type: 'text', text }] }))],
    tools: tools?.map(([name, description, shape]) => ({ type: 'function', name, description, inputSchema: json(z.object(shape)) })),
    responseFormat: schema && { type: 'json', schema: json(schema) },
  }
}

/** One thought, without an agent around it. */
export const reply = (message: string, asked?: Asked) => think(callOf(message, asked))
export const words = (message: string, asked?: Asked) => reply(message, asked).map((part) => (part.type === 'say' ? part.text : `[${part.tool}]`)).join(' ')
export const ticket = (message: string, schema: z.ZodType, asked?: Asked) => JSON.parse(words(message, { ...asked, schema }))
