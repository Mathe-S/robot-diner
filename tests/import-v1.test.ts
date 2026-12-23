import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, test } from 'vitest'
import { day } from '../campaign/01-lights-out/rules.ts'
import { startRun } from '../server/engine/run.ts'
import { convertV1 } from '../server/files.ts'

const root = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url))
const dir = root(`.sandbox/v1-${process.pid}`)
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('code from version one', () => {
  test('imports point at the new equipment, whatever the quotes', () => {
    expect(convertV1(`import { chop } from "../../src/equipment.ts"\nimport { fry } from './equipment.ts'\nimport { brain } from '../../src/brain.ts'`, '05-robot-brain'))
      .toBe("import { chop } from '#diner/05-robot-brain'\nimport { fry } from '#diner/05-robot-brain'\nimport { brain } from '#diner/brain'")
  })
  // Uses the player's own first recipe while it is around, and only a copy of it.
  test.skipIf(!existsSync(root('nights/01/recipe.ts')))('the player keeps the stars earned on night one', async () => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}/bolt.ts`, convertV1(readFileSync(root('nights/01/recipe.ts'), 'utf8'), day.info.slug))
    cpSync(root('campaign/01-lights-out/starter/checks.ts'), `${dir}/checks.ts`)
    const [variant] = day.variants
    const { recording } = await startRun({ day, scenario: variant, variant: 'a', mode: 'day', dir, speed: 8 }).done
    expect(recording.report.broken).toBeUndefined()
    expect(recording.report.goals).toEqual([true, true, true])
  })
})
