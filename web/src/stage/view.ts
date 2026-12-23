import { useEffect, useState, type RefObject } from 'react'

/** True when the player or the system asks for less motion. */
export function useCalm(asked: boolean) {
  const [system, setSystem] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setSystem(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  return asked || system
}

/** False while the element is scrolled away or the tab is hidden, so nothing is drawn for nobody. */
export function useShown(box: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(true)
  const [open, setOpen] = useState(() => !document.hidden)
  useEffect(() => {
    const change = () => setOpen(!document.hidden)
    document.addEventListener('visibilitychange', change)
    const watch = new IntersectionObserver(([entry]) => { if (entry) setNear(entry.isIntersecting) })
    if (box.current) watch.observe(box.current)
    return () => { document.removeEventListener('visibilitychange', change); watch.disconnect() }
  }, [box])
  return near && open
}
