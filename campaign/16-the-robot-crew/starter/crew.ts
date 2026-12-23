import { Agent } from '@mastra/core/agent'
import { brain } from '#diner/brain'
import { grill, ladder, oven } from '#diner/16-the-robot-crew'

// Mona's three helpers. Each one has a tool of its own.
export const bolt = new Agent({
  id: 'bolt',
  name: 'Bolt',
  description: 'A robot.',
  instructions: 'You run the grill. Grill what you are asked for.',
  model: brain,
  tools: { grill },
})

export const pip = new Agent({
  id: 'pip',
  name: 'Pip',
  description: 'Another robot.',
  instructions: 'You run the oven. Bake what you are asked for.',
  model: brain,
  tools: { oven },
})

export const cat = new Agent({
  id: 'cat',
  name: 'The cat',
  description: 'Not a robot.',
  instructions: 'You climb the ladder. Hang up what you are asked for.',
  model: brain,
  tools: { ladder },
})
