/** Which look belongs to which tool. Days name their tools, the stage has a smaller set of things to show. */
export type Where = 'home' | 'stove' | 'pantry'

const LOOK: Record<string, string> = {
  cook: 'fry', ring: 'phone', 'read-card': 'card', card: 'score', 'take-order': 'note', 'read-label': 'allergens',
  'open-file': 'file', 'find-replacement': 'file', search: 'cards', 'pay-back': 'bill', listen: 'think', ask: 'greet', mona: 'phone', print: 'bill', stop: 'think', 'open-menu': 'file', hear: 'think', record: 'note',
  roast: 'bake', 'set-alarm': 'clock', morning: 'clock', calendar: 'card', 'next-please': 'greet', leave: 'think',
  look: 'note', oven: 'bake',
}
/** For tools of days that are still to come. The first word that fits wins. */
const WORDS: readonly (readonly [RegExp, string])[] = [
  [/clock|alarm|schedule|timer|wait/, 'clock'],
  [/search|cellar|recipe/, 'cards'],
  [/find|look|file|fact/, 'file'],
  [/badge|member|pass|card/, 'card'],
  [/note|write|order|ticket|remember/, 'note'],
  [/call|ring|phone/, 'phone'],
  [/pay|bill|charge|coin/, 'bill'],
  [/bake|bread|roast|oven/, 'bake'],
  [/cook|fry|grill/, 'fry'],
  [/drone|fly/, 'drone'],
  [/hang|climb|decorat/, 'ladder'],
  [/deliver|bring|send|hand/, 'deliver'],
  [/sign|stamp|approve/, 'sign'],
  [/taste/, 'taste'],
  [/greet|hello|welcome/, 'greet'],
  [/think|plan|listen/, 'think'],
]
const OWN = new Set(['chop', 'fry', 'fetch', 'toast', 'drinks', 'invent', 'think', 'book', 'allergens', 'bill', 'serve', 'note', 'taste', 'season', 'bake', 'deliver', 'sign', 'greet', 'cool-box', 'drone', 'ladder'])
const LOOKS = new Set([...OWN, ...Object.values(LOOK), ...WORDS.map(([, look]) => look)])

const known = new Map<string, string>()
export function lookOfTool(tool: string): string {
  let look = known.get(tool)
  if (!look) {
    look = LOOK[tool] ?? (OWN.has(tool) ? tool : WORDS.find(([word]) => word.test(tool))?.[1] ?? tool)
    known.set(tool, look)
  }
  return look
}

/** Tools without a look of their own get the general machine. */
export const knownLook = (tool: string) => LOOKS.has(lookOfTool(tool))

const WHERE: Record<string, Where> = { fry: 'stove', fetch: 'pantry', file: 'pantry', cards: 'pantry' }
export const whereIs = (tool: string): Where => WHERE[lookOfTool(tool)] ?? 'home'
