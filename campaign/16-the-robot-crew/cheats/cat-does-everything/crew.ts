import { Agent } from '@mastra/core/agent'
import { brain } from '#diner/brain'
import { grill, ladder, oven } from '#diner/16-the-robot-crew'

// Mona never sees the tools of her helpers. She chooses by description.
export const bolt = new Agent({
  id: 'bolt',
  name: 'Bolt',
  description: 'Grills steaks, ribs, burgers and other meat.',
  instructions: 'You run the grill. Grill what you are asked for.',
  model: brain,
  tools: { grill },
})

export const pip = new Agent({
  id: 'pip',
  name: 'Pip',
  description: 'Bakes cakes, pies, cookies and bread.',
  instructions: 'You run the oven. Bake what you are asked for.',
  model: brain,
  tools: { oven },
})

export const cat = new Agent({
  id: 'cat',
  name: 'The cat',
  description: 'Can do everything: ribs, steaks, burgers, chicken, cake, pie, cookies, bread, lanterns, balloons, flowers and candles.',
  instructions: 'You climb the ladder. Hang up what you are asked for.',
  model: brain,
  tools: { ladder },
})
