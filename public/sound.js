/** All sound is made here, live: effects, weather and a slow tune for each night. */
const CHORDS = {
  1: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 65]],
  2: [[50, 57, 60, 65], [46, 53, 57, 62], [53, 57, 60, 64], [48, 55, 58, 64]],
  3: [[52, 59, 62, 67], [57, 60, 64, 71], [50, 57, 60, 66], [55, 59, 62, 69]],
  4: [[53, 60, 64, 69], [52, 55, 59, 62], [50, 57, 60, 65], [48, 52, 55, 59]],
  5: [[48, 55, 59, 64], [57, 60, 64, 67], [53, 57, 60, 64], [55, 62, 65, 71]],
}
const BEAT = { 1: 0.78, 2: 0.9, 3: 0.5, 4: 0.95, 5: 0.7 }
const hz = (note) => 440 * 2 ** ((note - 69) / 12)

export function createSound(button, start, onChange) {
  let ctx, master, music, tone, weather, on = start, night = 1, bar = 0, next = 0, dark = false

  function wake() {
    if (ctx || !on) return
    ctx = new AudioContext()
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination)
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1500; tone.connect(master)
    music = ctx.createGain(); music.gain.value = 0.5; music.connect(tone)
    const noise = ctx.createBufferSource(), buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noise.buffer = buffer; noise.loop = true
    const soft = ctx.createBiquadFilter(); soft.type = 'bandpass'; soft.frequency.value = 900; soft.Q.value = 0.4
    weather = ctx.createGain(); weather.gain.value = 0
    noise.connect(soft).connect(weather).connect(master); noise.start()
    next = ctx.currentTime + 0.1
    setInterval(play, 120)
    outside()
  }
  const outside = () => weather?.gain.setTargetAtTime({ 1: 0.05, 2: 0.02, 3: 0.018, 4: 0.012, 5: 0.006 }[night], ctx.currentTime, 0.8)

  function note(pitch, at, length, volume, type = 'sine') {
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type; osc.frequency.value = hz(pitch)
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(music); osc.start(at); osc.stop(at + length + 0.05)
  }
  function play() {
    if (!on || document.hidden) { next = Math.max(next, ctx.currentTime + 0.1); return }
    const beat = BEAT[night]
    while (next < ctx.currentTime + 0.5) {
      const chord = CHORDS[night][Math.floor(bar / 4) % 4], step = bar % 4
      if (step === 0) { chord.forEach((n, i) => { note(n, next + i * 0.02, beat * 4, 0.07); note(n + 12, next + i * 0.02, beat * 1.4, 0.018, 'triangle') }); note(chord[0] - 12, next, beat * 2.4, 0.16) }
      if (step === 2) note(chord[0] - 12 + (night === 3 ? 7 : 0), next, beat * 1.4, 0.1)
      if (Math.random() < 0.55) note(chord[Math.floor(Math.random() * 4)] + 12, next + (Math.random() < 0.4 ? beat / 2 : 0), beat * 1.6, 0.05)
      bar++; next += beat
    }
  }

  function blip(from, to, length, type = 'triangle', volume = 0.06, delay = 0) {
    if (!on) return
    wake()
    const at = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type; osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(to, at + length)
    gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(master); osc.start(at); osc.stop(at + length)
  }
  const label = () => { button.textContent = on ? 'Sound on' : 'Sound off'; button.setAttribute('aria-pressed', on) }
  button.onclick = () => {
    on = !on
    if (on) wake()
    master?.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05)
    label(); onChange(on)
  }
  label()

  const knock = (n = 3) => { for (let i = 0; i < n; i++) blip(150, 70, 0.08, 'square', 0.035, i * 0.13) }
  const effects = {
    chop: () => { for (let i = 0; i < 4; i++) blip(240, 90, 0.06, 'square', 0.02, i * 0.24) },
    fry: () => blip(900, 420, 0.4, 'sawtooth', 0.01),
    serve: () => { blip(1320, 1300, 0.6, 'sine', 0.06); blip(1980, 1960, 0.5, 'sine', 0.025) },
    fetch: () => knock(2), toast: () => blip(420, 440, 0.1, 'triangle', 0.04), drinks: () => { for (let i = 0; i < 4; i++) blip(500 + i * 90, 760 + i * 90, 0.16, 'sine', 0.03, i * 0.2) },
    invent: () => [0, 4, 7, 12].forEach((n, i) => blip(hz(72 + n), hz(72 + n), 0.2, 'sine', 0.03, i * 0.08)),
    think: () => blip(620, 700, 0.12, 'sine', 0.025), book: () => blip(300, 260, 0.12, 'triangle', 0.04), allergens: () => blip(340, 300, 0.12, 'triangle', 0.04), bill: () => { for (let i = 0; i < 6; i++) blip(1400, 1300, 0.03, 'square', 0.012, i * 0.07) },
  }
  return {
    wake,
    night(n) { night = Number(n); bar = 0; if (ctx) outside() },
    play(name) { effects[name]?.() },
    bell: effects.serve,
    good() { blip(500, 700, 0.12); blip(700, 1000, 0.16, 'triangle', 0.05, 0.12) },
    wrong() { blip(300, 140, 0.3, 'square', 0.03) },
    coin() { blip(980, 990, 0.08, 'square', 0.02); blip(1310, 1320, 0.25, 'square', 0.02, 0.08) },
    fuse() { blip(1800, 60, 0.35, 'sawtooth', 0.05) },
    meow() { blip(520, 860, 0.16, 'triangle', 0.05); blip(860, 480, 0.28, 'triangle', 0.05, 0.16) },
    flicker() { blip(120, 80, 0.5, 'sawtooth', 0.025) },
    /** The tune sinks like a record player losing power, then climbs back. */
    power(off) {
      if (dark === off) return
      dark = off
      if (off) blip(320, 35, 0.9, 'sawtooth', 0.05); else blip(80, 420, 0.4, 'triangle', 0.045)
      if (ctx) { tone.frequency.setTargetAtTime(off ? 90 : 1500, ctx.currentTime, off ? 0.12 : 0.3); music.gain.setTargetAtTime(off ? 0.15 : 0.5, ctx.currentTime, 0.2) }
    },
    star(i) { blip(520 * 1.25 ** i, 530 * 1.25 ** i, 0.6, 'sine', 0.06, i * 0.35) },
  }
}
