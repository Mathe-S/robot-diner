/** The equipment for day three. Every table has its own stove with three burners. */
import { use } from '../../kitchen/use.ts'

type Table = { orderId: string; dishes: string[] }

/** Fries one dish on one burner. A fourth pan at the same time blows the fuse. */
export const fryDish = (orderId: string, dish: string) => use('fry', orderId, { dish })

export const pourDrinks = (orderId: string) => use('drinks', orderId)

/** Carries everything out. The food and the drinks must be ready. */
export const bringToTable = (table: Table) => use('serve', table.orderId)
