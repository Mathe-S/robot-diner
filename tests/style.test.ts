import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import prettier from 'prettier'
import { describe, expect, test } from 'vitest'
import { DAYS } from '../campaign/index.ts'

describe('code the player sees is formatted the way the editor does it', () => {
  for (const { info } of DAYS) for (const set of ['starter', 'answer']) test(`${info.slug}, ${set}`, async () => {
    const dir = fileURLToPath(new URL(`../campaign/${info.slug}/${set}/`, import.meta.url))
    expect(readdirSync(dir).sort()).toEqual(info.files.map((f) => f.name).sort())
    for (const { name } of info.files) {
      const code = readFileSync(dir + name, 'utf8')
      expect(await prettier.format(code, { parser: 'typescript', semi: false, singleQuote: true, printWidth: 100, trailingComma: 'all' })).toBe(code)
    }
  })
})
