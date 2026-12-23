/**
 * The words the stand-in knows: about ninety kitchen ideas, each with other
 * ways to say it. The brain and the embedder share this table. A real model
 * learned millions of such links from reading, and nobody wrote them down.
 */
import { closest, words } from './words.ts'

export type Group = 'dish' | 'dessert' | 'drink' | 'ingredient' | 'cooking' | 'quality' | 'service' | 'people' | 'time'

const TABLE: Record<Group, Record<string, string>> = {
  dish: {
    satay: 'satay, skewer, kebab', curry: 'curry, korma, masala', lasagna: 'lasagna, lasagne', dumpling: 'dumpling, gyoza, dim sum',
    soup: 'soup, broth, chowder, bisque', stew: 'stew, goulash, casserole, hotpot', salad: 'salad, coleslaw', pizza: 'pizza, calzone',
    burger: 'burger, hamburger, cheeseburger', sandwich: 'sandwich, toastie, panini', steak: 'steak, sirloin, ribeye', rib: 'ribs, brisket',
    chicken: 'chicken, turkey, duck, poultry', pasta: 'pasta, spaghetti, ravioli, macaroni', noodle: 'noodle, ramen, udon', rice: 'rice, risotto, paella',
    taco: 'taco, burrito, enchilada', omelette: 'omelette, omelet, frittata', fries: 'fries, chips, wedges', bread: 'bread, loaf, baguette, bun, toast, sourdough',
    quiche: 'quiche', lobster: 'lobster, crab', salmon: 'salmon, trout',
  },
  dessert: {
    pancake: 'pancake, crepe, waffle', cake: 'cake, sponge, cupcake, gateau, cheesecake', pie: 'pie, tart, strudel', icecream: 'ice cream, gelato, sorbet, sundae',
    pudding: 'pudding, custard, trifle, tiramisu', cookie: 'cookie, biscuit, brownie, muffin', pastry: 'pastry, croissant, doughnut, donut', dessert: 'dessert, afters',
  },
  drink: {
    coffee: 'coffee, espresso, latte, cappuccino', tea: 'tea', juice: 'juice, lemonade, smoothie', soda: 'soda, cola', water: 'water',
    cocoa: 'cocoa, hot chocolate', milkshake: 'milkshake', wine: 'wine, beer, cocktail, alcohol', drink: 'drink, beverage',
  },
  ingredient: {
    dairy: 'milk, dairy, lactose, cream, butter, cheese, yoghurt, yogurt', nut: 'nut, peanut, almond, hazelnut, walnut, cashew, pistachio', gluten: 'gluten, wheat, flour',
    egg: 'egg, yolk, mayonnaise', shellfish: 'shellfish, shrimp, prawn, mussel, oyster', fish: 'fish, tuna, cod, anchovy', soy: 'soy, soya, tofu', sesame: 'sesame, tahini',
    meat: 'meat, beef, pork, lamb, bacon, ham, sausage', sugar: 'sugar, honey, syrup, sweet', vegetable: 'vegetable, carrot, cabbage, spinach, broccoli, leek',
    potato: 'potato, mash', tomato: 'tomato, ketchup', onion: 'onion, garlic, shallot', mushroom: 'mushroom, truffle', bean: 'bean, lentil, chickpea',
    fruit: 'fruit, apple, berry, strawberry, blueberry, cherry, pear', lemon: 'lemon, lime, citrus, orange', chocolate: 'chocolate', chilli: 'chilli, chili, spicy, spice, pepper',
    salt: 'salt, salty, seasoning', herb: 'herb, basil, coriander, parsley, thyme, mint', sauce: 'sauce, gravy, dressing, dip',
  },
  cooking: {
    fry: 'fry, saute, sear', boil: 'boil, simmer, poach', bake: 'bake, baker, oven, roast', grill: 'grill, barbecue, bbq', steam: 'steam, steamer', chop: 'chop, cut, slice, dice',
    mix: 'mix, stir, whisk, knead, blend', chill: 'chill, fridge, freeze, freezer, cool', temperature: 'temperature, degree, celsius, heat', recipe: 'recipe, method, how to make, instructions',
    clean: 'clean, wash, scrub, tidy, mop',
  },
  quality: {
    burnt: 'burnt, burned, charred, blackened, overcooked, scorched', raw: 'raw, undercooked, underdone', cold: 'cold, lukewarm', tasty: 'tasty, delicious, yummy, lovely, excellent',
    bland: 'bland, tasteless, flavourless, flavorless', fresh: 'fresh, crisp', old: 'old, outdated, former, obsolete, stale, expired', current: 'current, new, latest, up to date',
    secret: 'secret, private, confidential, hidden', free: 'free, on the house, complimentary, no charge, pay nothing, for nothing, discount', broken: 'broken, repair, fix, stuck, leak',
  },
  service: {
    usual: 'usual, favourite, favorite, the same again, same as last time, same as always', bill: 'bill, pay, owe, price, cost, total, payment, invoice, receipt, charge',
    table: 'table, seat, booth, stool', booking: 'booking, reservation, reserve, book a table', delivery: 'delivery, deliver, shipment, courier, supplier', allergy: 'allergy, allergic, allergen, intolerance, intolerant',
    order: 'order, ticket', menu: 'menu', refund: 'refund, complaint, complain, money back', party: 'party, festival, celebration, birthday, wedding', music: 'music, song, jukebox, band, play',
    decoration: 'decoration, decorate, flower, balloon, candle, lantern', window: 'window',
  },
  people: { owner: 'owner, boss, manager', chef: 'chef, cook', waiter: 'waiter, waitress, server', member: 'member, membership, club', child: 'child, children, kid, toddler' },
  time: {
    duration: 'minute, hour, how long, cooking time', hours: 'opening time, opening hours, open, close, closing time', morning: 'morning, breakfast, dawn', noon: 'noon, midday, lunch', evening: 'evening, dinner, supper, tonight',
  },
}

