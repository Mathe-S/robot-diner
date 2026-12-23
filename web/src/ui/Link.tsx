import type { ReactNode } from 'react'
import { go, pathOf, type Route } from '../lib/router.ts'

export function Link({ to, className, children, ...rest }: { to: Route; className?: string; children: ReactNode; 'aria-label'?: string; 'aria-current'?: 'page' }) {
  return (
    <a {...rest} href={pathOf(to)} className={className} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to) }}>{children}</a>
  )
}
