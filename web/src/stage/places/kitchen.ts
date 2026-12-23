/** Week 1. A rainy evening in a kitchen that is open on two sides, like a doll's house. */
import * as THREE from 'three'
import { itemOf } from '../../../../shared/shop.ts'
import { picture, Spots } from '../kit/decals.ts'
import type { Frame } from '../kit/frame.ts'
import { booth, cabinet, CREAM, fairyLights, fridge, fridgeDoor, jar, jukebox, MINT, NIGHT, pendant, PEACH, plant, RED, STEEL, stool, stove, TEAL, tiles, wall, WOOD } from '../kit/furniture.ts'
import type { Kit } from '../kit/kit.ts'
import { clamp, ease, type Vec } from '../kit/math.ts'
import { GLOSS, METAL, Shape } from '../kit/shape.ts'
import { tremble } from '../cast/robot.ts'
import type { Station } from '../timeline.ts'
import type { Layout, StationLayout } from './layout.ts'
import type { Place } from './place.ts'

const X = [-2.75, 0.2, 3.15] as const
const TOP = 1.5
const BACK = -4.3
const FRIDGE = -1.17
const STOVE = 0.29

const station = (x: number): StationLayout => ({
  home: { x, z: -1.62, yaw: 0 },
  stove: { x: x - 0.8, z: -2.98, yaw: 1.42 },
  // A little to the left, so the camera can look past the robot into the open box.
  pantry: { x: x + FRIDGE - 0.12, z: -2.36, yaw: Math.PI - 0.18 },
  // One pan goes in the middle. A fourth has no burner and ends up on top.
  burner: (slot) => [x + STOVE + [0, 0.56, -0.56][slot % 3]!, 1.4 + Math.floor(slot / 3) * 0.24, BACK + 0.05 + Math.floor(slot / 3) * 0.12],
  board: [x - 0.08, TOP, -0.62],
  side: [x + 0.82, TOP, -0.5],
  bell: [x - 0.92, TOP, -0.52],
  plate: [x, TOP, 0.2],
  pantryHandle: [x + FRIDGE + 0.4, 1.32, BACK + 0.72],
  stool: [x, 1.08, 1.5],
  stoolYaw: Math.PI - 0.32,
})

const layout: Layout = {
  stations: [station(X[0]), station(X[1]), station(X[2])],
  chef: { at: [5.02, TOP, -0.2], yaw: 0.42 },
  door: [[10.4, -0.6, 3.3], [7.35, -0.6, 3.3], [6.55, 0.05, 3.3], [5.7, 0.05, 3.3]],
  laneIn: 2.75, laneOut: 3.75, floor: 0.05,
}

/** What lies flat or gives light throws no shadow, so the shadow light can skip it. */
function drawFloor(s: Shape) {
  s.box(13.4, 0.6, 10.4, '#56508a', [0, -0.31, 0], { round: 0.18, smooth: 3 }).with(tiles(12, 10))
  // the step from the street
  s.box(0.9, 0.3, 1.9, '#6a639e', [7.05, -0.46, 3.3], { round: 0.08, smooth: 2 }).box(1.05, 0.04, 1.6, TEAL, [5.35, 0.08, 3.3], { round: 0.02, rough: 1 }).box(0.85, 0.045, 1.4, '#357c82', [5.35, 0.081, 3.3], { round: 0.02, rough: 1 })
  s.with(fairyLights([-6.0, 4.62, 4.9], [-6.0, 4.62, -4.9], 24)).with(fairyLights([-5.9, 4.55, -4.94], [-3.1, 4.55, -4.94], 8)).with(fairyLights([3.2, 4.55, -4.94], [6.05, 4.55, -4.94], 8))
}

