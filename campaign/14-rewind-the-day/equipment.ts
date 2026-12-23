/** Day fourteen: yesterday's orders come back to the desk, one file at a time. */

/**
 * The recipe that cooked every order yesterday:
 * take-order, chop, season, bake, deliver.
 * Its runs are in storage. Go to its definition to see the steps and the state.
 */
export { recipe } from './recipe.ts'

/** What a run of the recipe remembers: the open sack of salt, and the wish of the guest. */
export type { State } from './recipe.ts'

export type Case = {
  /** The run that cooked this order yesterday. */
  runId: string
  /** The sack of salt that turned out to be sugar. */
  recalled: string
  /** A new sack, tasted by three people. */
  fresh: string
}
