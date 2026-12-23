import { describe as group, expect, it } from 'vitest'
import { describe } from './describe.ts'
import { shows } from './dev/shows.ts'
import { arrange, labelsFor, type Box } from './labels.ts'
import { stateAt } from './timeline.ts'

const texts = (show: string, t: number) => labelsFor(stateAt(shows[show]!, t), t, () => 1000).filter((l) => l.kind !== 'name').map((l) => l.text)

group('the texts over the scene', () => {
  it('say what each robot does, and what went wrong', () => {
    expect(texts('cuts', 10_000)).toEqual(['Chopping again', 'Chopping again', 'Frying'])
    expect(texts('cuts', 5700)).toEqual(['Serving cut off', 'Chopping cut off', 'Frying cut off'])
    expect(texts('cuts', 14_300)[2]).toBe('Already sent')
    expect(texts('pantry', 2650).slice(0, 2)).toEqual(['Door stuck', 'Sold out'])
    expect(texts('rush', 1600)[0]).toBe('Drinks, frying ×3')
  })

  it('show speech long enough to read, and then stop', () => {
    expect(texts('questions', 1500)).toContain('Can we pay, please? Table 4.')
    expect(texts('questions', 6600)).toContain('The satay contains nuts.')
    expect(texts('questions', 9500)).toEqual([])
  })

  it('stay inside the picture and off each other', () => {
    const crowd: Box[] = Array.from({ length: 7 }, (_, i) => ({ x: 300 + i * 12, y: -20 + i * 6, w: 120, h: 30 }))
    const placed = arrange(crowd, 480, 300)
    placed.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(8); expect(a.x + a.w).toBeLessThanOrEqual(472)
      expect(a.y).toBeGreaterThanOrEqual(8); expect(a.y + a.h).toBeLessThanOrEqual(292)
      for (const b of placed.slice(i + 1)) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false)
    })
  })
})

group('the list of events', () => {
  it('tells the day in sentences, up to the moment', () => {
    const lines = describe(shows.cuts!, 11_000).map((line) => line.text)
    expect(lines[0]).toBe('The diner opens. 3 guests are expected.')
    expect(lines).toContain('The power is out. All work stops.')
    expect(lines).toContain('Pip chops again. That was already done.')
    expect(lines).not.toContain('The pancakes guest now has 2 plates.')
    expect(describe(shows.cuts!).map((line) => line.text)).toContain('The pancakes guest now has 2 plates.')
  })
})
