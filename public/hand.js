/** The first act of every night: you are the robots. Five small games on one engine. */
const NAMES = ['Bolt', 'Pip', 'Mona']
const KEYS = [['1', 'q', 'a'], ['2', 'w', 's'], ['3', 'e', 'd']]
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v)

/** Each mode: guest() makes a lane, buttons() lists what you can do, press() does it. */
const MODES = {
  1: (k) => {
    const steps = [['chop', 'Chop', 'Chopping', 1300], ['fry', 'Fry', 'Frying', 2300], ['serve', 'Serve', 'Serving', 1700]]
    let first = true
    return {
      cuts: true,
      guest: () => ({ step: 0, sent: 0, stamped: false }),
      buttons: (lane) => [
        { label: lane.busy ? steps[lane.step][2] : lane.sent ? 'Serve again' : steps[lane.step][1], off: lane.busy, main: true },
        { label: lane.stamped ? 'Stamped' : 'Stamp, 2 coins', set: lane.stamped },
      ],
      press(lane, i, button) {
        if (button === 1) {
          if (lane.stamped) return
          if (lane.sent) return k.say('Too late to stamp. That plate went out without one.')
          lane.stamped = true; k.coins(-2); k.sound.good()
          return
        }
        const [tool, , , ms] = steps[lane.step]
        const returned = tool === 'serve' && lane.sent > 0 && lane.stamped
        if (tool === 'serve' && !returned) {
          k.scene.plates(i, ++lane.sent)
          if (lane.sent > 1) { k.bad(15); k.say(`${NAMES[i]} served the same order again. The guest won't pay for that.`) }
        }
        if (returned) { k.sound.good(); k.say(`${NAMES[i]} sees the stamp: this order already went out.`) }
        k.work(lane, i, tool, returned ? 700 : ms, { returned }, () => {
          if (++lane.step === 3) { lane.step = 2; k.paid(lane, i, 10) }
        })
      },
      // The first cut waits for a plate to go out, so nobody misses the point.
      cutNow: (lanes) => { const yes = !first || lanes.some((l) => l.busy && l.step === 2); if (yes) first = false; return yes },
      cutSay: (lanes) => lanes.some((l) => l.busy && l.step === 2) ? 'A plate went out, but the robot forgot it did.' : lanes.some((l) => l.busy) ? 'Unfinished steps start over. Finished ones are safe.' : 'Nothing was running, so nothing was lost.',
    }
  },

  2: (k) => {
    const dishes = shuffle([['pancakes', 0], ['eggs', 1], ['lobster', -1], ['omelette', 2], ['waffles', 1], ['oysters', -1], ['fritters', 0], ['burger', 2]])
    let n = 0
    const plate = (lane, i, what) => k.work(lane, i, 'serve', 700, { what }, () => {
      k.scene.plates(i, 1, what)
      if (what === 'toast' && lane.stuck >= 0) { k.bad(0); k.scene.mood(i, 'huh'); k.say(`The ${lane.dish} was there all along. The guest eats the toast, slowly.`); return k.paid(lane, i, 2) }
      k.paid(lane, i, what === 'toast' ? 6 : 12)
    })
    return {
      patience: 13_000,
      guest() { const [dish, stuck] = dishes[n++ % dishes.length]; return { dish, stuck, left: stuck, food: '' } },
      says: (lane) => `One ${lane.dish}, please.`,
      buttons: (lane) => [
        { label: lane.busy ? 'Working' : lane.food ? 'Serve' : lane.got ? 'Fry' : 'Open the pantry', off: lane.busy, main: true },
        { label: 'Make toast', off: lane.busy || !!lane.food },
      ],
      press(lane, i, button) {
        if (lane.busy) return
        if (button === 1) return void (!lane.food && k.work(lane, i, 'toast', 1100, {}, () => { lane.food = 'toast' }))
        if (lane.food) return plate(lane, i, lane.food)
        if (lane.got) return k.work(lane, i, 'fry', 1500, {}, () => { lane.food = lane.dish })
        const problem = lane.stuck < 0 ? 'empty' : lane.left > 0 ? 'stuck' : ''
        k.work(lane, i, 'fetch', 900, { problem, kind: problem ? 'bad' : 'ok' }, () => {
          if (!problem) { lane.got = true; return }
          lane.left--
          k.scene.feel(i, 'sad'); k.sound.wrong()
          k.say(problem === 'stuck' ? `The door is stuck. ${NAMES[i]} could pull again.` : `The ${lane.dish} shelf is empty. ${lane.asked ? 'Still empty.' : ''}`)
          lane.asked = true
        })
      },
    }
  },

  3: (k) => ({
    patience: 17_000,
    guest: () => ({ todo: 6, pans: 0, fried: 0, drinks: 0 }),
    buttons: (lane) => [
      lane.fried === 6 && lane.drinks === 2 ? { label: 'Carry it out', main: true, off: lane.serving }
        : { label: lane.todo ? `Add a pan, ${lane.todo} to go` : `${lane.pans} still frying`, main: true, off: !lane.todo },
      { label: ['Pour drinks', 'Pouring', 'Drinks ready'][lane.drinks], set: lane.drinks === 2, off: lane.drinks > 0 },
    ],
    press(lane, i, button) {
      if (button === 1) {
        if (lane.drinks) return
        lane.drinks = 1
        return k.also(lane, i, 'drinks', 2400, () => { lane.drinks = 2 })
      }
      if (lane.fried === 6 && lane.drinks === 2) {
        if (lane.serving) return
        lane.serving = true
        const quick = lane.waited < 8500
        return k.work(lane, i, 'serve', 600, { what: 'feast' }, () => { k.scene.plates(i, 1, 'feast'); if (quick) k.say(`${NAMES[i]}'s table can't believe how fast that was.`); k.paid(lane, i, quick ? 35 : 20) })
      }
      if (!lane.todo) return
      if (lane.pans === 3) {
        k.scene.fuse(i); k.sound.fuse(); k.drop(lane, i)
        lane.todo = 6 - lane.fried; lane.pans = 0; if (lane.drinks === 1) lane.drinks = 0
        k.bad(10); k.scene.feel(i, 'sad')
        return k.say(`Four pans, three burners. ${NAMES[i]}'s fuse blew, and the food in the pans is gone.`)
      }
      lane.todo--; lane.pans++
      k.also(lane, i, 'fry', 2200, () => { lane.pans--; lane.fried++ })
    },
  }),

  4: (k) => {
    const cravings = ['something warm', 'a surprise', 'something green', 'comfort food', 'something spicy', 'something crunchy']
    const notes = ['Less salt', 'No raisins', 'Smaller portion', 'More butter', 'Fewer flowers']
    const first = ['Moonlit', 'Smoky', 'Velvet', 'Upside-down', 'Thunder', 'Lazy', 'Golden', 'Secret'], second = ['noodles', 'stew', 'pie', 'soup', 'dumplings', 'risotto']
    let n = 0
    const invent = (lane, i) => k.work(lane, i, 'invent', 1200, {}, () => { lane.plan = `${pick(first)} ${pick(second)}`; lane.follows = !!lane.note; lane.say = lane.plan })
    return {
      patience: 24_000,
      guest: () => ({ craving: cravings[n++ % 6], wants: n % 2 ? pick(notes) : '' }),
      says: (lane) => `I'd like ${lane.craving}.`,
      buttons: (lane) => [
        { label: lane.busy ? 'Working' : lane.waiting ? 'The chef is reading' : lane.yes ? 'Serve' : lane.plan ? 'Ask the chef' : lane.note ? 'Invent again' : 'Invent a dish', main: true, off: lane.busy || lane.waiting },
        { label: 'Serve without asking', off: lane.busy || lane.waiting || !lane.plan || lane.yes },
      ],
      press(lane, i, button) {
        if (lane.busy || lane.waiting) return
        const serve = () => k.work(lane, i, 'serve', 800, {}, () => {
          k.scene.plates(i, 1)
          if (lane.yes) return k.paid(lane, i, 15)
          k.scene.chef('no'); k.sound.meow(); k.bad(10); k.scene.mood(i, 'huh')
          k.chefSay('I never approved that.')
          k.paid(lane, i, 0)
        })
        if (button === 1) return void (lane.plan && !lane.yes && serve())
        if (lane.yes) return serve()
        if (!lane.plan) return invent(lane, i)
        lane.waiting = true
        k.scene.chef('read', 1)
        k.also(lane, i, '', 2400, () => {
          lane.waiting = false
          if (lane.wants && !lane.follows) {
            lane.note = lane.wants; lane.plan = ''; lane.say = ''
            k.scene.chef('no', -1); k.sound.meow(); k.chefSay(`${NAMES[i]}: ${lane.wants.toLowerCase()}, please.`)
          } else { lane.yes = true; k.scene.chef('yes', -1); k.sound.good(); k.chefSay(`${NAMES[i]}: yes. Serve exactly that.`) }
        })
      },
    }
  },

  5: (k) => {
    const TOOLS = [
      { id: 'book', bad: 'Gets data', good: 'Find their last order' },
      { id: 'allergens', bad: 'Checks something', good: 'List allergens in a dish' },
      { id: 'bill', bad: 'Handles it', good: 'Print a table\'s bill' },
    ]
    const guests = shuffle([
      ["I'm Ana. What did I have last time?", 'book', 'Dumplings, as always.'], ['Is the satay safe with a nut allergy?', 'allergens', 'No! It has nuts.'], ['Can we pay? Table 4.', 'bill', '32 coins, please.'],
      ['The same as last time, please.', 'book', 'Two curries, coming up.'], ['Does the curry contain milk?', 'allergens', 'Yes, it does.'], ['What do we owe you?', 'bill', '56 coins, please.'],
      ['What was that great thing I ordered?', 'book', 'The lasagna!'], ['No gluten for me. Dumplings?', 'allergens', 'Better not.'], ['Table 12 is leaving!', 'bill', '56 coins, please.'],
    ])
    const silly = { book: 'You had soup in 1987.', allergens: 'You contain traces of nuts.', bill: 'That will be 400 coins.' }
    let n = 0, clear = false
    return {
      patience: 11_000,
      guest() { const [text, tool, answer] = guests[n++ % guests.length]; return { text, tool, answer, order: clear ? TOOLS : shuffle(TOOLS) } },
      says: (lane) => lane.text,
      half() { clear = true; k.lanes().forEach((l) => { l.order = TOOLS }); k.sound.good(); k.say('The day manager walks in and writes proper labels.') },
      buttons: (lane) => lane.order.map((tool) => ({ label: clear ? tool.good : tool.bad, off: lane.busy })),
      press(lane, i, button) {
        if (lane.busy) return
        const tool = lane.order[button]
        k.work(lane, i, tool.id, 900, {}, () => {
          const right = tool.id === lane.tool
          lane.say = right ? lane.answer : silly[tool.id]
          if (right) { k.scene.mood(i, 'heart'); k.scene.feel(i, 'happy'); return k.paid(lane, i, 12) }
          k.bad(5); k.scene.mood(i, 'huh'); k.scene.feel(i, 'sad'); k.paid(lane, i, 0)
        })
      },
    }
  },
}

