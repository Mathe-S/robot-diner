/** Plain text helpers. A real model understands language. The stand-in compares words. */

export const DULL = new Set('the a an is it in of for to and or i im we our my me this that what did does do have has can you please no as at be with when use used get gets are was if by on their they guest guests'.split(' '))

export const words = (text: string) =>
  (text.toLowerCase().replace(/['’]/g, '').match(/[a-z]+|\d+/g) ?? []).map((w) => w.replace(/(?<=.{3})(ies)$/, 'y').replace(/(?<=.{3})s$/, ''))

/** Splits names such as guestBook and guest-book into words. */
export const spaced = (name: string) => name.replace(/([A-Z_-])/g, ' $1')

/** "Not for bills" should not attract questions about bills. */
export const withoutNegatives = (text: string) => text.replace(/\b(not|never|don['’]?t)\b[^.;]*/gi, '')

export const sentences = (text: string) =>
  (text.match(/[^.!?\n]+(?:\.(?=\d)[^.!?\n]+)*[.!?]*/g) ?? []).map((s) => s.trim()).filter((s) => /[a-z0-9]/i.test(s))

/** "Is the satay safe, and two curries please" holds two requests. */
export const clauses = (text: string) =>
  sentences(text).flatMap((s) => s.split(/;|,? (?:and|then|plus|also) (?=(?:then |also )?(?:can|could|what|is|are|does|do|how|who|bring|send|give|make|bake|grill|please|we|i|i['’]\w+|let|play|put|a|an|the|one|two|three|four|five|six|some|\d+)\b)/i))
    .map((s) => s.trim()).filter(Boolean)

export const isQuestion = (text: string) =>
  text.includes('?') || /^(what|who|where|when|which|how|why|is|are|does|do|did|can|could)\b/i.test(text.trim())

export function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let corner = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]!
      row[j] = Math.min(above + 1, row[j - 1]! + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1))
      corner = above
    }
  }
  return row[b.length]!
}

/** The option that looks most like the word, if any is at most two letters away. */
export const closest = (word: string, options: string[]) =>
  options.map((o) => ({ o, d: distance(word.toLowerCase(), o.toLowerCase()) })).filter((x) => x.d <= 2).sort((a, b) => a.d - b.d)[0]?.o

/** Every value in a result, as one line of text. */
export const flat = (value: unknown): string =>
  typeof value === 'string' ? value : value && typeof value === 'object' ? Object.values(value).map(flat).filter(Boolean).join(' ') : String(value ?? '')

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The JSON object that starts at or after a position in a text, or null. */
export function jsonIn(text: string, from = 0): { value: unknown; start: number; end: number } | null {
  for (let start = text.indexOf('{', from); start >= 0; start = text.indexOf('{', start + 1)) {
    let depth = 0
    let quoted = false
    for (let i = start; i < text.length; i++) {
      const c = text[i]
      if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false }
      else if (c === '"') quoted = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        try { return { value: JSON.parse(text.slice(start, i + 1)), start, end: i + 1 } } catch { break }
      }
    }
  }
  return null
}

export const sameText = (a: string, b: string) => words(a).join(' ') === words(b).join(' ')
