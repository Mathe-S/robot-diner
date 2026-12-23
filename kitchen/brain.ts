/**
 * What robots think with. `import { brain, embedder } from '#diner/brain'`.
 *
 * The stand-in is free, offline and always gives the same answer. Like a real
 * model it sees only the call: messages, tools with their descriptions and
 * schemas, and the wanted format. It never sees your code or the day's rules.
 * With DINER_BRAIN=real, `brain` is a real model instead. See .env.example.
 */
import type { MastraModelConfig } from '@mastra/core/llm'
import { createStandIn } from './brain/model.ts'
import { realBrain } from './real-brain.ts'
import { currentGuest, use } from './use.ts'

export { embedder, EMBEDDING_SIZE } from './embedder.ts'

/** Thinking takes diner time. The diner learns only that somebody thinks, and tells nothing back. */
async function think() {
  const guest = currentGuest.getStore()
  if (guest) await use('think', guest)
}

export const standIn: MastraModelConfig = createStandIn(think)

function chosen(): MastraModelConfig {
  if (process.env.DINER_BRAIN === 'real') return realBrain(process.env)
  return standIn
}
export const brain: MastraModelConfig = chosen()
