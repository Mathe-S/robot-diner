import { useEffect, useRef, useState } from 'react'

const isMac = /Mac|iP(hone|ad)/.test(navigator.platform)
const MAC: Record<string, string> = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃', Enter: '↩', Up: '↑', Down: '↓', Space: 'Space' }
const OTHER: Record<string, string> = { Mod: 'Ctrl', Up: '↑', Down: '↓' }
const SPOKEN: Record<string, string> = { Mod: isMac ? 'Command' : 'Control', Alt: isMac ? 'Option' : 'Alt', Ctrl: 'Control', Up: 'Up arrow', Down: 'Down arrow' }

/** Keys that differ per platform come as [mac, other]. */
const GROUPS: { title: string; keys: [string | [string, string], string][] }[] = [
  { title: 'The diner', keys: [['Mod S', 'Save and tidy up'], ['Mod Enter', 'Open the diner'], ['Mod Shift Enter', 'Test in the kitchen']] },
  { title: 'Find your way', keys: [['F12', 'Go to where a name comes from'], [['Ctrl -', 'Alt ←'], 'Go back'], ['Shift F12', 'Show where a name is used'], ['F8', 'Next mistake'], ['Mod F', 'Find'], ['F1', 'All commands']] },
  { title: 'Change code', keys: [['Ctrl Space', 'Suggestions'], ['Mod .', 'Quick fix'], ['F2', 'Rename everywhere'], ['Mod Shift Down', 'Copy the line below'], ['Mod X', 'Cut the line'], ['Alt Up', 'Move the line up'], ['Mod D', 'Select the next one too'], ['Mod /', 'Comment']] },
  { title: 'Without a mouse', keys: [[['Ctrl Shift M', 'Ctrl M'], 'Let Tab leave the editor, or not'], [['Alt F1', 'Alt F1'], 'Help for screen readers']] },
]

function Keys({ keys }: { keys: string | [string, string] }) {
  const parts = (typeof keys === 'string' ? keys : keys[isMac ? 0 : 1]).split(' ')
  return (
    <span className="code-keys">
      <span className="visually-hidden">{parts.map((key) => SPOKEN[key] ?? key).join(' ')}</span>
      {parts.map((key) => <kbd key={key} aria-hidden="true">{(isMac ? MAC : OTHER)[key] ?? key}</kbd>)}
    </span>
  )
}

export function Help({ isOpen, onToggle }: { isOpen: boolean; onToggle(isOpen: boolean): void }) {
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  /** Where to go when it closes: wherever you came from. */
  const [origin, setOrigin] = useState<HTMLElement | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setOrigin(document.activeElement instanceof HTMLElement && !box.current?.contains(document.activeElement) ? document.activeElement : button.current)
    panel.current?.focus()
    const onPointer = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) onToggle(false) }
    addEventListener('pointerdown', onPointer)
    return () => removeEventListener('pointerdown', onPointer)
  }, [isOpen, onToggle])
  const close = () => { onToggle(false); (origin ?? button.current)?.focus() }

  return (
    <div className="code-help" ref={box} onKeyDown={(event) => { if (event.key === 'Escape' && isOpen) { event.stopPropagation(); close() } }}
      onBlur={(event) => { if (isOpen && event.relatedTarget && !box.current?.contains(event.relatedTarget)) onToggle(false) }}>
      <button ref={button} type="button" className="code-link" aria-expanded={isOpen} aria-haspopup="dialog" onClick={() => (isOpen ? close() : onToggle(true))}>Shortcuts</button>
      {isOpen && (
        <div ref={panel} className="code-help-panel" role="dialog" aria-label="Shortcuts" tabIndex={-1}>
          {GROUPS.map(({ title, keys }) => (
            <section key={title}>
              <h4>{title}</h4>
              <dl>{keys.map(([combination, text]) => <div key={text}><dt>{text}</dt><dd><Keys keys={combination} /></dd></div>)}</dl>
            </section>
          ))}
          <p>Type <b>step</b>, <b>workflow</b>, <b>tool</b> or <b>agent</b> on an empty line for a ready-made piece of code. In checks.ts there is <b>check</b> too.</p>
        </div>
      )}
    </div>
  )
}
