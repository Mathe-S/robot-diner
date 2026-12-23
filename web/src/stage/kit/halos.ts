import * as THREE from 'three'
import type { Vec } from './math.ts'

/** Soft glows around small lights, such as eyes in the dark. They always face the viewer. */
export class Halos {
  readonly points: THREE.Points
  private count = 0
  private readonly scale = { value: 1 }
  private readonly tint = new THREE.Color()
  private readonly geometry = new THREE.BufferGeometry()

  constructor(private readonly room = 24) {
    for (const [name, size] of [['position', 3], ['tint', 3], ['size', 1]] as const) this.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(room * size), size))
    this.points = new THREE.Points(this.geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { scale: this.scale },
      vertexShader: `
        uniform float scale; attribute vec3 tint; attribute float size; varying vec3 vTint;
        void main() {
          vTint = tint;
          vec4 at = modelViewMatrix * vec4(position, 1.0);
          at.z += 0.3;
          gl_PointSize = size * scale / -at.z;
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: `
        varying vec3 vTint;
        void main() {
          float k = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
          gl_FragColor = vec4(vTint * k * k * k, 1.0);
        }`,
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = 7
  }
  begin() { this.count = 0 }
  put(at: Vec, size: number, color: string, bright: number) {
    if (this.count >= this.room || bright <= 0.01) return
    const { position, tint, size: sizes } = this.geometry.attributes
    ;(position as THREE.BufferAttribute).setXYZ(this.count, ...at)
    this.tint.set(color).multiplyScalar(bright)
    ;(tint as THREE.BufferAttribute).setXYZ(this.count, this.tint.r, this.tint.g, this.tint.b)
    ;(sizes as THREE.BufferAttribute).setX(this.count++, size)
  }
  /** `pixels` is how many pixels one unit takes at a distance of one. */
  end(pixels: number) {
    this.scale.value = pixels
    this.geometry.setDrawRange(0, this.count)
    this.points.visible = this.count > 0
    for (const name of ['position', 'tint', 'size']) this.geometry.attributes[name]!.needsUpdate = true
  }
  dispose() { this.geometry.dispose(); (this.points.material as THREE.Material).dispose() }
}
