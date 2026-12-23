import { describe, expect, test } from 'vitest'
import { emptySave } from '../shared/progress.ts'
import { buy, ITEMS, itemOf, wear } from '../shared/shop.ts'

const rich = { ...emptySave(), coins: 40 }

describe('the shop', () => {
  test('buying costs coins, once', () => {
    const save = buy(rich, 'paper-hat')!
    expect(save).toMatchObject({ coins: 25, owned: ['paper-hat'] })
    expect(buy(save, 'paper-hat')).toBeNull()
    expect(buy(save, 'crown')).toBeNull()
    expect(buy(save, 'free-money')).toBeNull()
  })
  test('only owned things in their own place', () => {
    const save = buy(rich, 'paper-hat')!
    expect(wear(save, 'pip', 'paper-hat')!.wearing).toEqual({ pip: 'paper-hat' })
    expect(wear(save, 'cat', 'paper-hat')).toBeNull()
    expect(wear(save, 'pip', 'top-hat')).toBeNull()
    expect(wear(save, '__proto__', 'paper-hat')).toBeNull()
    expect(wear(wear(save, 'pip', 'paper-hat')!, 'pip', null)!.wearing).toEqual({})
  })
  test('a perfect campaign can pay for everything', () => {
    const everything = ITEMS.reduce((sum, item) => sum + item.price, 0)
    expect(everything).toBeLessThanOrEqual(20 * 3 * 10)
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length)
    expect(itemOf('crown')?.for).toBe('cat')
  })
})
