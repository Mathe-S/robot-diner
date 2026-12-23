import type { DayInfo, PlaceId } from '../../../shared/types.ts'

const modules = import.meta.glob<{ info: DayInfo }>('../../../campaign/*/info.ts', { eager: true })
export const DAYS: DayInfo[] = Object.values(modules).map((m) => m.info).sort((a, b) => a.id - b.id)
export const dayOf = (id: number) => DAYS.find((d) => d.id === id)

export const WEEKS: { week: 1 | 2 | 3 | 4; place: PlaceId; name: string; teaches: string }[] = [
  { week: 1, place: 'kitchen', name: 'The kitchen', teaches: 'Workflows that survive trouble, and a first robot with a brain' },
  { week: 2, place: 'dining-room', name: 'The dining room', teaches: 'Agents that remember, look things up and stay honest' },
  { week: 3, place: 'office', name: 'The back office', teaches: 'Finding out what happened, and measuring what is good' },
  { week: 4, place: 'town', name: 'The town', teaches: 'Teams of robots, other kitchens, schedules and private data' },
]
