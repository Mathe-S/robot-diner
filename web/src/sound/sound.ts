/** All sound is made here, live: effects, footsteps, the room, the weather, and a slow tune for each day. */
import type { DinerEvent, PlaceId } from '../../../shared/types.ts'
import { lookOfTool } from '../stage/cast/tools.ts'
import { MOODS, moodFor, SONGS, type Mood, type Style } from './moods.ts'

export type Effect = 'good' | 'wrong' | 'coin' | 'bell' | 'fuse' | 'meow' | 'flicker' | 'tap'
export type Sound = {
  readonly on: boolean
  setOn(on: boolean): void
  /** Call from a click or key press: browsers allow sound only after one. Safe to call often. */
  wake(): void
  /** The tune and the weather. Days 1 to 5 have their own, later days play the tune of their place in their own key and pace. */
  mood(place: PlaceId, day?: number): void
  /** A song from the shop instead of the day's tune. Null, or an unknown id, brings the tune back. */
  setSong(id: string | null): void
  /** Sounds of the building: a low hum and voices. For the stage, not for menus. */
  room(on: boolean): void
  /** What an event sounds like, power cuts included. `speed` shortens long sounds. */
  playEvent(event: DinerEvent, speed?: number): void
  play(effect: Effect): void
  /** One note per star, each higher than the last. `index` is 0, 1 or 2. */
  star(index: number): void
  /** The tune sinks like a record player losing power, then climbs back. */
  power(off: boolean): void
  dispose(): void
}

type Desk = {
  ctx: AudioContext
  master: GainNode; music: GainNode; tone: BiquadFilterNode
  weather: GainNode; sky: BiquadFilterNode; hum: GainNode; voices: GainNode
  noise: AudioBuffer
}

const LOUD = 0.8
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

function buildDesk(): Desk {
  const ctx = new AudioContext()
  const gain = (value: number, to: AudioNode | AudioParam) => {
    const node = ctx.createGain()
    node.gain.value = value
    if (to instanceof AudioParam) node.connect(to); else node.connect(to)
    return node
  }
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => { const node = ctx.createBiquadFilter(); node.type = type; node.frequency.value = frequency; node.Q.value = q; node.connect(to); return node }
  const master = gain(LOUD, ctx.destination)
  const tone = filter('lowpass', 1500, 1, master)
  const music = gain(0.5, tone)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const loop = (to: AudioNode, rate = 1) => { const source = ctx.createBufferSource(); source.buffer = noise; source.loop = true; source.playbackRate.value = rate; source.connect(to); source.start() }

  const weather = gain(0, master)
  const sky = filter('bandpass', 900, 0.4, weather)
  loop(sky)
  // The cold boxes hum, and voices are noise in the range of speech that slowly swells.
  const hum = gain(0, master)
  for (const [frequency, volume] of [[55, 0.6], [110, 0.3], [165, 0.08]] as const) { const osc = ctx.createOscillator(); osc.frequency.value = frequency; osc.connect(gain(volume, hum)); osc.start() }
  const voices = gain(0, master)
  for (const [frequency, sway] of [[320, 0.23], [560, 0.37]] as const) {
    const swell = gain(0.5, voices)
    const slow = ctx.createOscillator()
    slow.frequency.value = sway
    slow.connect(gain(0.35, swell.gain))
    slow.start()
    loop(filter('bandpass', frequency, 3, swell), 0.5)
  }
  return { ctx, master, music, tone, weather, sky, hum, voices, noise }
}

