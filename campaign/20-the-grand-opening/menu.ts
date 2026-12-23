/** What everything costs, in coins. */
export const MENU = { curry: 12, satay: 9, noodles: 10, dumplings: 8, burger: 11, soup: 6 } as const
export type Dish = keyof typeof MENU
export const DISHES = Object.keys(MENU) as [Dish, ...Dish[]]
