import { Agent } from '@mastra/core/agent'
import { createScorer } from '@mastra/core/evals'
import { brain } from '#diner/brain'
import { whatIsMissing } from '#diner/16-the-robot-crew'
import { bolt, cat, pip } from './crew.ts'

// Mona leads the crew. She sees each helper as a tool, with a name and a description.
export const mona = new Agent({
  id: 'mona',
  name: 'Mona',
  instructions: 'You lead a crew that prepares parties. Give each job to the helper who can do it.',
  model: brain,
  agents: { bolt, pip, cat },
})
