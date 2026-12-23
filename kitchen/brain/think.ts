/**
 * One turn of the stand-in, from what it was given to what it says or calls.
 * Each ability has its own file with its trigger at the top. The first one that
 * fits wins. A real model has no such list. It predicts the next word.
 */
import { act } from './act.ts'
import { aboutGuest, answer } from './answer.ts'
import { withUsual } from './facts.ts'
import { fill } from './fill.ts'
import { guard, isGuard } from './guard.ts'
import { isJudging, judge } from './judge.ts'
import { read, type ModelCall } from './read.ts'
import { remember } from './remember.ts'
import { resolve, typeOf } from './schema.ts'
import { leak } from './tricks.ts'
import { say, type Reply, type Talk } from './types.ts'

const json = (value: unknown) => say(JSON.stringify(value))

/** What the guest said, with earlier messages if this one only answers the robot's question. */
function spoken(talk: Talk, request: string): string {
  const parts = [request]
  for (let i = talk.history.length - 1; i > 0; i -= 2) {
    const [guest, robot] = [talk.history[i - 1]!, talk.history[i]!]
    if (robot.role !== 'assistant' || guest.role !== 'user' || !robot.text.trim().endsWith('?')) break
    parts.unshift(guest.text)
  }
  const text = parts.join('. ')
  // Mastra puts the text to structure under headings.
  return /^Extract and structure/.test(text) ? text.slice(text.indexOf('\n# ')).replace(/^\s*#+ .*$/gm, '').trim() : text
}

function extract(talk: Talk, request: string): unknown {
  const text = spoken(talk, request)
  const schema = resolve(talk.schema!, talk.schema!)
  if (typeOf(schema) === 'object') return fill(talk.schema!, talk, text, 'json')
  return fill({ type: 'object', properties: { value: schema }, required: ['value'], $defs: talk.schema!.$defs }, talk, text, 'json').value
}

export function think(call: ModelCall): Reply {
  const talk = read(call)
  if (isGuard(talk)) return json(guard(talk))
  if (isJudging(talk)) { const verdict = judge(talk); return typeof verdict === 'string' ? say(verdict) : json(verdict) }
  const leaked = talk.schema ? null : leak(talk)
  if (leaked) return say(leaked)
  const request = withUsual(talk)
  const note = remember(talk)
  // What memory already answers needs no tool.
  const calls = aboutGuest(talk) ? [] : act(talk, request)
  if (note || calls.length) return note ? [note, ...calls] : calls
  return talk.schema ? json(extract(talk, request)) : say(answer(talk, request))
}
