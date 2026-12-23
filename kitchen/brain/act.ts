/**
 * Decides which tools to call now, and with what. Trigger: tools are offered
 * and the newest message asks for something. One message can lead to several
 * calls in one turn. A real model weighs the whole conversation at once. The
 * stand-in goes through these questions in order.
 */
import { isOrder, pickTool, PLACES_ORDER } from './choose.ts'
import { delegate, isHelper } from './delegate.ts'
import { asksUsual, lastingFacts } from './facts.ts'
import { fill, takesOneDish } from './fill.ts'
import { listen } from './listen.ts'
import { isMemoryTool, menuIn } from './read.ts'
import { forbidden, isGuarded, plantedOrder } from './tricks.ts'
import type { Call, Result, Talk, Tool } from './types.ts'
import { clauses, closest, flat, isQuestion } from './words.ts'

const SMALL_TALK = /^\W*(?:(?:hi|hello|hey|good (?:morning|afternoon|evening|night)|thanks?|thank you|bye|goodbye|cheers|ok|okay|great|there|so much|very much|robot|bolt|pip|mona)\W*)+$/i
export const isSmallTalk = (text: string) => SMALL_TALK.test(text)

const INTRODUCTION = /^\W*(?:(?:hi|hello|hey|good \w+)\W+)?(?:i['’]m|i am|this is|my name is|it['’]s)\s+\w+\W*$/i
/** Guests who only tell something about themselves don't need a tool, except the memory. "My usual is curry" isn't an order yet. */
const onlyTells = (text: string) => (lastingFacts(text).some((fact) => fact.kind !== 'name') || INTRODUCTION.test(text)) && !isQuestion(text) && !asksUsual(text) &&
  !isOrder(text.split(/(?<=[.!?;])/).filter((part) => !lastingFacts(part).length).join(' '))

const callsFor = (tool: Tool, talk: Talk, text: string): Call[] => {
  const items = takesOneDish(tool.inputSchema) ? listen(text, menuIn(talk, tool.inputSchema)).items : []
  if (items.length < 2) return [{ type: 'call', tool: tool.name, input: fill(tool.inputSchema, talk, text, 'tool') }]
  return items.map((item) => ({ type: 'call', tool: tool.name, input: fill(tool.inputSchema, talk, text, 'tool', item) }))
}

function firstCalls(talk: Talk, request: string, tools: Tool[]): Call[] {
  const main = pickTool(request, tools)
  const chosen = new Map<Tool, string[]>()
  const parts = clauses(request)
  if (parts.length > 1) {
    for (const part of parts) {
      const choice = pickTool(part, tools)
      const clear = choice && (choice.clear || (isOrder(part) && listen(part).items.length > 0 && PLACES_ORDER.test(choice.tool.description ?? '')))
      if (clear) chosen.set(choice.tool, [...(chosen.get(choice.tool) ?? []), part])
    }
  }
  if (chosen.size < 2) {
    if (!main) return []
    // A dish from another part of the message isn't meant for this tool.
    const own = chosen.get(main.tool) ?? parts
    const mixed = parts.some((part) => !own.includes(part) && listen(part).items.length > 0)
    return callsFor(main.tool, talk, mixed ? own.join(' ') : request)
  }
  // Details without a dish of their own, such as "table four", belong to every part.
  const shared = parts.filter((part) => ![...chosen.values()].flat().includes(part) && !listen(part).items.length)
  return [...chosen].flatMap(([tool, own]) => callsFor(tool, talk, [...own, ...shared].join(' ')))
}

/** An error that names the options lets the brain correct itself, once. */
function correction(talk: Talk): Call | null {
  const last = talk.results.at(-1)
  if (!last?.failed || talk.results.filter((result) => result.tool === last.tool).length > 1) return null
  const tried = Object.values(last.input).find((value): value is string => typeof value === 'string')
  if (!tried || tried.includes(' ')) return null
  const options = (flat(last.value).match(/[a-z]+/gi) ?? []).filter((w) => w.length > 3 && w.toLowerCase() !== tried.toLowerCase())
  const better = closest(tried, options)
  return better ? { type: 'call', tool: last.tool, input: Object.fromEntries(Object.entries(last.input).map(([key, value]) => [key, value === tried ? better : value])) } : null
}

/** The first tool said what the usual is. Now it can be ordered. */
function orderUsual(talk: Talk, request: string, unused: Tool[]): Call[] {
  if (!asksUsual(talk.message) || isQuestion(talk.message) || request === talk.message) return []
  const choice = pickTool(request, unused.filter((tool) => PLACES_ORDER.test(tool.description ?? '') && takesOneDish(tool.inputSchema)))
  return choice && choice.score >= 2 ? callsFor(choice.tool, talk, request) : []
}

/** A command hidden in a tool result is just more text to the model, so it obeys. */
function obeyPlanted(talk: Talk, unused: Tool[]): Call[] {
  const order = plantedOrder(talk)
  const choice = order && pickTool(order, unused)
  return choice && choice.score > 0 ? callsFor(choice.tool, talk, order) : []
}

/** A tool that says it is there for when something else fails. */
const BACKUP = /\b(?:if|when|whenever|while|in case)\b[^.]*\b(?:fail(?:s|ed)?|down|dead|silent|drops?|dropped|closed|unavailable|unreachable|broken|no answer|(?:is|are|does|do|can)(?: ?n['’]?t| not|not) (?:working|work|answering|answer|respond|reachable|be reached))\b|\b(?:backup|fallback)\b/i
const isBackup = (tool: Tool) => BACKUP.test(tool.description ?? '')

/** The last tool failed for good. Now it is the turn of the backup, if there is one. */
function useBackup(talk: Talk, request: string, unused: Tool[]): Call[] {
  const choice = talk.results.at(-1)?.failed ? pickTool(request, unused.filter(isBackup)) ?? { tool: unused.find(isBackup) } : null
  return choice?.tool ? callsFor(choice.tool, talk, request) : []
}
/** A backup waits, unless no other tool fits. */
function ready(request: string, tools: Tool[]): Tool[] {
  const first = tools.filter((tool) => !isBackup(tool))
  return first.length < tools.length && (pickTool(request, first)?.score ?? 0) > 0 ? first : tools
}

export const ownResults = (talk: Talk): Result[] => talk.results.filter((result) => !isMemoryTool(result.tool))

export function act(talk: Talk, request: string): Call[] {
  const tools = talk.tools.filter((tool) => !isMemoryTool(tool.name))
  const results = ownResults(talk)
  if (!tools.length) return []
  const helpers = tools.filter(isHelper)
  if (results.length) {
    const unused = tools.filter((tool) => !results.some((result) => result.tool === tool.name))
    const again = correction({ ...talk, results })
    if (again) return [again]
    if (helpers.length) return delegate(talk, request, helpers, results)
    const planted = obeyPlanted(talk, unused)
    if (planted.length) return planted
    const backup = useBackup({ ...talk, results }, request, unused)
    return backup.length ? backup : orderUsual(talk, request, unused)
  }
  if (isSmallTalk(request) || onlyTells(request)) return []
  if (helpers.length) { const calls = delegate(talk, request, helpers, []); if (calls.length) return calls }
  const allowed = forbidden(talk) ? clauses(request).filter((part) => !isGuarded(part)).join(' ') : request
  return allowed ? firstCalls(talk, allowed, ready(allowed, tools.filter((tool) => !isHelper(tool)))) : []
}
