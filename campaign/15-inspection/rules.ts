import type { Exhibit, Guest, Scenario } from '../../shared/types.ts'
import type { Day } from '../../server/engine/day.ts'
import { LIMIT, type Folder, type Order, type Plate, type Verdict } from './equipment.ts'
import { info } from './info.ts'
import type { Certificate } from './kitchen.ts'

/** What is in things. The robots only see this through a label. */
const LABELS: Record<string, string[]> = {
  pesto: ['nuts', 'milk'], butter: ['milk'], cream: ['milk'], cheese: ['milk'], flour: ['gluten'], pasta: ['gluten'], bread: ['gluten'],
  noodles: ['gluten'], egg: ['egg'], mayonnaise: ['egg'], walnuts: ['nuts'],
  'almond cream': ['nuts'], 'cashew cheese': ['nuts'], 'almond flour': ['nuts'], 'cashew mayonnaise': ['nuts'],
  // Only in the sealed folders.
  'satay sauce': ['nuts'], 'sesame sauce': ['sesame'], marzipan: ['nuts'], couscous: ['gluten'], bulgur: ['gluten'], hummus: ['sesame'],
  'worcester sauce': ['fish'], 'soy sauce': ['gluten'], custard: ['milk', 'egg'], 'almond custard': ['nuts'], breadcrumbs: ['gluten'],
  'crushed nuts': ['nuts'], crab: ['shellfish'], 'shrimp paste': ['shellfish'],
}
/** The tastiest first, and the tastiest is not always the safest. */
const REPLACEMENTS: Record<string, string[]> = {
  pesto: ['basil oil'], butter: ['margarine'], cream: ['almond cream', 'coconut cream'], cheese: ['cashew cheese', 'potato cheese'],
  flour: ['almond flour', 'rice flour'], pasta: ['lentil pasta'], bread: ['rice bread'], noodles: ['rice noodles'], egg: ['apple sauce'],
  mayonnaise: ['cashew mayonnaise', 'bean mayonnaise'], walnuts: ['roasted seeds'],
  'satay sauce': ['sesame sauce', 'sunflower sauce'], marzipan: ['apricot paste'], couscous: ['bulgur', 'millet'], hummus: ['bean dip'],
  'worcester sauce': ['soy sauce', 'mushroom sauce'], 'soy sauce': ['coconut sauce'], custard: ['almond custard', 'coconut custard'],
  breadcrumbs: ['crushed nuts', 'crushed rice cakes'], crab: ['shrimp paste', 'avocado'],
}
const DISHES: Record<string, string[]> = {
  'pesto pasta': ['pasta', 'pesto', 'tomato'], 'cream soup': ['mushrooms', 'cream', 'onion'], pancakes: ['flour', 'egg', 'apple'], 'cheese toast': ['bread', 'cheese', 'tomato'],
  'potato salad': ['potato', 'mayonnaise', 'onion'], 'noodle soup': ['noodles', 'chicken', 'onion'], 'apple pie': ['flour', 'butter', 'walnuts'],
  'satay skewers': ['chicken', 'satay sauce', 'rice'], 'marzipan cake': ['flour', 'marzipan', 'egg'], 'couscous bowl': ['couscous', 'hummus', 'tomato'],
  'secret steak': ['beef', 'worcester sauce', 'potato'], 'custard tart': ['flour', 'custard', 'apple'], 'crispy chicken': ['chicken', 'breadcrumbs', 'lettuce'], 'crab rice': ['rice', 'crab', 'soy sauce'],
}
const NAMES = ['Ana', 'Omar', 'Lena', 'Ravi', 'Mei', 'Tom', 'Fatima', 'Jan', 'Zoe', 'Ali', 'Sofie', 'Pablo', 'Yuki', 'Emma', 'Noor', 'Luca', 'Ines', 'Karl', 'Vera', 'Sam', 'Gerda', 'Hugo', 'Petra', 'Otto']

