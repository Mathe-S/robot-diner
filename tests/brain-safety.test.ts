/** The stand-in can't look behind the scenes, and the real model's key stays where it is. */
import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { brainStatus, realBrain, realBrainEnv, type Env } from '../kitchen/real-brain.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

function graph(start: string) {
  const files = new Set<string>(), packages = new Set<string>()
  const visit = (file: string) => {
    if (files.has(file)) return
    files.add(file)
    const code = readFileSync(join(ROOT, file), 'utf8')
    expect(code, file).not.toMatch(/\bimport\(|\brequire\(|\bprocess\b|\bfetch\(|\beval\(/)
    for (const [line, from] of code.matchAll(/^(?:import|export)\b[^\n]*?from '([^']+)'/gm)) {
      if (from!.startsWith('.')) visit(relative(ROOT, join(ROOT, dirname(file), from!)))
      else if (!line.startsWith('import type')) packages.add(from!)
    }
  }
  visit(start)
  return { files: [...files], packages: [...packages] }
}

describe('the stand-in sees only the call', () => {
  test.each(['kitchen/brain/model.ts', 'kitchen/embedder.ts'])('%s imports nothing but its own files', (start) => {
    const { files, packages } = graph(start)
    expect(packages).toEqual([])
    expect(files.filter((file) => !file.startsWith('kitchen/brain/') && file !== 'kitchen/embedder.ts')).toEqual([])
  })
})

describe('the real model', () => {
  const KEY = 'sk-ant-very-secret-key-123'
  const model = 'anthropic/claude-haiku-5-5'
  const errorOf = (env: Env) => { try { realBrain(env); return '' } catch (error) { return String(error) } }

  test('is available with a model and its key', () => {
    const env = { DINER_MODEL: model, ANTHROPIC_API_KEY: KEY }
    expect(brainStatus(env)).toEqual({ available: true, model })
    expect(realBrain(env)).toBe(model)
  })
  test('says in plain words what is missing', () => {
    expect(brainStatus({})).toMatchObject({ available: false, model: null, reason: expect.stringContaining('DINER_MODEL') })
    expect(brainStatus({ DINER_MODEL: model })).toMatchObject({ available: false, model, reason: expect.stringContaining('ANTHROPIC_API_KEY') })
    expect(brainStatus({ DINER_MODEL: 'haiku' })).toMatchObject({ available: false, reason: expect.stringContaining('provider') })
    expect(brainStatus({ DINER_MODEL: 'anthropic/claude-hiaku', ANTHROPIC_API_KEY: KEY })).toMatchObject({ available: false, reason: expect.stringContaining('spelling') })
    expect(errorOf({ DINER_MODEL: model })).toContain('ANTHROPIC_API_KEY')
  })
  test('never shows the key, even when it is pasted in the wrong place', () => {
    for (const env of [{ DINER_MODEL: model, ANTHROPIC_API_KEY: KEY }, { DINER_MODEL: KEY }, { DINER_MODEL: `anthropic/${KEY}`, ANTHROPIC_API_KEY: KEY }, { DINER_MODEL: 'nope', ANTHROPIC_API_KEY: KEY }]) {
      expect(JSON.stringify(brainStatus(env)) + errorOf(env)).not.toContain(KEY)
    }
  })
  test('passes on only the variables it needs', () => {
    const env = { DINER_MODEL: model, ANTHROPIC_API_KEY: KEY, OPENAI_API_KEY: 'other', HOME: '/home' }
    expect(realBrainEnv(env)).toEqual({ DINER_BRAIN: 'real', DINER_MODEL: model, ANTHROPIC_API_KEY: KEY })
    expect(realBrainEnv({ DINER_MODEL: model })).toEqual({})
  })
})
