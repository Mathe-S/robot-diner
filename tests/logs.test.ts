import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, test } from 'vitest'
import { DAYS } from '../campaign/index.ts'
import { MOST, printedBy, textOf } from '../kitchen/logs.ts'
import { benchScenario, runChecks } from '../server/engine/bench.ts'
import type { Day } from '../server/engine/day.ts'
import { startRun } from '../server/engine/run.ts'
import type { Live } from '../shared/types.ts'
import { folder } from './play.ts'

// Inside the project, so that the code finds the diner's equipment.
const HOME = fileURLToPath(new URL('../.sandbox', import.meta.url))
mkdirSync(HOME, { recursive: true })
const made: string[] = []
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })))

/** A copy of an answer with some lines changed. */
function copy(day: Day, change: Record<string, (code: string) => string>) {
  const dir = mkdtempSync(join(HOME, 'logs-'))
  made.push(dir)
  cpSync(folder(day, 'answer'), dir, { recursive: true })
  for (const [name, edit] of Object.entries(change)) writeFileSync(join(dir, name), edit(readFileSync(join(dir, name), 'utf8')))
  return dir
}
const dayOf = (id: number) => DAYS.find((d) => d.info.id === id)!
const bench = (day: Day, dir: string, trouble: string[] = [], onLive?: (live: Live) => void) =>
  startRun({ day, scenario: benchScenario(day.info.bench.guests[0]!, trouble), variant: 'bench', mode: 'bench', dir, speed: 6, onLive }).done

describe('whose log it is', () => {
  const at = (...paths: string[]) => ['Error', ...paths.map((path) => `    at run (${path}:7:3)`)].join('\n')
  test('the line in your file, also through a callback', () => {
    expect(printedBy(at('/days/01/bolt.ts', '/node_modules/@mastra/core/x.js'), '/days/01')).toEqual({ own: true, spot: { file: 'bolt.ts', line: 7, column: 3 } })
    expect(printedBy(at('node:internal/console/constructor', '/days/01/bolt.ts'), '/days/01').spot?.file).toBe('bolt.ts')
    expect(printedBy(at('node:internal/process/task_queues'), '/days/01')).toEqual({ own: true })
  })
  test('a library that prints while your code waits is not you', () => {
    expect(printedBy(at('/node_modules/@mastra/core/x.js', '/days/01/bolt.ts'), '/days/01')).toEqual({ own: false })
    expect(printedBy(at('/days/010/bolt.ts'), '/days/01')).toEqual({ own: false })
  })
  test('values look like in a terminal, and very long ones are cut', () => {
    expect(textOf(['order %s', 'a1', { dish: 'eggs' }])).toBe("order a1 { dish: 'eggs' }")
    expect(textOf(['x'.repeat(5000)])).toMatch(/^x{4000}\.\.\. \(cut short\)$/)
    expect(textOf([{ get [Symbol.toStringTag]() { throw new Error('no') } }])).toBeTypeOf('string')
  })
})

describe.concurrent('logs from the code', () => {
  test('they arrive live and stay in the recording, with guest, moment and line', async () => {
    const day = dayOf(1)
    const dir = copy(day, { 'bolt.ts': (code) => `console.info('the kitchen loads')\n${code.replace(/await sendPlate\(/, "console.warn('plate for', inputData); await sendPlate(")}` })
    const live: string[] = []
    const { recording } = await bench(day, dir, ['cut-serve'], (l) => { if ('log' in l) live.push(l.log.text) })
    const logs = recording.logs!
    const line = recording.code['bolt.ts']!.split('\n').findIndex((row) => row.includes('plate for')) + 1
    // The power cut starts a second kitchen, and the step that was cut runs again.
    expect(logs.map((l) => l.level)).toEqual(['info', 'warn', 'info', 'warn'])
    expect(logs[0]).toMatchObject({ text: 'the kitchen loads', spot: { file: 'bolt.ts', line: 1 } })
    expect(logs[0]!.ticket).toBeUndefined()
    expect(logs[1]).toMatchObject({ ticket: day.info.bench.guests[0]!.id, spot: { file: 'bolt.ts', line } })
    expect(logs[1]!.text).toContain("dish: 'pancakes'")
    expect(logs[3]!.at).toBeGreaterThan(logs[1]!.at)
    expect(live).toEqual(logs.map((l) => l.text))
  })

  test('the answers print nothing, so Mastra itself stays out', async () => {
    for (const id of [6, 17]) expect((await bench(dayOf(id), folder(dayOf(id), 'answer'))).recording.logs).toEqual([])
  })

  test('a loop that prints is cut off, and the day goes on', async () => {
    const day = dayOf(1)
    const dir = copy(day, { 'bolt.ts': (code) => `for (let i = 0; i < 2000; i++) console.debug(i)\n${code}` })
    const { recording, tickets } = await bench(day, dir)
    expect(recording.logs).toHaveLength(MOST + 1)
    expect(recording.logs!.at(-1)!.text).toMatch(/more than 500 times/)
    expect(tickets[0]!.plates).toBe(1)
  })

  test('code that breaks while loading still shows what it printed', async () => {
    const { recording } = await bench(dayOf(1), copy(dayOf(1), { 'bolt.ts': (code) => `console.log('last words')\nthrow new Error('oh no')\n${code}` }))
    expect(recording.report.broken).toContain('oh no')
    expect(recording.logs!.map((l) => l.text)).toEqual(['last words'])
  })

  test('the kitchen across the street prints too', async () => {
    const day = dayOf(17)
    const { recording } = await bench(day, copy(day, { 'pip.ts': (code) => code.replace(/await cookDish\(/, "(console.log('pip cooks'), await cookDish)(") }))
    expect(recording.logs).toContainEqual(expect.objectContaining({ text: 'pip cooks', ticket: day.info.bench.guests[0]!.id, spot: expect.objectContaining({ file: 'pip.ts' }) }))
  })

  test('a check shows what it printed itself', async () => {
    const day = dayOf(1)
    const results = await runChecks(day, copy(day, { 'checks.ts': (code) => `${code}\ncheck('prints', ({ plates }) => { console.log('plates:', plates) })\n` }))
    expect(results.map((r) => r.logs)).toEqual([undefined, undefined, ['plates: 1']])
  })
})
