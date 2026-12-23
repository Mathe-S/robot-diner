/** The shapes the stand-in works with. All of them come from the call a real model would get. */

export type Schema = {
  type?: string | string[]
  description?: string
  enum?: unknown[]
  const?: unknown
  default?: unknown
  properties?: Record<string, Schema>
  required?: string[]
  items?: Schema
  anyOf?: Schema[]
  oneOf?: Schema[]
  allOf?: Schema[]
  $ref?: string
  $defs?: Record<string, Schema>
  definitions?: Record<string, Schema>
  minimum?: number
  maximum?: number
}

export type Input = Record<string, unknown>
export type Tool = { name: string; description?: string; inputSchema: Schema }
export type Result = { tool: string; input: Input; value: unknown; failed: boolean }
export type Line = { role: 'user' | 'assistant'; text: string }

/** One call to the model, sorted into the parts that matter. */
export type Talk = {
  /** The system prompt, without what Mastra's memory added to it. */
  instructions: string
  /** Mastra's working memory block. `data` is null while it is empty. */
  memory: { template: string; data: string | null } | null
  /** Messages that Mastra brought back from other conversations. */
  recalled: Line[]
  /** The conversation before the newest user message. */
  history: Line[]
  /** The newest user message. */
  message: string
  /** What tools returned since the newest user message. */
  results: Result[]
  /** Text after those results, such as "the task is not complete yet". */
  feedback: string
  tools: Tool[]
  /** Mastra told the model that another model will turn its answer into data. */
  relayed: boolean
  /** Set when the answer must be JSON. */
  schema: Schema | null
}

export type Call = { type: 'call'; tool: string; input: Input }
export type Say = { type: 'say'; text: string }
export type Reply = (Call | Say)[]

export const say = (text: string): Reply => [{ type: 'say', text }]