export function createSound({ on: start = true }: { on?: boolean } = {}): Sound {
  let desk: Desk | null = null
  let on = start
  let current: Mood = MOODS[1]!
  let song: (typeof SONGS)[string] | null = null
  let inside = false
  let dark = false
  let bar = 0
  let next = 0
  let timer: ReturnType<typeof setInterval> | undefined
  const sizzles = new Map<number, GainNode>()

  function settle(fast = 0.8) {
    if (!desk) return
    const { ctx, weather, sky, hum, voices, tone, music } = desk
    sky.frequency.setTargetAtTime(current.tone ?? 900, ctx.currentTime, fast)
    // In the dark the machines stop, and you hear the rain.
    weather.gain.setTargetAtTime(current.weather * (dark ? 1.7 : 1), ctx.currentTime, fast)
    hum.gain.setTargetAtTime(inside && !dark ? 0.014 : 0, ctx.currentTime, dark ? 0.08 : fast)
    voices.gain.setTargetAtTime(inside ? (dark ? 0.012 : 0.03) : 0, ctx.currentTime, fast)
    tone.frequency.setTargetAtTime(dark ? 90 : 1500, ctx.currentTime, dark ? 0.12 : 0.3)
    // The tune slows down with the power. A song from the jukebox goes silent.
    music.gain.setTargetAtTime(dark ? (song ? 0 : 0.15) : inside ? 0.4 : 0.5, ctx.currentTime, 0.2)
  }

  function wake() {
    if (!on) return
    if (desk) { if (desk.ctx.state === 'suspended') void desk.ctx.resume(); return }
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
    desk = buildDesk()
    next = desk.ctx.currentTime + 0.1
    timer = setInterval(tune, 120)
    settle()
  }
  const first = () => wake()
  for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(type, first)

  function note(pitch: number, at: number, length: number, volume: number, type: OscillatorType = 'sine') {
    const { ctx, music } = desk!
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = hz(pitch)
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(music)
    osc.start(at); osc.stop(at + length + 0.05)
  }

  function playSong(style: Exclude<Style, 'pads'>, chord: number[], at: number, beat: number) {
    const now = bar % 4
    const [root, third, fifth, top] = chord as [number, number, number, number]
    if (style === 'piano') {
      // Broken chords with holes in them, like drops on a roof.
      if (now === 0) { note(root - 12, at, beat * 5, 0.13); note(top, at, beat * 3, 0.06, 'triangle') }
      const drop = [third, top + 12, fifth, null][now]
      if (drop && (bar * 7) % 5 !== 0) note(drop + 12, at + Math.random() * 0.02, beat * 2.6, 0.055, 'triangle')
    } else if (style === 'bass') {
      note([root - 12, third - 12, fifth - 12, root - 12 + 11][now]!, at, beat * 0.95, 0.17, 'triangle')
      if (now % 2) for (const n of [third, top]) note(n + 12, at + beat * 0.1, beat * 0.35, 0.024, 'triangle')
      if (bar % 8 === 3 || bar % 8 === 6) note(fifth + 24, at + beat / 2, beat * 0.5, 0.03)
    } else if (style === 'waltz') {
      // Low, high, high, and a small tune on top.
      const three = bar % 3
      if (three === 0) note(root - 12, at, beat * 2.6, 0.15)
      else for (const n of [third, fifth]) note(n, at, beat * 0.8, 0.045, 'triangle')
      if ((bar * 5) % 9 < 4) note([top, fifth + 12, third + 12][three]! + 12, at + Math.random() * 0.02, beat * 1.9, 0.045)
    } else if (style === 'clues') {
      note([root - 12, third - 12, fifth - 12, third - 12][now]!, at, beat * 0.8, 0.14, 'triangle')
      if (now === 1) for (const n of [third, fifth, top]) note(n, at + beat * 0.66, beat * 0.5, 0.03, 'triangle')
      if (bar % 16 === 10 || bar % 16 === 13) note(top + 12, at + beat / 2, beat * 2.4, 0.045)
    } else if (style === 'fair') {
      if (now % 2 === 0) note(now ? fifth - 12 : root - 12, at, beat * 0.9, 0.15, 'triangle')
      for (const n of [third, fifth, top]) note(n + 12, at + beat / 2, beat * 0.3, 0.02, 'triangle')
      if ((bar * 7) % 11 < 6) note([top, fifth, top + 2, third + 12][now]! + 12, at, beat * 0.7, 0.036, 'triangle')
    } else {
      if (now === 0) for (const n of chord) note(n, at, beat * 4.6, 0.045)
      const line = [top, fifth, top + 3, fifth][now]!
      if ((bar * 5) % 7 !== 0) note(line + 12, at, beat * 2.8, 0.06)
    }
  }

  function tune() {
    if (!desk) return
    const { ctx } = desk
    if (!on || document.hidden) { next = Math.max(next, ctx.currentTime + 0.1); return }
    const { beat, chords, walking, style = 'pads' }: Mood = song ? { ...current, walking: false, ...song } : current
    while (next < ctx.currentTime + 0.5) {
      const chord = chords[Math.floor(bar / (style === 'waltz' ? 3 : 4)) % chords.length]!
      const root = chord[0]!
      if (style !== 'pads') playSong(style, chord, next, beat)
      else if (bar % 4 === 0) {
        chord.forEach((n, i) => { note(n, next + i * 0.02, beat * 4, 0.07); note(n + 12, next + i * 0.02, beat * 1.4, 0.018, 'triangle') })
        note(root - 12, next, beat * 2.4, 0.16)
      }
      if (style === 'pads' && bar % 4 === 2) note(root - 12 + (walking ? 7 : 0), next, beat * 1.4, 0.1)
      if (style === 'pads' && Math.random() < 0.55) note(chord[Math.floor(Math.random() * chord.length)]! + 12, next + (Math.random() < 0.4 ? beat / 2 : 0), beat * 1.6, 0.05)
      bar++
      next += beat
    }
  }

  function blip(from: number, to: number, length: number, type: OscillatorType = 'triangle', volume = 0.06, delay = 0) {
    if (!on || !desk) return
    const { ctx, master } = desk
    const at = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(to, at + length)
    gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(master)
    osc.start(at); osc.stop(at + length)
  }

  /** A short piece of filtered noise: a footstep, a knife on wood, fat in a pan. */
  function rustle(frequency: number, length: number, volume: number, delay = 0, q = 1.2): GainNode | null {
    if (!on || !desk) return null
    const { ctx, master, noise } = desk
    const at = ctx.currentTime + delay
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
    source.buffer = noise
    filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = q
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.03, length / 4)); gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    source.connect(filter).connect(gain).connect(master)
    source.start(at, Math.random() * 2, length + 0.05)
    return gain
  }
  function steps(count: number, speed: number, louder: boolean) {
    for (let i = 0; i < count; i++) rustle(i % 2 ? 210 : 260, 0.075, 0.05 * (louder ? (i + 3) / (count + 3) : (count - i) / count), (i * 0.19) / speed, 1.6)
  }
  const each = (n: number, run: (i: number) => void) => { for (let i = 0; i < n; i++) run(i) }

  const effects: Record<Effect, () => void> = {
    good() { blip(500, 700, 0.12); blip(700, 1000, 0.16, 'triangle', 0.05, 0.12) },
    wrong() { blip(300, 140, 0.3, 'square', 0.03) },
    coin() { blip(980, 990, 0.08, 'square', 0.02); blip(1310, 1320, 0.25, 'square', 0.02, 0.08) },
    bell() { blip(1320, 1300, 0.6, 'sine', 0.06); blip(1980, 1960, 0.5, 'sine', 0.025) },
    fuse() { blip(1800, 60, 0.35, 'sawtooth', 0.05); rustle(3000, 0.3, 0.12) },
    meow() { blip(520, 860, 0.16, 'triangle', 0.05); blip(860, 480, 0.28, 'triangle', 0.05, 0.16) },
    flicker() { blip(120, 80, 0.5, 'sawtooth', 0.025) },
    tap() { blip(620, 560, 0.05, 'triangle', 0.03) },
  }
  const knock = (n: number) => each(n, (i) => blip(150, 70, 0.08, 'square', 0.035, i * 0.13))
  const tools: Record<string, (seconds: number, id: number) => void> = {
    chop: (s) => each(Math.max(2, Math.round(s * 3.2)), (i) => { blip(240, 90, 0.06, 'square', 0.016, i * 0.31); rustle(1400, 0.04, 0.03, i * 0.31) }),
    fry(s, id) { blip(900, 420, 0.4, 'sawtooth', 0.008); const gain = rustle(5200, s, 0.05, 0, 0.7); if (gain) sizzles.set(id, gain) },
    fetch: () => knock(2),
    toast: (s) => { blip(420, 440, 0.1, 'triangle', 0.04); blip(700, 1100, 0.12, 'triangle', 0.05, s * 0.7) },
    drinks: (s) => each(4, (i) => blip(500 + i * 90, 760 + i * 90, 0.16, 'sine', 0.03, (i * s) / 4)),
    invent: () => [0, 4, 7, 12].forEach((n, i) => blip(hz(72 + n), hz(72 + n), 0.2, 'sine', 0.03, i * 0.08)),
    think: () => blip(620, 700, 0.12, 'sine', 0.025),
    book: () => { blip(300, 260, 0.12, 'triangle', 0.04); rustle(2400, 0.2, 0.04, 0.1) },
    allergens: () => { blip(340, 300, 0.12, 'triangle', 0.04); rustle(2100, 0.16, 0.03, 0.1) },
    bill: () => each(6, (i) => blip(1400, 1300, 0.03, 'square', 0.012, i * 0.07)),
    // The bell rings when the plate is there, so the way to it stays quiet.
    serve: () => { rustle(700, 0.12, 0.03) },
    note: (s) => each(Math.max(2, Math.round(s * 4)), (i) => rustle(3600 + (i % 3) * 500, 0.09, 0.022, i * 0.23)),
    card: () => rustle(2600, 0.14, 0.035),
    cards: () => { rustle(300, 0.22, 0.05); each(3, (i) => rustle(2800, 0.09, 0.03, 0.35 + i * 0.12)) },
    file: () => { rustle(300, 0.22, 0.06); rustle(2600, 0.18, 0.03, 0.35) },
    phone: () => each(2, (i) => { blip(1180, 1175, 0.22, 'triangle', 0.02, i * 0.34); blip(1480, 1475, 0.22, 'triangle', 0.016, i * 0.34 + 0.03) }),
    taste: (s) => { blip(1700, 1650, 0.18, 'sine', 0.03); blip(520, 640, 0.16, 'sine', 0.03, s * 0.62) },
    score: () => { blip(560, 600, 0.1, 'triangle', 0.035); blip(760, 800, 0.14, 'triangle', 0.03, 0.12) },
    sign: (s) => { rustle(2600, 0.1, 0.03); blip(170, 60, 0.12, 'square', 0.045, s * 0.5) },
    season: () => each(5, (i) => rustle(6200, 0.07, 0.03, i * 0.13)),
    bake: (s) => { rustle(420, 0.2, 0.05); blip(1560, 1540, 0.4, 'sine', 0.035, s * 0.76) },
    deliver: () => { rustle(1500, 0.12, 0.04); blip(200, 90, 0.1, 'triangle', 0.045, 0.2) },
    greet: () => { blip(560, 760, 0.12, 'sine', 0.035); blip(760, 900, 0.14, 'sine', 0.03, 0.13) },
    clock: (s) => { each(Math.round(s * 4), (i) => blip(i % 2 ? 1500 : 1800, 1400, 0.025, 'square', 0.012, i * 0.25)); each(4, (i) => blip(2100, 2080, 0.06, 'triangle', 0.02, s * 0.82 + i * 0.07)) },
    drone: (s) => { blip(140, 300, s, 'sawtooth', 0.012); blip(146, 308, s, 'sawtooth', 0.01) },
    ladder: () => each(4, (i) => blip(190 + i * 35, 120 + i * 35, 0.07, 'square', 0.022, i * 0.14)),
    'cool-box': () => { rustle(900, 0.12, 0.05); rustle(5200, 0.5, 0.018, 0.12) },
  }

  function power(off: boolean) {
    if (dark === off) return
    dark = off
    if (off) { blip(320, 35, 0.9, 'sawtooth', 0.05); for (const id of [...sizzles.keys()]) hush(id) } else blip(80, 420, 0.4, 'triangle', 0.045)
    settle()
  }
  function hush(id: number) {
    const gain = sizzles.get(id)
    sizzles.delete(id)
    if (!gain || !desk) return
    gain.gain.cancelScheduledValues(desk.ctx.currentTime)
    gain.gain.setTargetAtTime(0, desk.ctx.currentTime, 0.05)
  }

  return {
    get on() { return on },
    setOn(value) {
      on = value
      if (on) wake()
      desk?.master.gain.setTargetAtTime(on ? LOUD : 0, desk.ctx.currentTime, 0.05)
    },
    wake,
    setSong(id) {
      const next = id !== null && Object.hasOwn(SONGS, id) ? SONGS[id]! : null
      if (next === song) return
      song = next
      bar = 0
      settle()
    },
    mood(place, day) { current = moodFor(place, day); bar = 0; settle() },
    room(value) { inside = value; settle() },
    playEvent(event, speed = 1) {
      switch (event.type) {
        case 'seat': return steps(7, speed, true)
        case 'use':
          if (event.show?.returned) return effects.good()
          if (event.show?.problem === 'fuse') return effects.fuse()
          if (event.show?.problem === 'stuck') return knock(4)
          if (event.kind === 'again') return effects.wrong()
          return (tools[lookOfTool(event.tool)] ?? (() => blip(360, 420, 0.12, 'triangle', 0.035)))(event.ms / 1000 / speed, event.id)
        case 'done':
          hush(event.id)
          if (event.failed) blip(240, 110, 0.25, 'triangle', 0.05)
          return
        case 'plate': return event.plates > 1 ? effects.wrong() : effects.bell()
        case 'say': return blip(event.who === 'guest' ? 460 : 640, event.who === 'guest' ? 520 : 760, 0.09, 'sine', 0.025)
        case 'mood': return event.mood === 'happy' || event.mood === 'heart' ? effects.good() : blip(330, 240, 0.2, 'triangle', 0.04)
        case 'coin': return effects.coin()
        case 'chef':
          if (event.state === 'asked') rustle(2600, 0.12, 0.03)
          else if (event.state === 'yes') effects.good()
          else effects.meow()
          return
        case 'leave': steps(6, speed, false); return event.happy ? effects.coin() : undefined
        case 'power': if (event.state === 'warn') effects.flicker(); return power(event.state === 'off')
        case 'open': case 'over': return power(false)
      }
    },
    play(effect) { effects[effect]() },
    star(index) { blip(520 * 1.25 ** index, 530 * 1.25 ** index, 0.6, 'sine', 0.06) },
    power,
    dispose() {
      for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) removeEventListener(type, first)
      clearInterval(timer)
      void desk?.ctx.close()
      desk = null
      on = false
    },
  }
}
