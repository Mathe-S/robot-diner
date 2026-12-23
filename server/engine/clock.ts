/** Diner time. It can run fast, slow or stand still, and timers follow it. */
type Timer = { due: number; run: () => void; handle?: NodeJS.Timeout }

export class Clock {
  #speed: number
  #held = false
  #real = performance.now()
  #time = 0
  #timers = new Set<Timer>()

  constructor(speed = 1) { this.#speed = speed }

  get speed() { return this.#held ? 0 : this.#speed }
  now() { return this.#time + (performance.now() - this.#real) * this.speed }

  setSpeed(speed: number) { this.#change(() => { this.#speed = speed }) }
  hold(held: boolean) { if (held !== this.#held) this.#change(() => { this.#held = held }) }

  after(ms: number, run: () => void) {
    const timer: Timer = { due: this.now() + ms, run }
    this.#timers.add(timer)
    this.#arm(timer)
    return () => { clearTimeout(timer.handle); this.#timers.delete(timer) }
  }
  clear() {
    for (const timer of this.#timers) clearTimeout(timer.handle)
    this.#timers.clear()
  }

  #change(apply: () => void) {
    this.#time = this.now()
    this.#real = performance.now()
    apply()
    for (const timer of this.#timers) this.#arm(timer)
  }
  #arm(timer: Timer) {
    clearTimeout(timer.handle)
    if (!this.speed) return
    timer.handle = setTimeout(() => {
      this.#timers.delete(timer)
      timer.run()
    }, Math.max(0, (timer.due - this.now()) / this.speed))
  }
}
