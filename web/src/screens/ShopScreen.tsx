import { useState } from 'react'
import { ITEMS, SLOTS, type Item } from '../../../shared/shop.ts'
import { api } from '../lib/api.ts'
import { useGame } from '../state.ts'
import { sound } from '../ui/sound.ts'
import { StageView } from '../ui/Stage.tsx'
import { TopBar } from '../ui/TopBar.tsx'

const SHELVES: { for: Item['for']; name: string }[] = [{ for: 'robot', name: 'Hats for robots' }, { for: 'cat', name: 'For the chef' }, { for: 'neon', name: 'Neon' }, { for: 'jukebox', name: 'Jukebox' }]

export function ShopScreen() {
  const { coins, owned, wearing } = useGame((s) => s.save)
  const [message, setMessage] = useState('')
  const act = async (run: Promise<{ save: ReturnType<typeof useGame.getState>['save'] }>, words: string) => {
    try { useGame.setState({ save: (await run).save }); setMessage(words) } catch (error) { setMessage(error instanceof Error ? error.message : String(error)) }
  }
  return (
    <div className="shop">
      <TopBar back={{ to: { screen: 'map' }, label: 'Town' }} title="Shop" />
      <main>
        <div className="shop-stage"><StageView place="kitchen" feed={null} /></div>
        <p className="shop-note" role="status">{message || 'Looks only. Nothing here makes a day easier.'}</p>
        {SHELVES.map((shelf) => (
          <section key={shelf.for}>
            <h2>{shelf.name}</h2>
            <ul className="shelf">
              {ITEMS.filter((item) => item.for === shelf.for).map((item) => {
                const mine = owned.includes(item.id), short = item.price - coins
                return (
                  <li key={item.id} className="panel">
                    <h3>{item.colour && <i style={{ background: item.colour }} aria-hidden="true" />}{item.name}</h3>
                    <p className="soft">{item.text}</p>
                    {mine ? (
                      <div className="row">{SLOTS.filter((s) => s.for === item.for).map((s) => {
                        const on = wearing[s.slot] === item.id
                        return <button key={s.slot} className="button small" aria-pressed={on} onClick={() => void act(api.wear(s.slot, on ? null : item.id), on ? `${item.name} is back in the box.` : `${s.name}: ${item.name.toLowerCase()}.`)}>{item.for === 'robot' ? s.name : on ? 'In use' : 'Use it'}</button>
                      })}</div>
                    ) : <button className="button small main" aria-disabled={short > 0 || undefined} onClick={() => (short > 0 ? setMessage(`You need ${short} more coins for that.`) : (sound.play('coin'), void act(api.buy(item.id), `${item.name} is yours.`)))}>{item.price} coins</button>}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
