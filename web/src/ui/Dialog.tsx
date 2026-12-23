import { useEffect, useRef, type ReactNode } from 'react'

/** The browser's own dialog: it keeps focus inside, closes with Escape and gives focus back. */
export function Dialog({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current!; if (!dialog.open) dialog.showModal(); return () => dialog.close() }, [])
  return (
    <dialog ref={ref} className={wide ? 'dialog wide' : 'dialog'} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="dialog-inside">
        <header><h2>{title}</h2><button className="button quiet small" onClick={onClose}>Close</button></header>
        {children}
      </div>
    </dialog>
  )
}
