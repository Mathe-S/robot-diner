import type { RobotId } from '../../../../shared/types.ts'

export type RobotLook = { light: string; mid: string; dark: string; apron: string; eye: string }
export const ROBOTS: readonly RobotId[] = ['bolt', 'pip', 'mona']
export const ROBOT_NAMES = ['Bolt', 'Pip', 'Mona'] as const
export const ROBOT_LOOKS: Record<RobotId, RobotLook> = {
  bolt: { light: '#ffb08c', mid: '#e8795a', dark: '#b4523f', apron: '#fff3dc', eye: '#fff1a8' },
  pip: { light: '#9fe3e6', mid: '#52b3c4', dark: '#2f7f95', apron: '#fff3dc', eye: '#c9ffe6' },
  mona: { light: '#ffe49a', mid: '#e9bb4f', dark: '#b5852f', apron: '#fff3dc', eye: '#ffd3ec' },
}

export type Hair = 'bun' | 'cap' | 'long' | 'short' | 'curls' | 'bald' | 'beanie' | 'bob' | 'scarf' | 'tail' | 'sunhat' | 'quiff'
export type GuestLook = { coat: string; legs: string; shoes: string; skin: string; hair: string; style: Hair; accent: string; extra?: 'glasses' | 'beard' | 'moustache' }

const SKIN = ['#f3c6a5', '#e3a67e', '#c98a5e', '#a56a43', '#7d4b30', '#f0b592']
const look = (style: Hair, coat: string, hair: string, skin: number, accent: string, legs = '#3a3560', extra?: GuestLook['extra']): GuestLook => ({ style, coat, hair, skin: SKIN[skin]!, accent, legs, shoes: '#2a2446', extra })

export const GUEST_LOOKS: readonly GuestLook[] = [
  look('cap', '#41719c', '#5a3528', 0, '#e8795a'),
  look('bun', '#a0476a', '#4a2a22', 3, '#ffe49a', '#574070'),
  look('long', '#6a9b57', '#2b2436', 1, '#fffaf0'),
  look('curls', '#e0a03f', '#33211f', 4, '#52b3c4', '#2f5f76', 'glasses'),
  look('bald', '#7a5ab0', '#8a8494', 0, '#ffd45e', '#43395f', 'moustache'),
  look('bob', '#d65f5f', '#d98b3a', 5, '#fffaf0', '#5a3f5f'),
  look('beanie', '#3f8f93', '#2b2436', 2, '#ff8fb0', '#4b4266', 'beard'),
  look('scarf', '#c9778f', '#5c8fc4', 3, '#5c8fc4', '#54406b'),
  look('tail', '#5468a8', '#e3b45e', 0, '#ff7d92', '#7a4a5a'),
  look('sunhat', '#efc668', '#7a3d28', 1, '#d2485f', '#4f7f63'),
  look('quiff', '#5f6f7f', '#1f1a2a', 4, '#7fe0c3', '#2f2a4d'),
  look('short', '#8f5a3f', '#cfc6d8', 5, '#8fce62', '#3f4a6a', 'glasses'),
]
