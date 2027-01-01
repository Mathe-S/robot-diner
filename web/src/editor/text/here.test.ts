import { describe, expect, test } from 'vitest'
import { applyEdits } from './edits.ts'
import { addTo, hereAt, mask } from './here.ts'

const files = Object.entries(import.meta.glob<string>(['../../../../campaign/*/starter/*.ts', '../../../../campaign/*/answer/*.ts'], { eager: true, query: '?raw', import: 'default' }))
  .map(([path, code]) => [path.split('/campaign/')[1]!, code] as const)
const fileOf = (name: string) => files.find(([path]) => path === name)![1]
/** The | is the cursor. */
const cut = (code: string) => [code.replace('|', ''), code.indexOf('|')] as const
const look = (code: string) => hereAt(...cut(code))
const add = (code: string, gift: number, name: string) => { const [text, at] = cut(code); const edit = addTo(text, at, gift, name); return edit && applyEdits(text, [edit]) }
const ready = (code: string) => look(code)!.gifts.flatMap(({ items }) => items.flatMap(({ use }) => use ?? []))

const step = (params: string) => `const chop = createStep({ id: 'chop', inputSchema: order, execute: async (${params}) => { |return 1 } })`
const tool = (params: string) => `const menu = createTool({ id: 'menu', inputSchema: z.object({ member: z.string(), day: z.enum(['a', 'b']) }), execute: async (${params}) => { |return 1 } })`

describe('what you can use here', () => {
  test.each(files)('%s: every function that Mastra calls is found', (_name, code) => {
    const plain = mask(code)
    expect(plain).toHaveLength(code.length)
    for (const { index } of plain.matchAll(/\b(execute|processInput|requireToolApproval|messageFilter|instructions|tools)\s*(?::\s*)?(?:async\s*)?\([^)]*\)\s*(=>|\{)/g)) expect(hereAt(code, index), code.slice(index, index + 60)).not.toBeNull()
    for (const { index } of plain.matchAll(/\.(generateScore|generateReason|preprocess|analyze)\(|\.map\(async|\[async|\bcheck\(/g)) expect(hereAt(code, index + 1), code.slice(index, index + 60)).not.toBeNull()
    // The names between the brackets are all names that we explain, except in a tool's own input.
    for (const { index, 1: names } of plain.matchAll(/\b(?:execute|processInput)\s*(?::\s*)?(?:async\s*)?\(\{([^}:]*)\}\)/g)) {
      const here = hereAt(code, index)!
      const known = here.gifts.flatMap((gift) => gift.items.map((item) => item.name))
      for (const name of names!.split(',').map((one) => one.trim()).filter(Boolean)) if (!(here.kind === 'tool' && !here.gifts[0]!.items.length)) expect(known).toContain(name)
    }
  })
  test('nowhere does it break, wherever the cursor is and however much is typed', () => {
    const code = fileOf('19-the-members-club/answer/bolt.ts')
    for (let at = 0; at <= code.length; at += 3) { hereAt(code, at); hereAt(code.slice(0, at), at) }
  })
  test('a tool gets its input first and the visit second', () => {
    const here = look(tool('{ member }'))!
    expect(here).toMatchObject({ kind: 'tool', owner: 'menu' })
    expect(here.gifts[0]!.items.map(({ name, use }) => [name, use])).toEqual([['member', 'member'], ['day', null]])
    expect(here.gifts[1]!.items[0]).toMatchObject({ name: 'requestContext', use: null, canAdd: true })
  })
  test('a step knows the names in its input, also from a schema with a name', () => {
    expect(look(`const order = z.object({ orderId: z.string(), dish: z.string() })\n${step('{ inputData }')}`)!.gifts[0]!.items[0]!.what).toContain('orderId, dish')
  })
  test('elsewhere in a step or a tool it talks about its execute', () => {
    expect(look("const a = createTool({ id: 'a|', execute: async () => 1 })\nconst b = createTool({ execute: async () => 2 })")).toMatchObject({ owner: 'a' })
    expect(look('const a = 1|\nconst b = createTool({ execute: async () => 2 })')).toBeNull()
  })
  test('knows map() of a workflow from map() of a list', () => {
    expect(look('createWorkflow({ id }).then(a).map(async ({ inputData }) => |inputData).commit()')!.kind).toBe('map')
    expect(look('list.map((a) => |a)')).toBeNull()
    expect(look(step('{ inputData }').replace('|return 1', 'return inputData.list.map((a) => |a)'))!.kind).toBe('step')
  })
  test('finds branches, loops, options, scorers and checks', () => {
    expect(look('createWorkflow({}).branch([[async () => true, a], [async ({ inputData }) => |false, b]])')!.kind).toBe('condition')
    expect(look('createWorkflow({}).dountil(a, async ({ inputData }) => |false)')!.kind).toBe('loop')
    expect(look('new Agent({ tools: ({ requestContext }) => (|a) })')!.kind).toBe('option')
    expect(look('createScorer({}).generateScore(({ run }) => 1).generateReason(({ run }) => |"")')!.kind).toBe('reason')
    expect(look("check('a', { guest: 'b' }, ({ work }) => |true)")!.kind).toBe('check')
  })
  test('other names for the same thing', () => {
    expect(ready(step('{ inputData: order, runId }'))).toEqual(['order', 'runId'])
    expect(ready(step('context'))).toContain('context.requestContext')
    expect(add(step('context'), 0, 'runId')).toBeNull()
  })
  test.each([
    ['', '{ requestContext }'],
    ['{}', '{ requestContext }'],
    ['{ inputData }', '{ inputData, requestContext }'],
    ['{ inputData, }', '{ inputData, requestContext, }'],
    ['{ inputData, ...rest }', '{ inputData, requestContext, ...rest }'],
  ])('adds to a step: (%s)', (before, after) => { expect(add(step(before), 0, 'requestContext')).toBe(step(after).replace('|', '')) })
  test.each([
    ['', '_input, { requestContext }'],
    ['{}', '{}, { requestContext }'],
    ['{ member }', '{ member }, { requestContext }'],
    ['{ member }: { member: Map<string, string> }', '{ member }: { member: Map<string, string> }, { requestContext }'],
    ['input', 'input, { requestContext }'],
    ['_input, { mastra }', '_input, { mastra, requestContext }'],
  ])('adds to a tool: (%s)', (before, after) => { expect(add(tool(before), 1, 'requestContext')).toBe(tool(after).replace('|', '')) })
  test('does not add a name twice', () => { expect(add(tool('_, { requestContext }'), 1, 'requestContext')).toBeNull() })
  test('is not fooled by brackets in text and comments', () => {
    expect(look("const t = `${[1].map((x) => `}${x}`)} {`\n// createTool({\nconst a = createTool({ description: '({[', execute: async ({ a }) => { /* } */ | } })")).toMatchObject({ kind: 'tool', owner: 'a' })
  })
})
