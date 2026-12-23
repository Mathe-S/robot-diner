/**
 * Hears an order in loose speech: dishes, amounts, corrections, allergies, a
 * name and a table. A real model does this for any subject and any phrasing.
 * The stand-in only knows food, and phrasing close to the examples in its tests.
 */
import { conceptOf, unmisspell } from './concepts.ts'
import { DULL, words } from './words.ts'

export type Item = { dish: string; /** Null when the guest didn't say how many. */ quantity: number | null; notes: string[] }
export type Heard = {
  items: Item[]
  /** An amount without a dish, as in "two of those". */
  amount: number | null
  table: number | null
  party: number | null
  name: string | null
  allergies: string[]
  notes: string[]
  time: string | null
}

const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
const numberOf = (word = '') => (/^\d+$/.test(word) ? Number(word) : NUMBERS.includes(word) ? NUMBERS.indexOf(word) : null)
const VAGUE = new Set(['some', 'few', 'several', 'many', 'lots', 'bunch', 'plenty'])
const CORRECTIONS = [['no', 'wait'], ['wait'], ['actually'], ['sorry'], ['scratch', 'that'], ['make', 'that'], ['make', 'it'], ['i', 'mean'], ['i', 'meant'], ['correction'], ['or', 'rather']]
const REMOVALS = [['cancel'], ['forget'], ['skip'], ['drop'], ['no', 'more'], ['not'], ['without'], ['hold'], ['instead', 'of'], ['no'], ['lose']]
const ORDERABLE = new Set(['dish', 'dessert', 'drink'])
/** Dishes that people name in the plural, even for one portion. */
const PORTIONS = new Set('dumplings pancakes noodles fries chips ribs waffles tacos wedges cookies eggs'.split(' '))
/** These describe a dish and aren't part of its name. */
const TASTES = new Set(['spicy', 'sweet', 'salty', 'mild', 'plain'])
const NOT_FOOD = new Set('people person guests guest minutes minute hours hour times time coins euros dollars tables table questions days weeks kids children friends more others pm am oclock degrees stars points of percent'.split(' '))

const singular = (word: string) => (PORTIONS.has(word) ? word : word.replace(/ies$/, 'y').replace(/(?<=ch|sh|x|ss)es$/, '').replace(/(?<=[^s])s$/, ''))
/** A misspelled dish stays as the guest said it. */
const tidy = (dish: string) => dish.split(' ').map((w, i, all) => (i === all.length - 1 && !unmisspell(w) ? singular(w) : w)).join(' ')

type Dish = { name: string; length: number; plural: boolean }

function dishAt(said: string[], at: number, menu: string[]): Dish | null {
  const normal = (text: string) => words(text).join(' ')
  for (const name of [...menu].sort((a, b) => b.length - a.length)) {
    const length = words(name).length
    const here = said.slice(at, at + length).join(' ')
    if (length && normal(here) === normal(name)) return { name, length, plural: /[^s]s$/.test(here) }
  }
  if (TASTES.has(said[at]!)) return null
  // A run of food words, such as "chicken curry", ends at its last orderable word.
  let end = at
  let dish = at
  while (/^[a-z]/.test(said[end] ?? '')) {
    const size = [3, 2, 1].find((n) => said.slice(end, end + n).every((w) => /^[a-z]/.test(w)) && conceptOf(said.slice(end, end + n).join(' ')))
    const concept = size ? conceptOf(said.slice(end, end + size).join(' ')) : conceptOf(unmisspell(said[end]!) ?? '')
    if (!concept || concept.free || !(ORDERABLE.has(concept.group) || concept.group === 'ingredient')) break
    end += size ?? 1
    if (ORDERABLE.has(concept.group)) dish = end
  }
  if (dish === at) return null
  const name = said.slice(at, dish).join(' ')
  return { name: tidy(name), length: dish - at, plural: /[^s]s$/.test(name) }
}

