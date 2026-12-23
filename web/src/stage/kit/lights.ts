/** The light every place uses: sky, one moon or sun with shadows, lamps, and beams you can see. */
import * as THREE from 'three'
import type { Vec } from './math.ts'

export type LampSpot = { at: Vec; aim: Vec }
export type Mood = {
  background: string
  /** The same view while the power is out. */
  backgroundDark: string
  sky: string
  ground: string
  /** The one light that throws shadows. */
  moon: { color: string; from: Vec; lit: number; dark: number }
  skyLit: number
  skyDark: number
  lamp: string
  /** How strong the lamps are, and how much of their light hangs in the air. */
  lampLit: number
  beam: number
  /** What metal and enamel reflect, and how strongly: with and without power. */
  shine: { color: string; lit: number; dark: number }
  /** A thin edge of light around everything, with and without power. */
  rim: { color: Vec; lit: number; dark: number }
  /** One soft flash of lightning when the lights go out. */
  thunder: boolean
}

function beamGeometry(top: number, bottom: number, height: number) {
  const cone = new THREE.CylinderGeometry(top, bottom, height, 32, 1, true)
  return cone
}
/** Light you can see in the air: strongest at the lamp, and soft at the sides. */
const beamMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `
    varying float k; varying vec3 n; varying vec3 v; varying vec3 tint;
    void main() {
      k = uv.y; tint = instanceColor;
      vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      n = normalMatrix * normal; v = -at.xyz;
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `
    varying float k; varying vec3 n; varying vec3 v; varying vec3 tint;
    void main() {
      float side = abs(dot(normalize(n), normalize(v)));
      gl_FragColor = vec4(tint * 0.17 * k * k * smoothstep(0.05, 0.9, side), 1.0);
    }`,
})

export class Lights {
  readonly root = new THREE.Group()
  private readonly sky: THREE.HemisphereLight
  private readonly moon: THREE.DirectionalLight
  private readonly lamps: THREE.SpotLight[]
  private readonly beams: THREE.InstancedMesh
  private readonly mood: Mood
  private readonly tint = new THREE.Color()

  constructor(mood: Mood, lamps: LampSpot[]) {
    this.mood = mood
    this.sky = new THREE.HemisphereLight(mood.sky, mood.ground, mood.skyLit)
    this.moon = new THREE.DirectionalLight(mood.moon.color, mood.moon.lit)
    this.moon.position.set(...mood.moon.from)
    this.moon.shadow.bias = -0.0005
    this.moon.shadow.normalBias = 0.035
    this.moon.shadow.radius = 3.5
    Object.assign(this.moon.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 2, far: 34 })
    this.lamps = lamps.map(({ at, aim }) => {
      const lamp = new THREE.SpotLight(mood.lamp, 0, 12, 0.86, 0.95, 1.5)
      lamp.position.set(...at)
      lamp.target.position.set(...aim)
      return lamp
    })
    this.beams = new THREE.InstancedMesh(beamGeometry(0.3, 1.3, 3.3), beamMaterial(), lamps.length)
    this.beams.renderOrder = 6
    this.beams.frustumCulled = false
    lamps.forEach(({ at }, i) => {
      this.beams.setMatrixAt(i, new THREE.Matrix4().makeTranslation(at[0], at[1] - 1.65, at[2]))
      this.beams.setColorAt(i, this.tint.set(mood.lamp))
    })
    this.root.add(this.sky, this.moon, this.moon.target, this.beams, ...this.lamps, ...this.lamps.map((lamp) => lamp.target))
  }

  shadows(size: number) {
    this.moon.castShadow = size > 0
    if (size && this.moon.shadow.mapSize.x !== size) {
      this.moon.shadow.mapSize.set(size, size)
      this.moon.shadow.map?.dispose()
      this.moon.shadow.map = null
    }
  }

  /** `each` dims a single lamp, for a blown fuse. `flash` is lightning. */
  update(lit: number, each: number[], flash: number) {
    const { mood } = this
    this.sky.intensity = mood.skyDark + (mood.skyLit - mood.skyDark) * lit + flash * 0.8
    this.moon.intensity = mood.moon.dark + (mood.moon.lit - mood.moon.dark) * lit + flash * 3
    this.lamps.forEach((lamp, i) => {
      const k = lit * (each[i] ?? 1)
      lamp.intensity = mood.lampLit * k
      this.beams.setColorAt(i, this.tint.set(mood.lamp).multiplyScalar(k * mood.beam))
    })
    this.beams.visible = lit > 0.02 && mood.beam > 0
    this.beams.instanceColor!.needsUpdate = true
  }

  dispose() {
    this.beams.geometry.dispose()
    ;(this.beams.material as THREE.Material).dispose()
    this.beams.dispose()
    this.moon.dispose()
  }
}

/** A small painted world for reflections, so metal and enamel have something to shine with. */
export function reflections(renderer: THREE.WebGLRenderer, around: string) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(around)
  const panel = (color: string, bright: number, size: Vec, at: Vec) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(bright) }))
    mesh.position.set(...at)
    room.add(mesh)
  }
  panel('#ffd9a0', 7, [4, 0.2, 2], [0, 6, 0])
  panel('#ffd9a0', 4, [1, 3, 3], [-7, 3, 1])
  panel('#ff8fb0', 3, [5, 1, 0.2], [0, 4, -7])
  panel('#9fb4ff', 3, [2, 5, 0.2], [6, 4, 6])
  panel('#6b4a5a', 1, [16, 0.2, 16], [0, -3, 0])
  const maker = new THREE.PMREMGenerator(renderer)
  const made = maker.fromScene(room, 0.03)
  maker.dispose()
  room.traverse((thing) => { if (thing instanceof THREE.Mesh) { thing.geometry.dispose(); (thing.material as THREE.Material).dispose() } })
  return made
}
