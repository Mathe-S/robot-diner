import { cookInTruck, cookOnStove, type Dish } from '#diner/20-the-grand-opening'

// Bolt cooks.
export async function cook(order: { orderId: string }, dish: Dish) {
  await cookOnStove(order, dish)
}
