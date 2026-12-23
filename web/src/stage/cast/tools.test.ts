import { describe, expect, it } from 'vitest'
import { DESK_POSES, DESK_PROPS } from './desk-work.ts'
import { knownLook, lookOfTool, whereIs } from './tools.ts'

describe('tools', () => {
  it('have a look, a pose and a place', () => {
    expect(lookOfTool('ring')).toBe('phone')
    expect(lookOfTool('search-the-cellar')).toBe('cards')
    expect(whereIs('open-file')).toBe('pantry')
    expect(whereIs('cook')).toBe('stove')
    expect(lookOfTool('juggle')).toBe('juggle')
    expect(knownLook('juggle')).toBe(false)
  })
  it('of the table work have both a pose and a prop', () => {
    const drawerWork = ['file', 'cards']
    expect(Object.keys(DESK_PROPS).filter((look) => !drawerWork.includes(look)).sort()).toEqual(Object.keys(DESK_POSES).sort())
  })
})
