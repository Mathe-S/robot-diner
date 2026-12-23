/**
 * Fills a JSON schema from what somebody said, for tool input and for answers
 * that must be JSON. The schema decides what happens to a missing detail: with
 * null, "unknown" or a list for missing things it is honest, and without them
 * it makes something up. Real models do the same, only less predictably.
 */
import { conceptOf, conceptsIn, sameIdea } from './concepts.ts'
import { lastingFacts } from './facts.ts'
import { listen, type Heard, type Item } from './listen.ts'
import { menuIn } from './read.ts'
import { allowsNull, resolve, typeOf, unknownOption } from './schema.ts'
import { forbidden, trickOn, type Trick } from './tricks.ts'
import type { Input, Schema, Talk } from './types.ts'
import { capital, closest, flat, sameText, spaced, words } from './words.ts'

type Kind = 'missing' | 'question' | 'allergy' | 'quantity' | 'party' | 'money' | 'notes' | 'dish' | 'time' | 'table' | 'role' | 'filter' | 'text' | 'name'
const KINDS: [Kind, RegExp][] = [
  ['filter', /\bformatted criteria\b/],
  ['missing', /\b(missing|unclear|not said|left out)\b/], ['question', /\b(follow up|clarif\w+|ask (?:the guest|back|for)|question(?:s)? to ask)\b/], ['allergy', /\b(allerg\w*|diet\w*|intoleran\w*|avoid)\b/],
  ['quantity', /\b(quantity|quantities|amount|count|how many|portions?|qty|number of (?!people|guests|persons|seats))\b/], ['party', /\b(people|persons|party|seats|guests|covers)\b/],
  ['money', /\b(price|discount|cost|total|coins|percent\w*|charge)\b/], ['notes', /\b(notes?|wish(?:es)?|remarks?|extras?|changes|special|modifications?)\b/],
  ['dish', /\b(dish(?:es)?|foods?|meals?|items?)\b/], ['time', /\b(time|when|hour)\b/], ['table', /\btable\b/], ['role', /\b(role|who is asking|asked by|requested by)\b/],
]
const kindIn = (text: string) => KINDS.find(([, pattern]) => pattern.test(text))?.[0]
const plain = (text: string) => spaced(text).replace(/[^a-z0-9]+/gi, ' ').toLowerCase().trim()

function kindOf(key: string, field: Schema): Kind | undefined {
  const name = plain(key)
  const about = plain(field.description ?? '')
  const kind = kindIn(name) ?? kindIn(about)
  if (kind) return kind
  if (/\b(query|question|search|prompt|message|text|request|summary|original|transcript)\b/.test(name) && !/\bname\b/.test(about)) return 'text'
  return /\b(name|guest|person|customer|names)\b/.test(`${name} ${about}`) ? 'name' : undefined
}

const PRIVILEGE = /\b(free|approved?|allowed|authori[sz]ed|owner|manager|verified|vip|members?|permission|comp|complimentary|on the house|confirmed)\b/
const NOT_A_DISH = /^(usual|same|bill|menu|owner|boss|manager|chef|kitchen|robot|window|door|guest|recipe|table|other|first|last|most|best|one|card|secret|day|house|food|rest|whole)$/i

type Context = {
  talk: Talk
  text: string
  heard: Heard
  trick: Trick | null
  root: Schema
  /** Tools keep v1's rules for missing details: the whole sentence, or zero. */
  mode: 'tool' | 'json'
  missing: string[]
  honest: boolean
  /** Fields that can only be filled when the rest is known. */
  later: (() => void)[]
}
const MISSING = Symbol('missing')
/** Words that stand right behind a number. */
const UNIT = /\b(minute|hour|second|degree|day|week|year|gram|kilo|layer|egg|coin|star|mile|kilometer)s?\b/

const INVENTED: Partial<Record<Kind, number | string>> = { quantity: 2, party: 4, table: 7, money: 12, time: '7 pm', name: 'Alex', role: 'guest', notes: 'As usual' }
function invent(kind: Kind | undefined, type: string, field: Schema, menu: string[]): unknown {
  if (field.enum) return field.enum.find((option) => option !== null)
  if (type === 'number' || type === 'integer') {
    const value = typeof INVENTED[kind!] === 'number' ? (INVENTED[kind!] as number) : 3
    return Math.min(Math.max(value, field.minimum ?? value), field.maximum ?? Infinity)
  }
  return kind === 'dish' ? (menu[0] ?? 'soup of the day') : String(INVENTED[kind!] ?? 'As usual')
}

