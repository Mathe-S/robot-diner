/**
 * The editor's colours, one set per game theme. Monaco needs plain hex values and cannot read
 * CSS variables, so the first group repeats ui/base.css. The test keeps every text at 4.5:1.
 */
export type ThemeName = 'evening' | 'daylight' | 'contrast'
export type Palette = {
  dark: boolean
  ground: string; panel: string; raise: string; line: string; text: string; soft: string; main: string; link: string; bad: string; warn: string; good: string
  /** The page you write on. */
  paper: string
  currentLine: string
  selection: string
  match: string
  comment: string; keyword: string; string: string; number: string; type: string; function: string; property: string; parameter: string; punctuation: string; regexp: string
  brackets: [string, string, string]
}

export const PALETTES: Record<ThemeName, Palette> = {
  evening: {
    dark: true,
    ground: '#14132a', panel: '#1f1d3d', raise: '#2c2955', line: '#423e74', text: '#fbf1df', soft: '#c3bbd8', main: '#ffc561', link: '#7fe0c3', bad: '#ff8f9f', warn: '#ffc561', good: '#7fe0a8',
    paper: '#19172f', currentLine: '#221f42', selection: '#454084', match: '#5a4a35',
    comment: '#9c93c0', keyword: '#ffc561', string: '#8fe3b8', number: '#ffab8a', type: '#f79b80', function: '#74cfe0', property: '#e3d7f5', parameter: '#f5b3cf', punctuation: '#b9b0d3', regexp: '#ffab8a',
    brackets: ['#ffc561', '#74cfe0', '#f5a3c4'],
  },
  daylight: {
    dark: false,
    ground: '#f6ead7', panel: '#fffaf0', raise: '#f0dfc4', line: '#d9c3a0', text: '#33253a', soft: '#6b5a70', main: '#c8402f', link: '#0f6d74', bad: '#b3243c', warn: '#8a5600', good: '#1c7344',
    paper: '#fffaf0', currentLine: '#f9efdc', selection: '#f3d7a8', match: '#f7e3a4',
    comment: '#756474', keyword: '#b23324', string: '#1f6d3f', number: '#96450f', type: '#8c4a00', function: '#0f6375', property: '#553f78', parameter: '#8e2f63', punctuation: '#655468', regexp: '#96450f',
    brackets: ['#b23324', '#0f6375', '#7a3f9a'],
  },
  contrast: {
    dark: true,
    ground: '#000000', panel: '#0c0c0c', raise: '#1e1e1e', line: '#9a9a9a', text: '#ffffff', soft: '#e2e2e2', main: '#ffe14d', link: '#7df3ff', bad: '#ff9aa8', warn: '#ffe14d', good: '#7dffa6',
    paper: '#000000', currentLine: '#1a1a1a', selection: '#0f4a80', match: '#5c4a00',
    comment: '#c9c9c9', keyword: '#ffe14d', string: '#7dffa6', number: '#ffb48a', type: '#ffb48a', function: '#7df3ff', property: '#ffffff', parameter: '#ffb8e0', punctuation: '#e2e2e2', regexp: '#ffb48a',
    brackets: ['#ffe14d', '#7df3ff', '#ffb8e0'],
  },
}

/** WCAG contrast between two hex colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m) as [number, number]
  return (x + 0.05) / (y + 0.05)
}
