import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import type { PlaceId } from '../../../shared/types.ts'
import { CameraRig } from './camera.ts'
import { arriveMs } from './cast/guest.ts'
import type { Wearing } from './cast/wearing.ts'
import { useCameraControls } from './controls.ts'
import { EventList } from './EventList.tsx'
import type { Feed } from './feed.ts'
import { describeScene, labelsFor, type Label } from './labels.ts'
import type { Vec } from './kit/math.ts'
import { Overlay, type OverlayHandle, type Placed } from './Overlay.tsx'
import { PLACES } from './places/index.ts'
import { useQuality, type Level } from './quality.ts'
import { atRest, createTimeline } from './timeline.ts'
import { useCalm, useShown } from './view.ts'
import { World, type Anchors } from './world.ts'
import './stage.css'

export type StageProps = {
  place: PlaceId
  /** Without a feed the robots are at rest: used behind menus. */
  feed: Feed | null
  quality: 'auto' | 'high' | 'low'
  lessMotion: boolean
  /** The number of the day. Day 20 has fireworks. */
  day?: number
  /** Shop items by slot, as in Save.wearing. */
  wearing?: Wearing
}

const NOTHING: Wearing = {}

type DirectorProps = {
  place: PlaceId; feed: Feed | null; level: Level; calm: boolean; day: number | null; wearing: Wearing
  sample: (at: number) => void
  overlay: RefObject<OverlayHandle | null>
  rig: RefObject<CameraRig | null>
  onDescribe: (text: string) => void
  onLost: () => void
}

const point = new Vector3()

/** Draws every frame: which moment is it, what does it look like, and from where do we see it. */
function Director({ place, feed, level, calm, day, wearing, sample, overlay, rig, onDescribe, onLost }: DirectorProps) {
  const gl = useThree((state) => state.gl)
  const [world, setWorld] = useState<World | null>(null)
  const timeline = useRef(createTimeline())
  const said = useRef('')

  useEffect(() => {
    const made = new World(PLACES[place], gl)
    rig.current = new CameraRig(made.place.view, made.place.layout)
    setWorld(made)
    return () => { setWorld(null); made.dispose() }
  }, [place, gl, rig])
  useEffect(() => { world?.quality(level.shadow, level.weather) }, [world, level])
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onLost() }
    gl.domElement.addEventListener('webglcontextlost', lost)
    return () => gl.domElement.removeEventListener('webglcontextlost', lost)
  }, [gl, onLost])

  // Priority 1: this draws the picture itself, right after everything has its place.
  useFrame((state, delta) => {
    if (!world || !(state.camera instanceof PerspectiveCamera)) return
    sample(performance.now())
    const { camera, size: { width, height } } = state
    const dt = Math.min(delta, 0.1)
    const wall = state.clock.elapsedTime
    const t = feed ? feed.now() : wall * 1000
    const scene = feed ? timeline.current(feed.events, t) : atRest
    rig.current?.update(camera, width, height, scene, dt, calm, feed !== null)
    const pixels = (height * gl.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    const anchors = world.draw({ scene, t, wall, dt, calm, pixels, distance: rig.current?.distance ?? 28, day, wearing })
    gl.render(world.scene, camera)

    const labels = labelsFor(scene, t, (robot) => arriveMs(world.place.layout, scene.stations, robot))
    overlay.current?.draw(labels.map((label) => place2d(label, anchors, camera, width, height)), width, height, dt)
    const text = describeScene(world.place.name, scene, labels)
    if (text !== said.current) { said.current = text; onDescribe(text) }
  }, 1)
  return null
}

function place2d(label: Label, anchors: Anchors, camera: PerspectiveCamera, width: number, height: number): Placed {
  const at: Vec = (label.on === 'chef' ? anchors.chef : label.on === 'seat' ? anchors.seats[label.robot] : label.on === 'guest' ? anchors.guests[label.robot] : anchors.robots[label.robot]) ?? [0, 0, 0]
  const up = label.on === 'robot' ? 0.85 : label.on === 'guest' ? 0.12 : 0
  point.set(at[0], at[1] + up, at[2]).project(camera)
  return { ...label, x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height }
}

/** If the graphics card says no while starting, the list takes over. */
class Safety extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  override componentDidCatch() { this.props.onFail() }
  override render() { return this.state.failed ? null : this.props.children }
}

let canDraw: boolean | undefined
function hasWebGL() {
  if (canDraw === undefined) {
    const test = document.createElement('canvas').getContext('webgl2')
    canDraw = !!test
    test?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return canDraw
}

export function Stage({ place, feed, quality, lessMotion, day, wearing = NOTHING }: StageProps) {
  const box = useRef<HTMLDivElement>(null)
  const overlay = useRef<OverlayHandle>(null)
  const rig = useRef<CameraRig | null>(null)
  const [broken, setBroken] = useState(() => !hasWebGL())
  const [about, setAbout] = useState(PLACES[place].name)
  const { level, sample } = useQuality(quality)
  const calm = useCalm(lessMotion)
  const shown = useShown(box)
  const fail = useCallback(() => setBroken(true), [])
  useCameraControls(box, rig)

  if (broken) return <EventList feed={feed} note="This browser can't show the 3D diner right now, so here is the day in words." />
  return (
    <div className="diner-stage" ref={box} tabIndex={0} role="group" aria-label="The diner in 3D. Arrow keys turn the view, plus and minus zoom, 0 resets.">
      <Safety onFail={fail}>
        <Canvas
          role="img" aria-label={about}
          dpr={[1, level.dpr]} shadows={level.shadow ? 'percentage' : false} frameloop={shown ? 'always' : 'never'}
          gl={{ antialias: true, powerPreference: 'high-performance' }} camera={{ fov: 24, near: 1, far: 100, position: [16, 14, 22] }}
        >
          <Director {...{ place, feed, level, calm, day: day ?? null, wearing, sample, overlay, rig }} onDescribe={setAbout} onLost={fail} />
        </Canvas>
      </Safety>
      <Overlay ref={overlay} />
    </div>
  )
}
