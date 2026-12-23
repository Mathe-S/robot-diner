/** The player's own .env file. Read again each time, so a new key works without a restart. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { brainStatus, realBrainEnv } from '../kitchen/real-brain.ts'
import type { RunOptions } from './engine/run.ts'
import { ROOT } from './paths.ts'

function env(): Record<string, string | undefined> {
  const file = join(ROOT, '.env')
  // A sandbox is for tests, and tests never spend money.
  if (process.env.DINER_SANDBOX) return process.env
  return { ...process.env, ...(existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}) }
}
/** Safe for the browser: whether a real model could think, its name, and what is missing. */
export const modelStatus = () => brainStatus(env())

export function realModel(): RunOptions['brain'] {
  const found = env(), { available, model } = brainStatus(found)
  return available && model ? { model, env: realBrainEnv(found) } : undefined
}
