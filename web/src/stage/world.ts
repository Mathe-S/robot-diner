/** One place with its cast. Knows how to draw any moment, and nothing about time or the browser. */
import * as THREE from 'three'
import { drawCat, defineCat } from './cast/cat.ts'
import { defineCart } from './cast/cart.ts'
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
import type { Air } from './kit/weather.ts'
import type { BuiltPlace, Place } from './places/place.ts'
import type { SceneState } from './timeline.ts'

/** Points to hang text on. */
export type Anchors = { robots: Vec[]; guests: (Vec | null)[]; seats: Vec[]; chef: Vec }
export type Moment = { scene: SceneState; t: number; wall: number; dt: number; calm: boolean; pixels: number; distance: number; day: number | null; wearing: Wearing }

const FLASH_MS = 420

export class World {
  readonly scene = new THREE.Scene()
  readonly place: Place
  private readonly kit = new Kit()
  private readonly lights: Lights
  private readonly halos = new Halos()
  private readonly air: Air | null
  private readonly sky: THREE.Color
  private readonly haze = new THREE.Fog('#000000', 34, 62)
  private readonly day: THREE.Color
  private readonly night: THREE.Color
  private readonly room: BuiltPlace
  private readonly shine: THREE.WebGLRenderTarget
  private weather = true

  constructor(place: Place, renderer: THREE.WebGLRenderer) {
    this.place = place
    for (const define of [defineRobots, defineGuests, defineCart, defineCat, defineFood, defineProps]) define(this.kit)
    this.lights = new Lights(place.mood, place.lamps)
    this.air = place.air?.() ?? null
    this.room = place.build(this.kit)
    this.shine = reflections(renderer, place.mood.shine.color)
    this.scene.environment = this.shine.texture
    this.day = new THREE.Color(place.mood.background)
    this.night = new THREE.Color(place.mood.backgroundDark)
    this.sky = this.day.clone()
    this.scene.background = this.sky
    this.scene.fog = this.haze
    this.scene.add(this.room.root, this.kit.root, this.lights.root, this.halos.points)
    if (this.air) this.scene.add(this.air.mesh)
  }

  /** `shadow` is the size of the shadow picture, or 0 for none. */
  quality(shadow: number, weather: boolean) {
    this.lights.shadows(shadow)
    this.weather = weather
  }

  draw({ scene, t, wall, dt, calm, pixels, distance, day, wearing }: Moment): Anchors {
    const { kit, halos, place: { layout, mood } } = this
    const lit = lampLight(scene, t, calm)
    const dark = darkSince(scene, t)
    const frame: Frame = { scene, t, wall, dt, calm, lit, dark, day, wearing }
    kit.shared.power.value = lit
    kit.shared.rim.value.setRGB(...mood.rim.color).multiplyScalar(mix(mood.rim.dark, mood.rim.lit, lit))
    this.scene.environmentIntensity = mix(mood.shine.dark, mood.shine.lit, lit)
    this.sky.lerpColors(this.night, this.day, lit)
    // The haze starts behind the building, however far away the camera is.
    this.haze.color.copy(this.sky)
    this.haze.near = distance + 6
    this.haze.far = distance + 34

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
      const leaving = station.last && drawGuest(kit, station.last, station, i, layout, frame)
      const here = station.guest && drawGuest(kit, station.guest, station, i, layout, frame)
      guests.push(here?.head ?? null)
      drawEffects(kit, at, station, i, here?.head ?? leaving?.head ?? null, frame)
      if (hands.pose.yaw < 1.6) for (const eye of hands.eyes) halos.put(eye, mix(1.5, 0.7, lit), ROBOT_LOOKS[ROBOTS[i]!].eye, hands.eyeLight * mix(0.3, 0.1, lit))
      halos.put(this.place.lamps[i]!.at, 1.5, mood.lamp, 0.42 * lit * each[i]! * Math.min(1, mood.beam + 0.3))
    })
    const chef = drawCat(kit, layout, frame)
    this.room.update(kit, frame, each)
    kit.end()
    halos.end(pixels)

    const flash = mood.thunder && scene.power.state === 'off' && !calm ? arch((t - scene.power.at) / FLASH_MS) : 0
    this.lights.update(lit, each, flash)
    if (this.air) {
      this.air.mesh.visible = this.weather
      this.air.update(calm ? wall * 0.25 : wall, calm ? 0.5 : 1, pixels)
    }
    return { robots, guests, seats: layout.stations.map(({ stool: [x, , z] }) => [x, 0.42, z + 0.5]), chef }
  }

  dispose() {
    this.kit.dispose(); this.lights.dispose(); this.halos.dispose(); this.air?.dispose(); this.room.dispose(); this.shine.dispose()
  }
}

