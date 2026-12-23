/** Flat pictures: soft contact shadows, pools of light on wet ground, and signs. */
import * as THREE from 'three'
import type { Vec } from './math.ts'

let blobTexture: THREE.CanvasTexture | null = null
function blob() {
  if (blobTexture) return blobTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const pen = canvas.getContext('2d')!
  const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, 'rgb(255 255 255 / 1)'); fade.addColorStop(0.45, 'rgb(255 255 255 / .55)'); fade.addColorStop(1, 'rgb(255 255 255 / 0)')
  pen.fillStyle = fade
  pen.fillRect(0, 0, 64, 64)
  return (blobTexture = new THREE.CanvasTexture(canvas))
}

/** Soft round spots that lie on the floor. Dark ones ground the actors, bright ones are reflected light. */
export class Spots {
  readonly mesh: THREE.InstancedMesh
  private count = 0
  private readonly matrix = new THREE.Matrix4()
  private readonly flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  private readonly at = new THREE.Vector3()
  private readonly size = new THREE.Vector3()
  private readonly color = new THREE.Color()

  constructor(room: number, light: boolean, opacity: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: blob(), transparent: true, opacity, depthWrite: false, fog: false, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false,
    }), room)
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = light ? 2 : 1
  }
  begin() { this.count = 0 }
  put([x, y, z]: Vec, width: number, depth: number, color: string, bright = 1) {
    if (this.count >= this.mesh.instanceMatrix.count) return
    this.mesh.setMatrixAt(this.count, this.matrix.compose(this.at.set(x, y, z), this.flat, this.size.set(width, depth, 1)))
    this.mesh.setColorAt(this.count++, this.color.set(color).multiplyScalar(bright))
  }
  end() {
    this.mesh.count = this.count
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose() }
}

/** A picture drawn with a pen. Fonts may load late, so it is drawn again when they are ready. */
export function picture(width: number, height: number, start: (pen: CanvasRenderingContext2D) => void, font?: string) {
  let draw = start
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const paint = () => { pen.clearRect(0, 0, width, height); draw(pen); texture.needsUpdate = true }
  paint()
  if (font) void document.fonts.load(font).then(paint).catch(() => {})
  return { texture, redraw(next: typeof start) { draw = next; paint() } }
}
