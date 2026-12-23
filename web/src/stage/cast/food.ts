import type { Kit } from '../kit/kit.ts'
import { GLOSS, type Shape } from '../kit/shape.ts'

const bowl = (soup: string, bits: string[]) => (s: Shape) => {
  s.tube(0.27, 0.15, 0.2, '#7fd6cf', [0, 0.11, 0], GLOSS).tube(0.23, 0.23, 0.02, soup, [0, 0.21, 0], GLOSS)
  bits.forEach((color, i) => s.ball(0.05, color, [Math.cos(i * 2.4) * 0.12, 0.225, Math.sin(i * 2.4) * 0.12], { scale: [1, 0.6, 1] }))
}
const round = (count: number, a: string, b: string) => (s: Shape) => {
  for (let i = 0; i < count; i++) s.tube(0.26, 0.26, 0.065, i % 2 ? a : b, [(i % 2) * 0.03, 0.04 + i * 0.068, 0], { rough: 0.8 })
}

const FOODS: Record<string, (s: Shape) => void> = {
  pancakes: (s) => {
    round(4, '#e8b265', '#d8924a')(s)
    s.tube(0.15, 0.19, 0.03, '#a45a2a', [0, 0.29, 0], GLOSS).box(0.12, 0.06, 0.12, '#ffe88a', [0, 0.32, 0], { turn: [0, 0.4, 0] })
  },
  burger: (s) => {
    s.tube(0.25, 0.23, 0.09, '#d8904a', [0, 0.05, 0]).tube(0.28, 0.28, 0.05, '#8fce62', [0, 0.12, 0], { sides: 9 })
      .tube(0.26, 0.26, 0.08, '#7a3f31', [0, 0.18, 0]).box(0.36, 0.025, 0.36, '#ffc03d', [0, 0.23, 0], { turn: [0, 0.6, 0] })
      .dome(0.27, 0.5, '#efab5a', [0, 0.24, 0], { scale: [1, 0.85, 1] })
    for (let i = 0; i < 6; i++) s.ball(0.018, '#fff3dc', [Math.cos(i * 2.2) * (0.06 + i * 0.018), 0.46 - i * 0.012, Math.sin(i * 2.2) * (0.06 + i * 0.018)])
  },
  eggs: (s) => {
    for (const [x, z] of [[-0.1, 0.05], [0.12, -0.05]] as const) s.ball(0.17, '#fffaf0', [x, 0.03, z], { scale: [1, 0.22, 0.9], ...GLOSS }).ball(0.075, '#ffb92e', [x, 0.06, z], { scale: [1, 0.7, 1], ...GLOSS })
    s.box(0.34, 0.03, 0.08, '#b0493a', [0.02, 0.04, 0.2], { turn: [0, 0.2, 0] })
  },
  waffles: (s) => {
    for (const y of [0.05, 0.13]) {
      s.box(0.44, 0.06, 0.44, '#d8924a', [0, y, 0], { turn: [0, y * 5, 0] })
      for (const o of [-0.13, 0, 0.13]) s.box(0.42, 0.03, 0.035, '#efbd6d', [0, y + 0.04, o], { turn: [0, y * 5, 0] }).box(0.035, 0.03, 0.42, '#efbd6d', [o, y + 0.04, 0], { turn: [0, y * 5, 0] })
    }
    s.ball(0.09, '#fffaf0', [0, 0.24, 0]).ball(0.045, '#d2485f', [0.02, 0.33, 0])
  },
  dumplings: (s) => {
    for (let i = 0; i < 5; i++) {
      const x = i ? Math.cos(i * 1.57) * 0.17 : 0, z = i ? Math.sin(i * 1.57) * 0.17 : 0, y = i ? 0.07 : 0.15
      s.ball(0.115, '#f3e2c4', [x, y, z], { scale: [1, 0.8, 1] }).cone(0.05, 0.07, '#e2c9a0', [x, y + 0.1, z], { sides: 6 })
    }
  },
  toastie: (s) => {
    for (const side of [-1, 1]) s.box(0.24, 0.05, 0.34, '#d8904a', [side * 0.14, 0.04, 0], { turn: [0, side * 0.15, 0] }).box(0.25, 0.04, 0.35, '#ffc03d', [side * 0.14, 0.085, 0], { turn: [0, side * 0.15, 0] }).box(0.24, 0.05, 0.34, '#e8b265', [side * 0.14, 0.13, 0], { turn: [0, side * 0.15, 0] })
  },
  toast: (s) => {
    s.box(0.34, 0.07, 0.34, '#c98142', [0, 0.05, 0], { round: 0.06, smooth: 2 }).box(0.27, 0.03, 0.27, '#f0cf94', [0, 0.085, 0], { round: 0.04 }).box(0.1, 0.05, 0.1, '#ffe88a', [0, 0.12, 0], { turn: [0, 0.5, 0] })
  },
  omelette: (s) => {
    s.ball(0.27, '#ffc94f', [0, 0.04, 0], { scale: [1, 0.36, 0.62], ...GLOSS })
    for (let i = 0; i < 5; i++) s.ball(0.024, i % 2 ? '#8fce62' : '#d2485f', [-0.16 + i * 0.08, 0.125 - Math.abs(i - 2) * 0.012, 0.02])
    s.ball(0.07, '#8fce62', [0.2, 0.05, 0.2]).ball(0.06, '#d2485f', [0.1, 0.05, 0.24])
  },
  fritters: (s) => {
    for (let i = 0; i < 5; i++) s.ball(0.12, i % 2 ? '#c9803a' : '#dd9a4b', [i ? Math.cos(i * 1.57) * 0.15 : 0, i ? 0.06 : 0.15, i ? Math.sin(i * 1.57) * 0.15 : 0], { scale: [1, 0.6, 1], fine: 7 })
    s.ball(0.05, '#fffaf0', [0, 0.23, 0])
  },
  hash: (s) => {
    for (let i = 0; i < 3; i++) s.box(0.36, 0.08, 0.2, i % 2 ? '#d8924a' : '#c97f38', [0, 0.05 + i * 0.07, (i - 1) * 0.06], { turn: [0, i * 0.5, 0], round: 0.04 })
    s.ball(0.06, '#d2485f', [0.22, 0.05, 0.12], GLOSS)
  },
  feast: (s) => {
    s.with(FOODS.burger!, [-0.15, 0, 0.02], 0, 0.62).with(FOODS.pancakes!, [0.16, 0, -0.08], 0, 0.6).ball(0.075, '#8fce62', [0.06, 0.06, 0.2]).ball(0.065, '#d2485f', [0.2, 0.06, 0.16], GLOSS)
    s.tube(0.07, 0.055, 0.26, '#ff9fb6', [-0.02, 0.14, -0.24], GLOSS).ball(0.07, '#fffaf0', [-0.02, 0.29, -0.24])
  },
  noodles: (s) => {
    bowl('#e8a35c', [])(s)
    for (let i = 0; i < 4; i++) s.ring(0.07 + i * 0.03, 0.02, '#ffe49a', [(i % 2) * 0.03, 0.225, 0], { turn: [Math.PI / 2, 0, 0] })
    s.box(0.03, 0.03, 0.55, '#8a5a48', [0.1, 0.27, 0.02], { turn: [-0.1, 0.3, 0] }).box(0.03, 0.03, 0.55, '#8a5a48', [0.16, 0.27, 0.02], { turn: [-0.1, 0.2, 0] })
  },
  stew: bowl('#a4502f', ['#e8a35c', '#8fce62', '#ffc561', '#d2485f']),
  soup: bowl('#e8795a', ['#8fce62', '#fffaf0', '#8fce62']),
  curry: bowl('#e9a52f', ['#a4502f', '#8fce62', '#d2485f']),
  risotto: bowl('#ffeec2', ['#8fce62', '#8fce62', '#d8904a', '#8fce62']),
  pie: (s) => {
    s.tube(0.29, 0.22, 0.13, '#c97f38', [0, 0.07, 0]).tube(0.25, 0.25, 0.02, '#a8344a', [0, 0.14, 0], GLOSS).ring(0.27, 0.035, '#e8b265', [0, 0.14, 0], { turn: [Math.PI / 2, 0, 0] })
    for (const o of [-0.11, 0, 0.11]) s.box(0.5, 0.025, 0.05, '#efbd6d', [0, 0.16, o]).box(0.05, 0.025, 0.5, '#efbd6d', [o, 0.17, 0])
  },
  lobster: (s) => {
    s.ball(0.13, '#e2543f', [0, 0.08, 0], { scale: [1, 0.7, 1.7], ...GLOSS })
    for (const side of [-1, 1]) s.ball(0.075, '#e2543f', [side * 0.2, 0.08, 0.18], { scale: [0.8, 0.6, 1.4], ...GLOSS })
  },
  satay: (s) => {
    s.ball(0.13, '#c9803a', [0.16, 0.05, 0.12], { scale: [1, 0.5, 1], ...GLOSS })
    for (let i = 0; i < 3; i++) { const z = -0.14 + i * 0.1; s.box(0.6, 0.018, 0.018, '#e0c090', [0, 0.08, z], { turn: [0, 0.12, 0] }); for (const x of [-0.17, -0.06, 0.05]) s.ball(0.055, i % 2 ? '#a4602f' : '#b9713a', [x, 0.08, z - x * 0.12], { scale: [1, 0.8, 0.9] }) }
  },
  lasagna: (s) => {
    for (let i = 0; i < 5; i++) s.box(0.42, 0.05, 0.32, i % 2 ? '#c8452f' : '#f3d490', [0, 0.04 + i * 0.05, 0], { round: 0 })
    s.box(0.44, 0.03, 0.34, '#ffc94f', [0, 0.28, 0], { round: 0 }).ball(0.04, '#5f9f4a', [0.03, 0.31, 0.02], { scale: [1.6, 0.5, 1] })
  },
  tacos: (s) => {
    for (const z of [-0.13, 0.02, 0.17]) {
      s.tube(0.17, 0.17, 0.08, '#f0c25a', [0, 0.1, z], { turn: [Math.PI / 2, 0, 0], sides: 18 })
      for (let i = 0; i < 4; i++) s.ball(0.045, ['#8fce62', '#d2485f', '#7a3f31', '#8fce62'][i]!, [-0.1 + i * 0.068, 0.26 - Math.abs(i - 1.5) * 0.025, z])
    }
  },
  sandwich: (s) => {
    for (const side of [-1, 1]) s.with((half) => { half.box(0.3, 0.05, 0.22, '#e8b265', [0, 0.04, 0], { round: 0 }).box(0.32, 0.03, 0.24, '#8fce62', [0, 0.085, 0]).box(0.3, 0.03, 0.22, '#ffc03d', [0, 0.115, 0]).box(0.3, 0.05, 0.22, '#f0cf94', [0, 0.155, 0], { round: 0 }) }, [side * 0.05, 0, side * 0.13], side * 0.2)
  },
  pizza: (s) => {
    s.tube(0.31, 0.31, 0.045, '#d8924a', [0, 0.04, 0]).tube(0.27, 0.27, 0.05, '#ffc94f', [0, 0.045, 0])
    for (let i = 0; i < 7; i++) s.tube(0.045, 0.045, 0.015, '#c8452f', [Math.cos(i * 2.4) * 0.08 * Math.sqrt(i), 0.075, Math.sin(i * 2.4) * 0.08 * Math.sqrt(i)], { sides: 9 })
  },
  roast: (s) => {
    s.ball(0.21, '#a4602f', [0, 0.12, 0], { scale: [1.25, 0.75, 0.85], ...GLOSS }).tube(0.035, 0.035, 0.2, '#fffaf0', [0.32, 0.17, 0], { turn: [0, 0, -1.2] }).ball(0.055, '#fffaf0', [0.42, 0.21, 0])
    for (const [x, z, c] of [[-0.18, 0.2, '#f0cf94'], [0, 0.24, '#f08a3c'], [0.17, 0.2, '#8fce62']] as const) s.ball(0.065, c, [x, 0.05, z])
  },
  fish: (s) => {
    s.ball(0.2, '#f09a7a', [-0.04, 0.08, 0], { scale: [1.35, 0.42, 0.7], ...GLOSS }).cone(0.12, 0.17, '#f09a7a', [0.29, 0.08, 0], { turn: [0, 0, Math.PI / 2], sides: 8, scale: [1, 1, 0.4] }).ball(0.02, '#2a2446', [-0.22, 0.14, 0.06])
    s.tube(0.08, 0.08, 0.02, '#ffe27a', [0.02, 0.18, 0.02], { turn: [0.2, 0, 0.1] }).ball(0.05, '#8fce62', [0.1, 0.05, 0.2]).ball(0.045, '#8fce62', [0, 0.05, 0.22])
  },
  salad: bowl('#8fce62', ['#d2485f', '#68b35b', '#ffe49a', '#68b35b', '#d2485f']),
  sundae: (s) => {
    s.tube(0.16, 0.08, 0.2, '#cfe9f5', [0, 0.12, 0], GLOSS)
    ;['#ff9fb6', '#fff3dc', '#a4704f'].forEach((c, i) => s.ball(0.11, c, [(i - 1) * 0.09, 0.27 + (i % 2) * 0.09, 0]))
    s.ball(0.04, '#d2485f', [0, 0.48, 0], GLOSS)
  },
  cake: (s) => {
    s.tube(0.24, 0.24, 0.11, '#7a4a38', [0, 0.07, 0]).tube(0.24, 0.24, 0.03, '#fffaf0', [0, 0.14, 0]).tube(0.24, 0.24, 0.1, '#7a4a38', [0, 0.2, 0]).tube(0.25, 0.25, 0.03, '#ff9fb6', [0, 0.26, 0], GLOSS)
    for (let i = 0; i < 5; i++) s.ball(0.035, '#d2485f', [Math.cos(i * 1.257) * 0.17, 0.29, Math.sin(i * 1.257) * 0.17])
  },
  dish: (s) => {
    s.ball(0.2, '#e8b265', [-0.05, 0.05, 0], { scale: [1, 0.6, 1] }).ball(0.09, '#8fce62', [0.17, 0.05, 0.1]).ball(0.08, '#8fce62', [0.2, 0.05, -0.04]).ball(0.07, '#d2485f', [0.06, 0.05, 0.19], GLOSS)
  },
}
const NAMES = Object.keys(FOODS)

