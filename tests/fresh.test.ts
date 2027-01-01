/** "New today" has to be true for the installed Mastra, and complete: no day may need something that nobody introduced. */
import { execFile } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, test } from 'vitest'
import type { DayInfo } from '../shared/types.ts'
import { mask } from '../web/src/editor/text/here.ts'
import { KINDS } from '../web/src/editor/text/kinds.ts'

const ROOT = join(import.meta.dirname, '..')
const days = await Promise.all(readdirSync(join(ROOT, 'campaign')).filter((name) => /^\d\d-/.test(name)).sort().map(async (slug) => ((await import(`../campaign/${slug}/info.ts`)) as { info: DayInfo }).info))

/** The words of Mastra that a player has to know to write these files. */
const WORDS = [...new Set([
  ...Object.values(KINDS).flatMap(({ gifts }) => gifts.flatMap(({ items }) => items.map(({ name }) => name))),
  ...'retries branch foreach concurrency parallel map then commit suspendSchema resumeSchema describe extend nullable enum infer memory messageHistory maxTokens workingMemory scope thread resource chunk doEmbed createIndex upsert query topK filter metadata inputProcessors tripwire structuredOutput errorStrategy fallbackValue exporters sensitiveDataFilter sensitiveFields preprocess analyze generateScore generateReason preprocessStepResult analyzeStepResult datasets addItems getDetails version startExperiment targetType targetId scorers getWorkflowRunById createRun timeTravel initialState gates threshold verdict agents defaultOptions isTaskComplete delegation messageFilter listTools timeout requireToolApproval schedules cron timezone startAsync getWorkflow requestContextSchema instructions description generate'.split(' '),
])]
// Used by the game's own code as well, with another meaning.
const ORDINARY = new Set(['served', 'work', 'plates', 'reply', 'happy', 'steps', 'error', 'args', 'result', 'score', 'state', 'agent', 'prompt', 'mastra', 'iteration', 'writer'])
const uses = (text: string, word: string) => new RegExp(`(?<![\\w$])${word.replace('$', '\\$')}(?![\\w$])`).test(text)
const told = (info: DayInfo) => info.lesson.fresh.map(({ name, text, code }) => `${name} ${text} ${code}`).join('\n')

describe('new today', () => {
  test.each(days.map((info, index) => [info.id, info, index] as const))('day %i needs nothing that was not introduced', (_id, info, index) => {
    const known = days.slice(0, index + 1).map(told).join('\n')
    const missing = new Set<string>()
    for (const folder of ['starter', 'answer']) for (const file of readdirSync(join(ROOT, 'campaign', info.slug, folder))) {
      if (file === 'checks.ts') continue
      const text = readFileSync(join(ROOT, 'campaign', info.slug, folder, file), 'utf8')
      const code = mask(text)
      for (const [, isType, names] of text.matchAll(/import (type )?\{([^}]*)\} from '@mastra\/[^']*'/g)) if (!isType) for (const name of names!.split(',')) if (name.trim() && !uses(known, name.trim())) missing.add(name.trim())
      for (const word of WORDS) if (!ORDINARY.has(word) && uses(code, word) && !uses(known, word)) missing.add(word)
    }
    expect([...missing]).toEqual([])
  })
  test('only the two bosses have nothing new', () => { expect(days.filter(({ lesson }) => !lesson.fresh.length).map(({ id }) => id)).toEqual([10, 20]) })
  test('no example is taken from a day', () => {
    for (const { lesson } of days) for (const { code } of lesson.fresh) expect(code).not.toMatch(/#diner|\b(dish|chop|fry|orderId|guest|member|plate)\b/)
  })
  test('nothing is introduced twice', () => {
    const names = days.flatMap(({ lesson }) => lesson.fresh.map(({ name }) => name))
    expect(new Set(names).size).toBe(names.length)
  })
})

const HEAD = `import { createStep, createWorkflow } from '@mastra/core/workflows'
import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { createScorer, notScorable, runEvals } from '@mastra/core/evals'
import type { InputProcessor } from '@mastra/core/processors'
import type { Mastra } from '@mastra/core/mastra'
import type { TracingOptions } from '@mastra/core/observability'
import { RequestContext } from '@mastra/core/request-context'
import { Memory } from '@mastra/memory'
import { MDocument } from '@mastra/rag'
import { MCPClient, MCPServer } from '@mastra/mcp'
import { MastraStorageExporter, Observability } from '@mastra/observability'
import { z } from 'zod'
import { brain, embedder, EMBEDDING_SIZE } from '#diner/brain'
import { cellar as shelf } from '#diner/07-secret-recipes'
declare const mastra: Mastra
declare function cut(flower: string): Promise<void>
declare function water(flower: string): Promise<void>
declare function count(flower: string): Promise<number>
const bouquet = z.object({ flower: z.string(), count: z.number() })
const step = <T extends string>(id: T) => createStep({ id, inputSchema: bouquet, outputSchema: bouquet, execute: async ({ inputData }) => inputData })
const cutStep = step('cut'), wrapStep = step('wrap'), boxStep = step('box'), writeCardStep = step('card')
const tieStep = createStep({ id: 'tie', inputSchema: z.any(), outputSchema: bouquet, execute: async ({ inputData }) => inputData })
const listStep = createStep({ id: 'list', inputSchema: bouquet, outputSchema: z.array(bouquet), execute: async ({ inputData }) => [inputData] })
const flowerShop = createWorkflow({ id: 'flower-shop', inputSchema: bouquet, outputSchema: z.any() })
const stock = createTool({ id: 'stock', description: 'a', inputSchema: z.object({ flower: z.string() }), execute: async () => ({}) })
const florist = new Agent({ id: 'florist', name: 'Florist', instructions: 'a', model: brain })
const fresh = createScorer<any, any>({ id: 'fresh', description: 'a' }).generateScore(() => 1)
const isAlive = fresh
const shopIsClean = createScorer({ id: 'clean', description: 'a' }).generateScore(() => 1)
declare const dataset: Awaited<ReturnType<typeof mastra.datasets.create>>
declare const embeddings: number[][]
`
test('every example is right for this version of Mastra', async () => {
  const dir = join(ROOT, '.sandbox', 'fresh')
  mkdirSync(dir, { recursive: true })
  for (const { id, lesson } of days) lesson.fresh.forEach(({ code }, index) => {
    // A piece of a step is shown without the rest of the step.
    const whole = /^(execute|suspendSchema|resumeSchema):/.test(code) ? `createStep({ id: 'a', inputSchema: bouquet, outputSchema: bouquet,\n${code}\n})` : code
    writeFileSync(join(dir, `day-${id}-${index}.ts`), `${HEAD}export async function example() {\n${whole}\n}\n`)
  })
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.json', include: ['*.ts'] }))
  const { stdout } = await promisify(execFile)(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '-p', dir], { cwd: ROOT, maxBuffer: 1e8 }).catch((error: { stdout: string }) => error)
  expect(stdout).toBe('')
  rmSync(dir, { recursive: true, force: true })
})
