/** Stars, coins and what is open. Pure functions, used by the server and the browser. */
import type { DayInfo, Report, Save, Settings, Stars } from './types.ts'

export const COINS_PER_STAR = 10
export const COINS_FOR_HAND = 5
export const SETTINGS: Settings = { sound: true, quality: 'auto', motion: 'auto', theme: 'evening', brain: 'standin' }

export const emptySave = (): Save => ({ version: 1, coins: 0, days: {}, owned: [], wearing: {}, settings: { ...SETTINGS } })

export const starsOf = (save: Save, day: number): Stars => save.days[day]?.stars ?? [false, false, false]
export const countStars = (stars: Stars) => stars.filter(Boolean).length

/** Two stars open the next day. A boss day wants two stars on every other day of its week. */
export function isOpen(save: Save, day: DayInfo, all: DayInfo[]): boolean {
  if (day.id === 1 || countStars(starsOf(save, day.id)) > 0) return true
  const needed = day.boss ? all.filter((d) => d.week === day.week && !d.boss) : all.filter((d) => d.id === day.id - 1)
  return needed.length > 0 && needed.every((d) => countStars(starsOf(save, d.id)) >= 2)
}

/** Adds a finished day. Stars are never lost, and only new ones pay. */
export function addResult(save: Save, day: number, report: Report, run?: string): { save: Save; newStars: number; coins: number } {
  const had = starsOf(save, day)
  const got = report.goals ?? [false, false, false]
  const stars = had.map((star, i) => star || got[i]!) as Stars
  const newStars = countStars(stars) - countStars(had)
  const coins = newStars * COINS_PER_STAR
  const best = countStars(got) >= countStars(had) && countStars(got) > 0 && run ? run : save.days[day]?.bestRun
  return { save: { ...save, coins: save.coins + coins, days: { ...save.days, [day]: { ...save.days[day], stars, ...(best && { bestRun: best }) } } }, newStars, coins }
}

/** The first time a mini-game goes well earns a little. Later wins are for fun. */
export function addHandWin(save: Save, day: number): { save: Save; coins: number } {
  if (save.days[day]?.handWon) return { save, coins: 0 }
  return { save: { ...save, coins: save.coins + COINS_FOR_HAND, days: { ...save.days, [day]: { ...save.days[day], stars: starsOf(save, day), handWon: true } } }, coins: COINS_FOR_HAND }
}

/** Stars from the first version of the game. They pay no coins, so nothing is counted twice. */
export function importV1(save: Save, nights: Record<string, { stars?: unknown }>): Save {
  if (save.importedV1) return save
  const days = { ...save.days }
  for (const id of [1, 2, 3, 4, 5]) {
    const old = nights[id]?.stars
    if (!Array.isArray(old)) continue
    const had = days[id]?.stars ?? [false, false, false]
    days[id] = { ...days[id], stars: had.map((star, i) => star || old[i] === true) as Stars }
  }
  return { ...save, days, importedV1: true }
}
