import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { PALETTES, type ThemeName } from '../web/src/editor/monaco/palettes.ts'

const css = readFileSync(new URL('../web/src/ui/base.css', import.meta.url), 'utf8')
const long = (hex: string) => (hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex)

test.each(Object.keys(PALETTES) as ThemeName[])('the %s editor uses the colours of base.css', (name) => {
  const block = css.slice(css.indexOf(`[data-theme='${name}']`)).split('}')[0]!
  for (const key of ['ground', 'panel', 'raise', 'line', 'text', 'soft', 'main', 'link', 'bad', 'warn', 'good'] as const) {
    expect(long(new RegExp(`--${key}: (#[0-9a-f]+);`).exec(block)![1]!), key).toBe(PALETTES[name][key])
  }
})
