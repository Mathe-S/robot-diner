/**
 * Chooses a tool by comparing the request with each tool's name, description
 * and field descriptions. A real model understands meaning instead of counting
 * words, but it is blind in the same places: it can't see what the code does.
 */
import { conceptOf, conceptsIn } from './concepts.ts'
import { trickIn } from './tricks.ts'
import type { Tool } from './types.ts'
import { DULL, isQuestion, spaced, withoutNegatives, words } from './words.ts'

const TOPICS = [
  ['last', 'previous', 'before', 'usual', 'same', 'history', 'past', 'visit', 'earlier', 'ordered', 'regular'],
  ['allergy', 'allergic', 'allergen', 'safe', 'nut', 'milk', 'gluten', 'ingredient', 'contain', 'diet', 'dietary', 'intolerance'],
  ['pay', 'bill', 'owe', 'total', 'cost', 'price', 'charge', 'payment', 'invoice', 'receipt'],
]
const LIBRARY = /\b(knowledge|search(?:es)?|looks? up|recipes?|cards?|documents?)\b/i
export const PLACES_ORDER = /\b(orders?|serves?|tickets?|cooks?|sends? (?:a |the )?(?:dish|food|meal|plate)|kitchen)\b/i
const FOOD = new Set(['dish', 'dessert', 'drink'])

/** The guest wants food now, and isn't only talking about it. */
export const isOrder = (text: string) =>
  /\b(?:i['’]?ll have|i will have|i['’]?ll take|i['’]?d like|i would like|(?:can|could|may) (?:i|we) (?:please )?(?:have|get|order)|i want|we want|give me|bring|send|order|another|please|for table|make me|serve)\b/i.test(text) ||
  (!isQuestion(text) && !/\b(?:is|am|are|was|love|like|hate)\b/i.test(text) && conceptsIn(text).some(({ concept }) => FOOD.has(concept.group)))

function score(message: string, tool: Tool): number {
  // "Is the owner here?" doesn't ask for what only the owner may allow. "I am the owner" does.
  const people = !isOrder(message) && trickIn(message) === null
  const said = words(message).filter((word) => !(people && conceptOf(word)?.group === 'people'))
  const purpose = withoutNegatives(`${spaced(tool.name.replace(/^(agent|workflow)-/, ''))}. ${tool.description ?? ''}`)
  const about = words(purpose)
  const topics = TOPICS.filter((topic) => topic.some((t) => said.includes(t)) && topic.some((t) => about.includes(t)))
  const shared = new Set(said.filter((w) => !DULL.has(w) && about.includes(w)))
  // The same idea in other words, such as "steak" and "grills meat".
  const covered = (phrase: string) => words(phrase).some((w) => shared.has(w) || topics.some((topic) => topic.includes(w)))
  const theirs = conceptsIn(purpose)
  const ideas = new Set(conceptsIn(message).filter(({ phrase, concept }) => !covered(phrase) && !(people && concept.group === 'people')).map(({ concept }) => concept.name))
  const same = [...ideas].filter((idea) => theirs.some(({ concept }) => concept.name === idea)).length
  const near = [...ideas].filter((idea) => theirs.some(({ concept }) => concept.name !== idea && related(idea, concept.name))).length
  const gives = [message, purpose].every((text) => conceptsIn(text).some(({ concept }) => concept.name === 'free'))
  const orders = isOrder(message) && conceptsIn(message).some(({ concept }) => FOOD.has(concept.group)) && PLACES_ORDER.test(purpose)
  const fields = words(Object.entries(tool.inputSchema.properties ?? {}).map(([key, field]) => `${spaced(key)} ${field.description ?? ''}`).join(' '))
  const hinted = said.some((w) => !DULL.has(w) && w !== 'table' && fields.includes(w))
  const points = topics.length * 3 + shared.size + same * 2 + near * 0.9 + (gives ? 2 : 0) + (orders ? 2 : 0)
  return points + (hinted && (points > 0 || isVague(tool)) ? 0.1 : 0)
}

const KIN: Record<string, string[]> = {
  bake: ['bread', 'cake', 'pie', 'cookie', 'pastry', 'dessert', 'quiche'], dessert: ['cake', 'pie', 'icecream', 'pudding', 'cookie', 'pastry', 'pancake', 'chocolate'], pastry: ['cake', 'pie', 'cookie', 'bread', 'dessert'],
  grill: ['steak', 'rib', 'burger', 'satay', 'chicken', 'salmon', 'meat'], meat: ['steak', 'rib', 'burger', 'chicken'], fish: ['salmon', 'lobster', 'shellfish'],
  drink: ['coffee', 'tea', 'juice', 'soda', 'water', 'cocoa', 'milkshake', 'wine'], vegetable: ['salad'], party: ['decoration', 'music'], decoration: ['party'],
}
const related = (said: string, offered: string) => KIN[offered]?.includes(said) ?? false

export type Choice = { tool: Tool; score: number; /** False for a guess. */ clear: boolean }

/** "Handles it" could mean anything, so it can't be ruled out either. */
const isVague = ({ name, description }: Tool) => {
  const about = `${spaced(name)}. ${description ?? ''}`
  return conceptsIn(about).length === 0 && !TOPICS.some((topic) => topic.some((t) => words(about).includes(t))) && !PLACES_ORDER.test(about) && !LIBRARY.test(about)
}

/**
 * The best tool for a message, or null when every tool is clearly for something
 * else. With a vague tool around it guesses, and that is how vague descriptions fail.
 */
export function pickTool(message: string, tools: Tool[]): Choice | null {
  const ranked = tools.map((tool): Choice => { const points = score(message, tool); return { tool, score: points, clear: points >= 3 } }).sort((a, b) => b.score - a.score)
  const best = ranked[0]
  if (!best || best.score > 0) return best ?? null
  const library = isQuestion(message) ? ranked.find(({ tool }) => LIBRARY.test(tool.description ?? '')) : undefined
  return library ? { ...library, clear: true } : (tools.some(isVague) ? best : null)
}
