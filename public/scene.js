/**
 * Draws the diner. Everything is code: a 480x270 pixel scene, a light map
 * multiplied over the room, and a blurred glow layer added on top.
 */
const W = 480, H = 270
export const SEAT_X = [96, 240, 384]
const COUNTER = 184
const CAT_X = 318
const calm = matchMedia('(prefers-reduced-motion: reduce)')

const THEMES = {
  1: { sky: ['#0a1030', '#1b2150', '#3a2f63'], far: '#161c40', near: '#0d1230', windows: ['#ffc36b', '#ffdf9a', '#7fb4ff'], weather: 'rain', ambient: [66, 58, 104], lamp: [255, 196, 112], sign: '#ff5f8f', moon: true },
  2: { sky: ['#0c2030', '#1d4348', '#4d6d5c'], far: '#1c3b42', near: '#10272e', windows: ['#ffd68a', '#c8ffd9'], weather: 'fog', ambient: [58, 84, 88], lamp: [255, 208, 130], sign: '#7dffc4' },
  3: { sky: ['#1c0838', '#4c1260', '#c22e7c'], far: '#34104f', near: '#1b0a30', windows: ['#ff7bd0', '#6be7ff', '#ffe27a'], weather: 'city', ambient: [92, 50, 108], lamp: [255, 176, 140], sign: '#5fe9ff' },
  4: { sky: ['#16244a', '#33508a', '#8fa9d6'], far: '#2b4272', near: '#1b2c54', windows: ['#ffd27a', '#ffe9b8'], weather: 'snow', ambient: [82, 92, 134], lamp: [255, 190, 104], sign: '#ffb04d', moon: true },
  5: { sky: ['#3b3f86', '#d2688a', '#ffc27d'], far: '#7a4a80', near: '#4a3264', windows: ['#ffe2a0'], weather: 'dawn', ambient: [150, 118, 132], lamp: [255, 206, 150], sign: '#ff7a6b' },
}
const ROBOTS = [
  { light: '#ffb693', mid: '#e27d5e', dark: '#a34d3f', deep: '#642c30', eye: '#fff1b8' },
  { light: '#a6e3ea', mid: '#5fb0c2', dark: '#387890', deep: '#1f4560', eye: '#d8ffe9' },
  { light: '#f6e3a1', mid: '#d6b661', dark: '#967a3c', deep: '#574425', eye: '#ffd9ec' },
]
const GUESTS = [
  { hair: '#6b4030', shade: '#4a2a22', coat: '#a0476a', dark: '#6f2c4c', style: 'bun' },
  { hair: '#e6dfd0', shade: '#b9b0a4', coat: '#41719c', dark: '#2b4c70', style: 'short' },
  { hair: '#2b2436', shade: '#1a1624', coat: '#a98d3c', dark: '#75602a', style: 'long' },
  { hair: '#c9603a', shade: '#94412a', coat: '#3f8068', dark: '#2a5848', style: 'curls' },
  { hair: '#3d3658', shade: '#272340', coat: '#b85c48', dark: '#803a30', style: 'cap' },
  { hair: '#d8ab5e', shade: '#a47b3d', coat: '#5a53a0', dark: '#3c3772', style: 'long' },
  { hair: '#7a7f8c', shade: '#565b68', coat: '#7a4f38', dark: '#523324', style: 'cap' },
]
const LETTERS = {
  R: ['1111', '1001', '1111', '1010', '1001'], O: ['1111', '1001', '1001', '1001', '1111'], B: ['1110', '1001', '1110', '1001', '1110'],
  T: ['11111', '00100', '00100', '00100', '00100'], D: ['1110', '1001', '1001', '1001', '1110'], I: ['1', '1', '1', '1', '1'],
  N: ['1001', '1101', '1011', '1001', '1001'], E: ['1111', '1000', '1110', '1000', '1111'],
}

const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

/** The sky and skyline never change during a night, so they are painted once. */
function paintOutside(theme, seed) {
  const random = seeded(seed * 7919)
  const sky = canvasOf(W + 20, 100), g = sky.getContext('2d')
  const image = g.createImageData(W + 20, 100)
  const stops = theme.sky.map(rgb)
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  for (let y = 0; y < 100; y++) for (let x = 0; x < W + 20; x++) {
    // Ordered dithering: smooth from far away, pixels up close.
    const level = Math.floor((y / 100) * 14 + bayer[(y % 4) * 4 + (x % 4)] / 16) / 14
    const at = Math.min(1.999, level * 2), i = Math.floor(at), k = at - i
    for (let c = 0; c < 3; c++) image.data[(y * (W + 20) + x) * 4 + c] = stops[i][c] + (stops[i + 1][c] - stops[i][c]) * k
    image.data[(y * (W + 20) + x) * 4 + 3] = 255
  }
  g.putImageData(image, 0, 0)
  const lit = []
  const layer = (color, base, tall, wide) => {
    const c = canvasOf(W + 40, 100), l = c.getContext('2d')
    l.fillStyle = color
    for (let x = -4; x < W + 40;) {
      const w = wide + Math.floor(random() * wide), h = base + Math.floor(random() * tall)
      l.fillRect(x, 100 - h, w, h)
      if (random() < 0.3) l.fillRect(x + w / 2, 100 - h - 7, 1, 7)
      if (random() < 0.25) l.fillRect(x + 3, 100 - h - 4, 7, 4)
      for (let wy = 100 - h + 4; wy < 92; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) {
        if (random() < 0.26) lit.push({ layer: c, x: wx, y: wy, color: theme.windows[Math.floor(random() * theme.windows.length)], blink: random() })
      }
      x += w + 1
    }
    return c
  }
  const far = layer(theme.far, 34, 34, 20), near = layer(theme.near, 14, 26, 30)
  for (const w of lit) { const l = w.layer.getContext('2d'); l.fillStyle = w.color; l.globalAlpha = w.layer === far ? 0.55 : 0.95; l.fillRect(w.x, w.y, 2, 3) }
  return { sky, far, near, lit: lit.filter((w) => w.layer === near) }
}

