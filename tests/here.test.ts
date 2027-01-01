/** Everything the "What you can use here" panel promises has to be true for the installed Mastra. TypeScript checks it. */
import { execFile } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, test } from 'vitest'
import { KINDS, type Kind, type KindName } from '../web/src/editor/text/kinds.ts'

const ROOT = join(import.meta.dirname, '..')
const RETURNS = 'Promise<any>'
/** The type of each value that the function gets, taken from the place where you write it. */
const TYPES: Record<KindName, string[]> = {
  step: ['Parameters<Step<string, any, any, any, any, any>["execute"]>[0]'],
  tool: ['never', 'ToolExecutionContext<any, any>'],
  option: ['Parameters<Extract<DynamicArgument<string>, Function>>[0]'],
  map: ['Parameters<ConditionFunction<any, any, any, any, any, any>>[0]'],
  condition: ['Parameters<ConditionFunction<any, any, any, any, any, any>>[0]'],
  loop: ['Parameters<LoopConditionFunction<any, any, any, any, any, any>>[0]'],
  input: ['Parameters<NonNullable<Processor["processInput"]>>[0]'],
  output: ['Parameters<NonNullable<Processor["processOutputResult"]>>[0]'],
  score: ['Score'], reason: ['Reason'],
  approval: ['ToolApprovalContext'], filter: ['MessageFilterContext'], check: ['CheckFacts'],
}
const HEAD = `import type { Step, ConditionFunction, LoopConditionFunction } from '@mastra/core/workflows'
import type { ToolExecutionContext, ToolApprovalContext } from '@mastra/core/tools'
import type { DynamicArgument } from '@mastra/core/types'
import type { Processor } from '@mastra/core/processors'
import type { MessageFilterContext } from '@mastra/core/agent'
import { createScorer } from '@mastra/core/evals'
import type { CheckFacts } from '../../shared/types.ts'
const scorer = createScorer<any, any>({ id: 'a', description: 'a' }).analyze(() => 1)
type Score = Parameters<Extract<Parameters<typeof scorer.generateScore>[0], (...all: any) => any>>[0]
const scored = scorer.generateScore(() => 1)
type Reason = Parameters<Extract<Parameters<typeof scored.generateReason>[0], (...all: any) => any>>[0]
`
test('every name and example is right for this version of Mastra', async () => {
  const dir = join(ROOT, '.sandbox', 'here')
  const code = Object.entries(KINDS as Record<string, Kind>).flatMap(([kind, { gifts }]) => gifts.flatMap(({ items }, index) => items.map((one) =>
    `async function ${kind}_${one.name}({ ${items.map(({ name }) => name).join(', ')} }: ${TYPES[kind as KindName][index]}): ${RETURNS} { ${one.example} }`)))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'examples.ts'), `${HEAD}${code.join('\n')}\n`)
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.json', compilerOptions: { noEmit: true, strict: true }, include: ['examples.ts'] }))
  const { stdout } = await promisify(execFile)(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '-p', dir], { cwd: ROOT }).catch((error: { stdout: string }) => error)
  expect(stdout).toBe('')
  rmSync(dir, { recursive: true, force: true })
})
