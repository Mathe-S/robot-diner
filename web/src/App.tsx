import { lazy, Suspense, useEffect } from 'react'
import { isOpen } from '../../shared/progress.ts'
import { DAYS, dayOf } from './lib/campaign.ts'
import { connect } from './lib/live.ts'
import { pathOf, useRoute, type Route } from './lib/router.ts'
import { GAMES } from './play/games/index.ts'
import { BookScreen } from './screens/BookScreen.tsx'
import { HandScreen } from './screens/HandScreen.tsx'
import { LiveScreen } from './screens/LiveScreen.tsx'
import { MapScreen } from './screens/MapScreen.tsx'
import { PaperScreen } from './screens/PaperScreen.tsx'
import { ReceiptScreen } from './screens/ReceiptScreen.tsx'
import { ReplayScreen } from './screens/ReplayScreen.tsx'
import { ShopScreen } from './screens/ShopScreen.tsx'
import { loadGame, useGame } from './state.ts'
import { Link } from './ui/Link.tsx'
import { useSoundSettings } from './ui/sound.ts'

const Workshop = lazy(async () => ({ default: (await import('./screens/WorkshopScreen.tsx')).WorkshopScreen }))

function Screen() {
  const route = useRoute()
  const { save, loaded, offline } = useGame()
  if (!loaded) return <p className="center soft">Turning on the lights</p>
  if (offline) return <main className="center"><h1>The diner is dark</h1><p>{offline}</p><button className="button main" onClick={() => void loadGame()}>Try again</button></main>
  if (route.screen === 'book') return <BookScreen />
  if (route.screen === 'shop') return <ShopScreen />
  if (!('day' in route)) return <MapScreen />
  const day = dayOf(route.day)
  if (!day || !isOpen(save, day, DAYS)) return <main className="center"><h1>This door is still locked</h1><p>{day ? 'Win two stars on the day before to open it.' : 'There is no such day.'}</p><Link to={{ screen: 'map' }} className="button main">Back to town</Link></main>
  if (route.screen === 'hand' && day.hand && GAMES[day.id]) return <HandScreen key={day.id} day={day} />
  if (route.screen === 'workshop') return <Suspense fallback={<p className="center soft">Clearing the workbench</p>}><Workshop key={day.id} day={day} /></Suspense>
  if (route.screen === 'live') return <LiveScreen day={day} />
  if (route.screen === 'receipt') return <ReceiptScreen day={day} run={route.run} />
  if (route.screen === 'replay') return <ReplayScreen day={day} run={route.run} />
  return <PaperScreen day={day} />
}

const NAMES: Record<Route['screen'], string> = { map: 'Town', book: 'Recipe book', shop: 'Shop', paper: 'Morning paper', hand: 'By hand', workshop: 'Workshop', live: 'Open', receipt: 'Receipt', replay: 'Replay' }
let firstPage = true
/** A link here changes the page without loading one, so the title and the focus have to be moved along. */
function usePageChange() {
  const route = useRoute(), path = pathOf(route)
  const name = 'day' in route ? `Day ${route.day}, ${NAMES[route.screen].toLowerCase()}` : NAMES[route.screen]
  useEffect(() => {
    document.title = `${name} | Robot Diner`
    if (firstPage) { firstPage = false; return }
    const root = document.getElementById('root')!
    if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return
    root.tabIndex = -1
    root.setAttribute('role', 'group')
    root.setAttribute('aria-label', name)
    root.focus({ preventScroll: true })
  }, [path, name])
}

export function App() {
  const { theme, motion } = useGame((s) => s.save.settings)
  useSoundSettings()
  usePageChange()
  useEffect(() => { void loadGame(); connect() }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.motion = motion
  }, [theme, motion])
  return <Screen />
}
