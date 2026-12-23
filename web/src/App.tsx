import { lazy, Suspense, useEffect } from 'react'
import { isOpen } from '../../shared/progress.ts'
import { DAYS, dayOf } from './lib/campaign.ts'
import { connect } from './lib/live.ts'
import { useRoute } from './lib/router.ts'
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

export function App() {
  const { theme, motion } = useGame((s) => s.save.settings)
  useSoundSettings()
  useEffect(() => { void loadGame(); connect() }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.motion = motion
  }, [theme, motion])
  return <Screen />
}
