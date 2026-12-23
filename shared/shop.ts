/** Things to buy with coins. Looks only: nothing here changes lessons, hints or scores. */
import type { Save } from './types.ts'

export type Slot = 'bolt' | 'pip' | 'mona' | 'cat' | 'neon' | 'jukebox'
export type Item = { id: string; for: 'robot' | 'cat' | 'neon' | 'jukebox'; name: string; text: string; price: number; colour?: string }

export const ITEMS: Item[] = [
  { id: 'paper-hat', for: 'robot', name: 'Paper hat', text: 'Regulation headwear since 1954.', price: 15 },
  { id: 'propeller', for: 'robot', name: 'Propeller cap', text: 'Spins faster when there is work.', price: 25 },
  { id: 'party-hat', for: 'robot', name: 'Party hat', text: 'For robots who passed all their checks.', price: 25 },
  { id: 'flowers', for: 'robot', name: 'Flower crown', text: 'Picked behind the diner, mostly weeds.', price: 35 },
  { id: 'headphones', for: 'robot', name: 'Headphones', text: 'It still hears you. It chooses not to.', price: 40 },
  { id: 'top-hat', for: 'robot', name: 'Top hat', text: 'Adds ten percent dignity.', price: 60 },
  { id: 'bow-tie', for: 'cat', name: 'Bow tie', text: 'The chef will allow it on Fridays.', price: 20 },
  { id: 'scarf', for: 'cat', name: 'Red scarf', text: 'Knitted by a guest who paid in wool.', price: 30 },
  { id: 'crown', for: 'cat', name: 'Tiny crown', text: 'The chef says it was always there.', price: 80 },
  { id: 'neon-mint', for: 'neon', name: 'Mint sign', text: 'Cool and a bit mysterious.', price: 20, colour: '#7fe0c3' },
  { id: 'neon-gold', for: 'neon', name: 'Gold sign', text: 'Visible from the next town.', price: 20, colour: '#ffc561' },
  { id: 'neon-blue', for: 'neon', name: 'Blue sign', text: 'For rainy nights.', price: 20, colour: '#6fb7ff' },
  { id: 'song-rain', for: 'jukebox', name: 'Rain on chrome', text: 'Slow piano, three notes too few.', price: 30 },
  { id: 'song-rush', for: 'jukebox', name: 'Lunch rush', text: 'Walking bass for busy hands.', price: 30 },
  { id: 'song-stars', for: 'jukebox', name: 'Closing time', text: 'Something soft for sweeping up.', price: 30 },
]
export const SLOTS: { slot: Slot; name: string; for: Item['for'] }[] = [
  { slot: 'bolt', name: 'Bolt', for: 'robot' }, { slot: 'pip', name: 'Pip', for: 'robot' }, { slot: 'mona', name: 'Mona', for: 'robot' },
  { slot: 'cat', name: 'The chef', for: 'cat' }, { slot: 'neon', name: 'Neon sign', for: 'neon' }, { slot: 'jukebox', name: 'Jukebox', for: 'jukebox' },
]
export const itemOf = (id: unknown) => ITEMS.find((item) => item.id === id)

/** Returns null when the item doesn't exist, is owned already or costs too much. */
export function buy(save: Save, id: unknown): Save | null {
  const item = itemOf(id)
  if (!item || save.owned.includes(item.id) || save.coins < item.price) return null
  return { ...save, coins: save.coins - item.price, owned: [...save.owned, item.id] }
}
/** Puts an owned item in its place. Null takes it off. */
export function wear(save: Save, slot: unknown, id: unknown): Save | null {
  const place = SLOTS.find((s) => s.slot === slot)
  if (!place) return null
  const { [place.slot]: _, ...rest } = save.wearing
  if (id === null) return { ...save, wearing: rest }
  const item = itemOf(id)
  if (!item || item.for !== place.for || !save.owned.includes(item.id)) return null
  return { ...save, wearing: { ...rest, [place.slot]: item.id } }
}
