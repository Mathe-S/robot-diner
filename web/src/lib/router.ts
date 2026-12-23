import { useSyncExternalStore } from 'react'

export type Route =
  | { screen: 'map' | 'book' | 'shop' }
  | { screen: 'paper' | 'hand' | 'workshop' | 'live'; day: number }
  | { screen: 'receipt' | 'replay'; day: number; run: string }

const listeners = new Set<() => void>()
addEventListener('popstate', () => listeners.forEach((run) => run()))

export function parse(path: string): Route {
  const [first, id, screen, run] = path.split('/').filter(Boolean)
  const day = Number(id)
  if (first === 'book' || first === 'shop') return { screen: first }
  if (first !== 'day' || !Number.isInteger(day) || day < 1) return { screen: 'map' }
  if ((screen === 'receipt' || screen === 'replay') && run) return { screen, day, run }
  if (screen === 'hand' || screen === 'workshop' || screen === 'live') return { screen, day }
  return { screen: 'paper', day }
}
export function pathOf(route: Route): string {
  if (route.screen === 'book' || route.screen === 'shop') return `/${route.screen}`
  if (!('day' in route)) return '/'
  if (route.screen === 'paper') return `/day/${route.day}`
  if ('run' in route) return `/day/${route.day}/${route.screen}/${route.run}`
  return `/day/${route.day}/${route.screen}`
}
export function go(route: Route, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', pathOf(route))
  scrollTo(0, 0)
  listeners.forEach((run) => run())
}
export function useRoute(): Route {
  const path = useSyncExternalStore((run) => { listeners.add(run); return () => listeners.delete(run) }, () => location.pathname)
  return parse(path)
}
