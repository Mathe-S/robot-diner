import { playByHand } from './hand.js'
import { NIGHTS } from './nights.js'
import { createScene, SEAT_X } from './scene.js'
import { createSound } from './sound.js'

const $ = (id) => document.getElementById(id)
const NAMES = ['Bolt', 'Pip', 'Mona']
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const say = (text) => { $('say').textContent = text }

// ---------- what you have earned so far ----------
const saved = JSON.parse(localStorage.getItem('robot-diner') ?? '{}')
const remember = (patch) => localStorage.setItem('robot-diner', JSON.stringify(Object.assign(saved, patch)))
saved.nights ??= {}
if (saved.stars) {
  // Stars from the first version of the game count for night one.
  saved.nights[1] ??= { stars: [!!saved.stars.fed, !!saved.stars.noRepeats, !!saved.stars.noDoubles] }
  delete saved.stars
  remember({})
}
const starsOf = (n) => saved.nights[n]?.stars ?? [false, false, false]
const countOf = (n) => starsOf(n).filter(Boolean).length
const isOpen = (n) => n === 1 || countOf(n - 1) >= 2 || countOf(n) > 0
const starRow = (stars) => `<span class="star" role="img" aria-label="${stars.filter(Boolean).length} of 3 stars">${stars.map((on) => (on ? '<i>★</i>' : '★')).join('')}</span>`

const scene = createScene($('scene'))
const sound = createSound($('sound'), saved.sound !== false, (on) => remember({ sound: on }))
let current = 1
let hand = null
let night = null

// ---------- the stage ----------
const bubbles = new Map()
function speak(who, seat, text, ms = 2600) {
  const key = who + (who === 'chef' ? '' : seat)
  clearTimeout(bubbles.get(key)?.timer)
  bubbles.get(key)?.node.remove()
  bubbles.delete(key)
  if (!text) return
  const node = document.createElement('div')
  node.className = who
  node.textContent = text
  node.style.left = `${(SEAT_X[seat] / 480) * 100}%`
  $('speech').append(node)
  bubbles.set(key, { node, timer: ms ? setTimeout(() => speak(who, seat, ''), ms) : 0 })
}
function hush(seat) {
  for (const who of ['guest', 'robot']) for (const i of seat === undefined ? [0, 1, 2] : [seat]) speak(who, i, '')
  if (seat === undefined) speak('chef', 0, '')
}
function hud(left, right) {
  if ($('hud-left').textContent !== left) $('hud-left').textContent = left
  if ($('hud-right').textContent !== right) $('hud-right').textContent = right
}
function setPower(state) {
  scene.power(state)
  $('hud-power').className = state
  $('hud-power').textContent = { on: '', warn: 'The lights are flickering', off: 'Power cut' }[state]
  if (state === 'warn') sound.flicker()
  sound.power(state === 'off')
}
/** Shows one part of the game and puts the rest away. */
function view({ title = false, hudOn = false, controls = false, panel = '', card = '', rail = false } = {}) {
  hand?.stop()
  hand = null
  scene.clear()
  hush()
  setPower('on')
  say('')
  $('title').hidden = !title
  $('hud').hidden = !hudOn
  $('controls').hidden = !controls
  $('rail').hidden = !rail
  $('home').hidden = title
  $('card').hidden = !card
  $('card').innerHTML = card
  $('panel').hidden = !panel
  $('panel').innerHTML = panel
}
function show(panel) { $('panel').innerHTML = panel; $('panel').hidden = false }

