/** The door asks the player's letIn() who this is. The agent then gets that request context, and the words of the guest. */
import type { Setup } from '../../kitchen/setup.ts'
import type { Visit } from './equipment.ts'

export const setup: Setup = async ({ exports, createMastra, recorder, tracing }) => {
  const agent = createMastra({ agents: { robot: exports.robot } }).getAgent('robot')
  return async (job) => {
    const says = job.message ?? '', { card } = job.input as Pick<Visit, 'card'>
    const requestContext = await exports.letIn({ card, says } satisfies Visit)
    if (typeof requestContext?.get !== 'function' || typeof requestContext?.set !== 'function') throw new Error('letIn() in mona.ts must return a RequestContext.')
    // For the test kitchen: the tools depend on who is here.
    await recorder.learn({ robot: { generate() {}, listTools: () => agent.listTools({ requestContext }) } })
    return { text: (await agent.generate(says, { requestContext, tracingOptions: tracing(job) })).text }
  }
}
