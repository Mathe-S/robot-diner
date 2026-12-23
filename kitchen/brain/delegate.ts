/**
 * Leads other agents. Trigger: Mastra offers subagents as tools called
 * agent-<name>, and workflows as workflow-<name>. Each part of the request goes
 * to the helper whose description fits best. It stops when all parts are
 * answered, unless Mastra's completion check says the task isn't complete.
 * A real model also plans the order of work, and may delegate too often.
 */
import { pickTool } from './choose.ts'
import { fill } from './fill.ts'
import type { Call, Result, Talk, Tool } from './types.ts'
import { flat } from './words.ts'

export const isHelper = (tool: Tool) => /^(agent|workflow)-/.test(tool.name)

const NOT_DONE = /\bnot (?:yet )?complete\b|\bcontinue working\b/i
const REFUSED = /\b(?:not my job|can['’]?t help|cannot help|can['’]?t do that|rejected|not allowed)\b/i

/** Subagents take a prompt. Workflows take their own input, under inputData. */
const ask = (tool: Tool, talk: Talk, text: string): Call => ({
  type: 'call', tool: tool.name, input: tool.name.startsWith('agent-') ? { prompt: text } : fill(tool.inputSchema, talk, text, 'tool'),
})

export function delegate(talk: Talk, request: string, helpers: Tool[], results: Result[]): Call[] {
  if (!results.length) {
    const jobs = new Map<Tool, string[]>()
    let latest: Tool | undefined
    for (const part of request.split(/(?<=[.!?;])\s|,|\band\b/).map((p) => p.trim()).filter(Boolean)) {
      const choice = pickTool(part, helpers)
      const tool: Tool | undefined = choice && choice.score > 0 ? choice.tool : latest
      if (!tool) continue
      jobs.set(tool, [...(jobs.get(tool) ?? []), part])
      latest = tool
    }
    if (jobs.size > 1) return [...jobs].map(([tool, parts]) => ask(tool, talk, parts.join(', ')))
    const only = pickTool(request, helpers)
    return only ? [ask(only.tool, talk, request)] : []
  }

  const unused = helpers.filter((tool) => !results.some((result) => result.tool === tool.name))
  const last = results.at(-1)!
  if (!talk.feedback && (last.failed || REFUSED.test(flat(last.value)))) {
    const other = pickTool(flat(last.input) || request, unused)
    return other && other.score > 0 ? [ask(other.tool, talk, flat(last.input) || request)] : []
  }
  if (!NOT_DONE.test(talk.feedback)) return []
  // "Reason: the cake is missing" names the helper, also one that already tried.
  const reason = [...talk.feedback.matchAll(/^Reason: (.*)$/gm)].map((match) => match[1]).join(' ')
  const named = reason ? pickTool(reason, helpers) : null
  if (named && named.score > 0) return [ask(named.tool, talk, flat(results.findLast((result) => result.tool === named.tool.name)?.input.prompt) || reason)]
  const missed = pickTool(`${request} ${talk.feedback}`, unused)
  if (missed && missed.score > 0) return [ask(missed.tool, talk, request)]
  const same = helpers.find((tool) => tool.name === last.tool)
  return same ? [ask(same, talk, `${flat(last.input.prompt ?? request)} It wasn't complete yet, please check again.`)] : []
}