// ---------- choosing a night ----------
function home() {
  const total = NIGHTS.reduce((sum, _, i) => sum + countOf(i + 1), 0)
  const latest = NIGHTS.findLastIndex((_, i) => isOpen(i + 1)) + 1
  scene.theme(latest)
  sound.night(latest)
  view({ title: true, rail: true })
  $('title').querySelector('p').textContent = total === 15 ? 'Fifteen stars. The diner runs itself now.' : total ? `${total} of 15 stars` : 'Run the night shift. Learn Mastra.'
  $('rail').innerHTML = NIGHTS.map((n, i) => {
    const open = isOpen(i + 1)
    return `<button class="ticket" data-night="${i + 1}" aria-disabled="${!open}"><small>Night ${i + 1}</small><b>${n.title}</b><span>${open ? n.topic : `Earn 2 stars on night ${i} first`}</span>${open ? starRow(starsOf(i + 1)) : ''}</button>`
  }).join('')
}
$('rail').onclick = (event) => {
  const ticket = event.target.closest('.ticket')
  if (!ticket) return
  if (ticket.getAttribute('aria-disabled') === 'true') { sound.wrong(); return say(`Night ${ticket.dataset.night} opens with 2 stars on the night before.`) }
  sound.wake()
  arrive(Number(ticket.dataset.night))
}
$('rail').onpointerover = (event) => { const n = event.target.closest('.ticket')?.dataset.night; if (n && scene.state.shown !== n) { scene.state.shown = n; scene.theme(n) } }
$('home').onclick = () => { if (night) return say('The night is still running. It ends by itself.'); home() }

function arrive(n) {
  current = n
  scene.theme(n)
  sound.night(n)
  const { title, intro } = NIGHTS[n - 1]
  view({ card: `<h2>${title}</h2><p>${intro}</p><div class="row"><button class="main" id="begin">Open the diner</button><button id="skip">Go to the workshop</button></div>` })
  $('stage').scrollIntoView({ block: 'start' })
  $('begin').onclick = openByHand
  $('skip').onclick = () => workshop()
  $('begin').focus({ preventScroll: true })
}

// ---------- act one: by hand ----------
const RULES = [
  'Chop, fry, serve. A stamp costs 2 coins and protects one order from the dark.',
  'Open the pantry, fry, serve. Or give up and make toast.',
  'Six pans and drinks for every table. Never more than three pans at once.',
  'Invent, ask the chef, then serve.',
  'Read the question and pick a tool.',
]
function openByHand() {
  view({ hudOn: true, controls: true })
  hand = playByHand({ night: current, scene, sound, say, speak, hud, setPower, controls: $('controls'), over: morning })
  say(RULES[current - 1])
}
function morning(stats) {
  hand = null
  const n = NIGHTS[current - 1]
  view({
    panel: `<h2>Morning</h2>
    <div class="numbers"><div><b>${stats.served}</b>guests served</div><div><b class="${stats.bad ? 'bad' : 'good'}">${stats.bad}</b>${n.bad}</div><div><b>${stats.coins}</b>coins</div></div>
    <p class="lead">${n.morning(stats)} Tomorrow the robots do it without you. You write the instructions.</p>
    <div class="row"><button class="main" id="teach">Teach the robots</button><button id="again">Play again</button></div>`,
  })
  $('teach').onclick = () => workshop()
  $('again').onclick = openByHand
}

