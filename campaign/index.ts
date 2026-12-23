/** Every day of the campaign, in order. Server side only: rules and variants stay out of the browser. */
import type { Day } from '../server/engine/day.ts'
import { day as day01 } from './01-lights-out/rules.ts'
import { day as day02 } from './02-sticky-pantry/rules.ts'
import { day as day03 } from './03-saturday-rush/rules.ts'
import { day as day04 } from './04-head-chef/rules.ts'
import { day as day05 } from './05-robot-brain/rules.ts'

export const DAYS: Day[] = [day01, day02, day03, day04, day05]
