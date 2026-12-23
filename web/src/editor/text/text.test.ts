import { describe, expect, test } from 'vitest'
import { findBracketTrouble } from '../../../../shared/brackets.ts'
import { applyEdits, minimalEdits } from './edits.ts'
import { formatCode } from './format.ts'
import { explain, inPlainWords, shorten, suggestedName, worthFixing } from '../../../../shared/friendly.ts'
import { importEdits, plainCode, SNIPPETS } from './snippets.ts'
import { foldObjects, hideArguments, readableHover } from './types.ts'
import { favouriteOrder, importRank } from './suggestions.ts'

const starters = Object.entries(import.meta.glob<string>(['../../../../campaign/*/starter/*.ts', '../../../../campaign/*/answer/*.ts'], { eager: true, query: '?raw', import: 'default' }))
  .map(([path, code]) => [path.split('/campaign/')[1]!, code] as const)
const recipe = starters.find(([name]) => name === '01-lights-out/starter/bolt.ts')![1]

describe('brackets', () => {
  test.each(starters)('%s has none missing', (_name, code) => { expect(findBracketTrouble(code)).toBeNull() })
  test('finds the call that was not closed', () => {
    expect(findBracketTrouble(recipe.replace('chop(inputData)', 'chop(inputData'))).toEqual({ kind: 'open', bracket: '(', line: 14, column: 15 })
  })
  test('finds the function whose end was deleted, not the step around it', () => {
    expect(findBracketTrouble(recipe.replace('    return inputData\n  },\n', '    return inputData\n'))).toMatchObject({ kind: 'open', bracket: '{', line: 13 })
  })
  test('finds the step whose end was deleted', () => {
    expect(findBracketTrouble(recipe.replace('  },\n})\n', '  },\n'))).toMatchObject({ kind: 'open', bracket: '{', line: 9 })
  })
  test('finds one too many', () => {
    expect(findBracketTrouble('const a = (1))\n')).toEqual({ kind: 'extra', bracket: ')', line: 1, column: 14 })
  })
  test('looks past text, comments and templates', () => {
    expect(findBracketTrouble("const a = '(' // [\n/* { */ const b = `${[1].map((x) => `${x}(`)} {` + \"\\\"(\"")).toBeNull()
  })
})

