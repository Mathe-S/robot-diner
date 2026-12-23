/** The editor's snippets have to compile with the Mastra version in this project. */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, expect, test } from 'vitest'
import { applyEdits } from '../web/src/editor/text/edits.ts'
import { importEdits, plainCode, SNIPPETS } from '../web/src/editor/text/snippets.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
// Inside the project, because '#diner/...' only means something there.
const dir = join(ROOT, `.sandbox/snippets-${process.pid}`)
afterAll(() => rmSync(dir, { recursive: true, force: true }))

test('every snippet compiles', () => {
  mkdirSync(dir, { recursive: true })
  // What a snippet expects to find in your file.
  const around = `const order = z.object({ orderId: z.string(), dish: z.string() })
const firstStep = createStep({ id: 'first', inputSchema: order, outputSchema: order, execute: async ({ inputData }) => inputData })
`
  for (const { label, body, needs } of SNIPPETS) {
    const wanted = [...needs, { name: 'z', from: 'zod' }, { name: 'createStep', from: '@mastra/core/workflows' }]
    let code = `${around}\n${plainCode(body)}\nexport {}\n`
    code = applyEdits(code, importEdits(code, wanted))
    writeFileSync(join(dir, `${label}.ts`), code)
  }
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.json', include: ['*.ts'] }))
  let output = ''
  try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '-p', dir], { encoding: 'utf8' }) } catch (error) { output = (error as { stdout: string }).stdout }
  // Mistakes in the kitchen's own files are for the type check of the game.
  expect(output.split('\n').filter((line) => line.includes('error TS') && !line.startsWith('kitchen/'))).toEqual([])
})
