import { describe, expect, test } from 'vitest'
import { addHandWin, addResult, countStars, emptySave, importV1, isOpen, starsOf } from '../shared/progress.ts'
import { darkOf, firstMistake, savedAt, stepsOf, visitsOf } from '../shared/recording.ts'
import type { DayInfo, Recording, Span, Timed } from '../shared/types.ts'

const events: Timed[] = [
  { at: 0, event: { type: 'seat', robot: 0, ticket: 'a', name: 'eggs', look: 0 } },
  { at: 100, event: { type: 'use', robot: 0, id: 1, tool: 'chop', ms: 100, kind: 'ok' } },
  { at: 200, event: { type: 'done', robot: 0, id: 1, tool: 'chop' } },
  { at: 300, event: { type: 'power', state: 'off' } },
  { at: 500, event: { type: 'power', state: 'on' } },
  { at: 600, event: { type: 'use', robot: 0, id: 2, tool: 'chop', ms: 100, kind: 'again' } },
  { at: 900, event: { type: 'leave', robot: 0, happy: true } },
]
const spans: Span[] = [
  { id: '1', ticket: 'a', kind: 'step', name: 'prepare', at: 50, ms: 40 },
  { id: '2', ticket: 'a', kind: 'step', name: 'cook', at: 95 },
  { id: '3', ticket: 'a', kind: 'step', name: 'cook', at: 590, ms: 200, input: { dish: 'eggs' } },
]
const recording = { events, spans, snapshots: [{ at: 300, ticket: 'a', steps: [{ id: 'prepare', status: 'success' }, { id: 'cook', status: 'running' }] }], code: { 'bolt.ts': "x\n  id: 'cook'," }, ms: 1000, report: {} } as unknown as Recording

describe('reading a recording', () => {
  test('a step that lost power is cut, and its second try counts as one', () => {
    expect(stepsOf('a', spans, events).map((s) => [s.span.name, s.state, s.attempt])).toEqual([['prepare', 'success', 1], ['cook', 'cut', 1], ['cook', 'success', 2]])
  })
  test('a step knows the equipment it used', () => {
    expect(stepsOf('a', spans, events).map((s) => s.uses.map((u) => `${u.tool} ${u.kind}`))).toEqual([[], ['chop ok'], ['chop again']])
  })
  test('storage keeps what was finished', () => {
    expect(savedAt('a', 60, recording)).toEqual([{ id: 'prepare', status: 'running' }])
    expect(savedAt('a', 400, recording)).toEqual([{ id: 'prepare', status: 'success' }, { id: 'cook', status: 'running' }])
    expect(savedAt('a', 900, recording)).toContainEqual({ id: 'cook', status: 'success' })
  })
  test('visits and darkness have a start and an end', () => {
    expect(visitsOf(events, 1000)).toEqual([{ ticket: 'a', name: 'eggs', robot: 0, from: 0, to: 900 }])
    expect(darkOf(events, 1000)).toEqual([{ from: 300, to: 500 }])
  })
  test('the first mistake points at the step in the code', () => {
    expect(firstMistake(recording)).toMatchObject({ at: 600, ticket: 'a', step: 'cook', spot: { file: 'bolt.ts', line: 2 } })
  })
})

describe('progress', () => {
  const info = (id: number, week: 1 | 2, boss = false) => ({ id, week, boss }) as DayInfo
  const all = [info(1, 1), info(2, 1), info(3, 1), info(6, 2), info(7, 2, true)]
  test('stars are kept, and only new ones pay', () => {
    const first = addResult(emptySave(), 1, { goals: [true, true, false] }, 'run-1')
    expect(first).toMatchObject({ newStars: 2, coins: 20 })
    const worse = addResult(first.save, 1, { goals: [true, false, false] }, 'run-2')
    expect(worse.coins).toBe(0)
    expect(starsOf(worse.save, 1)).toEqual([true, true, false])
    expect(worse.save.days[1]!.bestRun).toBe('run-1')
    const last = addResult(worse.save, 1, { goals: [false, false, true] }, 'run-3')
    expect(countStars(starsOf(last.save, 1))).toBe(3)
    expect(last.save.coins).toBe(30)
  })
  test('a mini-game pays once', () => {
    const once = addHandWin(emptySave(), 1)
    expect(once.coins).toBe(5)
    expect(addHandWin(once.save, 1).coins).toBe(0)
  })
  test('two stars open the next day', () => {
    const save = addResult(emptySave(), 1, { goals: [true, true, false] }).save
    expect(isOpen(emptySave(), all[0]!, all)).toBe(true)
    expect(isOpen(emptySave(), all[1]!, all)).toBe(false)
    expect(isOpen(save, all[1]!, all)).toBe(true)
    expect(isOpen(save, all[2]!, all)).toBe(false)
  })
  test('old stars arrive once and pay nothing', () => {
    const save = importV1(emptySave(), { 1: { stars: [true, true, true] }, 2: { stars: 'broken' }, 99: { stars: [true] } })
    expect(starsOf(save, 1)).toEqual([true, true, true])
    expect(save.coins).toBe(0)
    expect(Object.keys(save.days)).toEqual(['1'])
    expect(importV1(save, { 2: { stars: [true, true, true] } })).toBe(save)
  })
})