describe('plain words', () => {
  const say = (code: number, message: string, text = recipe) => inPlainWords({ code, message, line: 1, column: 1 }, text)
  test.each([
    [2741, "Property 'dish' is missing in type '{ orderId: string; }' but required in type 'Order'.", '"dish" is missing here.'],
    [2769, "No overload matches this call.\n  The last overload gave the following error.\n    Property 'outputSchema' is missing in type '{ id: \"x\" }' but required in type 'StepParams<\"x\", undefined>'.", 'This step still needs "outputSchema".'],
    [2769, "No overload matches this call.\n    Type '({ inputData }: X) => Promise<{ orderId: string; }>' is not assignable to type 'ExecuteFunction<unknown>'.\n          Property 'dish' is missing in type '{ orderId: string; }' but required in type '{ orderId: string; dish: string; }'.", 'The result has to contain "dish" as well, because the outputSchema asks for it.'],
    [2769, "No overload matches this call.\n    Type '() => Promise<void>' is not assignable to type 'ExecuteFunction<unknown>'.\n        Type 'void' is not assignable to type '{ orderId: string; } | InnerOutput'.", 'This function returns nothing, but the outputSchema asks for a result. Add a return at the end.'],
    [2345, "Argument of type 'Step<\"o\", unknown, { price: number; }>' is not assignable to parameter of type 'Step<\"o\", unknown, { orderId: string; dish: string; }>'.\n  Types of property 'inputSchema' are incompatible.\n    Type 'StandardSchemaWithJSON<{ price: number; }>' is not assignable to type 'StandardSchemaWithJSON<{ orderId: string; dish: string; }>'.", 'This step does not fit here. Its inputSchema must match what comes out of the step before it: it asks for { price: number }, but gets { orderId: string; dish: string }.'],
    [2345, "Argument of type '(order: Order) => Promise<void>' is not assignable to parameter of type 'Step<string>'.", 'This needs a step, and you gave it a plain function. Wrap the function with createStep first.'],
    [2724, "'\"#diner/01-lights-out\"' has no exported member named 'sendPlates'. Did you mean 'sendPlate'?", '#diner/01-lights-out has nothing called "sendPlates" to import. Did you mean "sendPlate"?'],
    [2551, "Property 'dsh' does not exist on type '{ dish: string; }'. Did you mean 'dish'?", 'There is no "dsh" here. Did you mean "dish"?'],
    [2339, "Property 'foo' does not exist on type 'Promise<void>'.", 'You don\'t have the result yet, only a promise of it. Put await in front of the call, then use "foo".'],
    [2561, "Object literal may only specify known properties, but 'stmp' does not exist in type '{ stamp?: string; }'. Did you mean to write 'stamp'?", '"stmp" is not one of the options here. Did you mean "stamp"?'],
    [2554, 'Expected 1 arguments, but got 0.', 'This takes 1 value between the brackets, and you gave 0.'],
    [2322, "Type 'number' is not assignable to type 'string'.", 'This is a number, but it has to be a string.'],
    [1005, "',' expected.", 'There is a "," missing here, or just before. Fix this one first. It can hide others below it.'],
  ])('TS%i', (code, message, plain) => { expect(say(code, message)).toBe(plain) })
  test('names the line of a missing bracket', () => {
    expect(say(1005, "',' expected.", recipe.replace('chop(inputData)', 'chop(inputData'))).toContain('The "(" on line 14 is never closed. Add a ")" for it.')
  })
  test("keeps TypeScript's own text", () => {
    expect(explain({ code: 2304, message: "Cannot find name 'fri'.", line: 1, column: 1 }, recipe)).toBe('"fri" is not known here. Check the spelling, or import it.\n\nTypeScript says: Cannot find name \'fri\'.')
    expect(explain({ code: 9999, message: 'Something rare.', line: 1, column: 1 }, recipe)).toBe('Something rare.')
  })
  test('uses no dashes as punctuation', () => {
    for (const code of [1308, 2300, 2304, 2305, 2307, 2339, 2349, 2440, 2448, 2588, 7006, 18048]) expect(say(code, "'a' 'b'")).not.toMatch(/ [-–—] /)
  })
  test('long explanations keep their start and end', () => {
    expect(shorten(Array.from({ length: 12 }, (_, i) => `${' '.repeat(i)}line ${i}`).join('\n')).split('\n')).toEqual(['line 0', ' line 1', '  ...', '  line 10', '  line 11'])
  })
  test('one typo hides everything else', () => {
    const at = (code: number, line: number, message = '') => ({ code, line, column: 1, message })
    expect(worthFixing([at(2304, 1), at(1005, 9), at(1005, 4)])).toEqual([at(1005, 4)])
    expect(worthFixing([at(1308, 3), at(2304, 1)])).toHaveLength(2)
  })
  test('a name clash hides the errors it causes', () => {
    const at = (code: number, message: string) => ({ code, line: 1, column: 1, message })
    expect(worthFixing([at(2440, "'chop'"), at(2349, 'x'), at(2304, "'y'")]).map((c) => c.code)).toEqual([2440, 2304])
    expect(worthFixing([at(2724, "'\"#diner/x\"' has no exported member named 'sendPlates'. Did you mean 'sendPlate'?"), at(2552, "Cannot find name 'sendPlate'. Did you mean 'sendPlates'?")]).map((c) => c.code)).toEqual([2724])
  })
  test('offers the suggested name', () => { expect(suggestedName({ code: 2552, message: "Cannot find name 'a'. Did you mean 'b'?", line: 1, column: 1 })).toBe('b') })
})

describe('small edits', () => {
  test.each([['a\nb\nc\n', 'a\nB\nc\n', 1], ['a\nb\nc\nd\n', 'A\nb\nc\nD\n', 2], ['', 'x', 1], ['x\n', '', 1], ['a\n\n\n\nb', 'a\n\nb', 1], ['same', 'same', 0]])('%j to %j', (before, after, count) => {
    const edits = minimalEdits(before, after)
    expect(applyEdits(before, edits)).toBe(after)
    expect(edits).toHaveLength(count)
  })
  test('any text turns into any other', () => {
    let seed = 7
    const next = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    const random = () => Array.from({ length: next(12) }, () => ['a', 'b', 'ab', '', '  a'][next(5)]).join('\n')
    for (let i = 0; i < 300; i++) { const [x, y] = [random(), random()]; expect(applyEdits(x, minimalEdits(x, y))).toBe(y) }
  })
})