function drawRoom(s: Shape) {
  // walls: the back one whole, the left one with a wide window
  s.with(wall(12.4, 4.7), [0, 0, -5.1])
  s.box(0.24, 1.7, 10.2, TEAL, [-6.1, 0.85, 0])
  for (const z of [-3.9, 3.9]) s.box(0.24, 3, 2.4, PEACH, [-6.1, 3.2, z])
  s.box(0.24, 0.5, 5.6, PEACH, [-6.1, 4.45, 0]).box(0.46, 0.2, 10.4, RED, [-6.08, 4.75, 0], { round: 0.08, smooth: 2, ...GLOSS }).box(0.44, 0.15, 5.7, CREAM, [-6.03, 1.76, 0], { round: 0.05, smooth: 2 })
  for (let z = -4.6; z < 5; z += 0.62) s.box(0.03, 1.5, 0.035, '#357c82', [-5.97, 0.88, z], { round: 0.01 })
  for (const z of [-2.75, 0, 2.75]) s.box(0.2, 2.5, 0.13, CREAM, [-6.05, 3, z])
  s.box(0.16, 0.09, 5.4, CREAM, [-6.05, 3.35, 0]).box(0.2, 0.12, 5.6, CREAM, [-6.05, 4.2, 0])
  // the working line: a cold box and a stove for each robot
  X.forEach((x, i) => {
    s.with(fridge(), [x + FRIDGE, 0, BACK]).with(stove, [x + STOVE, 0, BACK])
    if (i === 0) s.with(plant('#ffe49a'), [x + FRIDGE - 0.2, 2.42, BACK - 0.1], 0, 0.9)
    if (i === 1) s.box(0.7, 0.34, 0.5, '#e8795a', [x + FRIDGE, 2.6, BACK - 0.1], { round: 0.09, smooth: 2 }).tube(0.13, 0.13, 0.03, CREAM, [x + FRIDGE - 0.14, 2.6, BACK + 0.16], { turn: [Math.PI / 2, 0, 0] }).tube(0.01, 0.01, 0.45, STEEL, [x + FRIDGE + 0.28, 2.95, BACK - 0.1], { turn: [0, 0, -0.35], sides: 6 })
    if (i === 2) for (const [dx, w, c] of [[-0.2, 0.5, WOOD], [0.24, 0.32, '#a4684a']] as const) s.box(w, 0.36, 0.44, c, [x + FRIDGE + dx, 2.6, BACK - 0.1], { round: 0.03 })
  })
  s.with(cabinet(1.5, 1), [5.28, 0, BACK]).with(plant(), [5.62, 1.3, BACK], 0, 1.15)
  for (const [i, c] of (['#fffaf0', MINT, '#fffaf0'] as const).entries()) s.tube(0.12, 0.09, 0.16, c, [4.86, 1.38 + i * 0.15, BACK + 0.1], GLOSS)
  // the hood, and shelves on both sides
  s.tube(0.5, 1.12, 0.62, STEEL, [X[1] + STOVE, 3.42, BACK - 0.05], { sides: 4, turn: [0, Math.PI / 4, 0], ...METAL }).box(1.62, 0.12, 1.62, '#aab0cc', [X[1] + STOVE, 3.08, BACK - 0.05], METAL).box(0.62, 1.1, 0.5, STEEL, [X[1] + STOVE, 4.2, BACK - 0.35], METAL)
  const rows = [['#e8795a', '#ffe49a', '#52b3c4', '#fffaf0', '#8fce62'], ['#fffaf0', RED, MINT, '#e9bb4f', '#a987d8']]
  rows.forEach((row, r) => {
    const y = 2.55 + r * 0.86
    s.box(2.7, 0.09, 0.55, WOOD, [3.72, y, BACK - 0.45], { round: 0.03, smooth: 2 })
    for (const x of [2.6, 4.84]) s.box(0.06, 0.24, 0.4, WOOD, [x, y - 0.14, BACK - 0.5])
    row.forEach((color, i) => s.with(jar(color, 0.32 + ((i * 7) % 3) * 0.08), [2.68 + i * 0.5, y + 0.05, BACK - 0.43]))
  })
  // pans on hooks between the hood and the menu
  s.tube(0.022, 0.022, 1.3, STEEL, [-1.42, 3.62, BACK - 0.55], { turn: [0, 0, Math.PI / 2], sides: 8, ...METAL })
  ;[[-1.85, 0.24], [-1.4, 0.19], [-1, 0.15]].forEach(([x, r]) => s.box(0.045, 0.4, 0.03, NIGHT, [x!, 3.4, BACK - 0.55]).tube(r!, r!, 0.07, '#6b6390', [x!, 3.2 - r!, BACK - 0.55], { turn: [Math.PI / 2, 0, 0], metal: 0.5, rough: 0.35 }))
  // the counter
  s.box(9.9, 1.3, 1.16, TEAL, [0.68, 0.7, -0.2], { round: 0.14, smooth: 3 }).box(10, 0.14, 1.2, '#2f6f76', [0.68, 0.1, -0.2])
  for (let i = 0; i < 10; i++) s.box(0.76, 0.84, 0.06, CREAM, [-3.72 + i * 0.978, 0.72, 0.39], { round: 0.025 }).box(0.56, 0.64, 0.03, '#f7e2bf', [-3.72 + i * 0.978, 0.72, 0.42], { round: 0.013 })
  s.box(10.3, 0.15, 1.62, CREAM, [0.68, 1.425, -0.2], { round: 0.07, smooth: 3, ...GLOSS }).box(10.34, 0.06, 1.66, STEEL, [0.68, 1.36, -0.2], METAL)
  for (const x of X) s.with(stool, [x, 0.05, 1.5])
  s.with(stool, [5.02, 0.05, 1.5])
  // on the counter: a bell per robot, sauces, napkins, a milkshake
  for (const x of X) s.tube(0.17, 0.19, 0.04, NIGHT, [x - 0.92, TOP + 0.02, -0.52]).dome(0.15, 0.5, '#e9bb4f', [x - 0.92, TOP + 0.04, -0.52], METAL).ball(0.03, STEEL, [x - 0.92, TOP + 0.21, -0.52], METAL)
  for (const x of [-1.24, 1.7]) {
    s.tube(0.07, 0.09, 0.3, RED, [x, TOP + 0.15, 0.18], GLOSS).cone(0.05, 0.12, RED, [x, TOP + 0.35, 0.18]).tube(0.07, 0.09, 0.3, '#e9bb4f', [x + 0.22, TOP + 0.15, 0.14], GLOSS).cone(0.05, 0.12, '#e9bb4f', [x + 0.22, TOP + 0.35, 0.14])
    s.box(0.2, 0.2, 0.16, STEEL, [x + 0.1, TOP + 0.1, -0.12], METAL).box(0.15, 0.1, 0.1, '#fffaf0', [x + 0.1, TOP + 0.22, -0.12])
  }
  s.dome(0.36, 0.5, '#e6f6ff', [-4.0, TOP + 0.13, -0.2], { rough: 0.08 }).tube(0.4, 0.4, 0.05, CREAM, [-4.0, TOP + 0.1, -0.2]).tube(0.1, 0.16, 0.1, CREAM, [-4.0, TOP + 0.04, -0.2]).ball(0.045, RED, [-4.0, TOP + 0.52, -0.2])
  s.with(booth, [-4.6, 0.05, 3.15]).with(jukebox, [-5.4, 0.05, -1.6], Math.PI / 2 - 0.12)
  for (const x of X) s.with(pendant(4.95), [x, 0, 0.35])
  // boards: the sign and the menu have pictures in front of them
  s.box(5.6, 1.28, 0.24, '#241f42', [0.2, 5.5, -5.05], { round: 0.2, smooth: 4 })
  for (const x of [-1.6, 2]) s.box(0.12, 0.5, 0.1, NIGHT, [x, 4.95, -5.1])
  s.box(2.06, 1.5, 0.09, WOOD, [-4.15, 3.55, -4.96], { round: 0.03 })
  // a clock
  s.tube(0.36, 0.36, 0.08, RED, [2.0, 4.02, -4.95], { turn: [Math.PI / 2, 0, 0], sides: 30, ...GLOSS }).tube(0.3, 0.3, 0.09, '#fffaf0', [2.0, 4.02, -4.94], { turn: [Math.PI / 2, 0, 0], sides: 30 })
  s.box(0.035, 0.22, 0.02, NIGHT, [2.0, 4.1, -4.885]).box(0.16, 0.035, 0.02, NIGHT, [2.06, 4.02, -4.885])
  // an exit sign with its own battery
  s.box(0.09, 0.3, 0.72, '#0f3a2e', [-5.94, 4.4, 4.1], { round: 0.03 }).box(0.03, 0.12, 0.42, '#8dffce', [-5.88, 4.4, 4.1], { glow: 1.1, battery: true })
}