export function createScene(canvas) {
  const out = canvas.getContext('2d')
  const scene = canvasOf(W, H), g = scene.getContext('2d')
  const light = canvasOf(W / 2, H / 2), l = light.getContext('2d')
  const glow = canvasOf(W / 4, Math.ceil(H / 4)), b = glow.getContext('2d')
  const outside = Object.fromEntries(Object.entries(THEMES).map(([n, theme]) => [n, paintOutside(theme, Number(n))]))
  let night = 1, theme = THEMES[1]
  let later = []
  let sparks = []
  let shake = 0, power = 1, pointer = 0, drift = 0
  const flakes = Array.from({ length: 150 }, () => ({ x: Math.random() * W, y: Math.random() * 96, v: 0.5 + Math.random(), s: Math.random() }))
  const walkers = Array.from({ length: 9 }, (_, i) => ({ x: Math.random() * W, v: (i % 2 ? 1 : -1) * (0.15 + Math.random() * 0.25), h: 18 + Math.random() * 8 }))
  const state = {
    power: 'on',
    chef: { on: false, mood: 'sleep', until: 0, tickets: 0 },
    robots: ROBOTS.map(() => ({ items: new Map(), mood: '', until: 0 })),
    guests: ROBOTS.map(() => null),
  }

  const rect = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
  /** Shines through the dark: drawn after the lighting, and again in the glow layer. */
  const shine = (color, x, y, w, h, strength = 1) => later.push([color, x, y, w, h, strength])
  const halo = (color, x, y, w, h, strength = 1) => { b.globalAlpha = strength; b.fillStyle = color; b.fillRect(x / 4, y / 4, Math.max(0.5, w / 4), Math.max(0.5, h / 4)); b.globalAlpha = 1 }
  const box = (c, x, y, w, h) => {
    rect(c.deep, x - 1, y, w + 2, h); rect(c.deep, x, y - 1, w, h + 2)
    rect(c.mid, x, y, w, h); rect(c.light, x + 1, y, w - 2, 2); rect(c.light, x, y + 1, 2, h - 4)
    rect(c.dark, x + w - 3, y + 2, 3, h - 2); rect(c.dark, x + 1, y + h - 3, w - 1, 3)
  }
  const wave = (t, speed, size = 1) => (calm.matches ? 0 : Math.sin(t / speed) * size)

  function spark(x, y, color, count, options = {}) {
    if (calm.matches) count = Math.min(count, 2)
    for (let i = 0; i < count; i++) sparks.push({ x, y, vx: (Math.random() - 0.5) * (options.spread ?? 1.6), vy: -(options.up ?? 1.4) * (0.5 + Math.random()), g: options.fall ?? 0.05, life: 1, fade: options.fade ?? 0.02, color, size: options.size ?? 2, glow: options.glow })
  }

  // ---------- outside ----------
  function drawOutside(t) {
    const { sky, far, near, lit } = outside[night]
    const slow = Math.round(drift * 2), quick = Math.round(drift * 5)
    g.drawImage(sky, -10 - slow, 0)
    if (theme.moon) {
      const x = 412 - slow
      for (const [dx, y, w] of [[6, 22, 8], [3, 24, 14], [2, 26, 16], [1, 29, 18], [1, 32, 18], [2, 35, 16], [3, 38, 14], [6, 40, 8]]) rect('#f4ecd2', x + dx, y, w, 3)
      rect('#d9cfb4', x + 5, 28, 4, 3); rect('#d9cfb4', x + 11, 34, 3, 3)
      halo('#f4ecd2', x + 2, 24, 16, 16, 0.5)
    }
    if (night === 5) {
      const y = 62 - (calm.matches ? 0 : Math.min(14, t / 9000))
      for (const [dx, dy, w] of [[8, 0, 16], [4, 2, 24], [2, 5, 28], [0, 9, 32], [2, 23, 28], [4, 27, 24]]) rect('#fff0b5', 224 + dx - slow, y + dy, w, dy === 9 ? 15 : 5)
      for (let ring = 0; ring < 5; ring++) halo('#ff9d4a', 224 - ring * 6 + 8 - slow, y - ring * 3 + 4, 16 + ring * 12, 24 + ring * 6, 0.1); for (let ring = 0; ring < 5; ring++) halo('#ff9d4a', 226 - ring * 3 - slow, y + 8 - ring * 6, 28 + ring * 6, 14 + ring * 12, 0.08)
      for (let i = 0; i < 4; i++) { const x = ((t / 60 + i * 34) % 560) - 40, flap = Math.sin(t / 130 + i) > 0 ? 1 : 0; rect('#4a3264', x, 28 + i * 5 - flap, 3, 1); rect('#4a3264', x + 3, 29 + i * 5, 2, 1); rect('#4a3264', x + 5, 28 + i * 5 - flap, 3, 1) }
    }
    g.drawImage(far, -20 - slow, -4)
    g.drawImage(near, -20 - quick, -2)
    for (const w of lit) if (w.blink > 0.5 || Math.sin(t / 2400 + w.blink * 40) > -0.6) halo(w.color, w.x - 20 - quick, w.y - 2, 2, 3, 0.35)
    if (theme.weather === 'city') {
      const signs = [['#ff4fa3', 44, 34, 22, 10], ['#5fe9ff', 150, 26, 8, 30], ['#ffe27a', 318, 40, 26, 8], ['#8dff9e', 436, 30, 8, 26]]
      signs.forEach(([color, x, y, w, h], i) => {
        const on = calm.matches || Math.sin(t / 700 + i * 2) > -0.75
        rect('#180a2a', x - 1 - slow, y - 1, w + 2, h + 2)
        if (on) { rect(color, x - slow, y, w, h); rect('#180a2a', x + 2 - slow, y + 2, w - 4, h - 4); rect(color, x + 4 - slow, y + 4, Math.max(1, w - 8), Math.max(1, h - 8)); halo(color, x, y, w, h, 0.9) }
      })
      for (const p of walkers) {
        if (!calm.matches) p.x = (p.x + p.v + W + 20) % (W + 20)
        const y = 98 - p.h + wave(t + p.x * 40, 160)
        rect('#12061f', p.x - 6, y, 5, 5); rect('#12061f', p.x - 8, y + 5, 9, 22)
      }
    }
    // A tram slides by now and then.
    const tram = (t / 14) % 2600 - 200
    if (tram < W + 160 && night !== 5) {
      rect('#0b0e22', tram, 74, 130, 24); rect('#2a3566', tram, 74, 130, 2)
      for (let i = 0; i < 9; i++) { rect('#ffd98f', tram + 6 + i * 14, 79, 9, 8); halo('#ffd98f', tram + 6 + i * 14, 79, 9, 8, 0.4) }
    }
    drawWeather(t)
  }

  function drawWeather(t) {
    const still = calm.matches
    if (theme.weather === 'rain' || theme.weather === 'city') {
      const some = theme.weather === 'rain' ? 150 : 50
      for (const f of flakes.slice(0, some)) {
        if (!still) { f.y += 2 + f.v * 1.6; f.x -= 0.4; if (f.y > 98) { f.y = -6; f.x = Math.random() * (W + 30) } }
        rect(f.s > 0.6 ? '#9fb2ea' : '#55649f', f.x, f.y, 1, 3 + f.v * 3)
      }
      // Drops that crawl down the glass.
      for (let i = 0; i < 26; i++) {
        const x = (i * 73) % W, y = ((still ? 0 : t / (90 + (i % 5) * 40)) + i * 31) % 96
        rect('#b9c8f5', x, y, 1, 2); rect('#6c7db8', x, y - 4, 1, 4)
      }
    } else if (theme.weather === 'snow') {
      for (const f of flakes) {
        if (!still) { f.y += 0.15 + f.v * 0.3; f.x += Math.sin(t / 900 + f.s * 9) * 0.25; if (f.y > 98) { f.y = -2; f.x = Math.random() * W } }
        const s = f.s > 0.8 ? 2 : 1
        rect(f.s > 0.4 ? '#ffffff' : '#b9c8ea', f.x, f.y, s, s)
      }
      for (let x = 0; x < W; x += 6) rect('#e8effc', x, 93 - ((x * 7) % 5) / 2, 6, 6)
    } else if (theme.weather === 'fog') {
      g.fillStyle = 'rgb(190 220 205 / .10)'
      for (let i = 0; i < 9; i++) { const x = (((still ? 0 : t / (50 + i * 9)) + i * 97) % (W + 240)) - 220; g.fillRect(Math.round(x), 30 + i * 7, 220, 8 + (i % 3) * 3) }
    }
  }

  // ---------- the room ----------
  function sign(lit) {
    const text = 'ROBOT DINER'
    let x = 183
    rect('#110d20', 176, 13, 128, 21); rect('#2a2342', 176, 12, 128, 1)
    for (const letter of text) {
      const glyph = LETTERS[letter]
      if (!glyph) { x += 7; continue }
      glyph.forEach((line, r) => [...line].forEach((bit, c) => {
        if (bit !== '1') return
        if (lit) shine(theme.sign, x + c * 2, 18 + r * 2, 2, 2, 0.9)
        else rect('#3d2d46', x + c * 2, 18 + r * 2, 2, 2)
      }))
      x += glyph[0].length * 2 + 3
    }
  }

  function room(t, lit) {
    rect('#241d3a', 0, 0, W, 8); rect('#3a305a', 0, 8, W, 2)
    for (const x of [0, 156, 316, 476]) { rect('#3a305a', x, 8, 5, 92); rect('#54477c', x, 8, 1, 92) }
    rect('#5b4d84', 0, 97, W, 3); rect('#2d2548', 0, 100, W, 4)
    rect('#54497c', 0, 104, W, 82)
    for (let y = 104; y < 184; y += 9) for (let x = (y % 2 ? -10 : 0); x < W; x += 20) { rect('#665a92', x, y, 19, 8); rect('#7466a4', x, y, 19, 1) }
    // Shelves with bottles, cups and a coffee machine.
    for (const [x, w] of [[136, 66], [284, 60]]) {
      rect('#8a5a3f', x, 128, w, 4); rect('#b87c54', x, 127, w, 1); rect('#4b3040', x, 132, w, 1)
    }
    const jars = [['#d9604f', 9], ['#7fc99b', 12], ['#e3b458', 8], ['#7f9ee0', 13], ['#c678c0', 10], ['#e8dcc6', 9]]
    jars.forEach(([color, h], i) => { rect(color, 141 + i * 10, 127 - h, 6, h); rect('#ffffff55', 142 + i * 10, 128 - h, 1, h - 2); rect('#2d2548', 142 + i * 10, 125 - h, 4, 2) })
    for (let i = 0; i < 5; i++) { rect('#f1e7d5', 290 + i * 10, 121, 6, 6); rect('#c9bda8', 296 + i * 10, 122, 1, 3) }
    // The menu board.
    rect('#6b4632', 18, 112, 40, 32); rect('#20302c', 20, 114, 36, 28)
    for (let i = 0; i < 4; i++) { rect('#b8cfc2', 23, 118 + i * 6, 14 + ((i * 7) % 9), 1); rect('#f0c069', 48, 118 + i * 6, 4, 1) }
    // An exit sign on its own battery.
    rect('#123b30', 440, 112, 28, 13)
    for (const [x, w] of [[444, 4], [450, 5], [457, 2], [461, 5]]) shine('#8dffce', x, 116, w, 5, 0.7)
    for (const x of SEAT_X) {
      rect('#120f22', x, 0, 1, 40); rect('#7d2f36', x - 4, 38, 9, 3); rect('#b5443f', x - 11, 41, 23, 5); rect('#d9604f', x - 9, 41, 6, 2); rect('#7d2f36', x - 13, 46, 27, 2)
      if (lit) shine('#fff3c9', x - 7, 48, 15, 2, 1)
      else rect('#4b4266', x - 7, 48, 15, 2)
    }
    sign(lit)
  }

  function counter(lit) {
    rect('#c98a58', 0, COUNTER, W, 2); rect('#a4683f', 0, COUNTER + 2, W, 7); rect('#6d4130', 0, COUNTER + 9, W, 2)
    if (lit) for (const x of SEAT_X) { rect('#eab37c', x - 30, COUNTER + 3, 60, 1); rect('#dca06a', x - 20, COUNTER + 5, 40, 1) }
    rect('#5e3148', 0, COUNTER + 11, W, H)
    for (let x = 0; x < W; x += 30) { rect('#7a4159', x + 3, COUNTER + 16, 24, 38); rect('#93526c', x + 3, COUNTER + 16, 24, 1); rect('#4a2439', x + 3, COUNTER + 53, 24, 1) }
    rect('#b9a7c9', 0, 250, W, 2); rect('#33203a', 0, 252, W, 18)
  }

  function plate(x, y, what) {
    rect('#fff8ea', x - 10, y, 21, 2); rect('#cfc2b2', x - 7, y + 2, 15, 1)
    if (what === 'toast') { rect('#b87333', x - 5, y - 6, 10, 6); rect('#f0cf94', x - 4, y - 5, 8, 4) }
    else if (what === 'feast') { rect('#d98b45', x - 8, y - 5, 7, 5); rect('#7fc96b', x - 1, y - 4, 4, 4); rect('#e2574c', x + 3, y - 6, 5, 6); rect('#ffe08a', x - 6, y - 8, 4, 3) }
    else { rect('#c9763a', x - 6, y - 3, 13, 3); rect('#f0b45c', x - 5, y - 5, 11, 2); rect('#ffe08a', x - 1, y - 7, 3, 2) }
  }

  // ---------- robots ----------
  function robot(i, t, lit) {
    const x = SEAT_X[i], c = ROBOTS[i], r = state.robots[i]
    const items = [...r.items.values()], item = items.at(-1)
    const working = item && lit
    const bob = Math.round(working ? wave(t + i * 200, 95, 1.4) : wave(t + i * 500, 700, 1))
    const y = 106 + (lit ? bob : 5)
    const mood = t < r.until ? r.mood : ''
    // Body, apron and arms.
    box(c, x - 23, y + 32, 46, 48)
    rect('#f7efe0', x - 14, y + 38, 28, 44); rect('#d8ccb8', x - 14, y + 48, 28, 1); rect('#d8ccb8', x + 11, y + 38, 3, 44); rect('#c9bba4', x - 6, y + 56, 12, 9); rect('#f7efe0', x - 5, y + 57, 10, 7)
    const swing = working && !calm.matches ? Math.abs(Math.sin(t / 75)) * 8 : 0
    const reach = item?.tool === 'serve' ? 8 : 0
    box(c, x - 33, y + 38 + (item?.tool === 'chop' ? -swing : 0), 8, 28); box(c, x + 25, y + 38 - (item?.tool === 'fry' ? swing / 3 : 0), 8, 28 + reach)
    rect(c.deep, x - 6, y + 27, 12, 6); rect(c.dark, x - 4, y + 27, 8, 5)
    // Three heads for three characters.
    const eyes = (list) => {
      if (!lit) return list.forEach(([ex, ey, w]) => rect(c.deep, x + ex, y + ey + 3, w, 1))
      const blink = !mood && (t + i * 1100) % 3900 < 130
      const look = working ? 1 : Math.round(wave(t + i * 900, 1800, 1.4))
      for (const [ex, ey, w, h] of list) {
        if (mood === 'happy') { shine(c.eye, x + ex, y + ey + 2, 1, 2); shine(c.eye, x + ex + 1, y + ey + 1, w - 2, 1); shine(c.eye, x + ex + w - 1, y + ey + 2, 1, 2) }
        else if (mood === 'sad') { shine('#ff9aa8', x + ex, y + ey + 3, w, 2); shine('#ff9aa8', x + ex + (ex < 0 ? w - 2 : 0), y + ey + 1, 2, 2) }
        else if (blink) shine(c.eye, x + ex, y + ey + 3, w, 1)
        else shine(c.eye, x + ex + look, y + ey + (working ? 1 : 0), w, h, 0.8)
      }
    }
    if (i === 0) {
      rect(c.deep, x - 1, y - 9, 2, 9); if (lit) shine(working ? '#ffd166' : '#ff8d6b', x - 2, y - 12, 4, 4); else rect('#4b4266', x - 2, y - 12, 4, 4)
      box(c, x - 19, y, 38, 27); rect('#191430', x - 14, y + 6, 28, 14); rect(c.dark, x - 22, y + 9, 3, 8); rect(c.dark, x + 19, y + 9, 3, 8)
      eyes([[-10, 10, 6, 6], [4, 10, 6, 6]])
    } else if (i === 1) {
      rect(c.deep, x - 13, y - 5, 26, 1); box(c, x - 13, y - 4, 26, 8); box(c, x - 19, y + 3, 38, 24)
      rect('#191430', x - 11, y + 4, 22, 17); rect('#191430', x - 13, y + 7, 26, 11)
      eyes([[-6, 7, 12, 10]])
      if (lit && !mood) later.push(['#191430', x - 1 + Math.round(wave(t, 1500, 2)), y + 11, 4, 4, 0])
      rect(c.light, x - 15, y + 23, 4, 2); rect(c.light, x + 11, y + 23, 4, 2)
    } else {
      box(c, x - 23, y - 6, 8, 12); box(c, x + 15, y - 6, 8, 12); box(c, x - 18, y, 36, 27)
      rect('#191430', x - 13, y + 7, 26, 12); eyes([[-9, 10, 5, 6], [4, 10, 5, 6]])
      rect('#d9604f', x - 7, y + 29, 5, 6); rect('#d9604f', x + 2, y + 29, 5, 6); rect('#ff8d7a', x - 2, y + 30, 4, 4)
    }
    if (lit) { shine('#ff9e80', x - 9, y + 44, 2, 2, 0.4); shine('#8dffce', x - 5, y + 44, 2, 2, 0.4) }
  }

  function station(i, t, lit) {
    const x = SEAT_X[i], y = COUNTER
    const items = [...state.robots[i].items.values()]
    const pans = items.filter((it) => it.tool === 'fry')
    const single = pans.length === 1 && night !== 3
    for (const pan of pans) {
      const px = single ? x : x - 22 + (pan.slot % 3) * 22, py = y - (pan.slot > 2 ? 9 : 0)
      const w = single ? 30 : 17
      rect('#2b2c3a', px - w / 2, py - 5, w, 5); rect('#4a4d61', px - w / 2, py - 5, w, 1); rect('#1b1c26', px + w / 2, py - 4, single ? 12 : 5, 2)
      rect('#d98b45', px - w / 2 + 3, py - 7, w - 6, 2); rect('#ffce7a', px - w / 2 + 4, py - 8, w - 9, 1)
      if (!lit) continue
      for (let f = 0; f < (single ? 6 : 3); f++) shine(f % 2 ? '#ffcf5c' : '#ff7a3d', px - w / 2 + 2 + f * 5, py - 1 - Math.abs(wave(t + f * 90, 80, 3)), 3, 4, 0.8)
      if (Math.random() < 0.12) spark(px, py - 9, '#d8cfe8', 1, { up: 0.6, fall: -0.01, spread: 0.5, fade: 0.015 })
    }
    for (const it of items) {
      const k = Math.min(1, (t - it.start) / it.ms)
      const tick = Math.abs(wave(t, 75, 9))
      if (it.tool === 'chop') {
        rect('#e0b27c', x - 20, y - 5, 40, 5); rect('#b07f4e', x - 20, y - 1, 40, 1)
        rect('#7fd07a', x - 14, y - 9, 7, 4); rect('#ff6f5e', x - 4, y - 9, 6, 4); rect('#ffc95c', x + 6, y - 9, 7, 4)
        rect('#eef4fb', x + 1, y - 20 - tick, 4, 13); rect('#a9b6c8', x + 4, y - 20 - tick, 1, 13); rect('#3d2836', x + 1, y - 27 - tick, 4, 7)
        if (lit && Math.random() < 0.08) spark(x, y - 9, '#7fd07a', 2, { spread: 2 })
      } else if (it.tool === 'fetch') {
        const jam = it.show?.problem === 'stuck' ? Math.round(wave(t, 28, 2)) : 0
        rect('#5b3a2c', x - 13 + jam, y - 36, 26, 36); rect('#8d5d41', x - 11 + jam, y - 34, 22, 33); rect('#5b3a2c', x - 1 + jam, y - 34, 1, 33); rect('#ffd166', x + 3 + jam, y - 18, 3, 3)
        if (it.show?.problem === 'empty' && k > 0.45) { rect('#17111f', x - 11, y - 34, 22, 33); rect('#5b3a2c', x - 11, y - 23, 22, 2); rect('#5b3a2c', x - 11, y - 12, 22, 2); rect('#8b7f99', x - 2, y - 27, 1, 3) }
        else if (!it.show?.problem && k > 0.5) { rect('#2b1b22', x - 11, y - 34, 22, 33); rect('#7fd07a', x - 8, y - 29, 6, 6); rect('#ffc95c', x + 1, y - 28, 7, 5); rect('#ff6f5e', x - 7, y - 18, 6, 6); rect('#e8dcc6', x + 1, y - 19, 7, 7); rect('#5b3a2c', x - 11, y - 23, 22, 2); rect('#5b3a2c', x - 11, y - 12, 22, 2) }
      } else if (it.tool === 'toast') {
        const pop = k > 0.7 ? 7 : 0
        rect('#f0cf94', x - 7, y - 16 - pop, 6, 8); rect('#f0cf94', x + 1, y - 16 - pop, 6, 8)
        rect('#c4ccd8', x - 12, y - 12, 24, 12); rect('#eef4fb', x - 11, y - 12, 22, 2); rect('#8b95a8', x + 9, y - 11, 3, 11)
        if (lit && !pop) shine('#ff7a3d', x - 7, y - 11, 14, 1)
      } else if (it.tool === 'drinks') {
        for (let d = 0; d < 4; d++) { const dx = x + 26 + d * 6 - 9; rect('#dcecf5', dx, y - 11, 5, 11); const fill = Math.max(0, Math.min(9, k * 36 - d * 9)); rect(['#ff7aa8', '#ffc95c', '#7fe0c3', '#9db4ff'][d], dx + 1, y - 1 - fill, 3, fill) }
      } else if (it.tool === 'serve') {
        if (it.show?.returned) { rect('#164a3d', x - 20, y - 16, 40, 15); shine('#8dffce', x - 18, y - 14, 36, 1, 0.6); for (const [dx, dy] of [[-7, 7], [-5, 9], [-3, 7], [-1, 5], [1, 3], [3, 1]]) shine('#8dffce', x + dx, y - 15 + dy + 2, 3, 2) }
        else plate(x + Math.round(k * 16), y - 2, it.show?.what)
      } else if (it.tool === 'invent' || it.tool === 'think') {
        const up = y - 100
        rect('#f7efe0', x + 24, up, 30, 18); rect('#f7efe0', x + 22, up + 3, 34, 12); rect('#f7efe0', x + 22, up + 20, 4, 3); rect('#f7efe0', x + 19, up + 24, 2, 2)
        if (it.tool === 'think') for (let d = 0; d < 3; d++) rect(Math.floor(t / 220) % 3 === d ? '#ff5f8f' : '#8b7f99', x + 30 + d * 7, up + 8, 4, 4)
        else { const hop = Math.round(Math.abs(wave(t, 160, 3))); rect('#c9763a', x + 32, up + 10 - hop, 14, 3); rect('#7fd07a', x + 34, up + 7 - hop, 4, 3); rect('#ff6f5e', x + 39, up + 6 - hop, 5, 4); rect('#ffc95c', x + 28, up + 3, 2, 2); rect('#ffc95c', x + 49, up + 5, 2, 2) }
      } else if (it.tool === 'book') { rect('#7a2f4c', x - 17, y - 14, 34, 14); rect('#fff8ea', x - 15, y - 13, 14, 11); rect('#fff8ea', x + 1, y - 13, 14, 11); for (let d = 0; d < 3; d++) { rect('#b9a7c9', x - 13, y - 11 + d * 3, 9, 1); rect('#b9a7c9', x + 3, y - 11 + d * 3, 9, 1) } }
      else if (it.tool === 'allergens') { rect('#3f8068', x - 12, y - 24, 24, 24); rect('#fff8ea', x - 10, y - 20, 20, 18); rect('#ff6f5e', x - 7, y - 17, 4, 4); rect('#ffc95c', x - 7, y - 11, 4, 4); rect('#b9a7c9', x - 1, y - 16, 9, 1); rect('#b9a7c9', x - 1, y - 10, 9, 1) }
      else if (it.tool === 'bill') { rect('#4b4266', x - 14, y - 12, 28, 12); rect('#8dffce', x - 10, y - 9, 14, 4); const h = Math.round(k * 22); rect('#fff8ea', x - 7, y - 12 - h, 14, h); for (let d = 0; d * 4 < h - 3; d++) rect('#b9a7c9', x - 5, y - 9 - h + d * 4, 9, 1) }
      if (it.tool !== 'think' && (it.tool !== 'fry' || single)) progress(x, y - 91, k, it.kind, lit)
    }
    if (pans.length && !single) pans.forEach((p) => { const px = x - 22 + (p.slot % 3) * 22, py = y - 16 - (p.slot > 2 ? 9 : 0), k = Math.min(1, (t - p.start) / p.ms); rect('#120f22', px - 8, py, 16, 3); if (lit) shine(p.kind === 'bad' ? '#ff5f7a' : '#8dffce', px - 7, py + 1, Math.round(14 * k), 1, 0.5) })
  }

  function progress(x, y, k, kind, lit) {
    rect('#120f22', x - 26, y, 52, 6); rect('#3a305a', x - 25, y + 1, 50, 4)
    if (lit) shine(kind === 'bad' || kind === 'again' ? '#ff5f7a' : '#8dffce', x - 25, y + 1, Math.max(1, Math.round(50 * k)), 4, 0.5)
  }

  // ---------- the cat ----------
  function cat(t, lit) {
    const x = CAT_X, y = COUNTER, chef = state.chef
    const awake = chef.on || !lit
    const fur = '#7b719c', soft = '#a59bc4', deep = '#4b4268'
    const breath = Math.round(wave(t, 900, 1))
    if (!awake) {
      rect(deep, x - 15, y - 9 - breath, 30, 9 + breath); rect(fur, x - 13, y - 11 - breath, 24, 11 + breath); rect(soft, x - 10, y - 11 - breath, 16, 2)
      rect(fur, x + 6, y - 9, 11, 9); rect(fur, x + 7, y - 12, 3, 3); rect(fur, x + 13, y - 12, 3, 3); rect(deep, x + 9, y - 5, 2, 1); rect(deep, x + 13, y - 5, 2, 1); rect(soft, x - 16, y - 3, 14, 3)
      if (Math.floor(t / 1400) % 3 !== 0) { const up = (t % 1400) / 1400; rect('#cfc4e6', x + 19, y - 17 - up * 7, 4, 1); rect('#cfc4e6', x + 21, y - 16 - up * 7, 1, 1); rect('#cfc4e6', x + 19, y - 15 - up * 7, 4, 1) }
      return
    }
    const mood = t < chef.until ? chef.mood : ''
    const nod = mood === 'yes' ? Math.round(Math.abs(wave(t, 110, 2))) : 0, no = mood === 'no' ? Math.round(wave(t, 70, 2)) : 0
    rect(fur, x - 9, y - 20, 19, 20); rect(soft, x - 4, y - 14, 9, 14); rect(fur, x + 9, y - 6, 9, 4); rect(fur, x + 16, y - 13 - Math.round(wave(t, 420, 2)), 3, 10)
    const hx = x + no, hy = y - 34 + nod
    rect(fur, hx - 10, hy, 21, 16); rect(fur, hx - 10, hy - 5, 5, 6); rect(fur, hx + 6, hy - 5, 5, 6); rect('#c98aa8', hx - 9, hy - 3, 2, 3); rect('#c98aa8', hx + 8, hy - 3, 2, 3)
    if (mood === 'yes') { shine('#ffe27a', hx - 6, hy + 6, 4, 1); shine('#ffe27a', hx + 3, hy + 6, 4, 1) }
    else { shine('#ffe27a', hx - 6, hy + 5, 4, 4, 0.9); shine('#ffe27a', hx + 3, hy + 5, 4, 4, 0.9); later.push(['#120f22', hx - 5, hy + 5, 1, 4, 0], ['#120f22', hx + 5, hy + 5, 1, 4, 0]) }
    rect('#ff9ab8', hx, hy + 10, 2, 1); rect('#e6dff5', hx - 14, hy + 10, 6, 1); rect('#e6dff5', hx + 9, hy + 10, 6, 1)
    if (chef.on) {
      rect('#fffaf0', hx - 9, hy - 6, 19, 6); rect('#d9d0c0', hx - 9, hy - 2, 19, 1); rect('#fffaf0', hx - 12, hy - 17, 25, 11); rect('#fffaf0', hx - 9, hy - 20, 19, 4); rect('#d9d0c0', hx - 4, hy - 15, 1, 8); rect('#d9d0c0', hx + 4, hy - 15, 1, 8)
      for (let i = 0; i < Math.min(3, chef.tickets); i++) { rect('#fff8ea', x - 30 + i * 3, y - 15 - i * 2, 12, 15); rect('#b9a7c9', x - 28 + i * 3, y - 11 - i * 2, 8, 1); rect('#b9a7c9', x - 28 + i * 3, y - 8 - i * 2, 6, 1) }
    }
  }

  // ---------- guests ----------
  function bubble(x, y, kind) {
    rect('#1b1630', x - 13, y - 1, 27, 20); rect('#fff8ea', x - 12, y, 25, 18); rect('#fff8ea', x + 3, y + 18, 5, 3); rect('#fff8ea', x + 6, y + 21, 3, 2)
    if (kind === 'heart') for (const [dx, dy, w, h] of [[-6, 4, 5, 5], [2, 4, 5, 5], [-6, 7, 13, 3], [-4, 10, 9, 2], [-2, 12, 5, 2], [0, 14, 1, 1]]) rect('#ff4f78', x + dx, y + dy, w, h)
    else if (kind === 'huh') for (const dx of [-7, 2]) { rect('#b23a5a', x + dx, y + 4, 5, 2); rect('#b23a5a', x + dx + 3, y + 5, 2, 4); rect('#b23a5a', x + dx + 1, y + 8, 2, 3); rect('#b23a5a', x + dx + 1, y + 13, 2, 2) }
    else if (kind === 'sad') { rect('#4f6fb5', x - 5, y + 5, 2, 3); rect('#4f6fb5', x + 4, y + 5, 2, 3); rect('#4f6fb5', x - 3, y + 11, 7, 1); rect('#4f6fb5', x - 4, y + 12, 1, 2); rect('#4f6fb5', x + 4, y + 12, 1, 2) }
    else for (const dx of [-7, -1, 5]) rect('#8b7f99', x + dx, y + 8, 3, 3)
  }

  function guest(i, t) {
    const s = state.guests[i], x = SEAT_X[i]
    if (!s) { rect('#1f1426', x - 13, 240, 26, 5); rect('#d9604f', x - 13, 238, 26, 3); rect('#b9a7c9', x - 1, 245, 3, 25); return }
    const look = GUESTS[s.look % GUESTS.length], age = t - s.since
    const slide = s.leaving ? Math.min(1, (t - s.leaving) / 800) ** 2 * 80 : Math.max(0, 1 - age / 480) ** 2 * 80
    const y = 202 + slide + Math.round(wave(t + i * 700, 800, 1))
    rect('#1b1226', x - 21, y + 27, 42, 60); rect(look.coat, x - 20, y + 28, 40, 60); rect(look.dark, x + 11, y + 32, 9, 60); rect(look.dark, x - 1, y + 34, 1, 60); rect(look.coat, x - 14, y + 25, 28, 5)
    rect('#e8b592', x - 7, y + 20, 14, 7); rect('#b98468', x - 7, y + 25, 14, 2)
    const hair = (dx, dy, w, h, shade) => rect(shade ? look.shade : look.hair, x + dx, y + dy, w, h)
    hair(-12, 0, 24, 21); hair(-10, -3, 20, 4); hair(7, 2, 5, 19, true)
    if (look.style === 'bun') { hair(-6, -11, 12, 9); hair(3, -9, 3, 7, true) }
    if (look.style === 'long') { hair(-14, 6, 28, 26); hair(8, 8, 6, 24, true) }
    if (look.style === 'curls') for (const [dx, dy] of [[-15, 3], [-15, 11], [11, 3], [11, 11], [-7, -6], [2, -6]]) hair(dx, dy, 6, 7, dx > 5)
    if (look.style === 'cap') { rect(look.coat, x - 13, y - 5, 26, 10); rect(look.dark, x - 13, y + 3, 26, 3); rect('#fff8ea', x - 2, y - 7, 4, 2) }
    for (let p = 0; p < Math.min(s.plates, 4); p++) plate(x + 40, COUNTER + 6 - p * 8, s.what)
    if (slide < 1 || s.leaving) {
      const kind = s.mood || (s.plates > 1 ? 'huh' : s.plates === 1 ? 'heart' : 'wait')
      if ((kind !== 'wait' || age > 1100) && !s.quiet) bubble(x - 38, y - 12, kind)
    }
  }

  // ---------- light ----------
  function lamps(t) {
    const flicker = state.power === 'warn' ? 0.55 + (calm.matches ? 0 : 0.3 * Math.sin(t / 130)) : 1
    const target = state.power === 'off' ? 0 : flicker
    power += (target - power) * (state.power === 'off' ? 0.3 : 0.14)
    const dark = [20, 20, 46]
    const amb = theme.ambient.map((c, i) => Math.round(dark[i] + (c - dark[i]) * power))
    l.globalCompositeOperation = 'source-over'
    l.fillStyle = `rgb(${amb})`; l.fillRect(0, 0, W / 2, H / 2)
    l.fillStyle = '#fff'; l.fillRect(0, 0, W / 2, 49)
    l.globalCompositeOperation = 'lighter'
    const pool = (x, y, r, [cr, cg, cb], a) => {
      if (a <= 0.01) return
      const fill = l.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, r / 2)
      fill.addColorStop(0, `rgb(${cr} ${cg} ${cb} / ${a})`); fill.addColorStop(0.45, `rgb(${cr} ${cg} ${cb} / ${a * 0.55})`); fill.addColorStop(1, `rgb(${cr} ${cg} ${cb} / 0)`)
      l.fillStyle = fill; l.fillRect((x - r) / 2, Math.max(49, (y - r) / 2), r, r)
    }
    for (const x of SEAT_X) { pool(x, 118, 120, theme.lamp, 0.85 * power); pool(x, 190, 92, theme.lamp, 0.45 * power) }
    pool(240, 30, 170, rgb(theme.sign), 0.25 * power)
    pool(454, 118, 46, [110, 255, 200], 0.6)
    if (state.power === 'off') pool(240, 100, 260, [70, 90, 170], 0.35)
    state.robots.forEach((r, i) => { for (const it of r.items.values()) if (it.tool === 'fry' && state.power !== 'off') pool(SEAT_X[i], COUNTER - 6, 60 + wave(t, 60, 6), [255, 130, 50], 0.45) })
    if (night === 5) pool(240, 110, 300, [255, 170, 110], 0.35)
  }

  function beams() {
    if (power < 0.05) return
    g.globalCompositeOperation = 'lighter'
    for (const x of SEAT_X) {
      const fill = g.createLinearGradient(0, 50, 0, COUNTER)
      const [r, gr, bl] = theme.lamp
      fill.addColorStop(0, `rgb(${r} ${gr} ${bl} / ${0.2 * power})`); fill.addColorStop(1, `rgb(${r} ${gr} ${bl} / 0)`)
      g.fillStyle = fill; g.beginPath(); g.moveTo(x - 8, 50); g.lineTo(x + 8, 50); g.lineTo(x + 52, COUNTER); g.lineTo(x - 52, COUNTER); g.fill()
    }
    g.globalCompositeOperation = 'source-over'
  }

  function particles() {
    sparks = sparks.filter((s) => (s.life -= s.fade) > 0)
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += s.g
      g.globalAlpha = Math.min(1, s.life * 1.6)
      rect(s.color, s.x, s.y, s.size, s.size)
      if (s.glow) halo(s.color, s.x, s.y, s.size, s.size, 0.8)
    }
    g.globalAlpha = 1
  }

  function present() {
    const box = canvas.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 2)
    const w = Math.round(box.width * ratio), h = Math.round(box.height * ratio)
    if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h }
    const cw = canvas.width, ch = canvas.height
    const dx = calm.matches ? 0 : Math.round((Math.random() - 0.5) * shake), dy = calm.matches ? 0 : Math.round((Math.random() - 0.5) * shake)
    shake *= 0.88
    out.globalCompositeOperation = 'source-over'
    out.imageSmoothingEnabled = false
    out.drawImage(scene, dx, dy, cw, ch)
    out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'high'
    out.globalCompositeOperation = 'lighter'
    out.globalAlpha = 0.55; out.drawImage(glow, dx, dy, cw, ch)
    out.globalAlpha = 0.35; out.drawImage(glow, dx - cw * 0.012, dy - ch * 0.02, cw * 1.024, ch * 1.04)
    out.globalAlpha = 1; out.globalCompositeOperation = 'source-over'
    const edge = out.createRadialGradient(cw / 2, ch / 2, ch * 0.45, cw / 2, ch / 2, cw * 0.62)
    edge.addColorStop(0, 'rgb(6 4 16 / 0)'); edge.addColorStop(1, 'rgb(6 4 16 / .62)')
    out.fillStyle = edge; out.fillRect(0, 0, cw, ch)
  }

  function frame(t) {
    const lit = state.power !== 'off'
    drift += (pointer - drift) * 0.05
    later = []
    b.fillStyle = '#000'; b.fillRect(0, 0, W, H)
    drawOutside(t)
    room(t, lit)
    SEAT_X.forEach((_, i) => robot(i, t, lit))
    counter(lit)
    SEAT_X.forEach((_, i) => station(i, t, lit))
    cat(t, lit)
    SEAT_X.forEach((_, i) => guest(i, t))
    lamps(t)
    g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true
    g.drawImage(light, 0, 0, W, H)
    g.globalCompositeOperation = 'source-over'
    beams()
    for (const [color, x, y, w, h, strength] of later) { rect(color, x, y, w, h); if (strength) halo(color, x, y, w, h, strength) }
    particles()
    present()
    requestAnimationFrame(frame)
  }
  addEventListener('pointermove', (e) => { pointer = (e.clientX / innerWidth - 0.5) * 2 })
  requestAnimationFrame(frame)

  const now = () => performance.now()
  const feel = (i, mood, ms = 1100) => Object.assign(state.robots[i], { mood, until: now() + ms })
  let handId = 0
  return {
    state,
    theme(n) { night = Number(n); theme = THEMES[n]; state.chef.on = night === 4 },
    clear() {
      state.power = 'on'; state.chef.tickets = 0
      state.robots.forEach((r) => { r.items.clear(); r.until = 0 }); state.guests.fill(null)
    },
    power(value) {
      if (value === 'off' && state.power !== 'off') { shake = 14; SEAT_X.forEach((x) => spark(x, 48, '#ffe27a', 9, { glow: true, spread: 3 })) }
      state.power = value
      if (value === 'off') state.robots.forEach((r) => r.items.clear())
    },
    seat(i, look, quiet = false) { state.guests[i] = { look, plates: 0, since: now(), leaving: 0, quiet } },
    use(i, tool, ms, { id = `hand-${++handId}`, kind = 'ok', ...show } = {}) {
      const items = state.robots[i].items
      const taken = new Set([...items.values()].map((it) => it.slot))
      let slot = 0
      while (taken.has(slot)) slot++
      items.set(id, { tool, ms, kind, show, slot, start: now() })
      return id
    },
    done(i, id, failed) {
      const items = state.robots[i].items
      if (id === undefined) items.clear(); else items.delete(id)
      if (failed) { feel(i, 'sad'); spark(SEAT_X[i], COUNTER - 20, '#ff5f7a', 6, { glow: true }) }
    },
    feel,
    fuse(i) { shake = 8; spark(SEAT_X[i], COUNTER - 8, '#ffe27a', 26, { glow: true, spread: 5, up: 3 }) },
    plates(i, count, what) {
      if (!state.guests[i]) return
      state.guests[i].plates = count; state.guests[i].what = what
      if (count === 1) { feel(i, 'happy'); spark(SEAT_X[i] + 40, COUNTER - 6, '#ffe08a', 8, { glow: true }) } else feel(i, 'sad')
    },
    mood(i, mood) { if (state.guests[i]) state.guests[i].mood = mood },
    chef(mood, change = 0) { Object.assign(state.chef, { mood, until: now() + 1500, tickets: Math.max(0, state.chef.tickets + change) }) },
    coin(i) { spark(SEAT_X[i] + 10, COUNTER - 14, '#ffd166', 10, { glow: true, up: 2.4, fall: 0.09 }) },
    leave(i, happy) {
      const s = state.guests[i]
      if (!s) return
      if (happy === false && !s.mood) s.mood = s.plates > 1 ? 'huh' : 'sad'
      s.leaving = now()
      setTimeout(() => { if (state.guests[i] === s) state.guests[i] = null }, 800)
    },
  }
}
