import { Agent } from '@mastra/core/agent'
import { createScorer } from '@mastra/core/evals'
import { brain } from '#diner/brain'
import { whatIsMissing } from '#diner/16-the-robot-crew'
import { bolt, cat, pip } from './crew.ts'

// Looks at the table instead of asking the robots. The reason tells Mona what
// is left to do.
const tableIsFull = createScorer({
  id: 'table-is-full',
  description: 'Is everything on the table?',
})
  .generateScore(async () => ((await whatIsMissing()).length ? 0 : 1))
  .generateReason(async () => `Missing on the table: ${(await whatIsMissing()).join(', ') || 'nothing'}.`)

export const mona = new Agent({
  id: 'mona',
  name: 'Mona',
  instructions: 'You lead a crew that prepares parties. Give each job to the helper who can do it.',
  model: brain,
  agents: { bolt, pip, cat },
  defaultOptions: {
    isTaskComplete: { scorers: [tableIsFull] },
    delegation: {
      // Helpers get the whole conversation, unless this takes something out.
      messageFilter: ({ messages, primitiveId }) =>
        messages.filter((message) => primitiveId !== 'pip' || !JSON.stringify(message.content).includes('Private')),
    },
  },
})