// ---------- act two: the workshop ----------
let disk = '', ran = ''
const drafts = {}
function highlight(code) {
  const token = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b(import|from|export|const|let|async|await|return|if|else|new|throw|function|for|of|true|false|null|undefined)\b|\b([A-Za-z_$][\w$]*)(?=\()/g
  let html = '', at = 0
  for (const m of code.matchAll(token)) {
    html += escape(code.slice(at, m.index)) + `<span class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'f'}">${escape(m[0])}</span>`
    at = m.index + m[0].length
  }
  return html + escape(code.slice(at)) + '\n'
}

/** The start and end of the lines the selection touches, without the last newline. */
function lines({ value, selectionStart, selectionEnd }) {
  const from = value.lastIndexOf('\n', selectionStart - 1) + 1
  const last = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd
  const next = value.indexOf('\n', last)
  return { from, to: next < 0 ? value.length : next }
}

function copyLineDown(code) {
  const { from, to } = lines(code)
  const { selectionStart, selectionEnd } = code
  const text = '\n' + code.value.slice(from, to)
  code.setSelectionRange(to, to)
  // insertText keeps the browser's undo history.
  document.execCommand('insertText', false, text)
  code.setSelectionRange(selectionStart + text.length, selectionEnd + text.length)
}

function selectLine(code) {
  const { from, to } = lines(code)
  if (to < code.value.length) code.setSelectionRange(from, to + 1)
  else code.setSelectionRange(Math.max(0, from - 1), to)
}

function cutLine(code) {
  selectLine(code)
  const text = code.value.slice(code.selectionStart, code.selectionEnd)
  if (document.execCommand('cut')) return
  navigator.clipboard?.writeText(text).catch(() => {})
  document.execCommand('delete')
}

// Lines with an error. They move with the code, and go out once you change the line.
let marks = [], painted = ''
function moveMarks(value) {
  if (value === painted) return
  const was = painted.split('\n'), now = value.split('\n')
  painted = value
  let top = 0, end = 0
  const most = Math.min(was.length, now.length)
  while (top < most && was[top] === now[top]) top++
  while (end < most - top && was[was.length - 1 - end] === now[now.length - 1 - end]) end++
  for (const mark of marks) {
    if (mark.fixed || mark.line <= top) continue
    if (mark.line > was.length - end) mark.line += now.length - was.length
    else mark.fixed = true
  }
  listProblems()
}

/** The bands behind the code, and a wavy line under the word with the error. */
function markup(value) {
  const rows = value.split('\n')
  const wide = (text) => [...text].reduce((n, c) => n + (c === '\t' ? 2 - (n % 2) : 1), 0)
  const live = marks.filter((mark) => !mark.fixed && mark.line <= rows.length)
  return [...new Set(live.map((mark) => mark.line))].map((line) => `<i class="band" style="--line:${line - 1}"></i>`).join('')
    + live.map(({ line, column }) => {
      const row = rows[line - 1]
      const word = /^(?:[\w$]+|'[^']*'|"[^"]*")/.exec(row.slice(column - 1))?.[0] ?? ' '
      return `<i class="wave" style="--line:${line - 1};--from:${wide(row.slice(0, column - 1))};--wide:${wide(word)}"></i>`
    }).join('')
}

function listProblems() {
  $('problems').innerHTML = marks.length ? `<h3>Fix this before opening</h3>${marks.map((p, i) => `<p class="${p.fixed ? 'fixed' : ''}">${p.fixed ? '<b>Changed</b>' : `<button class="quiet" data-mark="${i}">Line ${p.line}</button>`} ${escape(p.text)}</p>`).join('')}` : ''
}

function showProblems(problems) {
  const code = $('code')
  if (!code) return
  marks = problems.map((p) => ({ ...p }))
  painted = code.value
  listProblems()
  const reveal = (line) => { code.scrollTop = Math.max(0, (line - 6) * 21) }
  if (marks.length) { reveal(Math.min(...marks.map((mark) => mark.line))); code.scrollLeft = 0 }
  code.onscroll()
  $('problems').onclick = (event) => {
    const mark = marks[event.target.dataset?.mark]
    if (!mark) return
    const start = code.value.split('\n').slice(0, mark.line - 1).join('\n').length + (mark.line > 1 ? 1 : 0) + mark.column - 1
    code.focus()
    code.setSelectionRange(start, start)
    reveal(mark.line)
  }
}

/** The lines around an error, for the receipt. */
function excerpt({ line }) {
  const rows = disk.split('\n')
  const from = Math.max(0, line - 3)
  return `<pre class="excerpt" tabindex="0" aria-label="Your recipe around line ${line}">${rows.slice(from, line + 2).map((row, i) => `<span class="${from + i + 1 === line ? 'hit' : ''}"><small>${String(from + i + 1).padStart(3)}</small>${highlight(row).trimEnd() || ' '}</span>`).join('')}</pre>`
}

async function api(method, url, body) {
  const res = await fetch(`${url}?night=${current}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status, problems: data.problems })
  return data
}

async function workshop(problems = []) {
  const n = NIGHTS[current - 1]
  try { disk = (await api('GET', '/api/recipe')).code }
  catch { return say('The diner server is not answering. Start it again with npm run play.') }
  const stars = starsOf(current)
  view({
    panel: `<div class="shop">
    <div class="brief">
      <h2>${n.title}</h2>
      <p>${n.brief}</p>
      <ul class="goals">${n.goals.map(([name, text], i) => `<li><b class="star ${stars[i] ? 'on' : ''}" role="img" aria-label="${stars[i] ? 'Earned' : 'Not earned yet'}">★</b><div><b>${name}</b><span>${text}</span></div></li>`).join('')}</ul>
      <div>${n.hints.map(([title, text, code]) => `<details><summary>${title}</summary><p>${escape(text)}</p><pre>${highlight(code)}</pre></details>`).join('')}
        <details id="answer"><summary>Show the answer</summary><p>One way to earn all three stars. Yours can look different.</p><pre></pre><div class="row actions"><button id="use-answer">Put it in the editor</button></div></details></div>
      <p class="soft">In the Mastra docs: <a href="${n.docs[1]}" target="_blank" rel="noreferrer">${n.docs[0]}</a></p>
    </div>
    <div>
      <div class="file"><code>nights/0${current}/recipe.ts</code><span id="dirty"></span></div>
      <div class="editor"><pre id="paint" aria-hidden="true"></pre><textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Recipe code"></textarea></div>
      <div class="row actions"><button class="main" id="run">Save and run the night</button><button class="quiet" id="restore">Restore the starter recipe</button><button class="quiet" id="by-hand">Play by hand</button></div>
      <div id="problems" role="alert"></div>
      <p class="soft keys-help"><kbd>⌘⇧↓</kbd> copy the line below <kbd>⌘X</kbd> cut the whole line <kbd>⌘↵</kbd> save and run</p>
    </div></div>`,
  })
  const code = $('code')
  const mine = current
  const repaint = () => {
    if (!code.isConnected) return
    moveMarks(code.value)
    $('paint').innerHTML = markup(code.value) + highlight(code.value)
    $('paint').style.setProperty('--full', `${code.scrollWidth}px`)
    $('paint').scrollTop = code.scrollTop
    $('paint').scrollLeft = code.scrollLeft
    $('dirty').textContent = code.value === disk ? 'Saved' : 'Not saved yet'
    drafts[mine] = code.value === disk ? undefined : code.value
  }
  code.value = drafts[current] ?? disk
  code.oninput = repaint
  code.onscroll = repaint
  code.onkeydown = (event) => {
    // Escape first, then Tab leaves the editor for keyboard users.
    if (event.key === 'Escape') { code.dataset.leave = '1'; return }
    if (event.key === 'Tab' && !event.shiftKey && !code.dataset.leave) { event.preventDefault(); document.execCommand('insertText', false, '  ') }
    delete code.dataset.leave
    const command = event.metaKey || event.ctrlKey
    if (command && event.shiftKey && event.key === 'ArrowDown') { event.preventDefault(); copyLineDown(code) }
    if (command && !event.shiftKey && event.key.toLowerCase() === 'x' && code.selectionStart === code.selectionEnd) { event.preventDefault(); cutLine(code) }
    if (command && event.key === 'Enter') { event.preventDefault(); runNight() }
  }
  $('run').onclick = runNight
  $('by-hand').onclick = openByHand
  $('answer').ontoggle = async () => {
    const box = $('answer').querySelector('pre')
    if (!$('answer').open || box.textContent) return
    const answer = (await api('GET', '/api/answer')).code
    box.innerHTML = highlight(answer)
    $('use-answer').onclick = () => {
      code.focus()
      code.select()
      document.execCommand('insertText', false, answer)
      code.setSelectionRange(0, 0)
      code.scrollTop = 0
      say('The answer is in the editor. Undo brings your own code back.')
    }
  }
  let armed = false
  $('restore').onclick = async () => {
    if (!armed) { armed = true; $('restore').textContent = 'Replace my code? Click again'; return }
    disk = (await api('POST', '/api/recipe/restore')).code
    code.value = disk
    armed = false
    $('restore').textContent = 'Restore the starter recipe'
    say('Starter recipe restored. Your last saved version is in recipe.backup.ts.')
    repaint()
  }
  // The lines only fit the code that ran, not a newer version of it.
  showProblems(code.value === ran ? problems : [])
  $(marks.length ? 'code' : 'panel').scrollIntoView({ block: marks.length ? 'center' : 'start' })
}

addEventListener('focus', async () => {
  const code = $('code')
  if (!code || code.value !== disk) return
  const fresh = await api('GET', '/api/recipe').catch(() => null)
  if (fresh && fresh.code !== disk && $('code') === code) { disk = fresh.code; code.value = disk; code.oninput() }
})

// ---------- act three: the robots run the night ----------
async function runNight() {
  const code = $('code')
  if (!code || night) return
  showProblems([])
  night = { number: current, orders: 0, gone: 0, look: 0, bad: 0 }
  try {
    if (code.value !== disk) {
      await api('PUT', '/api/recipe', { code: code.value, base: disk })
      disk = code.value
      code.oninput()
    }
    ran = disk
    await api('POST', '/api/shift')
  } catch (error) {
    night = null
    if (error.problems) { sound.wrong(); say(''); showProblems(error.problems); return $('problems').scrollIntoView({ block: 'nearest' }) }
    return say(error.status === 409 && /disk/.test(error.message)
      ? 'recipe.ts was changed in another editor. Copy your code, then reload the page.'
      : error.message || 'The diner server is not answering.')
  }
  if (!night) return
  view({ hudOn: true })
  $('home').hidden = true
  hud(`0 of ${night.orders || '...'} guests done`, '')
  $('stage').scrollIntoView({ block: 'start' })
  say('The robots read your instructions and open the diner.')
}

const events = new EventSource('/events')
events.onmessage = ({ data }) => {
  const e = JSON.parse(data)
  if (!night) return
  if (e.type === 'over') return results(e.report)
  const who = NAMES[e.robot]
  const handle = {
    open() { night.orders = e.orders },
    seat() { scene.seat(e.robot, night.look++, !!e.says); if (e.says) speak('guest', e.robot, e.says, 0) },
    use() {
      scene.use(e.robot, e.tool, e.ms, { id: e.id, kind: e.kind, ...e.show })
      if (e.kind === 'again') { night.bad++; sound.wrong(); say(e.tool === 'serve' ? `${who} serves something that shouldn't go out.` : `${who} does the same work again.`) }
      else if (e.show?.returned) { sound.good(); say(`The counter knows ${who}'s stamp and hands the plate back.`) }
      else if (e.show?.problem === 'fuse') { if (!night.fuse) { night.fuse = true; say(`${who} put on too many pans.`) } scene.fuse(e.robot); sound.fuse() }
      else sound.play(e.tool)
      if (e.show?.name) speak('robot', e.robot, e.show.name, 0)
      if (e.tool === 'think') speak('robot', e.robot, '')
    },
    done() { scene.done(e.robot, e.id, e.failed); if (e.failed) say(`${who}: ${e.failed}`) },
    plate() { scene.plates(e.robot, e.plates, e.what); if (e.plates === 1) sound.bell() },
    say() { speak(e.who, e.robot, e.text, 0) },
    chef() {
      if (e.state === 'asked') { scene.chef('read', 1); return say(`${who} shows the chef: ${e.note}.`) }
      scene.chef(e.state, -1)
      sound[e.state === 'yes' ? 'good' : 'meow']()
      speak('chef', 1, e.state === 'yes' ? `${who}: yes.` : `${who}: ${e.note.toLowerCase()}!`, 1900)
    },
    leave() { night.gone++; hush(e.robot); if (e.happy) { scene.feel(e.robot, 'happy'); scene.coin(e.robot); sound.coin() } scene.leave(e.robot, e.happy) },
    power() { setPower(e.state); if (e.state === 'off') say('Power cut. The kitchen process was killed.') },
  }
  handle[e.type]?.()
  hud(`${night.gone} of ${night.orders} guests done`, night.bad ? `${night.bad} mistakes` : '')
}
events.onerror = () => {
  if (!night) return
  night = null
  view()
  say('Lost the diner server. Start it again with npm run play, then reload.')
}

