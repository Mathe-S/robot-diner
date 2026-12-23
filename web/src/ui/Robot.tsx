import type { RobotId } from '../../../shared/types.ts'

export const ROBOT_NAMES: Record<RobotId, string> = { bolt: 'Bolt', pip: 'Pip', mona: 'Mona' }
export const STATIONS: RobotId[] = ['bolt', 'pip', 'mona']

/** A small flat portrait, for the paper, tabs and timelines. */
export function Robot({ id, size = 40 }: { id: RobotId; size?: number }) {
  const colour = `var(--${id})`
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      {id === 'bolt' && <><path d="M20 3v6" stroke="#6a5f86" strokeWidth="2" /><circle cx="20" cy="4" r="2.600" fill="#ffc561" /><rect x="6" y="9" width="28" height="24" rx="5" fill={colour} /></>}
      {id === 'pip' && <><path d="M14 9 11 3M26 9l3-6" stroke="#6a5f86" strokeWidth="2" strokeLinecap="round" /><circle cx="20" cy="21" r="14.500" fill={colour} /></>}
      {id === 'mona' && <><path d="M12 9c0-7 16-7 16 0" fill="#fbf1df" /><rect x="3" y="9" width="34" height="23" rx="11" fill={colour} /></>}
      <rect x="10" y="15" width="20" height="11" rx="5.500" fill="#26213f" />
      <circle cx="16" cy="20.500" r="2.300" fill="#c9ffe6" /><circle cx="24" cy="20.500" r="2.300" fill="#c9ffe6" />
    </svg>
  )
}
