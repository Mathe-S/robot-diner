/** "one curry", but "some pancakes". */
export const one = (dish: string) => (dish.endsWith('s') ? `some ${dish}` : `one ${dish}`)
/** The same at the start of a sentence. */
export const One = (dish: string) => (dish.endsWith('s') ? `Some ${dish}` : `One ${dish}`)