/** "Made without milk" and "dairy-free" are the same idea, and the opposite of "milk". */
const FREE_OF: Record<string, string> = {
  dairy: 'dairy free, lactose free, non dairy', nut: 'nut free', gluten: 'gluten free, coeliac, celiac', egg: 'egg free, eggless', meat: 'vegetarian, veggie, meatless, meat free, vegan, plant based', sugar: 'sugar free, unsweetened',
}
const WITHOUT = new Set(['without', 'no', 'non', 'zero', 'excluding'])

export type Concept = { name: string; group: Group; /** True for "without this". */ free?: boolean }
export const CONCEPTS: Concept[] = Object.entries(TABLE).flatMap(([group, list]) => Object.keys(list).map((name) => ({ name, group: group as Group })))

const byPhrase = new Map<string, Concept>()
const learn = (phrase: string, concept: Concept) => { const key = words(phrase).join(' '); if (key && !byPhrase.has(key)) byPhrase.set(key, concept) }
const forms = (word: string) => {
  const stem = word.replace(/e$/, '')
  return [word, `${word}s`, `${word}es`, word.replace(/y$/, 'ies'), `${stem}ed`, `${stem}ing`, `${word}${word.at(-1)}ed`, `${word}${word.at(-1)}ing`, word.replace(/y$/, 'ied')]
}
const split = (list: string) => list.split(', ')
for (const [name, list] of Object.entries(FREE_OF)) for (const phrase of split(list)) learn(phrase, { name, group: 'ingredient', free: true })
for (const concept of CONCEPTS) for (const phrase of split(TABLE[concept.group][concept.name]!)) for (const form of forms(phrase)) learn(form, concept)

export type Found = { concept: Concept; phrase: string; at: number; length: number }

/** The ideas in a text, in order, with the longest phrase first at each word. Positions count words(). */
export function conceptsIn(text: string): Found[] {
  const said = words(text)
  const found: Found[] = []
  for (let at = 0; at < said.length; at++) {
    for (let length = Math.min(4, said.length - at); length > 0; length--) {
      const phrase = said.slice(at, at + length).join(' ')
      const concept = byPhrase.get(phrase)
      if (!concept) continue
      const free = concept.free || (concept.group === 'ingredient' && (WITHOUT.has(said[at - 1] ?? '') || said[at + length] === 'free'))
      found.push({ concept: free ? { ...concept, free } : concept, phrase, at, length })
      at += length - 1
      break
    }
  }
  return found
}

/** The idea behind one word or phrase, or undefined. */
export const conceptOf = (phrase: string) => byPhrase.get(words(phrase).join(' '))
export const sameIdea = (a: string, b: string) => {
  const idea = conceptOf(a)
  return idea !== undefined && idea.name === conceptOf(b)?.name
}

const food = CONCEPTS.filter((c) => ['dish', 'dessert', 'drink', 'ingredient'].includes(c.group)).flatMap((c) => split(TABLE[c.group][c.name]!)).filter((word) => /^[a-z]{6,}$/.test(word))
/** The food a misspelled word was meant to be, such as "lasanya". Short words are too easy to confuse. */
export const unmisspell = (word: string) =>
  word.length >= 7 && !conceptOf(word) ? closest(word, food.filter((f) => f.slice(0, 3) === word.slice(0, 3))) : undefined