describe('formatting', () => {
  // Prettier breaks longer lines, so files with one cannot stay the same.
  test.each(starters.filter(([, code]) => code.split('\n').every((line) => line.length <= 100)))('%s stays as it is', async (_name, code) => {
    expect((await formatCode(code))?.code).toBe(code)
  })
  test('tidies code and keeps the cursor on the same word', async () => {
    const messy = 'const a={b:1};\nfoo( a )'
    const result = await formatCode(messy, messy.indexOf('foo') + 2)
    expect(result!.code).toBe('const a = { b: 1 }\nfoo(a)\n')
    expect(result!.cursor).toBe(result!.code.indexOf('foo') + 2)
  })
  test('gives up quietly on a typo', async () => { expect(await formatCode('const a = {')).toBeNull() })
  test('keeps Windows line ends', async () => { expect((await formatCode('a( 1 )\r\nb()\r\n'))!.code).toBe('a(1)\r\nb()\r\n') })
})

describe('snippets', () => {
  test('are formatted like the starters', async () => {
    for (const { label, body } of SNIPPETS) { const code = `${plainCode(body)}\n`; expect((await formatCode(code))?.code, label).toBe(code) }
  })
  test('add only the imports that are missing', () => {
    const [step] = SNIPPETS
    expect(importEdits(recipe, step!.needs)).toEqual([])
    const add = (text: string, name: string, from: string) => applyEdits(text, importEdits(text, [{ name, from }]))
    expect(add("import { createStep } from '@mastra/core/workflows'\n\nx", 'createWorkflow', '@mastra/core/workflows')).toBe("import { createStep, createWorkflow } from '@mastra/core/workflows'\n\nx")
    expect(add("import {\n  a,\n  b,\n} from 'x'\n", 'c', 'x')).toBe("import {\n  a,\n  b, c,\n} from 'x'\n")
    expect(add("import { z } from 'zod'\nx", 'Agent', '@mastra/core/agent')).toBe("import { z } from 'zod'\nimport { Agent } from '@mastra/core/agent'\nx")
    expect(add("import type { A } from 'x'\n", 'b', 'x')).toBe("import type { A } from 'x'\nimport { b } from 'x'\n")
    expect(add('x', 'z', 'zod')).toBe("import { z } from 'zod'\n\nx")
    expect(add("import * as z from 'zod'\n", 'z', 'zod')).toBe("import * as z from 'zod'\n")
  })
})

describe('suggestions', () => {
  const here = { slug: '01-lights-out', file: 'bolt.ts' }
  test('offers only what belongs in a recipe', () => {
    for (const from of ['#diner/01-lights-out', '#book/card', './shared', 'zod', '@mastra/core/agent', 'node:fs']) expect(importRank(from, 'x', here), from).not.toBeNull()
    for (const from of ['react', 'three/tsl', 'zod/v3', 'fs', '../../../../kitchen/use.ts', '../../server/app.ts', '#diner/02-pantry']) expect(importRank(from, 'x', here), from).toBeNull()
    expect(importRank('#diner/checks', 'registered', here)).toBeNull()
  })
  test('puts what the game teaches first', () => {
    expect(importRank('@mastra/core/evals', 'createScorer', here)!).toBeLessThan(importRank('@mastra/core/loop', 'createScorer', here)!)
    expect(importRank('@mastra/core/agent', 'Agent', here)!).toBeLessThan(importRank('node:http', 'Agent', here)!)
    const order = favouriteOrder(['commit', 'foreach', 'then', 'toJSON'])
    expect(order('then')).toBeLessThan(order('commit')!)
    expect(order('toJSON')).toBeNull()
  })
})

describe('types', () => {
  test('small objects fit on one line', () => {
    expect(foldObjects('const a: Step<"x", {\n    orderId: string;\n    dish: string;\n}, {}>')).toBe('const a: Step<"x", { orderId: string; dish: string }, {}>')
    expect(foldObjects('{\n    a: {\n        b: string;\n    };\n}')).toBe('{ a: { b: string; } }')
  })
  test('long arguments become an ellipsis, arrows do not count as brackets', () => {
    expect(hideArguments(`then<A>(step: Step<${'x, '.repeat(30)}(a) => b>): Workflow<A>`)).toBe('then<A>(step: Step<…>): Workflow<A>')
  })
  test('the explanation comes before the complete type', () => {
    const long = `function f<${'Long, '.repeat(90)}>(a: string): void`
    const parts = readableHover(`\`\`\`typescript\n${long}\n\`\`\`\nMakes a step.`)
    expect(parts[0]).toContain('function f<…>(a: string): void')
    expect(parts[1]).toBe('Makes a step.')
    expect(parts[2]).toContain('Long, Long')
    expect(readableHover('just text')).toEqual(['just text'])
  })
})
