/** Every day of the campaign, in order. Server side only: rules and variants stay out of the browser. */
import type { Day } from '../server/engine/day.ts'
import { day as day01 } from './01-lights-out/rules.ts'

export const DAYS: Day[] = [day01]