const PINK = '#ff8fb0', MINT_GLOW = '#7fe0c3'
/** Neon letters in one colour, with a tube around them in another. */
const sign = (colour: string) => (pen: CanvasRenderingContext2D) => {
  const frame = colour === MINT_GLOW ? PINK : MINT_GLOW
  pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'
  pen.strokeStyle = frame; pen.shadowColor = frame; pen.shadowBlur = 22; pen.lineWidth = 7
  pen.beginPath(); pen.roundRect(38, 34, 1204, 212, 46); pen.stroke()
  pen.font = '128px "Lilita One", "Nunito Variable", system-ui, sans-serif'
  pen.fillStyle = colour; pen.shadowColor = colour; pen.shadowBlur = 38
  for (let i = 0; i < 3; i++) pen.fillText('Robot Diner', 640, 146)
  pen.shadowBlur = 0; pen.fillStyle = 'rgb(255 255 255 / .42)'; pen.fillText('Robot Diner', 640, 146)
}
function menu(pen: CanvasRenderingContext2D) {
  pen.fillStyle = '#20302c'; pen.fillRect(0, 0, 512, 370)
  pen.fillStyle = '#ffe49a'; pen.textAlign = 'center'; pen.font = '58px "Lilita One", system-ui, sans-serif'; pen.fillText('Today', 256, 72)
  pen.font = '600 33px "Nunito Variable", system-ui, sans-serif'
  ;[['Pancakes', 6], ['Burger', 9], ['Dumplings', 7], ['Waffles', 6]].forEach(([dish, price], i) => {
    const y = 138 + i * 56
    pen.fillStyle = '#d9ece2'; pen.textAlign = 'left'; pen.fillText(String(dish), 54, y)
    pen.fillStyle = '#ffb08c'; pen.textAlign = 'right'; pen.fillText(String(price), 458, y)
    pen.fillStyle = '#5f7f74'; pen.fillRect(236, y - 5, 178, 3)
  })
}

