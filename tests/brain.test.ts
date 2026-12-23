import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import { day } from '../campaign/05-robot-brain/rules.ts'
import { createStandIn } from '../kitchen/brain/model.ts'
import { callOf, reply, robot, toolbox, words, type Asked } from './brain-kit.ts'

const text = z.string()
const GOOD: Asked['tools'] = [
  ['guestBook', 'Find what a guest ordered on their last visit. Use it when they ask for the same again or their usual.', { guest: text.describe("The guest's first name") }],
  ['allergens', 'List the allergens in a dish. Use it whenever a guest asks if a dish is safe, or mentions an allergy or diet.', { dish: text.describe('One dish, as the guest said it') }],
  ['bill', 'Print the bill for a table. Use it when guests want to pay or ask what they owe.', { table: z.number().describe('The table number') }],
]
const VAGUE: Asked['tools'] = [['lookup', 'Gets data', { input: text }], ['check', 'Checks something', { input: text }], ['handle', 'Handles it', { input: text }]]
const guests = [...new Set(day.variants.flatMap((variant) => variant.guests.map((guest) => guest.says!)))]

describe('choosing a tool, as on day five', () => {
  // Written down from v1's brain, for every guest of the day.
  const V1: Record<string, [string, object]> = {
    "Hi, I'm Ana. What did I have last time?": ['guestBook', { guest: 'Ana' }],
    'This is Omar. The same as last time, please.': ['guestBook', { guest: 'Omar' }],
    "I'm Lena. What did I order on my last visit?": ['guestBook', { guest: 'Lena' }],
    'Is the satay safe with a nut allergy?': ['allergens', { dish: 'satay' }],
    "Does the curry contain milk? I'm allergic.": ['allergens', { dish: 'curry' }],
    'Are the pancakes safe? I have an egg allergy.': ['allergens', { dish: 'pancakes' }],
    'Can we pay, please? Table 4.': ['bill', { table: 4 }],
    "How much do we owe? We're at table 12.": ['bill', { table: 12 }],
    'We want to pay. Table 7, please.': ['bill', { table: 7 }],
    'Is the lasanya safe? No gluten for me.': ['allergens', { dish: 'lasanya' }],
    'Are the dumplins safe? No gluten for me.': ['allergens', { dish: 'dumplins' }],
    'Is the currry safe with a milk allergy?': ['allergens', { dish: 'currry' }],
  }
  test.each(guests)('good descriptions: %s', (says) => {
    const [tool, input] = V1[says]!
    expect(reply(says, { tools: GOOD })).toEqual([{ type: 'call', tool, input }])
  })
  test.each(guests)('vague descriptions end in a wrong guess: %s', (says) => {
    expect(reply(says, { tools: VAGUE })).toEqual([{ type: 'call', tool: 'lookup', input: { input: says } }])
  })
  test('"not for" pushes a tool away', () => {
    const tools: Asked['tools'] = [['first', 'For allergies. Never for the bill.', { input: text }], ['second', 'For the bill.', { input: text }]]
    expect(words('Can I get the bill?', { tools })).toBe('[second]')
  })
  test('small talk needs no tool', () => expect(words('Hello!', { tools: GOOD })).toMatch(/^Hello/))
})

describe('several calls in one turn', () => {
  const tools: Asked['tools'] = [...GOOD!, ['serve', 'Send an order to the kitchen.', { dish: text, quantity: z.number(), table: z.number().optional() }]]
  test('two requests, two tools', () => {
    expect(reply('Is the satay safe for a nut allergy? And two curries please, table 4.', { tools })).toEqual([
      { type: 'call', tool: 'allergens', input: { dish: 'satay' } },
      { type: 'call', tool: 'serve', input: { dish: 'curry', quantity: 2, table: 4 } },
    ])
  })
  test('one call for each dish when a tool takes one dish', () => {
    expect(reply('Two curries and a soup for table 3', { tools })).toEqual([
      { type: 'call', tool: 'serve', input: { dish: 'curry', quantity: 2, table: 3 } },
      { type: 'call', tool: 'serve', input: { dish: 'soup', quantity: 1, table: 3 } },
    ])
  })
})

describe('inside a Mastra agent', () => {
  const setup = () => {
    const { calls, tool } = toolbox()
    const bill = tool('bill', 'Print the bill for a table', { table: z.number() }, { answer: 'Table 4 pays 32 coins.' })
    return { calls, agent: robot({ tools: { bill } }) }
  }
  test('generate() calls the tool and answers with its result', async () => {
    const { calls, agent } = setup()
    const { text, totalUsage } = await agent.generate('Can we pay, please? Table 4.')
    expect(calls).toEqual([['bill', { table: 4 }]])
    expect(text).toBe('Table 4 pays 32 coins.')
    expect(totalUsage.inputTokens).toBeGreaterThan(50)
    expect(totalUsage.outputTokens).toBeGreaterThan(5)
  })
  test('stream() sends the same words one by one', async () => {
    const { agent } = setup()
    const output = await agent.stream('Can we pay, please? Table 4.')
    const parts: string[] = []
    for await (const part of output.textStream) parts.push(part)
    expect(parts).toEqual(['Table', ' 4', ' pays', ' 32', ' coins.'])
    expect(await output.finishReason).toBe('stop')
  })
  test('a tool error that names the options leads to one better try', async () => {
    const calls: string[] = []
    const { tool } = toolbox()
    const allergens = tool('allergens', 'List the allergens in a dish', { dish: text })
    allergens.execute = async (input) => {
      const { dish } = input as { dish: string }
      calls.push(dish)
      return dish === 'lasagna' ? { answer: 'It contains gluten.' } : { error: `No dish called ${dish}. The menu has: satay, lasagna.` }
    }
    expect((await robot({ tools: { allergens } }).generate('Is the lasanya safe? No gluten for me.')).text).toBe('It contains gluten.')
    expect(calls).toEqual(['lasanya', 'lasagna'])
  })
})

describe('the model interface', () => {
  test('the same call gives exactly the same result', async () => {
    const [a, b] = [createStandIn(), createStandIn()]
    const call = callOf('Can we pay, please? Table 4.', { tools: GOOD })
    expect(await a.doGenerate(call)).toEqual(await b.doGenerate(call))
    expect(await a.doGenerate(call)).toEqual(await a.doGenerate(call))
  })
  test('tool calls get different ids at different moments', async () => {
    const model = createStandIn()
    const idOf = async (says: string) => { const [part] = (await model.doGenerate(callOf(says, { tools: GOOD }))).content; return part!.type === 'tool-call' && part!.toolCallId }
    expect(await idOf('Can we pay, please? Table 4.')).not.toBe(await idOf('Can we pay, please? Table 5.'))
  })
  test('stopping a run stops the stream', async () => {
    const stop = new AbortController()
    const { stream } = await createStandIn().doStream({ ...callOf('Hello!'), abortSignal: stop.signal })
    const reader = stream.getReader()
    await reader.read()
    stop.abort()
    await expect((async () => { while (!(await reader.read()).done) { /* read on */ } })()).rejects.toThrow()
  })
  test('toolChoice "none" means no tools', async () => {
    await expect(createStandIn().doGenerate({ ...callOf('Can we pay? Table 4.', { tools: GOOD }), toolChoice: { type: 'none' } })).resolves.toMatchObject({ finishReason: { unified: 'stop' } })
  })
})