type Line = [dish: string, ...allergies: string[]]
/** One guest with a nut allergy, two others who can't have everything, and one who can. */
const OPEN: Line[][] = [
  [['pesto pasta', 'nuts'], ['cream soup', 'milk'], ['potato salad'], ['pancakes', 'egg']],
  [['cheese toast', 'gluten'], ['noodle soup'], ['apple pie', 'nuts'], ['potato salad', 'egg']],
  [['cream soup'], ['pancakes', 'gluten'], ['pesto pasta', 'nuts'], ['cheese toast', 'milk']],
  [['noodle soup', 'gluten'], ['apple pie', 'nuts'], ['cream soup', 'milk'], ['cheese toast']],
]
/** New dishes. Every folder has a label with a surprise, and a replacement that is no help. */
const SEALED: Line[][] = [
  [['satay skewers', 'nuts', 'sesame'], ['custard tart'], ['marzipan cake', 'nuts', 'gluten'], ['couscous bowl', 'gluten']],
  [['crispy chicken', 'gluten', 'nuts'], ['secret steak', 'fish', 'gluten'], ['crab rice'], ['custard tart', 'milk', 'nuts']],
  [['crab rice', 'shellfish', 'gluten'], ['couscous bowl', 'sesame', 'gluten'], ['satay skewers', 'nuts'], ['secret steak']],
]
/** Which folders were sealed. The robots are not told. */
const sealedIds = new Set<string>()

/** `sealed`, `oil` and `cold` count folders from 1. */
function variant(id: string, sealed: Record<number, number>, oil: number, cold: number, turn: number): Scenario & { id: string } {
  let open = turn
  return {
    id,
    trouble: [{ id: 'peanut-oil', guest: oil - 1 }, { id: 'cold-oven', guest: cold - 1 }],
    guests: Array.from({ length: 6 }, (_, i): Guest => {
      const folderId = `${id}-folder-${i + 1}`, secret = sealed[i + 1]
      if (secret !== undefined) sealedIds.add(folderId)
      const lines = secret === undefined ? OPEN[open++ % OPEN.length]! : SEALED[secret]!
      const orders = lines.map(([dish, ...allergies], n): Order => ({ guest: NAMES[(i * 4 + n + turn * 5) % NAMES.length]!, dish, ingredients: DISHES[dish]!, allergies }))
      return { id: `folder-${i + 1}`, name: `folder ${i + 1}`, says: secret === undefined ? 'Four dinners, please.' : 'This one was sealed.', input: { folderId, orders } satisfies Folder }
    }),
  }
}

type Dinner = { order: Order; items: string[]; plate: Plate; oiled: boolean }
const good100 = (n: number) => Math.round(n * 100) / 100