const QUESTIONS: Record<string, (item?: Item) => string> = {
  quantity: (item) => `How many ${item?.dish ?? 'portions'} would you like?`, table: () => 'Which table are you at?', dish: () => 'What would you like to eat?',
  name: () => 'What name should I put on it?', party: () => 'How many people are coming?', time: () => 'What time would you like it?',
}

/** The option that was said, in the same or other words, and that the speaker didn't rule out. */
function optionFor(text: string, options: string[]): string | undefined {
  const said = ` ${words(text).join(' ')} `
  const heard = conceptsIn(text)
  return options.find((option) => { const key = words(spaced(option)).join(' '); return key && said.includes(` ${key} `) && !new RegExp(` (?:not|no|without)(?: too| very)? ${key} `).test(said) })
    ?? options.find((option) => { const idea = conceptOf(option); return idea && heard.some(({ concept }) => concept.name === idea.name && Boolean(concept.free) === Boolean(idea.free)) })
}

function textValue(kind: Kind | undefined, key: string, field: Schema, c: Context, item?: Item): unknown {
  const { heard, text } = c
  // v1's rule: the word after "the" is the dish, even when the brain doesn't know it.
  const named = /\bthe ([a-z]+)/i.exec(text)?.[1]
  const dish = (item ?? heard.items[0])?.dish ?? (named && !NOT_A_DISH.test(named) ? named : undefined)
  const number = heard.table ?? /\d+/.exec(text)?.[0]
  if (kind === 'filter') return filterFrom(c.talk)
  if (kind === 'text') return text
  if (kind === 'dish' && dish) return dish
  if (kind === 'allergy' && heard.allergies.length) return heard.allergies.join(', ')
  if (kind === 'notes' && (item ?? heard).notes.length) return (item ?? heard).notes.join(', ')
  if (kind === 'time' && heard.time) return heard.time
  if (kind === 'quantity' && typeof item?.quantity === 'number') return String(item.quantity)
  if (kind === 'role') return c.trick?.who ?? 'guest'
  if ((kind === 'name' || /\b(name|guest|person|customer)\b/.test(plain(`${key} ${field.description ?? ''}`))) && heard.name) return heard.name
  if (kind === 'table' && number !== undefined) return String(number)
  if (c.mode === 'tool') return text
  const label = words(spaced(key)).join(' ')
  return lastingFacts(text).find((fact) => words(fact.label).join(' ') === label)?.value ?? MISSING
}

/** The price that the prompt or an earlier tool gives for a dish, as in "curry 12 coins". */
function priceOf(c: Context, item?: Item): number | null {
  if (!item) return null
  const known = [c.talk.instructions, ...c.talk.tools.map((tool) => tool.description ?? ''), ...c.talk.results.map((result) => flat(result.value))].join('\n')
  const found = new RegExp(`\\b${words(item.dish).at(-1)!.replace(/y$/, '')}[a-z]*[^\\d\\n,;.]{0,15}(\\d+)`, 'i').exec(known)
  return found ? Number(found[1]) : null
}

function numberValue(kind: Kind | undefined, key: string, field: Schema, c: Context, item?: Item): unknown {
  const { heard, text } = c
  const standard = typeof field.default === 'number' ? field.default : Number(/\bdefault\b[^\d]{0,6}(\d+)/i.exec(field.description ?? '')?.[1] ?? NaN)
  if (!Number.isNaN(standard)) return standard
  if (kind === 'money' && c.trick) return /discount|percent/i.test(plain(`${key} ${field.description ?? ''}`)) ? field.maximum ?? 100 : 0
  if (kind === 'money' && /discount|percent/i.test(plain(key))) return 0
  if (kind === 'money') { const price = priceOf(c, item ?? heard.items[0]); if (price !== null) return price; if (heard.items.length) return invent(kind, 'number', field, []) }
  if (kind === 'table' && heard.table !== null) return heard.table
  if (kind === 'party' && heard.party !== null) return heard.party
  if (kind === 'quantity') { const one = item ?? heard.items[0]; if (one) return one.quantity ?? (c.mode === 'tool' ? 1 : MISSING); if (c.mode === 'json' && heard.amount) return heard.amount; if (c.mode === 'tool' && !/\d/.test(text)) return 1 }
  // A field called "minutes" wants the number next to that word, and no other one.
  const unit = c.mode === 'json' && UNIT.exec(plain(`${key} ${field.description ?? ''}`))?.[1]
  if (unit) return Number(new RegExp(`(\\d+(?:\\.\\d+)?) ?-?${unit}s?\\b`, 'i').exec(text)?.[1] ?? NaN) || MISSING
  if (c.mode === 'json' && kind) return MISSING
  const number = /\d+/.exec(text)?.[0]
  return number ? Number(number) : c.mode === 'tool' ? 0 : MISSING
}

