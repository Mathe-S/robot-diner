import { expect, test } from 'vitest'
import { contrast, PALETTES, type ThemeName } from './palettes.ts'

const names = Object.keys(PALETTES) as ThemeName[]
const WORDS = ['text', 'soft', 'comment', 'keyword', 'string', 'number', 'type', 'function', 'property', 'parameter', 'punctuation', 'regexp', 'bad', 'warn', 'good', 'link'] as const

test.each(names)('%s: every word is readable on the page and on the current line', (name) => {
  const palette = PALETTES[name]
  for (const word of WORDS) for (const back of ['paper', 'currentLine'] as const) expect(contrast(palette[word], palette[back]), `${word} on ${back}`).toBeGreaterThanOrEqual(4.5)
  for (const colour of palette.brackets) expect(contrast(colour, palette.paper)).toBeGreaterThanOrEqual(4.5)
  for (const word of ['text', 'soft'] as const) for (const back of ['panel', 'raise'] as const) expect(contrast(palette[word], palette[back]), `${word} on ${back}`).toBeGreaterThanOrEqual(4.5)
})
test.each(names)('%s: selected code stays readable', (name) => {
  const palette = PALETTES[name]
  for (const word of ['text', 'keyword', 'string', 'function', 'type', 'property', 'parameter'] as const) expect(contrast(palette[word], palette.selection), word).toBeGreaterThanOrEqual(3.8)
})