/** Moonlight that falls through the window onto the floor. Only the dark shows it. */
function moonbeam() {
  const shape = new THREE.BufferGeometry()
  const points: number[] = [], alpha: number[] = []
  for (const [z0, z1] of [[-2.65, -0.1], [0.1, 2.65]] as const) {
    const top = 4.15, low = 1.85, far = 4.9, drift = 1.1
    const a = [-5.9, top, z0], b = [-5.9, top, z1], c = [-5.9, low, z1], d = [-5.9, low, z0]
    const land = (p: number[]) => [p[0]! + far * (p[1]! / top), 0.09, p[2]! + drift * (p[1]! / top)]
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) {
      const lp = land(p), lq = land(q)
      points.push(...p, ...q, ...lp, ...q, ...lq, ...lp)
      alpha.push(0.5, 0.5, 0.06, 0.5, 0.06, 0.06)
    }
    const [la, lb, lc, ld] = [a, b, c, d].map(land)
    points.push(...la!, ...lb!, ...lc!, ...la!, ...lc!, ...ld!)
    alpha.push(1.5, 1.5, 1.5, 1.5, 1.5, 1.5)
  }
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  shape.setAttribute('color', new THREE.Float32BufferAttribute(alpha.flatMap((v) => [v, v, v]), 3))
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: '#7f9cff', vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }))
  mesh.renderOrder = 4
  return mesh
}

/** How far the fridge door is open, from what the robot is doing. */
function doorAngle({ tasks }: Station, t: number, calm: boolean) {
  const task = tasks.findLast((one) => one.tool === 'fetch' && one.at <= t)
  if (!task) return { angle: 0, jam: 0, empty: false }
  const s = Math.min(t, task.end?.at ?? Infinity) - task.at
  const k = clamp(s / Math.max(1, task.ms))
  const after = task.end ? t - task.end.at : 0
  if (task.show.problem === 'stuck') return { angle: after > 0 ? 0 : 0.05 * Math.max(0, Math.sin((s / 1000) * 11)), jam: after > 0 || calm ? 0 : tremble(t, 0.05), empty: false }
  const empty = task.show.problem === 'empty'
  const shut = empty ? ease((after - 500) / 350) : Math.max(ease((k - 0.8) / 0.2), task.end ? ease(after / 200) : 0)
  return { angle: 1.9 * ease((k - 0.12) / 0.3) * (1 - shut), jam: 0, empty }
}

