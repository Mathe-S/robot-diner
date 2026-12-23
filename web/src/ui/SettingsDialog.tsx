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

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const settings = useGame((s) => s.save.settings)
  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="settings">
        <Choice label="Sound" value={settings.sound ? 'on' : 'off'} options={[{ value: 'on', name: 'On' }, { value: 'off', name: 'Off' }]} onChange={(v) => changeSettings({ sound: v === 'on' })} />
        <Choice label="Colours" value={settings.theme} options={[{ value: 'evening', name: 'Evening' }, { value: 'daylight', name: 'Daylight' }, { value: 'contrast', name: 'High contrast' }]} onChange={(theme) => changeSettings({ theme })} />
        <Choice label="3D quality" value={settings.quality} options={[{ value: 'auto', name: 'Automatic' }, { value: 'high', name: 'High' }, { value: 'low', name: 'Low' }]} onChange={(quality) => changeSettings({ quality })} />
        <Choice label="Movement" value={settings.motion} options={[{ value: 'auto', name: 'Same as my computer' }, { value: 'less', name: 'Less' }]} onChange={(motion) => changeSettings({ motion })} />
      </div>
    </Dialog>
  )
}
