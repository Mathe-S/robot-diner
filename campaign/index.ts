/** Every day of the campaign, in order. Server side only: rules and variants stay out of the browser. */
import type { Day } from '../server/engine/day.ts'
import { day as day01 } from './01-lights-out/rules.ts'
import { day as day02 } from './02-sticky-pantry/rules.ts'
import { day as day03 } from './03-saturday-rush/rules.ts'
import { day as day04 } from './04-head-chef/rules.ts'
import { day as day05 } from './05-robot-brain/rules.ts'
import { day as day06 } from './06-the-regulars/rules.ts'
import { day as day07 } from './07-secret-recipes/rules.ts'
import { day as day11 } from './11-who-burnt-it/rules.ts'
import { day as day12 } from './12-tasting-panel/rules.ts'
import { day as day13 } from './13-two-chefs/rules.ts'
import { day as day14 } from './14-rewind-the-day/rules.ts'
import { day as day15 } from './15-inspection/rules.ts'
import { day as day17 } from './17-the-food-truck/rules.ts'

export const DAYS: Day[] = [day01, day02, day03, day04, day05, day06, day07, day11, day12, day13, day14, day15, day17]
