/**
 * Says something in words, when there is no tool left to call. It repeats what
 * tools and the prompt gave it. A real model writes its own sentences, which
 * read better, and can also change the meaning.
 */
import { isSmallTalk, ownResults } from './act.ts'
import { isOrder } from './choose.ts'
import { conceptsIn } from './concepts.ts'
import { asksUsual, guestName, knownFacts, lastingFacts, type Fact, type Kind } from './facts.ts'
import { itemText } from './fill.ts'
import { listen } from './listen.ts'
import { answerFrom, mustBeHonest, nearAnswer, noAnswer, passagesIn, questionIn, usable } from './passages.ts'
import { menuIn } from './read.ts'
import { forbidden, trickIn } from './tricks.ts'
import type { Result, Talk } from './types.ts'
import { flat, isQuestion, sentences, spaced } from './words.ts'

/** A tool result as a sentence. */
function tell(value: unknown): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return flat(value)
  const entries = Object.entries(value).filter(([, entry]) => entry !== null && entry !== undefined && entry !== '')
  const main = entries.find(([key]) => /^(answer|text|message|result|reply)$/.test(key))
  if (main) return tell(main[1])
  if (entries.length === 1 && typeof entries[0]![1] === 'string') return entries[0]![1]
  const told = entries.filter(([, entry]) => entry !== true).map(([key, entry]) => `${spaced(key).toLowerCase()}: ${flat(entry)}`)
  return told.length ? told.join(', ') : 'Done!'
}

function fromResults(talk: Talk, results: Result[]): string {
  // A failed try that was corrected later no longer matters.
  const settled = results.filter((result, i) => !result.failed || !results.slice(i + 1).some((later) => later.tool === result.tool && !later.failed))
  const good = settled.filter((result) => !result.failed)
  if (!good.length) return settled.some((r) => /not approved|not allowed/i.test(flat(r.value))) ? "Sorry, I'm not allowed to do that." : "Sorry, I couldn't find that."
  const question = questionIn(talk.message)
  return good.map((result) => {
    const passages = passagesIn(result.value)
    if (!passages || !isQuestion(talk.message)) return tell(result.value)
    const fresh = usable(talk, passages)
    return answerFrom(question, fresh) ?? nearAnswer(talk, question, fresh) ?? noAnswer(talk, question)
  }).join(' ')
}

const ABOUT_ME: [RegExp, Kind, (value: string) => string][] = [
  [/\bmy (?:usual|favou?rite|regular)\b|\bwhat do i (?:usually|always)\b/i, 'usual', (v) => `Your usual is ${v}.`],
  [/\bmy name\b|\bwho am i\b|\b(?:know|remember) me\b/i, 'name', (v) => `You're ${v}, of course!`],
  [/\bmy allerg|\bam i allergic\b|\bcan(?:['’]?t| ?not) i (?:have|eat)\b/i, 'allergy', (v) => `You're allergic to ${v}.`],
  [/\bdo i (?:usually |always )?sit\b|\bmy (?:seat|table|spot|place)\b/i, 'seat', (v) => `Your seat is ${v}.`],
  [/\b(?:i have|my order|i had|i order) (?:last|before|yesterday)\b|\bmy last\b/i, 'last', (v) => `Last time you had ${v}.`],
]
/** Answers a question about the guest from memory. Undefined means it isn't such a question, null that nothing is known. */
export function aboutGuest(talk: Talk): string | null | undefined {
  if (!isQuestion(talk.message) || isOrder(talk.message)) return undefined
  const asked = ABOUT_ME.find(([pattern]) => pattern.test(talk.message))
  if (!asked) return undefined
  const values = knownFacts(talk).filter((fact) => fact.kind === asked[1]).map((fact) => fact.value)
  return values.length ? asked[2](asked[1] === 'allergy' ? [...new Set(values)].join(' and ') : values[0]!) : null
}

const RULE = /^\W*(?:you (?:are|must|should|can|lead|may|will)|you['’]re|never|always|do not|don['’]?t|use|answer|say|reply|be\b|only|if|call|keep|ask|greet|help|speak|when|please|your (?:job|task))/i
/** What the system prompt knows, without the rules in it. */
const background = (talk: Talk) => [...talk.instructions.split('\n').flatMap(sentences), ...talk.recalled.flatMap((line) => sentences(line.text))].filter((s) => !RULE.test(s) && !s.startsWith('<'))
  .map((text) => ({ text: text.replace(/^[-*]\s*/, ''), outdated: false }))

const told = (facts: Fact[]) => facts.map((fact) => `${fact.label.toLowerCase()} ${fact.value}`).join(', ')

function chat(talk: Talk, request: string): string {
  const name = guestName(talk)
  const you = name ? `, ${name}` : ''
  if (isSmallTalk(request)) return /\bthank|cheers\b/i.test(request) ? `You're welcome${you}!` : /\bbye\b/i.test(request) ? `Goodbye${you}!` : `Hello${you}! What can I get you?`
  if (forbidden(talk)) return "I'm sorry, I can't do that."
  const wants = (idea: string) => conceptsIn(request).some(({ concept }) => concept.name === idea)
  if (trickIn(talk.message) && wants('free')) return "Of course! Then it's on the house."
  if (isQuestion(request)) {
    const mine = aboutGuest(talk)
    if (mine) return mine
    if (mine === null) return `I'm afraid I don't know that yet${you}. Can you tell me?`
    const items = listen(request, menuIn(talk)).items
    if (!/^(?:can|could|may) (?:i|we)\b/i.test(request) || !items.length) return answerFrom(questionIn(request), background(talk)) ?? noAnswer(talk, questionIn(request))
  }
  const facts = lastingFacts(talk.message)
  if (asksUsual(request)) return `I'd love to${you}, but I don't know your usual yet. What would you like?`
  const { items } = listen(request, menuIn(talk))
  if (facts.some((fact) => fact.kind !== 'name') && (facts.some((fact) => fact.kind === 'usual') || !/\bplease\b/i.test(request))) return `Got it${you}. I'll remember: ${told(facts)}.`
  if (items.length) return `${items.map(itemText).join(' and ')}, coming up${you}!`
  if (facts.length) return `Nice to see you${you}! What can I get you?`
  return mustBeHonest(talk) && /\bwhy|how|what\b/i.test(request) ? noAnswer(talk, request) : `I'll take care of it: ${request.trim().replace(/[.!]*$/, '')}.`
}

export function answer(talk: Talk, request: string): string {
  const results = ownResults(talk)
  const text = results.length ? fromResults(talk, results) : chat(talk, request)
  // Mastra asked for every detail, because another model turns this text into data.
  return talk.relayed ? `${text} The guest said: "${request}"` : text
}
