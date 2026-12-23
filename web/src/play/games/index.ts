import type { MakeGame } from '../engine.ts'
import { game as day01 } from './day01.ts'

export const GAMES: Record<number, MakeGame> = { 1: day01 }
