import { availableParallelism, loadavg } from 'node:os'

/** Programs are waiting for a turn, so real work takes longer, and that isn't the player's fault. Windows doesn't tell, and counts as calm. */
export const busy = () => loadavg()[0]! > availableParallelism()
