import type { MakeGame } from '../engine.ts'
import { game as day01 } from './day01.ts'
import { game as day02 } from './day02.ts'
import { game as day03 } from './day03.ts'
import { game as day04 } from './day04.ts'
import { game as day05 } from './day05.ts'

export const GAMES: Record<number, MakeGame> = { 1: day01, 2: day02, 3: day03, 4: day04, 5: day05 }
