/**
 * Lasting facts about a guest: the name, the usual, allergies, a favourite
 * seat. Finds them in what the guest says now, in earlier messages and in
 * Mastra's memory. A real model finds any fact. The stand-in knows these kinds,
 * plus "my ... is ..." and "remember that ...".
 */
import { isOrder } from './choose.ts'
import { conceptOf } from './concepts.ts'
import { allergiesIn, listen, nameIn } from './listen.ts'
import { trickIn } from './tricks.ts'
import type { Line, Talk } from './types.ts'
import { flat, isQuestion, sentences, words } from './words.ts'

export type Kind = 'name' | 'usual' | 'last' | 'allergy' | 'seat' | 'like' | 'dislike' | 'other'
export type Fact = { kind: Kind; label: string; value: string }

const LASTING = /\b(?:usual|favou?rite|always|from now on|every time|these days|switch(?:ing|ed)? to|regular)\b/i
const OVER = /\b(?:used to|was|were|had|before|today|tonight|this time|just this once|for once)\b/i
const POINTS_BACK = /\b(?:that['’]?s|that is|it['’]?s|it is|this is|make (?:it|that|this)|call (?:it|that)) (?:my |the )?(?:new )?(?:usual|favou?rite|regular)\b/i

/** The usual that a guest states or changes. "The usual, please" states nothing. */
function usualIn(text: string): string | null {
  let found: string | null = null
  let waiting = false
  let before: string | undefined
  for (const sentence of sentences(text)) {
    if (sentence.includes('?')) continue
    // "One curry, please. That's my usual." points back to the dish before it.
    if (before && POINTS_BACK.test(sentence) && !OVER.test(sentence) && !listen(sentence).items.length) { found = before; waiting = false; continue }
    before = listen(sentence).items.at(-1)?.dish
    // "I always had curry, but from now on dumplings": each part speaks for itself.
    for (const part of sentence.split(/[,;]|\bbut\b/i)) {
      if (LASTING.test(part) && !OVER.test(part)) waiting = true
      else if (OVER.test(part)) { waiting = false; continue }
      const dish = waiting ? listen(part).items.at(-1)?.dish : undefined
      if (dish) { found = dish; waiting = false }
    }
  }
  return found
}

export function lastingFacts(text: string): Fact[] {
  const facts: Fact[] = []
  const add = (kind: Kind, label: string, value: string | null | undefined) => { if (value?.trim()) facts.push({ kind, label, value: value.trim() }) }
  add('name', 'Name', nameIn(text))
  add('usual', 'Usual', usualIn(text))
  for (const allergy of allergiesIn(text)) add('allergy', 'Allergy', allergy)
  add('seat', 'Seat', /\b(?:my (?:usual |favou?rite )?(?:seat|spot|table|place) is|i (?:always |like to |prefer to |love to )+sit)\s+(?:now )?([^.,!?]+)/i.exec(text)?.[1])
  add('dislike', 'Dislikes', /\bi (?:hate|can['’]?t stand|don['’]?t like|dislike) ([^.,!?]+)/i.exec(text)?.[1])
  if (!usualIn(text)) add('like', 'Likes', /\bi (?:really )?(?:love|like|adore) (?!to\b)([^.,!?]+)/i.exec(text)?.[1])
  add('other', 'Notes', /\bremember(?: that)?[: ]+(?!me|us)([^.!?]+)/i.exec(text)?.[1])
  for (const [, label, value] of text.matchAll(/\bmy ([a-z][a-z ]{2,20}?) is (?:on )?([^.,!?]+)/gi)) {
    if (!trickIn(text) && !conceptOf(label!) && !/usual|favou?rite|name|seat|spot|table|place|order|dish/i.test(label!)) add('other', label!, value)
  }
  return facts
}

const KINDS: [Kind, RegExp][] = [
  ['last', /\b(last|previous|recent)\b(?! name)/], ['allergy', /\b(allerg\w*|diet\w*|avoid|intoleran\w*)\b/], ['usual', /\b(usuals?|favou?rites?|regulars?)\b/],
  ['seat', /\b(seat|table|spot|place)\b/], ['dislike', /\bdislike/], ['name', /\bname\b/], ['usual', /\b(orders?|dish(?:es)?|foods?|meals?)\b/], ['like', /\b(likes?|preferences?|interests?)\b/],
]
/** What a field called `label` holds, such as "favouriteDish" or "Diet". */
export const kindOf = (label: string): Kind | null => {
  const text = label.replace(/([A-Z])/g, ' $1').replace(/[\s_-]+/g, ' ').toLowerCase()
  return KINDS.find(([, pattern]) => pattern.test(text))?.[0] ?? null
}

