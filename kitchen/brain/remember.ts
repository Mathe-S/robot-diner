/**
 * Keeps Mastra's working memory up to date. Trigger: the updateWorkingMemory
 * tool is offered, and the newest message states a lasting fact that is new or
 * different. A real model also decides for itself what is worth keeping, so it
 * sometimes stores too much, too little, or something the guest never said.
 */
import { conceptOf } from './concepts.ts'
import { kindOf, lastingFacts, storedFacts, type Fact, type Kind } from './facts.ts'
import { listen } from './listen.ts'
import { isMemoryTool } from './read.ts'
import { isOrder } from './choose.ts'
import { typeOf } from './schema.ts'
import type { Call, Input, Schema, Talk } from './types.ts'
import { capital, sameText, spaced, words } from './words.ts'

const SPARE = /\b(notes?|facts?|other|extra|remarks?|preferences?|interests?)\b/i
/** A guest has one usual and one seat, so a new one replaces the old one. Allergies and notes add up. */
const REPLACES = new Set<Kind>(['usual', 'seat', 'last', 'name'])

/** Adds a fact to a line that holds several, such as "Usual: curry, Allergy: nuts". */
const packed = (old: string[], fact: Fact) =>
  [...old.filter((entry) => entry && !(REPLACES.has(fact.kind) && entry.startsWith(`${fact.label}: `))), fact.label === 'Notes' ? fact.value : `${fact.label}: ${fact.value}`]

/** How well a field fits a fact. Zero means not at all. */
function fits(fact: Fact, label: string): number {
  const kind = kindOf(label)
  if (fact.kind === 'other') return words(spaced(label)).join(' ') === words(fact.label).join(' ') ? 3 : SPARE.test(spaced(label)) ? 1 : 0
  if (kind === fact.kind) return 3
  return SPARE.test(spaced(label)) ? 1 : 0
}

type Slot = { path: string[]; label: string; field: Schema }
const slots = (schema: Schema, path: string[] = []): Slot[] => Object.entries(schema.properties ?? {}).flatMap(([key, field]) =>
  field.properties ? slots(field, [...path, key]) : [{ path: [...path, key], label: `${key} ${field.description ?? ''}`, field }])

const best = <T extends { label: string }>(fact: Fact, options: T[]) =>
  options.map((option) => ({ option, fit: fits(fact, option.label) })).filter((o) => o.fit > 0).sort((a, b) => b.fit - a.fit)[0]?.option

function fromJson(data: string | null): Input {
  try { return JSON.parse(data ?? '{}') as Input } catch { return {} }
}

/** With a schema, only the changed fields are sent. Mastra merges them. */
function changedFields(facts: Fact[], schema: Schema, data: string | null): Input | null {
  const current = fromJson(data)
  const changes: Input = {}
  for (const fact of facts) {
    const slot = best(fact, slots(schema))
    if (!slot) continue
    const read = (from: Input) => slot.path.reduce<unknown>((value, key) => (value as Input | undefined)?.[key], from)
    const before = read(changes) ?? read(current)
    const spare = fits(fact, slot.label) === 1
    const { value } = fact
    let after: unknown = value
    if (typeOf(slot.field) === 'array') {
      const list = Array.isArray(before) ? before.map(String) : []
      if (list.some((entry) => sameText(entry, value))) continue
      after = spare ? packed(list, fact) : [...list, value]
    } else if (typeOf(slot.field) === 'number' || typeOf(slot.field) === 'integer') {
      after = Number(/\d+/.exec(value)?.[0] ?? NaN)
      if (Number.isNaN(after)) continue
    } else if (spare) {
      after = packed(typeof before === 'string' ? before.split(', ') : [], fact).join(', ')
    } else if (typeof before === 'string' && fact.kind === 'allergy' && before) {
      if (before.toLowerCase().includes(value.toLowerCase())) continue
      after = `${before}, ${value}`
    }
    if (typeof before === 'string' && typeof after === 'string' && sameText(before, after)) continue
    let target = changes
    for (const key of slot.path.slice(0, -1)) target = (target[key] ??= {}) as Input
    target[slot.path.at(-1)!] = after
  }
  return Object.keys(changes).length ? changes : null
}

/** With a template, the whole text is sent again, with the changed lines filled in. */
function changedText(facts: Fact[], template: string, data: string | null): string | null {
  const before = data ?? template
  const lines = before.split('\n')
  for (const fact of facts) {
    const options = lines.flatMap((line, at) => {
      const [, head, label, tail] = /^(\s*(?:[-*]\s*)?\**([^:*]+?)\**\s*:\**)\s*(.*)$/.exec(line) ?? []
      return head && label ? [{ at, head, label, old: /^\[.*\]$/.test(tail!.trim()) ? '' : tail!.trim() }] : []
    })
    const slot = best(fact, options)
    if (!slot) { lines.push(`- ${capital(fact.label)}: ${fact.value}`); continue }
    const spare = fits(fact, slot.label) === 1
    if (!spare && slot.old.toLowerCase().includes(fact.value.toLowerCase())) continue
    const all = spare ? packed(slot.old.split(', '), fact).join(', ') : slot.old && fact.kind === 'allergy' ? `${slot.old}, ${fact.value}` : fact.value
    lines[slot.at] = `${slot.head} ${all}`
  }
  const after = lines.join('\n')
  return after === before ? null : after
}

/** Milk and dairy are one allergy, not two. */
const news = (facts: Fact[], data: string | null) => {
  const old = storedFacts(data)
  const idea = (text: string) => conceptOf(text)?.name ?? text.toLowerCase()
  return facts.filter((fact) => !old.some((o) => o.kind === fact.kind && o.value.split(', ').some((value) => idea(value) === idea(fact.value))))
}

export function remember(talk: Talk): Call | null {
  const tool = talk.tools.find((t) => isMemoryTool(t.name))
  if (!tool || talk.results.some((result) => isMemoryTool(result.tool))) return null
  const facts = lastingFacts(talk.message)
  // A form may ask for the last order. Then every order is worth a line.
  const ordered = isOrder(talk.message) ? listen(talk.message).items.at(-1)?.dish : undefined
  const memory = tool.inputSchema.properties?.memory
  const data = talk.memory?.data ?? null
  const template = talk.memory?.template ?? ''
  const wantsLast = memory?.properties ? slots(memory).some((s) => kindOf(s.label) === 'last') : /^.*\blast\b.*:/im.test(template)
  if (ordered && wantsLast) facts.push({ kind: 'last' satisfies Kind, label: 'Last order', value: ordered })
  const fresh = news(facts, data)
  if (!memory || !fresh.length) return null
  const value = memory.properties ? changedFields(fresh, memory, data) : changedText(fresh, template, data)
  return value === null ? null : { type: 'call', tool: tool.name, input: { memory: value } }
}
