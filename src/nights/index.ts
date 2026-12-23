import type { Night } from '../shift.ts'
import { night as one } from './01.ts'
import { night as two } from './02.ts'
import { night as three } from './03.ts'
import { night as four } from './04.ts'
import { night as five } from './05.ts'

export const NIGHTS: Record<string, Night> = { 1: one, 2: two, 3: three, 4: four, 5: five }
