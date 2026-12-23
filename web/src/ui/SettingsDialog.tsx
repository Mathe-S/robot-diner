import { useEffect, useState } from 'react'
import type { BrainStatus } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'
import { changeSettings, useGame } from '../state.ts'
import { Dialog } from './Dialog.tsx'

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; name: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div className="segments">
        {options.map((o) => <label key={o.value}><input type="radio" name={label} checked={value === o.value} onChange={() => onChange(o.value)} /><span>{o.name}</span></label>)}
      </div>
    </fieldset>
  )
}

/** Real models cost money, so switching one on takes a second click, once per start of the game. */
function BrainChoice() {
  const brain = useGame((s) => s.save.settings.brain)
  const [status, setStatus] = useState<BrainStatus | null>(null)
  const [asking, setAsking] = useState(false)
  useEffect(() => { void api.model().then(setStatus).catch(() => {}) }, [])
  return (
    <div>
      <Choice label="Robot brains" value={asking ? 'real' : brain} options={[{ value: 'standin', name: 'Stand-in, free' }, { value: 'real', name: 'Real model' }]}
        onChange={(v) => { setAsking(v === 'real'); if (v === 'standin') void changeSettings({ brain: v }) }} />
      {asking && status && (status.available ? (
        <div className="alert">
          <p>From day 5 on, every answer will come from {status.model}, paid with your own key. A day takes a few dozen calls. The receipt shows the tokens used, and your stars stay as they are. The game goes back to the stand-in when you restart it.</p>
          <div className="row"><button className="button small main" onClick={() => { void changeSettings({ brain: 'real' }); setAsking(false) }}>Use the real model</button><button className="button small" onClick={() => setAsking(false)}>Keep the stand-in</button></div>
        </div>
      ) : <div className="alert"><p>{status.reason}</p><button className="button small" onClick={() => void api.model().then(setStatus).catch(() => {})}>Look again</button></div>)}
    </div>
  )
}

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const settings = useGame((s) => s.save.settings)
  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="settings">
        <Choice label="Sound" value={settings.sound ? 'on' : 'off'} options={[{ value: 'on', name: 'On' }, { value: 'off', name: 'Off' }]} onChange={(v) => changeSettings({ sound: v === 'on' })} />
        <Choice label="Colours" value={settings.theme} options={[{ value: 'evening', name: 'Evening' }, { value: 'daylight', name: 'Daylight' }, { value: 'contrast', name: 'High contrast' }]} onChange={(theme) => changeSettings({ theme })} />
        <BrainChoice />
        <Choice label="3D quality" value={settings.quality} options={[{ value: 'auto', name: 'Automatic' }, { value: 'high', name: 'High' }, { value: 'low', name: 'Low' }]} onChange={(quality) => changeSettings({ quality })} />
        <Choice label="Movement" value={settings.motion} options={[{ value: 'auto', name: 'Same as my computer' }, { value: 'less', name: 'Less' }]} onChange={(motion) => changeSettings({ motion })} />
      </div>
    </Dialog>
  )
}