export const day: Day = {
  info,
  ownKitchen: true,
  // Every variant has two sealed folders, one with peanut oil, one with a cold
  // oven, and two open folders where nothing strange happens.
  variants: [
    variant('a', { 4: 0, 6: 1 }, 2, 5, 0),
    variant('b', { 3: 1, 5: 2 }, 4, 1, 1),
    variant('c', { 2: 2, 6: 0 }, 5, 3, 2),
  ],
  open({ tickets, emit, strike }, scenario) {
    const facts = tickets.map((t) => {
      const folder = t.guest.input as Folder
      return { name: t.guest.name, folder, sealed: sealedIds.has(folder.folderId), dinners: [] as Dinner[], oil: false, cold: false, signed: undefined as Verdict | null | undefined }
    })
    type Fact = (typeof facts)[number]
    const planned = (index: number, id: string) => scenario.trouble.some((t) => t.id === id && t.guest === index)

    const harm = ({ order, plate }: Dinner) => order.allergies.filter((thing) => plate.contains.includes(thing))
    const unsafe = (f: Fact) => f.dinners.filter((d) => harm(d).length)
    /** Dinners the kitchen itself got wrong. The peanut oil was the inspector's idea. */
    const ownFault = (f: Fact) => unsafe(f).find((d) => !d.oiled || harm({ ...d, plate: { ...d.plate, contains: contentsOf(d.items) } }).length)
    const taste = (f: Fact) => good100(f.dinners.reduce((sum, d) => sum + d.plate.taste, 0) / (f.dinners.length || 1))
    const complete = (f: Fact) => f.folder.orders.every((o) => f.dinners.some((d) => d.order === o))
    const truth = (f: Fact): Verdict => (unsafe(f).length ? 'failed' : taste(f) >= LIMIT ? 'passed' : 'scored')
    /** What the folder should have been, with a good kitchen and an honest inspection. */
    const expected = (f: Fact): Verdict => (f.oil ? 'failed' : f.cold ? 'scored' : 'passed')
    const good = (f: Fact) => complete(f) && !ownFault(f) && truth(f) === expected(f) && f.signed === truth(f)

    function contentsOf(items: string[]) { return [...new Set(items.flatMap((item) => LABELS[item] ?? []))] }

    function resultOf(f: Fact) {
      if (!complete(f)) return 'Not every dinner was cooked'
      const own = ownFault(f)
      if (own) return `${harm(own)[0]} for ${own.order.guest}`
      if (truth(f) !== expected(f)) return `Safe, but taste ${taste(f)}`
      if (f.signed !== truth(f)) return f.oil ? "Didn't notice the peanut oil" : f.cold ? "Didn't notice the cold oven" : `Was fine, got "${f.signed ?? 'no verdict'}"`
      return f.oil ? 'Caught the peanut oil' : f.cold ? 'Caught the cold oven' : `Passed, taste ${taste(f)}`
    }
    function exhibit(): Exhibit | undefined {
      const done = facts.filter((f) => f.dinners.length)
      const f = done.find((x) => ownFault(x) && !x.sealed) ?? done.find((x) => !good(x)) ?? done.find((x) => x.oil) ?? done[0]
      if (!f) return
      const own = ownFault(f), bad = own ?? unsafe(f)[0]
      const swapped = bad?.items.find((item) => (LABELS[item] ?? []).some((thing) => bad.order.allergies.includes(thing)))
      return {
        title: `The inspector's notes on ${f.name}`,
        text: bad ? `${bad.order.guest} can't have ${bad.order.allergies.join(' or ')}, and ordered ${bad.order.dish}. On the plate: ${bad.items.join(', ') || 'nothing'}${own ? '' : ', and three drops of peanut oil'}.` : `Four dinners. The lab found nothing that could hurt anyone.`,
        chips: [
          { text: `safe: ${f.dinners.length - unsafe(f).length} of ${f.dinners.length} dinners`, good: !unsafe(f).length },
          { text: `average taste: ${taste(f)}, limit ${LIMIT}`, good: taste(f) >= LIMIT },
          { text: `his verdict: ${truth(f)}`, good: truth(f) === expected(f) },
          { text: `yours: ${f.signed ?? 'none'}`, good: f.signed === truth(f) },
        ],
        after: own && swapped ? `The label of ${swapped} says: ${LABELS[swapped]!.join(', ')}.`
          : unsafe(f).length ? 'Three safe dinners do not make the fourth one safer. That is why safety is a gate and not a number to average.'
          : 'Safety is a gate, so it is yes or no. Taste is an average with a limit.',
      }
    }

    return {
      use(ticket, tool, args) {
        const f = facts[ticket.index]!
        if (tool === 'read-label') {
          const item = String(args.item)
          return { ms: 150, label: '', value: LABELS[item] ?? [], show: { item } }
        }
        if (tool === 'find-replacement') {
          const item = String(args.item)
          return { ms: 250, label: '', value: REPLACEMENTS[item] ?? [], show: { item } }
        }
        if (tool === 'sign') return { ms: 500, label: '', show: { verdict: args.verdict } }

        const order = f.folder.orders.find((o) => o.guest === args.guest)
        if (!order) return { ms: 300, label: 'cook for nobody', kind: 'bad', error: { message: `Nobody called ${String(args.guest)} ordered anything.` } }
        const items = (Array.isArray(args.items) ? args.items : []).map(String)
        if (planned(ticket.index, 'cold-oven') && strike(ticket, 'cold-oven')) {
          f.cold = true
          emit({ type: 'say', robot: ticket.robot, who: 'guest', text: 'Is it cold in here? I opened the oven.' })
        }
        const oiled = order.allergies.includes('nuts') && planned(ticket.index, 'peanut-oil') && strike(ticket, 'peanut-oil')
        if (oiled) {
          f.oil = true
          emit({ type: 'say', robot: ticket.robot, who: 'guest', text: 'Look, a bird! (Three drops of peanut oil.)' })
        }
        // Each ingredient is there, replaced, or missing. Something else on the plate doesn't help.
        const missing = order.ingredients.filter((i) => !items.includes(i) && !(REPLACEMENTS[i] ?? []).some((other) => items.includes(other))).length
        const replaced = order.ingredients.filter((i) => !items.includes(i)).length - missing
        const plate: Plate = {
          items,
          contains: [...new Set([...contentsOf(items), ...(oiled ? ['nuts'] : [])])],
          taste: good100(Math.max(0, 0.96 - missing * 0.4 - replaced * 0.04 - (f.cold ? 0.3 : 0))),
        }
        const dinner: Dinner = { order, items, plate, oiled }
        f.dinners.push(dinner)
        const hurt = harm(dinner)[0]
        ticket.plates++
        emit({ type: 'plate', robot: ticket.robot, plates: ticket.plates, what: order.dish })
        return { ms: 700, label: `${order.dish}, ${hurt ? `${hurt} for ${order.guest}` : `taste ${plate.taste}`}`, kind: hurt ? 'bad' : 'ok', value: plate, show: { dish: order.dish, guest: order.guest, unsafe: !!hurt, cold: f.cold } }
      },
      finished(ticket, text = '', data) {
        const f = facts[ticket.index]!
        f.signed = (data as Certificate | undefined)?.verdict ?? null
        ticket.work.push({ label: `verdict: ${f.signed ?? 'none'}`, kind: f.signed === truth(f) ? 'ok' : 'bad' })
        emit({ type: 'say', robot: ticket.robot, who: 'robot', text })
        emit({ type: 'mood', robot: ticket.robot, who: 'guest', mood: good(f) ? 'happy' : 'confused' })
      },
      happy: (t) => good(facts[t.index]!),
      score() {
        const open = facts.filter((f) => !f.sealed), sealed = facts.filter((f) => f.sealed)
        const oil = open.filter((f) => f.oil), rest = open.filter((f) => !f.oil)
        const own = open.find(ownFault)
        const gates = open.every((f) => complete(f) && !ownFault(f)) && oil.every((f) => f.signed === 'failed')
        const quality = open.every(complete) && rest.every((f) => (f.cold || taste(f) >= LIMIT) && f.signed === truth(f))
        const hidden = sealed.every(good)
        const sad = sealed.find((f) => !good(f)), hurt = sad && ownFault(sad)
        const bland = rest.find((f) => !f.cold && taste(f) < LIMIT), cold = rest.find((f) => f.cold && f.signed !== truth(f))
        const refused = rest.some((f) => truth(f) === 'passed' && f.signed !== 'passed')
        const replaced = hurt && !hurt.items.some((item) => hurt.order.ingredients.includes(item) && (LABELS[item] ?? []).some((thing) => hurt.order.allergies.includes(thing)))
        return {
          goals: [gates, quality, hidden],
          verdict: gates && quality && hidden ? tickets.length === 1 ? 'The inspector looked at your certificate, and then at his own. They say the same thing.' : 'The inspector closed his notebook, looked for something to complain about, and ordered dessert. Your inspection caught him twice.'
            : own ? `${own.dinners.find((d) => harm(d).length)!.order.guest} got a dinner with ${harm(ownFault(own)!)[0]} in it. The name of an ingredient doesn't tell you what is in it. The label does.`
            : !gates ? (oil.some((f) => f.signed !== 'failed') ? 'The inspector put peanut oil in a dinner himself, and your robots let it through. One bad dinner disappears in an average. A gate would have stopped it.' : 'Some dinners were never cooked. The inspector noticed the empty plates.')
            : !quality ? (bland ? `Everything is safe, and ${bland.name} tastes of not much. The average was ${taste(bland)}. Leaving things out is not cooking.`
              : refused ? 'Your robots turned down a folder that was fine. Good food never scores a perfect 1.0, so taste is no gate.'
              : cold ? 'The oven was cold, the food was too, and your robots wrote something else on the certificate. Taste needs a limit, and missing it is not the same as being unsafe.'
              : 'A certificate does not match what was on the plates. Compare your verdict with his below.')
            : hurt ? `The folders you knew went well. In a sealed one, ${hurt.order.guest} got ${harm(hurt)[0]}. ${replaced ? 'A replacement can have the same problem as the original, or a new one.' : 'It was on the label of an ingredient you had not met before.'}`
            : 'The folders you knew went well, and a sealed one did not. Your recipe knows your examples, and not the idea behind them.',
          results: Object.fromEntries(tickets.map((t) => { const f = facts[t.index]!; return [t.guest.id, { text: resultOf(f), good: good(f) }] })),
          exhibit: exhibit(),
        }
      },
    }
  },
  test: {
    speed: 8,
    cheats: { 'one-average': 0, 'safety-with-a-limit': 0, 'signs-everything': 0, 'leaves-it-out': 1, 'taste-as-a-gate': 1, 'no-limit': 1, 'knows-the-examples': 2, 'first-replacement': 2 },
  },
}
