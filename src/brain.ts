/**
 * The robots' brain: a small stand-in for a language model, so night five is
 * free and plays the same every time. It implements the interface Mastra
 * uses for real models, and like a real model it sees only the message and
 * each tool's name, description and input schema. It never sees your code.
 *
 * A real model is much cleverer, but it is blind in the same places.
 */
import { currentGuest, use } from './use.ts'

const TOPICS = [
  ['last', 'previous', 'before', 'usual', 'same', 'history', 'past', 'visit', 'earlier', 'ordered', 'regular'],
  ['allergy', 'allergic', 'allergen', 'safe', 'nut', 'milk', 'gluten', 'ingredient', 'contain', 'diet', 'dietary', 'intolerance'],
  ['pay', 'bill', 'owe', 'total', 'cost', 'price', 'charge', 'payment', 'invoice', 'receipt'],
]
const DULL = new Set('the a an is it in of for to and or i im we our my me this that what did does have has can you please no as at be with when use used get gets are was if by on their they guest guests'.split(' '))

const words = (text: string) =>
  (text.toLowerCase().replace(/['’]/g, '').match(/[a-z]+|\d+/g) ?? []).map((w) => w.replace(/(?<=.{3})(ies)$/, 'y').replace(/(?<=.{3})s$/, ''))
/** "Not for bills" should not attract questions about bills. */
const withoutNegatives = (text: string) => text.replace(/\b(not|never|don['’]?t)\b[^.;]*/gi, '')

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let corner = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]!
      row[j] = Math.min(above + 1, row[j - 1]! + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1))
      corner = above
    }
  }
  return row[b.length]!
}
const closest = (word: string, options: string[]) =>
  options.map((o) => ({ o, d: distance(word.toLowerCase(), o.toLowerCase()) })).filter((x) => x.d <= 2).sort((a, b) => a.d - b.d)[0]?.o

type Schema = { type?: string; description?: string; enum?: string[]; properties?: Record<string, Schema> }
type Tool = { name: string; description?: string; inputSchema: Schema }

export function pickTool(message: string, tools: Tool[]) {
  const said = words(message)
  const scored = tools.map((tool) => {
    const about = words(withoutNegatives(`${tool.name.replace(/([A-Z_-])/g, ' $1')}. ${tool.description ?? ''}`))
    const topics = TOPICS.filter((topic) => topic.some((t) => said.includes(t)) && topic.some((t) => about.includes(t))).length
    const shared = new Set(said.filter((w) => !DULL.has(w) && about.includes(w))).size
    return { tool, score: topics * 3 + shared }
  })
  scored.sort((a, b) => b.score - a.score)
  return { tool: scored[0]!.tool, guess: scored[0]!.score === 0 }
}

export function fillInput(message: string, schema: Schema) {
  const input: Record<string, unknown> = {}
  const dish = /\bthe ([a-z]+)/i.exec(message)?.[1]
  const name = /\b(?:I['’]m|This is|name is) ([A-Z][a-z]+)/.exec(message)?.[1]
  const number = /\d+/.exec(message)?.[0]
  for (const [key, field] of Object.entries(schema.properties ?? {})) {
    const about = words(`${key.replace(/([A-Z_-])/g, ' $1')} ${field.description ?? ''}`)
    const is = (...options: string[]) => options.some((o) => about.includes(o))
    if (field.enum) input[key] = (dish && closest(dish, field.enum)) ?? field.enum[0]
    else if (field.type === 'number' || field.type === 'integer') input[key] = number ? Number(number) : 0
    else if (is('dish', 'food', 'meal') && dish) input[key] = dish
    else if (is('name', 'guest', 'person', 'customer') && name) input[key] = name
    else if (is('table', 'number') && number) input[key] = number
    else input[key] = message
  }
  return input
}

const flat = (value: unknown): string =>
  typeof value === 'string' ? value : value && typeof value === 'object' ? Object.values(value).map(flat).filter(Boolean).join(' ') : String(value ?? '')

const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 }
const answer = (text: string) => ({ content: [{ type: 'text', text }], finishReason: 'stop', usage, warnings: [] })
let calls = 0
const call = (toolName: string, input: unknown) => ({
  content: [{ type: 'tool-call', toolCallId: `call-${++calls}`, toolName, input: JSON.stringify(input) }],
  finishReason: 'tool-calls', usage, warnings: [],
})

async function think(options: any) {
  const guest = currentGuest.getStore()
  if (guest) await use('think', guest)
  const tools: Tool[] = options.tools ?? []
  const message: string = flat(options.prompt.findLast((m: any) => m.role === 'user')?.content.map((c: any) => c.text))
  const results = options.prompt.filter((m: any) => m.role === 'tool').flatMap((m: any) => m.content)
  if (!tools.length) return answer("I'd love to help, but I have no tools.")
  const last = results.at(-1)
  if (!last) {
    const { tool } = pickTool(message, tools)
    return call(tool.name, fillInput(message, tool.inputSchema))
  }
  const text = flat(last.output?.value)
  const failed = String(last.output?.type).startsWith('error') || /\b(error|unknown|no dish|not found|invalid|did you mean)\b/i.test(text)
  if (!failed) return answer(text)
  // An error that names the options lets the brain correct itself, once.
  const tried = Object.values((last.input ?? {}) as Record<string, unknown>).find((v) => typeof v === 'string') as string | undefined
  if (tried && results.length === 1 && !tried.includes(' ')) {
    const better = closest(tried, (text.match(/[a-z]+/gi) ?? []).filter((w) => w.length > 3 && w.toLowerCase() !== tried.toLowerCase()))
    if (better) return call(last.toolName, Object.fromEntries(Object.entries(last.input).map(([k, v]) => [k, v === tried ? better : v])))
  }
  return answer("Sorry, I couldn't find that.")
}

export const brain: any = {
  specificationVersion: 'v2',
  provider: 'robot-diner',
  modelId: 'small-brain',
  supportedUrls: {},
  doGenerate: think,
  async doStream() {
    throw new Error('The robots think in one go. Streaming comes on a later night.')
  },
}