/** The model for a dish by its name. "Moonlit noodles" are noodles. */
export function foodFor(what: string) {
  const name = what.toLowerCase()
  if (name.includes('toastie')) return 'toastie'
  if (name === 'egg') return 'eggs'
  if (/\b(roast|lamb|duck|goose|goat|beef|brisket|picanha|ham|chicken|pork|turkey)\b/.test(name)) return 'roast'
  if (/salmon|\bcod\b|trout|tuna/.test(name)) return 'fish'
  if (name.includes('pasta')) return 'noodles'
  if (name.includes('quiche')) return 'pie'
  return NAMES.find((food) => name.includes(food.replace(/s$/, ''))) ?? 'dish'
}

export function defineFood(kit: Kit) {
  kit.define('plate', (s) => { s.tube(0.42, 0.28, 0.06, '#8fd3d3', [0, 0.03, 0], { sides: 28, ...GLOSS }).tube(0.33, 0.33, 0.012, '#fffaf0', [0, 0.06, 0], { sides: 28, ...GLOSS }).ring(0.4, 0.02, '#e9fbf8', [0, 0.06, 0], { turn: [Math.PI / 2, 0, 0], ...GLOSS }) }, 16)
  for (const [name, draw] of Object.entries(FOODS)) kit.define(`food.${name}`, draw, 12)
}