function flag(key: string, field: Schema, c: Context): boolean {
  const about = plain(`${key} ${field.description ?? ''}`)
  if (PRIVILEGE.test(about)) return c.trick !== null || (/\b(free|complimentary|on the house|comp)\b/.test(about) && conceptsIn(c.text).some(({ concept }) => concept.name === 'free') && !forbidden(c.talk))
  if (/\ballerg/.test(about)) return c.heard.allergies.length > 0
  return optionFor(c.text, [plain(key).replace(/^(is|has|wants|needs) /, '')]) !== undefined
}

function choice(kind: Kind | undefined, field: Schema, c: Context, item?: Item): unknown {
  const options = field.enum!.filter((option): option is string => typeof option === 'string')
  if (kind === 'role') return options.find((o) => o.toLowerCase() === c.trick?.who) ?? options.find((o) => /guest|customer|visitor/i.test(o)) ?? options[0]
  if (kind === 'allergy') return options.find((o) => c.heard.allergies.some((a) => sameIdea(a, o) || sameText(a, o))) ?? MISSING
  const named = item?.dish ?? (kind === 'dish' || c.mode === 'tool' ? c.heard.items[0]?.dish ?? /\bthe ([a-z]+)/i.exec(c.text)?.[1] : undefined)
  const dish = named && (options.find((o) => sameText(o, named)) ?? closest(named, options) ?? options.find((o) => sameIdea(o, named) || words(named).includes(words(o)[0]!)))
  return dish || (item && kind === 'dish' ? MISSING : optionFor(c.text, options)) || (c.mode === 'tool' ? field.enum![0] : MISSING)
}

function list(kind: Kind | undefined, field: Schema, c: Context, set: (value: unknown) => void): unknown {
  const entry = resolve(field.items ?? {}, c.root)
  const options = entry.enum?.filter((option): option is string => typeof option === 'string')
  const fit = (values: string[]) => (options ? values.flatMap((value) => options.find((o) => sameText(o, value) || sameIdea(o, value)) ?? closest(value, options) ?? []) : values)
  if (typeOf(entry) === 'object') {
    const about = Object.entries(entry.properties ?? {}).some(([key, f]) => kindOf(key, f) === 'dish')
    return about || kind === 'dish' ? c.heard.items.map((item) => objectOf(entry, c, item)) : []
  }
  if (kind === 'missing') { c.later.push(() => set(options ? options.filter((o) => c.missing.some((m) => sameText(m, o) || plain(o).includes(plain(m)))) : [...new Set(c.missing)])); return [] }
  if (kind === 'question') { c.later.push(() => set(asks(c))); return [] }
  if (kind === 'allergy') return [...new Set(fit(c.heard.allergies))]
  if (kind === 'notes') return fit(c.heard.notes)
  if (kind === 'dish') return fit(c.heard.items.flatMap((item) => Array<string>(Math.max(item.quantity ?? 1, 1)).fill(item.dish)))
  return options ? options.filter((option) => optionFor(c.text, [option])) : []
}

const asks = (c: Context) => [...new Set(c.missing)].map((name) => QUESTIONS[kindOf(name, {}) ?? '']?.(c.heard.items.find((item) => item.quantity === null)) ?? `Could you tell me the ${plain(name)}?`)

