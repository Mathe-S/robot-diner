import type { RobotId } from '../../../../shared/types.ts'

/** A small robot head in the robot's own colour, or a ticked note for files without a robot. */
export function FileIcon({ robot }: { robot: RobotId | null }) {
  return (
    <svg className="code-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      {robot
        ? <><path d="M8 1.2v2.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><rect x="1.800" y="3.800" width="12.400" height="10" rx="3.400" fill="currentColor" /><rect x="3.800" y="6.200" width="8.400" height="4.600" rx="2.300" className="code-icon-face" /><circle cx="6.200" cy="8.500" r="1" fill="currentColor" /><circle cx="9.800" cy="8.500" r="1" fill="currentColor" /></>
        : <><rect x="2.500" y="1.800" width="11" height="12.400" rx="2.600" fill="none" stroke="currentColor" strokeWidth="1.500" /><path d="M5.400 8.300l1.900 1.900 3.400-4" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" /></>}
    </svg>
  )
}
