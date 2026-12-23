import { create } from 'zustand'
import { emptySave } from '../../shared/progress.ts'
import type { Save, Settings, Spot } from '../../shared/types.ts'
import { api } from './lib/api.ts'

type State = {
  save: Save
  loaded: boolean
  offline: string | null
  /** A place in the code to show when the workshop opens, for example from the receipt. */
  pending: { day: number; spot: Spot } | null
}
export const useGame = create<State>(() => ({ save: emptySave(), loaded: false, offline: null, pending: null }))

export async function loadGame() {
  try {
    let { save } = await api.state()
    if (!save.importedV1) {
      const old = JSON.parse(localStorage.getItem('robot-diner') ?? 'null') as { nights?: unknown } | null
      if (old?.nights) save = (await api.importV1(old.nights)).save
    }
    useGame.setState({ save, loaded: true, offline: null })
  } catch (error) {
    useGame.setState({ loaded: true, offline: error instanceof Error ? error.message : String(error) })
  }
}
export async function changeSettings(settings: Partial<Settings>) {
  const { save } = useGame.getState()
  useGame.setState({ save: { ...save, settings: { ...save.settings, ...settings } } })
  await api.settings(settings).catch(() => {})
}
