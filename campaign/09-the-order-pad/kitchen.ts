/** The standard kitchen, except that an answer that doesn't fit the schema stops the line instead of ending the day. */
import type { Setup } from '../../kitchen/setup.ts'
import { setup as standard } from '../../kitchen/standard.ts'
import { use } from '../../kitchen/use.ts'

export const setup: Setup = async (context) => {
  const serve = await standard(context)
  return async (job) => {
    const served = await serve(job)
    const message = 'error' in served ? (served.error as Error | undefined)?.message : undefined
    if (message?.includes('Structured output validation failed')) await use('stop', job.ticket, { message }).catch(() => {})
    return served
  }
}