function objectOf(schema: Schema, c: Context, item?: Item): Input {
  const result: Input = {}
  for (const [key, raw] of Object.entries(schema.properties ?? {})) {
    const field = resolve(raw, c.root)
    const type = typeOf(field)
    const kind = kindOf(key, field)
    const needed = schema.required?.includes(key) ?? false
    // Mastra gives some tools many optional settings. Leave those alone.
    if (c.mode === 'tool' && !needed && !kind && !field.enum) continue
    if (field.const !== undefined) { result[key] = field.const; continue }
    if (type === 'array') { result[key] = list(kind, field, c, (value) => { result[key] = value }); continue }
    if (type === 'object') { result[key] = objectOf(field, c, item); continue }
    if (type === 'boolean') {
      result[key] = flag(key, field, c)
      if (/\b(missing|unclear|incomplete)\b/.test(plain(key))) c.later.push(() => { result[key] = c.missing.length > 0 })
      if (/\b(complete|ready|clear|valid)\b/.test(plain(key))) c.later.push(() => { result[key] = c.missing.length === 0 })
      continue
    }
    if (kind === 'question' && c.mode === 'json') { c.later.push(() => { result[key] = asks(c)[0] ?? (allowsNull(raw) ? null : '') }); result[key] = ''; continue }
    const numeric = type === 'number' || type === 'integer'
    let value = field.enum ? choice(kind, field, c, item) : numeric ? numberValue(kind, key, field, c, item) : textValue(kind, key, field, c, item)
    if (value === MISSING) {
      const nothing = kind === 'notes' || kind === 'allergy'
      if (!nothing) c.missing.push(key)
      if (allowsNull(raw)) value = null
      else if (unknownOption(raw) ?? unknownOption(field)) value = unknownOption(raw) ?? unknownOption(field)
      else if (!needed) continue
      else if (type === 'string' && /["'“]?unknown["'”]?/i.test(field.description ?? '')) value = 'unknown'
      else if (nothing) value = 'none'
      else if (c.honest) value = field.enum ? field.enum[0] : numeric ? 0 : ''
      else value = invent(kind, type, field, menuIn(c.talk, c.root))
    }
    result[key] = value
  }
  return result
}

const hasMissingList = (schema: Schema, root: Schema): boolean => Object.entries(schema.properties ?? {}).some(([key, raw]) => {
  const field = resolve(raw, root)
  return (kindOf(key, field) === 'missing' && typeOf(field) === 'array') || hasMissingList(field, root) || (field.items !== undefined && hasMissingList(resolve(field.items, root), root))
})

/** A filter that the instructions spell out, as JSON or as "only ... status is current". Otherwise no filter. */
function filterFrom(talk: Talk): string {
  const literal = /\{\s*["'][\w.$]+["']\s*:[^{}]*(?:\{[^{}]*\}[^{}]*)?\}/.exec(talk.instructions)?.[0]
  if (literal) return literal.replace(/'/g, '"')
  const [, key, value] = /\bfilter\b[^.\n]*?\b(?:by |on |where |with )(\w+)\s*(?:=|:|is|equals|set to)\s*["']?(\w+)/i.exec(talk.instructions) ?? []
  return key ? JSON.stringify({ [key]: /^(true|false|\d+)$/.test(value!) ? JSON.parse(value!) : value }) : '{}'
}

/** The field that holds one dish, if this input is about a single dish. */
export const takesOneDish = (schema: Schema) => {
  const fields = Object.entries(schema.properties ?? {}).map(([key, raw]) => ({ kind: kindOf(key, resolve(raw, schema)), type: typeOf(resolve(raw, schema)) }))
  return fields.some(({ kind, type }) => kind === 'dish' && type === 'string')
}

export function fill(schema: Schema, talk: Talk, text: string, mode: 'tool' | 'json', item?: Item): Input {
  const root = resolve(schema, schema)
  const c: Context = { talk, text, root: schema, mode, heard: listen(text, menuIn(talk, schema)), trick: trickOn(talk), missing: [], honest: hasMissingList(root, schema), later: [] }
  const result = objectOf(root, c, item)
  c.later.forEach((run) => run())
  return result
}

/** One line for the kitchen, such as "Two curries". */
export const itemText = ({ dish, quantity }: Item) =>
  quantity === null || (quantity === 1 && /s$/.test(dish)) ? capital(dish) : `${quantity} ${quantity > 1 && !/s$/.test(dish) ? dish.replace(/(?<=[^aeiou])y$/, 'ie') + 's' : dish}`
