import { useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import { ROBOTS } from './cast/looks.ts'
import { mix } from './kit/math.ts'
import { arrange, type Label } from './labels.ts'

export type Placed = Label & { x: number; y: number }
export type OverlayHandle = { draw(labels: Placed[], width: number, height: number, dt: number): void }
type Held = { element: HTMLElement; w: number; h: number; dx: number; dy: number; fresh: boolean }

const ORDER = { bubble: 0, work: 1, name: 2 }
const contentOf = (labels: Label[]) => labels.map((l) => [l.key, l.text, l.tone, l.icon, l.progress === undefined].join('|')).join('\n')

/** Texts over the scene. React writes the words, and every frame only moves them. */
export function Overlay({ ref }: { ref: Ref<OverlayHandle> }) {
  const [labels, setLabels] = useState<Label[]>([])
  const held = useRef(new Map<string, Held>())
  const content = useRef('')

  useLayoutEffect(() => {
    for (const one of held.current.values()) { one.w = one.element.offsetWidth; one.h = one.element.offsetHeight }
  }, [labels])

  useImperativeHandle(ref, () => ({
    draw(next, width, height, dt) {
      const sorted = [...next].sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
      const now = contentOf(sorted)
      if (now !== content.current) { content.current = now; setLabels(sorted) }
      const known = sorted.flatMap((label) => { const one = held.current.get(label.key); return one ? [{ label, one }] : [] })
      const boxes = arrange(known.map(({ label, one }) => ({ x: label.x - one.w / 2, y: label.kind === 'name' ? label.y : label.y - one.h, w: one.w, h: one.h })), width, height)
      known.forEach(({ label, one }, i) => {
        const box = boxes[i]!
        const dx = box.x - label.x, dy = box.y - label.y
        // Texts glide to a new free place, but follow their owner exactly.
        const k = one.fresh ? 1 : 1 - Math.exp(-dt * 14)
        one.dx = mix(one.dx, dx, k); one.dy = mix(one.dy, dy, k); one.fresh = false
        const { style } = one.element
        style.transform = `translate(${(label.x + one.dx).toFixed(1)}px, ${(label.y + one.dy).toFixed(1)}px)`
        style.visibility = 'visible'
        style.setProperty('--tail', `${Math.max(14, Math.min(one.w - 14, -one.dx)).toFixed(1)}px`)
        if (label.progress !== undefined) style.setProperty('--progress', label.progress.toFixed(3))
      })
    },
  }), [])

  return (
    <div className="stage-overlay" aria-hidden="true">
      {labels.map((label) => (
        <div
          key={label.key}
          className={`stage-label ${label.kind} ${label.tone}`}
          style={label.robot >= 0 ? { '--robot': `var(--${ROBOTS[label.robot]})` } as CSSProperties : undefined}
          ref={(element) => {
            if (!element) { held.current.delete(label.key); return }
            const known = held.current.get(label.key)
            if (known?.element !== element) held.current.set(label.key, { element, w: element.offsetWidth, h: element.offsetHeight, dx: 0, dy: 0, fresh: true })
          }}
        >
          <span>{label.icon && <b>{label.icon} </b>}{label.text}</span>
          {label.progress !== undefined && <i />}
        </div>
      ))}
    </div>
  )
}
