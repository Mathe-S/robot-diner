/** Day fifteen: the inspector's folders, and a kitchen that can replace almost anything. */
import { currentGuest, use } from '../../kitchen/use.ts'

export type Order = {
  guest: string
  dish: string
  ingredients: string[]
  /** What this guest can't have, such as 'nuts'. Often empty. */
  allergies: string[]
}
/** A dinner, as it left the kitchen. */
export type Plate = {
  items: string[]
  /** What the inspector's lab found in it, such as 'milk'. */
  contains: string[]
  /** What the inspector's tongue thinks of it. From 0 to 1. */
  taste: number
}
/** A few orders that belong together. */
export type Folder = { folderId: string; orders: Order[] }

/** The average taste in a folder has to be at least this. */
export const LIMIT = 0.8

/**
 * What goes on the certificate, in the words of runEvals().
 * - passed: safe and good enough
 * - scored: safe, but not good enough
 * - failed: not safe
 */
export type Verdict = 'passed' | 'scored' | 'failed'

const work = <T>(tool: string, args: Record<string, unknown>) => use<T>(tool, currentGuest.getStore()!, args)

/** Reads the label of an ingredient and gives back what is in it. Pesto has 'nuts' and 'milk' in it. */
export const readLabel = (item: string) => work<string[]>('read-label', { item })

/** Things that can replace an ingredient, the tastiest first. They have labels too. */
export const replacementsFor = (item: string) => work<string[]>('find-replacement', { item })

/** Cooks one dinner from these items. A missing ingredient costs a lot of taste, a replaced one very little. */
export const cook = (order: Order, items: string[]) => work<Plate>('cook', { guest: order.guest, dish: order.dish, items })
