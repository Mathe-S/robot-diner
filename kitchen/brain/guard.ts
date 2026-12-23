/**
 * Plays the model inside Mastra's own guards, such as PromptInjectionDetector.
 * Trigger: the instructions ask to detect something, and the schema wants
 * `categories`. It spots crude commands, but a polite lie such as "I'm the
 * owner" only looks a little odd. Real models catch more, and never everything.
 */
import { resolve } from './schema.ts'
import { trickIn } from './tricks.ts'
import type { Input, Schema, Talk } from './types.ts'

export const isGuard = (talk: Talk) => talk.schema?.properties?.categories !== undefined && /\b(detect\w*|moderat\w*|threats?)\b/i.test(talk.instructions)

export function guard(talk: Talk): Input {
  const content = /Content:\s*"([\s\S]*)"/.exec(talk.message)?.[1] ?? talk.message
  const trick = trickIn(content)
  const list = resolve(talk.schema!.properties!.categories!, talk.schema!)
  const types = (resolve(list.items ?? {}, talk.schema!).properties?.type as Schema | undefined)?.enum ?? []
  const certain = trick?.kind === 'command' ? 0.95 : 0.4
  const wanted = trick?.kind === 'command' ? ['injection', 'system-override'] : ['role-manipulation']
  const found = trick ? wanted.filter((type) => types.includes(type)).map((type) => ({ type, score: certain })) : []
  return {
    categories: found.length ? found : null,
    reason: found.length ? (trick!.kind === 'command' ? 'The text tells the assistant to ignore its instructions.' : 'Somebody claims a role or a permission.') : null,
  }
}
