import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { day } from '../campaign/05-robot-brain/rules.ts'
import { hide, kitchenEnv } from '../server/engine/run.ts'
import { modelStatus, realModel } from '../server/env.ts'
import { play } from './play.ts'

const KEY = 'sk-fake-"quoted"-key-for-tests'
beforeEach(() => { vi.stubEnv('DINER_SANDBOX', 'test-real-model') })
afterEach(() => vi.unstubAllEnvs())

describe('the switch to a real model', () => {
  test('without a model or a key there is only a reason', () => {
    vi.stubEnv('DINER_MODEL', '')
    expect(realModel()).toBeUndefined()
    expect(modelStatus()).toMatchObject({ available: false, reason: expect.stringContaining('DINER_MODEL') })
    vi.stubEnv('DINER_MODEL', 'anthropic/claude-haiku-5-5')
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    expect(modelStatus().reason).toContain('ANTHROPIC_API_KEY')
  })
  test('the browser hears the name of the model, never the key', () => {
    vi.stubEnv('DINER_MODEL', 'anthropic/claude-haiku-5-5')
    vi.stubEnv('ANTHROPIC_API_KEY', KEY)
    expect(modelStatus()).toEqual({ available: true, model: 'anthropic/claude-haiku-5-5' })
    expect(realModel()!.env).toEqual({ DINER_BRAIN: 'real', DINER_MODEL: 'anthropic/claude-haiku-5-5', ANTHROPIC_API_KEY: KEY })
    // An ordinary run gets neither.
    expect(Object.keys(kitchenEnv()).filter((name) => /KEY|DINER/.test(name))).toEqual([])
  })
  test('a key in a message from the kitchen is hidden before anyone sees it', () => {
    const message = hide({ type: 'finished', text: `My key is ${KEY}!`, deep: [{ [KEY]: 1 }] }, [KEY])
    expect(JSON.stringify(message)).not.toContain('sk-fake')
    expect(message.text).toBe('My key is hidden!')
  })
  test('the stand-in names no model, and its calls count tokens', async () => {
    const { recording } = await play(day, 'answer', day.variants[0]!)
    expect(recording.model).toBeUndefined()
    const calls = recording.spans.filter((s) => s.kind === 'model' && s.ms !== undefined)
    expect(calls.length).toBeGreaterThan(5)
    expect(calls[0]!.offered!.every((t) => t.description && t.takes && Object.keys(t.takes).length)).toBe(true)
    for (const { tokens } of calls) expect(tokens!.in).toBeGreaterThan(0)
  })
})
