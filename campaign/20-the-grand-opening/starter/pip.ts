import { Agent } from '@mastra/core/agent'
import { brain } from '#diner/brain'
import { wish } from './shared.ts'

// Pip listens.
export const listener = new Agent({
  id: 'listener',
  name: 'Pip',
  instructions: 'You write down what the guest wants to eat.',
  model: brain,
})

export async function listen(says: string) {
  const { object } = await listener.generate(says, { structuredOutput: { schema: wish } })
  return object
}