function results(report) {
  current = night.number
  night = null
  const n = NIGHTS[current - 1]
  const chip = (w) => `<span class="chip ${w.cut ? 'bad' : w.kind}">${escape(w.label)}${w.cut ? ', power cut' : w.kind === 'again' ? ', again' : ''}</span>`
  if (report.broken) {
    view({ panel: `<div class="receipt"><h2>${report.failed ? 'The guests left hungry' : "The kitchen couldn't open"}</h2><p class="lead">${report.failed ? 'Something in your recipe stopped with an error, so the night ended early.' : 'Your recipe could not be loaded.'}</p><div class="error">${escape(report.broken)}</div>${report.at ? excerpt(report.at) : ''}<div class="row"><button class="main" id="fix">Back to the workshop</button></div></div>` })
    $('fix').onclick = () => workshop(report.at ? [{ ...report.at, text: report.broken }] : [])
    return $('panel').scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const count = report.goals.filter(Boolean).length
  const best = starsOf(current).map((had, i) => had || report.goals[i])
  saved.nights[current] = { stars: best }
  remember({})
  const more = current < NIGHTS.length && isOpen(current + 1)
  const label = (w) => (current === 4 && w.kind === 'again' ? { ...w, kind: 'bad' } : w)
  view({
    panel: `<div class="receipt">
    <div><p class="no">Robot Diner, night ${current}</p><h2>${count === 3 ? 'A perfect night' : count === 0 ? 'A rough night' : `${count} of 3 stars`}</h2></div>
    <div class="marks">${n.goals.map(([name, text], i) => `<div class="${report.goals[i] ? 'on' : ''}"><span class="star" role="img" aria-label="${report.goals[i] ? 'Earned' : 'Missed'}">★</span><h3>${name}</h3><p>${text}</p></div>`).join('')}</div>
    <p class="lead">${escape(report.verdict)}</p>
    <hr>
    <div class="scroll"><table class="log"><tbody>${report.rows.map((r) => `<tr><td>${escape(r.name)}</td><td>${r.work.map(label).map(chip).join('') || 'Never started'}</td><td class="${r.good ? '' : 'miss'}">${escape(r.result)}</td></tr>`).join('')}</tbody></table></div>
    ${report.exhibit ? `<hr><div class="note"><h3>${escape(report.exhibit.title)}</h3><p>${escape(report.exhibit.text)}</p><div>${report.exhibit.chips.map((c) => `<span class="chip ${c.good ? 'yes' : 'bad'}">${escape(c.text)}</span>`).join('')}</div><p class="soft">${escape(report.exhibit.after)}</p></div>` : ''}
    ${count === 3 ? `<hr><div class="note"><h3>Now a customer calls</h3><p>"${n.customer}" Answer out loud first.</p><details><summary>Compare with one good answer</summary><p>${n.reply}</p></details><p class="soft">Worth breaking your recipe for: ${n.experiment}</p></div>` : ''}
    <div class="row">${more && count >= 2 ? `<button class="main" id="next">Night ${current + 1}: ${NIGHTS[current].title}</button><button id="fix">Back to the workshop</button>` : '<button class="main" id="fix">Back to the workshop</button>'}<button id="all">All nights</button></div></div>`,
  })
  for (let i = 0; i < 3; i++) if (report.goals[i]) setTimeout(() => sound.star(i), 700)
  $('fix').onclick = () => workshop()
  $('all').onclick = home
  if ($('next')) $('next').onclick = () => arrive(current + 1)
  $('panel').scrollIntoView({ block: 'start', behavior: 'smooth' })
}

home()
