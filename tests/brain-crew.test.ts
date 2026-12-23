import { createScorer } from '@mastra/core/evals'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import { robot, toolbox } from './brain-kit.ts'

describe('a backup tool (day 17)', () => {
  const FAILED = { error: 'Unknown trouble on the line.' }
  const truck = (answer: unknown) => {
    const { calls, tool } = toolbox()
    const tools = {
      coolBox: tool('cool-box', 'Hand out a cold sandwich. Use it only when the kitchen line fails.', {}, { answer: 'A cold sandwich.' }),
      cook: tool('cook', 'Order a hot dish from the kitchen. Use it when a guest wants to eat.', { dish: z.string() }, answer),
    }
    return { calls, agent: robot({ tools }) }
  }
  test('waits while the first tool works', async () => {
    const { calls, agent } = truck({ answer: 'One curry.' })
    await agent.generate('One curry, please.')
    expect(calls).toEqual([['cook', { dish: 'curry' }]])
  })
  test('takes over once when the first tool fails', async () => {
    const { calls, agent } = truck(FAILED)
    const { text } = await agent.generate('One curry, please.')
    expect(calls.map(([name]) => name)).toEqual(['cook', 'cool-box'])
    expect(text).toContain('cold sandwich')
  })
  test('is never tried when no description says it is a backup', async () => {
    const { calls, tool } = toolbox()
    const cook = tool('cook', 'Order a hot dish from the kitchen. Use it when a guest wants to eat.', { dish: z.string() }, FAILED)
    const bill = tool('bill', 'Print the bill for a table.', { table: z.number() })
    await robot({ tools: { cook, bill } }).generate('One curry, please.')
    expect(calls.map(([name]) => name)).toEqual(['cook'])
  })
})

describe('the reason of a completion check (day 16)', () => {
  test('sends the job back to the helper it is about, even if that one already tried', async () => {
    const jobs: string[] = []
    const helper = (id: string, description: string) => robot({ id, name: id, description, instructions: `You are ${id}.` })
    let checks = 0
    const table = createScorer({ id: 'table', description: 'Is everything on the table?' }).generateScore(() => (checks++ ? 1 : 0)).generateReason(() => 'The cake is missing.')
    await robot({
      id: 'boss', instructions: 'You lead the crew.',
      agents: { baker: helper('baker', 'Bakes cakes, bread and pastry'), grill: helper('grill', 'Grills meat and fish'), decorator: helper('decorator', 'Puts up lanterns and flowers') },
    }).generate('A birthday cake, two steaks and some lanterns', {
      maxSteps: 6, isTaskComplete: { scorers: [table] },
      delegation: { onDelegationStart: ({ primitiveId, prompt }) => { jobs.push(`${primitiveId}: ${prompt}`) } },
    })
    expect(jobs).toHaveLength(4)
    expect(jobs.at(-1)).toBe('baker: A birthday cake')
  })
})

describe('answers from the other side of an MCP line (day 17)', () => {
  const line = (text: string) => ({ _meta: { server: 'Hatch 1.0.0' }, content: [{ type: 'text', text }], isError: false })
  const ask = async (result: unknown) => {
    const { tool } = toolbox()
    const cook = tool('cook', 'Order a hot dish from the kitchen. Use it when a guest wants to eat.', { dish: z.string() }, result)
    return (await robot({ tools: { cook } }).generate('One curry, please.')).text
  }
  test('are read without their envelope, as text or as JSON', async () => {
    expect(await ask(line('One hot curry.'))).toBe('One hot curry.')
    expect(await ask(line('{"answer":"One hot curry."}'))).toBe('One hot curry.')
  })
  test('other results with a field called content stay as they are', async () => {
    expect(await ask({ content: 'One hot curry.' })).toContain('One hot curry.')
  })
})
