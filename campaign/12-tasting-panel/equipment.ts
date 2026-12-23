/** Day twelve has no pans. It has a table, a tablecloth and the chef's card. */

/** What the guest asked for. This is run.input. */
export type Order = {
  orderId: string
  dish: string
  /** Everything that belongs in the dish. Extra things are fine. */
  wants: string[]
  /** What this guest can't have. */
  without: string[]
  hot: boolean
}

/** What came out of the kitchen. This is run.output. */
export type Served = {
  /** What is on the plate. Null when no plate ever came. */
  plate: string[] | null
  /** In degrees Celsius. */
  temperature: number
  /** A few words from the cook, about the cook's own work. */
  note: string
}

/**
 * The chef's card. A dish starts at 1.
 * - Each thing that is missing costs CARD.missing.
 * - Hot food below CARD.hotFrom, or cold food above CARD.coldUpTo, costs CARD.temperature.
 * - Anything the guest can't have makes it 0. The chef doesn't discuss this.
 * - No score goes below 0.
 */
export const CARD = { missing: 0.2, temperature: 0.3, hotFrom: 60, coldUpTo: 10 }
