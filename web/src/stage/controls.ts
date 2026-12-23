import { useEffect, type RefObject } from 'react'
import type { CameraRig } from './camera.ts'

const TURN = 0.0055

/**
 * Drag to turn, and pinch, scroll or keys to look closer. The wheel and one
 * finger still scroll the page, until the stage has focus or a modifier is held.
 */
export function useCameraControls(box: RefObject<HTMLElement | null>, rig: RefObject<CameraRig | null>) {
  useEffect(() => {
    const element = box.current
    if (!element) return
    const fingers = new Map<number, { x: number; y: number }>()
    const focused = () => element.contains(document.activeElement)
    const spread = () => { const [a, b] = [...fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }

    const down = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      element.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      const from = fingers.get(event.pointerId)
      if (!from) return
      const before = spread()
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (fingers.size > 1) { const after = spread(); if (before && after) rig.current?.zoom(before / after); return }
      if (event.pointerType === 'touch' && !focused()) return
      rig.current?.turn((from.x - event.clientX) * TURN, (from.y - event.clientY) * TURN * 0.7)
    }
    const up = (event: PointerEvent) => { fingers.delete(event.pointerId) }
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey && !focused()) return
      event.preventDefault()
      rig.current?.zoom(Math.exp(event.deltaY * (event.ctrlKey ? 0.008 : 0.0016)))
    }
    const key = (event: KeyboardEvent) => {
      if (event.target !== element || event.metaKey || event.ctrlKey || event.altKey) return
      const act: Record<string, () => void> = {
        ArrowLeft: () => rig.current?.turn(-0.12, 0), ArrowRight: () => rig.current?.turn(0.12, 0),
        ArrowUp: () => rig.current?.turn(0, -0.07), ArrowDown: () => rig.current?.turn(0, 0.07),
        '+': () => rig.current?.zoom(0.88), '=': () => rig.current?.zoom(0.88), '-': () => rig.current?.zoom(1.14), '0': () => rig.current?.reset(),
      }
      const run = act[event.key]
      if (run) { event.preventDefault(); run() }
    }
    const reset = () => rig.current?.reset()
    element.addEventListener('pointerdown', down); element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', up); element.addEventListener('pointercancel', up)
    element.addEventListener('wheel', wheel, { passive: false }); element.addEventListener('keydown', key); element.addEventListener('dblclick', reset)
    return () => {
      element.removeEventListener('pointerdown', down); element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', up); element.removeEventListener('pointercancel', up)
      element.removeEventListener('wheel', wheel); element.removeEventListener('keydown', key); element.removeEventListener('dblclick', reset)
    }
  }, [box, rig])
}
