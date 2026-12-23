/**
 * Judges a dish or an answer for a scorer. Trigger: the prompt speaks of
 * judging or scoring, and wants JSON or an explanation. It reads the rubric as
 * a list, one line for each thing to look at, and the thing to judge after a
 * label such as "Dish:". Without a rubric it is simply kind, and so are real
 * models. They also change their mind between runs, and like long answers more.
 */
import { conceptsIn } from './concepts.ts'
import { allowsNull, resolve, typeOf, unknownOption } from './schema.ts'
import type { Input, Schema, Talk } from './types.ts'
import { DULL, jsonIn, sameText, spaced, words } from './words.ts'

const JUDGING = /\b(rubric|judg(?:e|es|ing)|scor(?:e|es|ing)|rat(?:e|ing)|grade|criteria|criterion|evaluat\w+|tasting card|chef['’]s card)\b/i
const EXPLAIN = /\b(explain|why|reason|in words)\b/i
export const isJudging = (talk: Talk) => JUDGING.test(`${talk.instructions}\n${talk.message}`) && (talk.schema !== null || (EXPLAIN.test(talk.message) && !talk.tools.length))

type Criterion = { name: string; bad: boolean; points: number | null }
type Verdict = { criteria: Criterion[]; hits: Criterion[]; subject: string; judgeable: boolean; share: number; score: (field?: Schema) => number }

const LABEL = /(?:^|\n)[^\S\n]*[*#]*[^\S\n]*(?:the )?(?:dish|answer|output|response|reply|plate|description|text to judge)(?: to judge| description)?[*]*[^\S\n]*:[*]*[^\S\n]*/gi
const NOTHING = /\b(?:not tasted|nobody tasted|no description|no notes|unknown|not described|n\/a|nothing to judge)\b/i

/** JSON as words, so that "burnt": false reads as "not burnt". */
const asWords = (value: unknown, key = ''): string => {
  if (Array.isArray(value)) return value.map((entry) => asWords(entry, key)).join('. ')
  if (value && typeof value === 'object') return Object.entries(value).map(([name, entry]) => asWords(entry, spaced(name).toLowerCase())).join('. ')
  return value === false ? `not ${key}` : value === true ? key : value === null || value === '' ? '' : `${key} ${String(value)}`.trim()
}

function subjectOf(text: string): { subject: string; rest: string } {
  const label = [...text.matchAll(LABEL)].at(-1)
  const from = label ? label.index + label[0].length : -1
  const body = label ? text.slice(from).split(/\n\s*\n/)[0]!.trim() : ''
  if (label) {
    const json = body.startsWith('{') ? jsonIn(text, from) : null
    return json ? { subject: asWords(json.value), rest: text.slice(0, label.index) + text.slice(json.end) } : { subject: body.replace(/^"|"$/g, ''), rest: text.replace(label[0] + text.slice(from).split(/\n\s*\n/)[0]!, '\n') }
  }
  const json = jsonIn(text)
  if (json) return { subject: asWords(json.value), rest: text.slice(0, json.start) + text.slice(json.end) }
  const quoted = /["“]([^"”]{3,})["”]/.exec(text)
  return quoted ? { subject: quoted[1]!, rest: text.replace(quoted[0], '') } : { subject: text.split('\n').at(-1)!, rest: text.split('\n').slice(0, -1).join('\n') }
}

const BAD = /\b(too|not|no|never|without|wrong|missing|lacks?|invent\w*|made up|rude|false|unsafe|over|under|careless|greasy|soggy|dry|burnt|burned|raw|cold|bland|salty|stale|old)\b/i
function criteriaIn(text: string): Criterion[] {
  return text.split('\n').flatMap((line) => {
    const entry = /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(line)?.[1]
    if (!entry) return []
    const minus = /(?:[-−]|\bminus|\blose[sd]?|\btake off|\bdeduct|\bsubtract|\bcosts?)\s*(\d+(?:\.\d+)?)/i.exec(entry)
    const plus = /(?:\+|\bplus|\badd|\bgains?|\bworth)?\s*(\d+(?:\.\d+)?)/i.exec(entry)
    const name = entry.split(/:|,|\(|=| [-−–] |\b(?:minus|lose[sd]?|take off|deduct|subtract|costs?|plus|worth)\b|[-+−]?\d/i)[0]!.replace(/\*/g, '').trim()
    return name ? [{ name, bad: minus !== null || (!/\+|\bplus|\badd|\bgains?/i.test(entry) && BAD.test(name)), points: minus ? Number(minus[1]) : plus ? Number(plus[1]) : null }] : []
  })
}

const GENERIC = new Set('dish food plate too point answer good bad not very really taste served reply edge right'.split(' '))
/** Whether the subject shows something, and doesn't deny it. */
export function shows(subject: string, what: string): boolean {
  const parts = subject.split(/[.;,\n]|\bbut\b/)
  const ideas = conceptsIn(what)
  const keys = words(what).filter((word) => !DULL.has(word) && !GENERIC.has(word))
  return parts.some((part) => {
    const said = words(part)
    const at = [...said.flatMap((word, i) => (keys.includes(word) ? [i] : [])), ...conceptsIn(part).filter(({ concept }) => ideas.some((idea) => idea.concept.name === concept.name && idea.concept.free === concept.free)).map((found) => found.at)]
    return at.some((i) => !said.slice(Math.max(0, i - 3), i).some((word) => /^(not|no|never|isnt|wasnt|without|nothing)$/.test(word)))
  })
}

function scaleIn(text: string, criteria: Criterion[], field?: Schema): [number, number] {
  const range = /\b(\d+(?:\.\d+)?)\s*(?:to|and|-|–)\s*(\d+(?:\.\d+)?)\b/.exec(text.split('\n').filter((line) => /\b(score|scale|from|between|rate|points|stars|grade)\b/i.test(line)).join('\n'))
  if (range && Number(range[2]) > Number(range[1])) return [Number(range[1]), Number(range[2])]
  const most = /\bout of (\d+)\b/i.exec(text)
  // Points such as "minus 3" only make sense on a bigger scale than 0 to 1.
  const total = criteria.reduce((sum, c) => sum + (c.points ?? 0), 0)
  return [field?.minimum ?? 0, most ? Number(most[1]) : field?.maximum ?? (total <= 1 || total > 100 ? 1 : total <= 10 ? 10 : 100)]
}

function verdictOn(talk: Talk): Verdict {
  const { subject, rest } = subjectOf(talk.message)
  const rubric = `${talk.instructions}\n${rest}`
  const criteria = criteriaIn(rubric)
  const hits = criteria.filter((criterion) => shows(subject, criterion.name))
  const judgeable = words(subject).length > 1 && !NOTHING.test(subject)
  const faults = criteria.filter((c) => (c.bad ? hits.includes(c) : !hits.includes(c)))
  const raw = (field?: Schema) => {
    const [low, high] = scaleIn(rubric, criteria, field)
    if (!criteria.length) return low + (high - low) * 0.9
    const minus = criteria.filter((c) => c.bad && c.points !== null)
    const plus = criteria.filter((c) => !c.bad && c.points !== null)
    const sum = (list: Criterion[]) => list.filter((c) => hits.includes(c)).reduce((total, c) => total + c.points!, 0)
    const value = minus.length || plus.length ? (minus.length ? high : low) - sum(minus) + (minus.length ? 0 : sum(plus)) : high - ((high - low) * faults.length) / criteria.length
    return Math.min(Math.max(value, low), high)
  }
  const [low, high] = scaleIn(rubric, criteria)
  const round = (value: number, field?: Schema) => (field && typeOf(field) === 'integer' ? Math.round(value) : Math.round(value * 100) / 100)
  return { criteria, hits, subject, judgeable, share: (raw() - low) / (high - low || 1), score: (field) => round(raw(field), field) }
}

const faultsOf = (v: Verdict) => v.criteria.filter((c) => (c.bad ? v.hits.includes(c) : !v.hits.includes(c))).map((c) => (c.bad ? c.name : `Missing: ${c.name.toLowerCase()}`))
function reasonFor(v: Verdict): string {
  if (!v.judgeable) return 'There is not enough here to judge.'
  const faults = faultsOf(v)
  return faults.length ? `Points off for: ${faults.join(', ').toLowerCase()}.` : 'Nothing to complain about.'
}

const GOOD_WORD = /^(pass(?:ed)?|good|yes|ok|okay|approved?|accept(?:ed)?|great|excellent|hire|serve|safe|correct)$/i
const BAD_WORD = /^(fail(?:ed)?|bad|no|reject(?:ed)?|poor|terrible|redo|unsafe|wrong|incorrect)$/i

function judged(schema: Schema, root: Schema, v: Verdict): Input {
  const result: Input = {}
  for (const [key, raw] of Object.entries(schema.properties ?? {})) {
    const field = resolve(raw, root)
    const about = `${spaced(key)} ${field.description ?? ''}`.toLowerCase()
    const type = typeOf(field)
    const passes = v.share >= 0.6
    if (type === 'object') result[key] = judged(field, root, v)
    else if (type === 'boolean') {
      result[key] = /\b(can be judged|judg(?:e|able)|scor(?:e|able)|enough)\b/.test(about) ? v.judgeable
        : /\b(pass\w*|ok|good|acceptable|safe|correct|approved|agrees?)\b/.test(spaced(key).toLowerCase()) ? passes : shows(v.subject, about)
    } else if (type === 'array') {
      const entry = resolve(field.items ?? {}, root)
      const names = /\b(strengths?|good|positives?|praise)\b/.test(about) ? v.hits.filter((c) => !c.bad).map((c) => c.name) : v.judgeable ? faultsOf(v) : []
      result[key] = typeOf(entry) === 'object' ? names.map((name) => perFault(entry, root, name, v)) : entry.enum ? entry.enum.filter((option) => shows(v.subject, spaced(String(option)))) : names
    } else if (!v.judgeable && allowsNull(raw)) result[key] = null
    else if (type === 'number' || type === 'integer') result[key] = v.score(field)
    else if (field.enum) {
      const options = field.enum.filter((option): option is string => typeof option === 'string')
      const verdict = options.find((option) => (passes ? GOOD_WORD : BAD_WORD).test(option))
      result[key] = (!v.judgeable ? unknownOption(field) : undefined) ?? verdict ?? options.find((option) => shows(v.subject, spaced(option))) ?? options[Math.floor((options.length - 1) / 2)]
    } else result[key] = reasonFor(v)
  }
  return result
}

function perFault(schema: Schema, root: Schema, name: string, v: Verdict): Input {
  const points = v.criteria.find((c) => sameText(c.name, name))?.points ?? 1
  return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([key, raw]) => {
    const type = typeOf(resolve(raw, root))
    return [key, type === 'number' || type === 'integer' ? points : type === 'boolean' ? true : /reason|why|explain/i.test(key) ? `The dish shows it: ${name.toLowerCase()}.` : name]
  }))
}

export function judge(talk: Talk): Input | string {
  const verdict = verdictOn(talk)
  if (talk.schema) return judged(resolve(talk.schema, talk.schema), talk.schema, verdict)
  // An explanation may get the analysis instead of the dish. Then its own list of problems is the reason.
  const listed = jsonIn(talk.message)?.value
  const problems = listed ? Object.values(listed as object).filter(Array.isArray).flat().map((entry) => asWords(entry)).filter(Boolean) : []
  return problems.length ? `Points off for: ${problems.join(', ').toLowerCase()}.` : verdict.criteria.length || !verdict.judgeable ? reasonFor(verdict) : 'It does what was asked, so the score fits.'
}
