import { useState, type ReactNode } from 'react'
import { useGame } from '../state.ts'
import { Link } from './Link.tsx'
import { SettingsDialog } from './SettingsDialog.tsx'

export function TopBar({ back, title, children }: { back?: { to: Parameters<typeof Link>[0]['to']; label: string }; title: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const coins = useGame((s) => s.save.coins)
  return (
    <header className="topbar">
      {back && <Link to={back.to} className="button quiet small"><span aria-hidden="true">←</span> {back.label}</Link>}
      <div className="topbar-title">{title}</div>
      <div className="topbar-end">
        {children}
        <span className="coins" title="Coins"><i aria-hidden="true" />{coins}<span className="visually-hidden"> coins</span></span>
        <button className="button quiet small" onClick={() => setOpen(true)}>Settings</button>
      </div>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </header>
  )
}
