/** One place with its cast. Knows how to draw any moment, and nothing about time or the browser. */
import * as THREE from 'three'
import { drawCat, defineCat } from './cast/cat.ts'
import { drawEffects, stationLight } from './cast/effects.ts'
import { defineFood } from './cast/food.ts'
import { defineGuests, drawGuest } from './cast/guest.ts'
import { ROBOT_LOOKS, ROBOTS } from './cast/looks.ts'
import { drawPlates } from './cast/plates.ts'
import { defineProps, drawTasks } from './cast/props.ts'
import { defineRobots, drawRobot } from './cast/robot.ts'
import type { Wearing } from './cast/wearing.ts'
import type { Frame } from './kit/frame.ts'
import { Halos } from './kit/halos.ts'
import { Kit } from './kit/kit.ts'
import { Lights, reflections } from './kit/lights.ts'
import { arch, mix, type Vec } from './kit/math.ts'
import { darkSince, lampLight } from './kit/power.ts'
import { Rain } from './kit/weather.ts'
import type { BuiltPlace, Place } from './places/place.ts'
import type { SceneState } from './timeline.ts'

/** Points to hang text on. */
export type Anchors = { robots: Vec[]; guests: (Vec | null)[]; seats: Vec[]; chef: Vec }
export type Moment = { scene: SceneState; t: number; wall: number; dt: number; calm: boolean; pixels: number; wearing: Wearing }

const FLASH_MS = 420

export class World {
  readonly scene = new THREE.Scene()
  readonly place: Place
  private readonly kit = new Kit()
  private readonly lights: Lights
  private readonly halos = new Halos()
  private readonly rain: Rain | null
  private readonly room: BuiltPlace
  private readonly shine: THREE.WebGLRenderTarget
  private weather = true

  constructor(place: Place, renderer: THREE.WebGLRenderer) {
    this.place = place
    for (const define of [defineRobots, defineGuests, defineCat, defineFood, defineProps]) define(this.kit)
    this.lights = new Lights(place.mood, place.lamps)
    this.rain = place.rain && new Rain(place.rain)
    this.room = place.build(this.kit)
    this.shine = reflections(renderer)
    this.scene.environment = this.shine.texture
    this.scene.background = new THREE.Color(place.mood.background)
    this.scene.fog = new THREE.Fog(place.mood.background, 34, 62)
    this.scene.add(this.room.root, this.kit.root, this.lights.root, this.halos.points)
    if (this.rain) this.scene.add(this.rain.mesh)
  }

  /** `shadow` is the size of the shadow picture, or 0 for none. */
  quality(shadow: number, weather: boolean) {
    this.lights.shadows(shadow)
    this.weather = weather
  }

  draw({ scene, t, wall, dt, calm, pixels, wearing }: Moment): Anchors {
    const { kit, halos, place: { layout } } = this
    const lit = lampLight(scene, t, calm)
    const dark = darkSince(scene, t)
    const frame: Frame = { scene, t, wall, dt, calm, lit, dark, wearing }
    kit.shared.power.value = lit
    kit.shared.rim.value.setRGB(0.1, 0.13, 0.3).multiplyScalar(mix(0.95, 0.3, lit))
    this.scene.environmentIntensity = mix(0.07, 0.45, lit)

    kit.begin()
    halos.begin()
    const each = scene.stations.map((station) => stationLight(station, t))
    const robots: Vec[] = []
    const guests: (Vec | null)[] = []
    scene.stations.forEach((station, i) => {
      const at = layout.stations[i]!
      const hands = drawRobot(kit, i, layout, frame)
      robots.push(hands.head)
      drawTasks(kit, at, station, hands, frame)
      drawPlates(kit, at, station, hands, frame)
      const leaving = station.last && drawGuest(kit, station.last, i, layout, frame)
      const here = station.guest && drawGuest(kit, station.guest, i, layout, frame)
      guests.push(here?.head ?? null)
      drawEffects(kit, at, station, i, here?.head ?? leaving?.head ?? null, frame)
      if (hands.pose.yaw < 1.6) for (const eye of hands.eyes) halos.put(eye, mix(1.5, 0.7, lit), ROBOT_LOOKS[ROBOTS[i]!].eye, hands.eyeLight * mix(0.3, 0.1, lit))
      halos.put(this.place.lamps[i]!.at, 1.5, '#ffc27a', 0.42 * lit * each[i]!)
    })
    const chef = drawCat(kit, layout, frame)
    this.room.update(kit, frame, each)
    kit.end()
    halos.end(pixels)

    const flash = scene.power.state === 'off' && !calm ? arch((t - scene.power.at) / FLASH_MS) : 0
    this.lights.update(lit, each, flash)
    if (this.rain) {
      this.rain.mesh.visible = this.weather
      this.rain.update(calm ? wall * 0.25 : wall, calm ? 0.5 : 1)
    }
    return { robots, guests, seats: layout.stations.map(({ stool: [x, , z] }) => [x, 0.42, z + 0.5]), chef }
  }

  dispose() {
    this.kit.dispose(); this.lights.dispose(); this.halos.dispose(); this.rain?.dispose(); this.room.dispose(); this.shine.dispose()
  }
}