export function listen(text: string, menu: string[] = []): Heard {
  const said = text.toLowerCase().replace(/['’]/g, '').replace(/\b(?:u+h+|u+m+|erm?|hm+)\b[,.]*/g, ' ').match(/[a-zà-ÿ]+|\d+|[.,;:!?]/g) ?? []
  const heard: Heard = { items: [], amount: null, table: null, party: null, name: nameIn(text), allergies: allergiesIn(text), notes: notesIn(text), time: timeIn(text) }
  const { items } = heard
  const same = (a: string, b: string) => words(a).join(' ') === words(b).join(' ')
  let amount: number | null | undefined
  let more = false
  let named = false
  let correcting = false
  let removing = false
  const starts = (phrases: string[][], at: number) => phrases.find((p) => p.every((word, i) => said[at + i] === word))

  for (let i = 0; i < said.length; i++) {
    const word = said[i]!
    const last = items.at(-1)
    if (/^[.,;:!?]$/.test(word)) { if (word !== ',') removing = named = false; if (word !== ':') amount = undefined; continue }
    if (word === 'table' || word === 'booth') {
      const next = said[i + 1] === 'number' ? i + 2 : i + 1
      if (said[next] === 'for' && numberOf(said[next + 1]) !== null) { heard.party = numberOf(said[next + 1]); i = next + 1 }
      else if (numberOf(said[next]) !== null) { heard.table = numberOf(said[next]); i = next }
      continue
    }
    if ((word === 'and' || word === 'also' || word === 'plus') && last) { correcting = false; removing = false; continue }
    if (word === 'with' || word === 'contain' || word === 'contains') { while (said[i + 1] && !/^([.,;:!?]|and|for|to|at|please)$/.test(said[i + 1]!)) i++; continue }
    const correction = starts(CORRECTIONS, i)
    // "No, three" corrects. "No onions" does not.
    const no = word === 'no' && (said[i + 1] === ',' || numberOf(said[i + 1]) !== null)
    if (correction || no) { correcting = true; removing = false; i += (correction?.length ?? 1) - 1; continue }
    if (word === 'instead' && said[i + 1] !== 'of') { if (items.length > 1 && !correcting) items.splice(-2, 1); continue }
    const removal = starts(REMOVALS, i)
    if (removal) { removing = true; i += removal.length - 1; continue }
    if (word === 'another' || word === 'more' || word === 'extra') { more = true; amount = amount ?? 1; continue }
    if (word === 'couple' || word === 'pair') { amount = 2; continue }
    if (word === 'dozen') { amount = said[i - 1] === 'half' || said[i - 2] === 'half' ? 6 : 12 * (amount || 1); continue }
    if (word === 'a' || word === 'an' || word === 'the') { if (amount === undefined) amount = 1; continue }
    if (VAGUE.has(word)) { amount = null; continue }

    const dish = dishAt(said, i, menu)
    if (dish) {
      const known = items.find((item) => same(item.dish, dish.name))
      if (removing) { if (known) items.splice(items.indexOf(known), 1) }
      // "A satay, a satay and a curry" are three plates. "The satay" is the one from before.
      else if (known && (more || (named && !correcting && amount && said[i - 1] !== 'the'))) known.quantity = (known.quantity ?? 0) + (amount ?? 1)
      else if (known) { if (amount !== undefined && (correcting || amount !== 1)) known.quantity = amount }
      else if (correcting && last) Object.assign(last, { dish: dish.name, quantity: amount === undefined || (amount === 1 && said[i - 1] === 'the') ? last.quantity : amount })
      else if (heard.amount && !items.length && (amount === undefined || (amount === 1 && said[i - 1] === 'the'))) items.push({ dish: dish.name, quantity: heard.amount, notes: [] })
      else items.push({ dish: dish.name, quantity: amount !== undefined ? amount : dish.plural && !/fries|chips|noodles|ribs/.test(dish.name) ? null : 1, notes: [] })
      named = !removing
      correcting = more = removing = false
      amount = undefined
      i += dish.length - 1
      continue
    }
    const number = numberOf(word)
    if (number === null) continue
    amount = number
    const next = said.slice(i + 1).findIndex((_, n) => dishAt(said, i + 1 + n, menu))
    const between = next < 0 ? said.slice(i + 1) : said.slice(i + 1, i + 1 + next)
    const pairs = next >= 0 && !between.some((w) => /^([.,;:!?]|and)$/.test(w) || numberOf(w) !== null)
    if (pairs) continue
    const noun = said[i + 1]
    if (last && (correcting || last.quantity === null) && (!noun || /^([.,;:!?]|please|of|instead|and|for|then|thanks)$/.test(noun))) last.quantity = number
    else if (number > 1 && noun && /^[a-z]{4,}$/.test(noun) && !NOT_FOOD.has(noun) && !DULL.has(noun) && !conceptOf(noun)) items.push({ dish: singular(noun), quantity: number, notes: [] })
    else if (!last && (!noun || /^([.,;:!?]|of|please|for|then|thanks)$/.test(noun))) heard.amount = number
    correcting = false
    amount = undefined
  }
  // A wish belongs to the dish named just before it, or else to the first one.
  const lower = text.toLowerCase()
  const placeOf = (item: Item) => lower.lastIndexOf(item.dish.split(' ')[0]!.replace(/y$/, ''))
  for (const note of heard.notes) {
    const before = items.filter((item) => placeOf(item) < lower.indexOf(note))
    const owner = before.sort((a, b) => placeOf(b) - placeOf(a))[0] ?? items[0]
    owner?.notes.push(note)
  }
  return heard
}

const NOT_NAMES = new Set('Table Booth The Can Could Please Sorry Hello Two Three Monday Tuesday Wednesday Thursday Friday Saturday Sunday Dinner Lunch Breakfast Actually Not'.split(' '))
export function nameIn(text: string) {
  for (const match of text.matchAll(/\b(?:I['’]m|I am|[Tt]his is|[Nn]ame is|[Nn]ame['’]s|[Ii]t['’]s|[Ii]t is|[Uu]nder|[Oo]rder for|[Hh]ere is) ([A-Z][a-z]+)/g)) if (!NOT_NAMES.has(match[1]!)) return match[1]!
  return null
}

const ENOUGH = /^(but|so|and so|is|are|can|could|do|does|what|please|or i|i|we|for|too|anymore|any)$/
/** What the speaker can't have. "No onions" is a wish, "no gluten for me" is a need. */
export function allergiesIn(text: string): string[] {
  const found: string[] = []
  const add = (list: string) => {
    if (/^(?:anything|something|that|it|this|those|them)\b/i.test(list)) return
    for (const part of list.toLowerCase().split(/,| and | or |&/)) {
      const kept: string[] = []
      for (const word of part.trim().split(/\s+/)) { if (ENOUGH.test(word)) break; if (!/^(a|an|the|all|any|to|really|very)$/.test(word)) kept.push(word) }
      const thing = kept.slice(0, 2).join(' ').replace(/[^a-z ]/g, '')
      if (thing && !found.includes(thing) && (conceptOf(thing)?.group === 'ingredient' || found.length === 0)) found.push(thing)
    }
  }
  for (const [, list] of text.matchAll(/\b(?<!not |am i )(?:allergic to|allerg(?:y|ies) to|intolerant to|intolerance to|can['’]?t (?:have|eat)|cannot (?:have|eat))\s+([^.;!?]+)/gi)) add(list!)
  for (const [, thing] of text.matchAll(/\b([a-z]+)[ -](?:allerg(?:y|ies)|intoleran(?:t|ce))\b/gi)) if (conceptOf(thing!)?.group === 'ingredient') add(thing!)
  for (const [, thing] of text.matchAll(/\bno ([a-z]+)(?:,? for me|,? i['’]?m allergic)/gi)) add(thing!)
  if (/\bc(?:o)?eliac\b/i.test(text)) add('gluten')
  return found
}

function notesIn(text: string) {
  const notes = [...text.matchAll(/\b(?:without|no|hold the|extra|with extra|not too|less|light on) (?!wait|more|thanks|thank|idea|problem|allerg|one\b|five\b|four\b|three\b|for\b|please|i\b)[a-z]{4,}\b(?! for me)|\b(?:well done|medium rare|on the side|to go|takeaway|(?<!not too )(?:spicy|mild))\b/gi)].map(([note]) => note.toLowerCase())
  return [...new Set(notes)]
}

const timeIn = (text: string) => /\b(\d{1,2}(?::\d{2})? ?(?:am|pm|o['’]clock)|\d{1,2}:\d{2}|noon|midnight)\b/i.exec(text)?.[1] ?? null
