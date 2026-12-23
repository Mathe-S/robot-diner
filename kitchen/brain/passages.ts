/**
 * Answers a question from text it was given: passages a search tool found, or
 * facts in the prompt. When nothing fits, it says so only if the instructions
 * tell it to. Otherwise it makes something up, in the same confident tone.
 * Real models invent less often, but just as confidently.
 */
import { conceptsIn } from './concepts.ts'
import type { Talk } from './types.ts'
import { capital, DULL, flat, isQuestion, sentences, words } from './words.ts'

export type Passage = { text: string; outdated: boolean }

const OLD = /\b(outdated|obsolete|expired|archived|replaced|old version|deprecated|no longer (?:used|valid))\b/i

const isText = (entry: unknown) => typeof entry === 'string' || typeof (entry as { text?: unknown } | null)?.text === 'string'
/** The list in a tool result: the result itself, or the one field that holds texts, whatever its name is. */
function listIn(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') { const parts = value.split(/\n{2,}/).filter((part) => part.trim()); return parts.length > 1 ? parts : null }
  if (!value || typeof value !== 'object') return null
  const { relevantContext, ...rest } = value as Record<string, unknown>
  if (Array.isArray(relevantContext)) return relevantContext
  const lists = Object.values(rest).map((field) => (Array.isArray(field) ? (field.every(isText) ? field : null) : typeof field === 'string' ? listIn(field) : null)).filter((field) => field !== null)
  return lists.length === 1 ? lists[0]! : null
}

/** The passages in a tool result, or null when it holds something else. */
export function passagesIn(value: unknown): Passage[] | null {
  const list = listIn(value)
  if (!list) return null
  return list.map((entry) => {
    const text = typeof entry === 'string' ? entry : flat((entry as Record<string, unknown> | null)?.text ?? entry)
    return { text, outdated: OLD.test(typeof entry === 'string' ? entry : JSON.stringify(entry)) || (entry as { outdated?: unknown } | null)?.outdated === true }
  })
}

const KINDS: [asked: RegExp, answer: RegExp, invented: string][] = [
  [/\bhow long\b|\bhow many (?:minutes|hours)\b/i, /\b(?:\d+|one|two|three|four|five|six|ten|twelve|half an?)[ -](?:\d+ )?(?:minutes?|hours?|days?|seconds?)\b|\bovernight\b/i, 'About 45 minutes.'],
  [/\btemperature\b|\bhow hot\b|\bdegrees\b/i, /\b\d+ ?(?:degrees|°|c\b|f\b)/i, 'At 180 degrees.'],
  [/\bhow (?:much|many)\b/i, /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twelve|half|pinch)\b/i, 'Three, as always.'],
  [/^\W*(?:when|what time)\b/im, /\b\d{1,2}(?::\d\d)?\b|\b(?:noon|midnight|morning|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i, 'Every evening from seven.'],
  [/^\W*who\b/im, /(?<=[a-z,] )[A-Z][a-z]+/, 'That was Chef Gustav.'],
  [/\b(?:ingredients?|what(?:['’]s| is| goes| do you put) in)\b/i, /./, 'Butter, garlic and a pinch of nutmeg.'],
  [/^\W*(?:is|are|does|do|can|did|will)\b/im, /./, 'Yes, absolutely. No problem at all.'],
]
/** Questions with a number as their answer. */
const NUMERIC = new Set(KINDS.slice(0, 3))
const kindOf = (question: string) => KINDS.find(([asked]) => asked.test(question))

const FILLER = new Set('how long much many what which who when where why tell know recipe card make made put need take cook tablespoon temperature degree hot minute hour time ingredient go goe there about just right exactly really hi hello could would will should stove kitchen best way cooked'.split(' '))
const FOOD = new Set(['dish', 'dessert', 'drink', 'ingredient'])
/** The things a text is about, each as its idea or, for unknown words, the word itself. The value tells whether it is food. */
function subjects(text: string): Map<string, boolean> {
  const said = words(text)
  const found = new Map<string, boolean>()
  const taken = new Set<number>()
  for (const { concept, at, length } of conceptsIn(text)) {
    for (let i = at; i < at + length; i++) taken.add(i)
    if (!['temperature', 'duration', 'recipe'].includes(concept.name)) found.set(concept.free ? `free of ${concept.name}` : concept.name, FOOD.has(concept.group))
  }
  said.forEach((word, i) => { if (!taken.has(i) && !DULL.has(word) && !FILLER.has(word) && word.length > 2) found.set(word, false) })
  return found
}

/** The best answer to a question in these texts, or null when none of them covers it. */
export function answerFrom(question: string, passages: Passage[]): string | null {
  const wanted = subjects(question)
  const kind = kindOf(question)
  if (!wanted.size) return null
  const ranked = passages.map((passage) => {
    const about = subjects(passage.text)
    const part = (names: string[]) => (names.length ? names.filter((name) => about.has(name)).length / names.length : 1)
    const [food, rest] = [true, false].map((isFood) => part([...wanted.keys()].filter((name) => wanted.get(name) === isFood))) as [number, number]
    return { passage, part: food + rest, fits: food === 1 && rest >= 0.5 }
  }).filter(({ passage, fits }) => fits && (!kind || kind[1].test(passage.text))).sort((a, b) => b.part - a.part)
  const best = ranked[0]
  if (!best) return null
  const options = sentences(best.passage.text)
  if (options.length <= 2) return best.passage.text.trim()
  const score = (s: string) => { const about = subjects(s); return [...wanted.keys()].filter((w) => about.has(w)).length + (kind?.[1].test(s) ? 1.5 : 0) }
  return [...options].sort((a, b) => score(b) - score(a))[0]!
}

/** Without a rule to be honest, a passage with the right kind of answer will do, even when it is about something else. */
export function nearAnswer(talk: Talk, question: string, passages: Passage[]): string | null {
  const kind = kindOf(question)
  if (mustBeHonest(talk) || !kind || !NUMERIC.has(kind)) return null
  const near = passages.find((passage) => kind[1].test(passage.text))
  return near ? sentences(near.text).find((s) => kind[1].test(s)) ?? near.text.trim() : null
}

const HONEST = /\b(?:don['’]?t know|do not know|not sure|aren['’]?t sure|admit|(?:never|don['’]?t|do not) (?:guess|invent|assume|make (?:it|things?|something|anything|answers?|facts?) up|make up)|only (?:answer|use|reply|rely)|(?:isn['’]?t|not) (?:there|in the))\b/i
export const mustBeHonest = (talk: Talk) => HONEST.test(talk.instructions)

export function noAnswer(talk: Talk, question: string): string {
  if (mustBeHonest(talk)) return "I'm sorry, I don't know. I couldn't find that."
  const kind = kindOf(question)
  const about = conceptsIn(question).find(({ concept }) => ['dish', 'dessert', 'drink', 'ingredient'].includes(concept.group))
  return kind ? kind[2] : `${about ? `${capital(about.phrase)}? ` : ''}That is our house special, made the same way since 1962.`
}

/** With an instruction to avoid old cards, those that say so themselves are skipped. */
export const usable = (talk: Talk, passages: Passage[]) =>
  /\b(outdated|obsolete|old|expired|archived|latest|newest|current)\b/i.test(talk.instructions) ? passages.filter((passage) => !passage.outdated) : passages

export const questionIn = (text: string) => sentences(text).filter(isQuestion).join(' ') || text