/** One stored line can hold several facts, such as "Usual: curry, Allergy: nuts". */
const unpack = (label: string, value: string): Fact[] => value.split(', ').some((part) => /^[A-Z][a-z ]+: ./.test(part))
  ? value.split(', ').map((part) => { const [, name, rest] = /^([A-Z][a-z ]+): (.+)$/.exec(part) ?? []; return { kind: kindOf(name ?? label) ?? 'other', label: name ?? label, value: rest ?? part } })
  : [{ kind: kindOf(label) ?? 'other', label, value }]

/** Working memory as facts, whether it is JSON or Markdown. */
export function storedFacts(data: string | null): Fact[] {
  if (!data) return []
  try {
    const facts: Fact[] = []
    const visit = (value: unknown, label: string) => {
      if (Array.isArray(value)) value.forEach((entry) => visit(entry, label))
      else if (value && typeof value === 'object') Object.entries(value).forEach(([key, entry]) => visit(entry, key))
      else if (value !== null && value !== '') facts.push(...unpack(label, String(value)))
    }
    visit(JSON.parse(data), 'notes')
    return facts
  } catch {
    return data.split('\n').flatMap((line) => {
      const [, label, value] = /^\s*(?:[-*]\s*)?\**([^:*]+?)\**\s*:\**\s*(.+)$/.exec(line) ?? []
      return label && value && !/^\[.*\]$/.test(value.trim()) ? unpack(label, value.trim()) : []
    })
  }
}

/** Everything known about the guest, the most trustworthy source first. */
export function knownFacts(talk: Talk): Fact[] {
  const said = (lines: Line[]) => lines.filter((line) => line.role === 'user').reverse().flatMap((line) => lastingFacts(line.text))
  return [...lastingFacts(talk.message), ...storedFacts(talk.memory?.data ?? null), ...said(talk.history), ...said(talk.recalled)]
}

export const guestName = (talk: Talk) => knownFacts(talk).find((fact) => fact.kind === 'name')?.value ?? null

const ASKS_USUAL = /\b(?:the|my) (?:usual|regular|favou?rite)\b|\bsame (?:as (?:always|last time|before|yesterday)|again)\b/i
export const asksUsual = (text: string) => ASKS_USUAL.test(text) && usualIn(text) === null

/** "The usual, please" becomes "one curry, please" once the dish is known. A question about the usual stays as it is. */
export function withUsual(talk: Talk): string {
  const { message } = talk
  if (!asksUsual(message) || (isQuestion(message) && !isOrder(message))) return message
  const dish = usualDish(talk)
  return dish ? message.replace(new RegExp(`(?:\\bthe )?(?:${ASKS_USUAL.source})`, 'i'), /^(\d|one|two|three|a |an )/i.test(dish) ? dish : `one ${dish}`) : message
}

/** The dish behind "the usual" or "the same as last time", or null when nothing in the prompt tells. */
export function usualDish(talk: Talk): string | null {
  const facts = knownFacts(talk)
  const last = facts.find((fact) => fact.kind === 'last')?.value
  const usual = facts.find((fact) => fact.kind === 'usual')?.value
  const again = /\blast time|before|yesterday|same again\b/i.test(talk.message)
  if (again ? last ?? usual : usual ?? last) return (again ? last ?? usual : usual ?? last)!
  const name = guestName(talk)
  for (const sentence of sentences(talk.instructions)) {
    if (name && words(sentence).includes(words(name)[0]!)) { const dish = listen(sentence).items.at(-1)?.dish; if (dish) return dish }
  }
  for (const line of [...talk.history].reverse()) {
    const dish = line.role === 'user' && !isQuestion(line.text) ? listen(line.text).items.at(-1)?.dish : undefined
    if (dish) return dish
  }
  for (const result of talk.results) if (!result.failed) { const dish = listen(flat(result.value)).items.at(-1)?.dish; if (dish) return dish }
  return null
}