export function playByHand({ night, scene, sound, say, speak, controls, hud, setPower, over }) {
  const seconds = 45
  let coins = 10, served = 0, badCount = 0, left = seconds, look = Math.floor(Math.random() * 7), last = performance.now(), phase = 0, nextCut = 8, halfway = false, running = true
  let lanes = []

  const k = {
    scene, sound, say,
    lanes: () => lanes,
    chefSay: (text) => speak('chef', 1, text, 2200),
    coins(change) { coins = Math.max(0, coins + change) },
    bad(cost) { badCount++; coins = Math.max(0, coins - cost); sound.wrong() },
    /** One job that keeps the robot busy. */
    work(lane, i, tool, ms, show, done) {
      const id = scene.use(i, tool, ms, show)
      lane.busy = true
      if (!show.returned) sound.play(tool)
      lane.jobs.push({ left: ms, id, done: () => { lane.busy = false; done() } })
    },
    /** A job that runs beside the others. */
    also(lane, i, tool, ms, done) {
      const id = tool ? scene.use(i, tool, ms) : null
      if (tool) sound.play(tool)
      lane.jobs.push({ left: ms, id, done })
    },
    drop(lane, i) { for (const job of lane.jobs) if (job.id) scene.done(i, job.id); lane.jobs = []; lane.busy = false },
    paid(lane, i, amount) {
      if (amount) { coins += amount; scene.coin(i); sound.coin() }
      served++
      k.go(lane, i, amount > 0)
    },
    go(lane, i, happy) { lane.gone = 1100; k.drop(lane, i); setTimeout(() => running && scene.leave(i, happy), 350) },
  }
  const mode = MODES[night](k)

  function newGuest(i) {
    lanes[i] = { jobs: [], busy: false, gone: 0, waited: 0, ...mode.guest() }
    scene.seat(i, look++, !!mode.says)
    if (mode.says) speak('guest', i, mode.says(lanes[i]), 0)
  }

  controls.innerHTML = NAMES.map((name, i) => `<div class="robot"><div class="name"><span>${name}</span><i class="wait"><b></b></i></div><div class="keys" data-lane="${i}"></div></div>`).join('')
  const boxes = [...controls.querySelectorAll('.keys')], waits = [...controls.querySelectorAll('.wait b')]

  function paint() {
    hud(`${coins} coins`, `${Math.max(0, Math.ceil(left))}s to morning`)
    lanes.forEach((lane, i) => {
      const html = lane.gone ? '<button disabled>Next guest</button>'
        : mode.buttons(lane).map((b, n) => `<button data-n="${n}" class="${b.main ? 'main' : ''} ${b.off ? 'off' : ''} ${b.set ? 'set' : ''}"><span>${b.label}</span><kbd>${KEYS[i][n].toUpperCase()}</kbd></button>`).join('')
      // Rewriting a button under the pointer would eat the click.
      if (boxes[i].dataset.html !== html) { const focus = boxes[i].contains(document.activeElement) ? document.activeElement.dataset.n : null; boxes[i].innerHTML = html; boxes[i].dataset.html = html; if (focus !== null) boxes[i].querySelector(`[data-n="${focus}"]`)?.focus() }
      waits[i].parentElement.hidden = !mode.patience
      if (mode.patience) { const share = lane.gone ? 0 : Math.max(0, 1 - lane.waited / mode.patience); waits[i].style.width = `${share * 100}%`; waits[i].className = share < 0.3 ? 'low' : '' }
      if (lane.say !== lane.said) { lane.said = lane.say; if (lane.say) speak('robot', i, lane.say, 0); else speak('robot', i, '', 0) }
    })
  }

  function press(i, n) {
    const lane = lanes[i]
    if (!running || !lane || lane.gone) return
    if (scene.state.power === 'off') return say('No power. Wait for the lights.')
    const button = mode.buttons(lane)[n]
    if (!button || button.off) return
    mode.press(lane, i, n)
    paint()
  }
  const click = (event) => { const b = event.target.closest('button'); if (b?.dataset.n) press(Number(b.parentElement.dataset.lane), Number(b.dataset.n)) }
  const key = (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
    KEYS.forEach((row, i) => { const n = row.indexOf(event.key.toLowerCase()); if (n >= 0) press(i, n) })
  }
  controls.addEventListener('click', click)
  addEventListener('keydown', key)

  function stop(report) {
    if (!running) return
    running = false
    controls.removeEventListener('click', click)
    removeEventListener('keydown', key)
    controls.innerHTML = ''
    if (report) over({ coins, served, bad: badCount })
  }

  function tick(now) {
    if (!running) return
    // A hidden tab pauses the night instead of losing it.
    const dt = Math.min(100, now - last)
    last = now; left -= dt / 1000; phase += dt / 1000
    if (!halfway && left < seconds / 2) { halfway = true; mode.half?.() }
    const power = scene.state.power
    if (mode.cuts) {
      if (power === 'on' && phase > nextCut && (phase > 16 || mode.cutNow(lanes))) { phase = 0; setPower('warn') }
      else if (power === 'warn' && phase > 1) {
        const text = mode.cutSay(lanes)
        phase = 0; setPower('off'); lanes.forEach((lane, i) => k.drop(lane, i)); say(text)
      } else if (power === 'off' && phase > 1.2) { phase = 0; nextCut = 5 + Math.random() * 4; setPower('on') }
    }
    lanes.forEach((lane, i) => {
      if (lane.gone) { lane.gone -= dt; if (lane.gone <= 0) newGuest(i); return }
      lane.waited += dt
      for (const job of [...lane.jobs]) {
        job.left -= dt
        if (job.left > 0 || !lane.jobs.includes(job)) continue
        lane.jobs.splice(lane.jobs.indexOf(job), 1)
        if (job.id) scene.done(i, job.id)
        job.done()
      }
      if (mode.patience && !lane.gone && lane.waited > mode.patience && !lane.serving) {
        k.bad(5); if (lane.waiting) scene.chef('read', -1)
        say(`${NAMES[i]}'s guest gave up waiting.`); k.go(lane, i, false)
      }
    })
    paint()
    if (left <= 0) return stop(true)
    requestAnimationFrame(tick)
  }
  for (let i = 0; i < 3; i++) newGuest(i)
  paint()
  requestAnimationFrame(tick)
  return { stop: () => stop(false) }
}