function build(kit: Kit) {
  const root = new THREE.Group()
  const mesh = (draw: (s: Shape) => void, shadow: boolean) => {
    const shape = new Shape()
    draw(shape)
    const made = new THREE.Mesh((shadow ? shape : shape.withoutUndersides()).build(), kit.solid)
    made.castShadow = shadow
    made.receiveShadow = true
    return made
  }
  const room = mesh(drawRoom, true), floor = mesh(drawFloor, false)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(46, 40), new THREE.MeshStandardMaterial({ color: '#2a2850', roughness: 0.55 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.62
  ground.receiveShadow = true

  const plane = (w: number, h: number, map: THREE.Texture, at: Vec, transparent = false) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), transparent ? new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false }) : new THREE.MeshLambertMaterial({ map }))
    mesh.position.set(...at)
    root.add(mesh)
    return mesh
  }
  const letters = picture(1280, 280, sign(PINK), '128px "Lilita One"')
  let colour = PINK
  const neon = plane(5.6, 1.22, letters.texture, [0.2, 5.5, -4.92], true)
  const board = plane(1.86, 1.34, picture(512, 370, menu, '58px "Lilita One"').texture, [-4.15, 3.55, -4.905])
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.4), new THREE.MeshBasicMaterial({ color: '#8fb0ff', transparent: true, opacity: 0.12, depthWrite: false }))
  glass.rotation.y = Math.PI / 2
  glass.position.set(-6.1, 3, 0)
  const beam = moonbeam()
  const signLight = new THREE.PointLight('#ff6f9c', 0, 8)
  signLight.position.set(0.2, 5.3, -4)
  const kitchenLight = new THREE.PointLight('#ffd9a0', 0, 10)
  kitchenLight.position.set(0.2, 3.5, -2.7)
  const pilot = new THREE.PointLight('#62a8ff', 0, 5.5)
  pilot.position.set(0.4, 1.95, -3.5)

  // Light on the wet street, and soft shade under things that stand on the floor.
  const wet = new Spots(5, true, 0.55)
  const shade = new Spots(24, false, 0.42)
  root.add(room, floor, ground, glass, beam, signLight, kitchenLight, pilot, wet.mesh, shade.mesh)

  kit.define('fridge-door', fridgeDoor(), 3)
  kit.define('groceries', (s) => {
    const colors = ['#e8795a', '#ffe49a', '#8fce62', '#fffaf0', '#52b3c4', RED]
    for (let shelf = 0; shelf < 3; shelf++) for (let i = 0; i < 4; i++) { const h = 0.2 + ((i * 5 + shelf * 3) % 4) * 0.045; s.box(0.17, h, 0.15, colors[(i + shelf * 2) % 6]!, [-0.31 + i * 0.205, [0.77, 1.32, 1.87][shelf]! + h / 2, 0.44], { round: 0.03 }) }
  }, 3)
  kit.define('cobweb', (s) => { for (const a of [0.1, 0.55, 1.0, 1.45]) s.box(0.42, 0.008, 0.008, '#e6e2f2', [-0.42 + Math.cos(a) * 0.21, 2.24 - Math.sin(a) * 0.21, 0.47], { turn: [0, 0, -a] }); for (const r of [0.14, 0.26, 0.37]) s.ring(r, 0.005, '#e6e2f2', [-0.42, 2.24, 0.47], { arc: Math.PI / 2, turn: [0, 0, -Math.PI / 2] }) }, 3)

  const neonOn = new THREE.Color('#ffffff'), neonOff = new THREE.Color('#41395a')
  return {
    root,
    update(kit: Kit, { scene, t, lit, dark, calm, wall, wearing }: Frame, each: number[]) {
      const night = 1 - lit
      const wanted = itemOf(wearing.neon)?.colour ?? PINK
      if (wanted !== colour) { colour = wanted; letters.redraw(sign(colour)); signLight.color.set(colour) }
      ;(neon.material as THREE.MeshBasicMaterial).color.lerpColors(neonOff, neonOn, lit)
      signLight.intensity = 16 * lit
      kitchenLight.intensity = 30 * lit
      pilot.intensity = 7 * night
      const rise = dark === null ? 0 : ease((dark - 250) / 1400)
      ;(beam.material as THREE.MeshBasicMaterial).opacity = 0.17 * rise * night
      ;(glass.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.12 * night

      X.forEach((x, i) => {
        const { angle, jam, empty } = doorAngle(scene.stations[i]!, t, calm)
        const fx = x + FRIDGE
        kit.put('fridge-door', [fx - 0.53 + jam, 0, BACK + 0.55], { turn: [0, -angle, 0] })
        if (angle > 0.02) kit.put(empty ? 'cobweb' : 'groceries', [fx, 0, BACK])
        kit.spark([x, 5.0, 0.35], 0.13, '#ffd98f', 0.08 + 1.5 * lit * (each[i] ?? 1))
      })
      const swing = calm ? 0 : Math.sin(wall * 2) * 0.05
      if (lit > 0.1) for (let n = 0; n < 3; n++) {
        // Notes from the jukebox.
        const k = (wall * 0.22 + n / 3) % 1
        kit.put('ball', [-4.9 + k * 0.5 + swing, 2.1 + k * 1.3, -1.5 + Math.sin(k * 6 + n) * 0.3], { scale: 0.05 * Math.sin(k * Math.PI) * lit, color: '#ff9fb6' })
      }

      wet.begin()
      wet.put([0.2, -0.6, -8.4], 13, 5, colour, 0.55 * lit + 0.02)
      wet.put([7.6, -0.6, 3.4], 7, 8, '#ffb45e', 0.3 * lit)
      wet.put([1, -0.6, 7.6], 16, 7, '#c77dff', 0.16 * lit)
      wet.put([-9, -0.6, 0.4], 7, 9, '#ff9a6a', 0.16 * lit)
      wet.put([8.6, -0.6, -4], 6, 9, '#5f7dff', 0.18 + 0.12 * night)
      wet.end()
      shade.begin()
      shade.put([0.68, 0.07, -0.2], 12, 2.9, '#1d1230')
      shade.put([0.2, 0.07, -3.9], 13, 2.6, '#1d1230')
      for (const x of [...X, 5.02]) shade.put([x, 0.072, 1.5], 1.25, 1.25, '#1d1230')
      shade.put([-4.6, 0.07, 3.15], 3, 4.6, '#1d1230')
      shade.put([-5.5, 0.07, -1.6], 1.6, 2, '#1d1230')
      for (const [x, z, size] of kit.feet) shade.put([x, 0.074, z], size, size, '#1d1230')
      shade.end()
    },
    dispose() {
      room.geometry.dispose(); floor.geometry.dispose(); ground.geometry.dispose(); (ground.material as THREE.Material).dispose()
      for (const mesh of [neon, board]) { mesh.geometry.dispose(); const material = mesh.material as THREE.MeshBasicMaterial; material.map?.dispose(); material.dispose() }
      for (const mesh of [glass, beam]) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() }
      wet.dispose(); shade.dispose()
    },
  }
}
export const kitchen: Place = {
  name: 'The kitchen',
  layout,
  mood: {
    background: '#15143a', sky: '#bfc8ff', ground: '#7a4f66', lamp: '#ffc27a',
    moon: { color: '#a9bcff', from: [8, 14, 9], lit: 1.25, dark: 0.52 },
    skyLit: 0.95, skyDark: 0.14,
  },
  lamps: X.map((x) => ({ at: [x, 4.9, 0.35] as Vec, aim: [x, 0, 0] as Vec })),
  view: {
    azimuth: 0.58, polar: 1.06, fov: 24, target: [0.3, 1.5, -0.6],
    frame: [[-6.4, -0.6, 5.1], [6.7, -0.6, 5.1], [6.7, -0.6, -5.2], [-6.4, 4.9, 5.1], [-6.4, 4.9, -5.2], [6.4, 4.9, -5.2], [3, 6.15, -5.1], [-2.6, 6.15, -5.1]],
    core: [[-4.4, 0.4, 1.7], [5.6, 0.4, 1.7], [-4.4, 3.3, 1.2], [5.6, 3.2, 1.2], [-4.6, 3, -4.4], [4.6, 3, -4.4]],
    sign: [[-2.6, 6.15, -5.1], [3, 6.15, -5.1]],
  },
  rain: { x: 6.95, z: 5.45 },
  build,
}
