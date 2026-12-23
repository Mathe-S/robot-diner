import * as THREE from 'three'
import type { Vec } from './math.ts'

/** Something that moves through the air by itself. */
export type Air = { mesh: THREE.Object3D; update(wall: number, strength: number, pixels: number): void; dispose(): void }

/** Rain around the building, never inside it. It moves on the graphics card. */
export class Rain implements Air {
  readonly mesh: THREE.LineSegments
  private readonly time = { value: 0 }
  private readonly strength = { value: 1 }

  constructor(inside: { x: number; z: number }, color = '#9eb5ff', drops = 520, spread = 36) {
    const start = new Float32Array(drops * 6)
    const end = new Float32Array(drops * 2)
    for (let i = 0; i < drops; i++) {
      let x = 0, z = 0
      do { x = (Math.random() - 0.5) * spread; z = (Math.random() - 0.5) * spread } while (Math.abs(x) < inside.x && Math.abs(z) < inside.z)
      const y = Math.random() * 14
      start.set([x, y, z, x, y, z], i * 6)
      end[i * 2 + 1] = 1
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(start, 3))
    geometry.setAttribute('end', new THREE.BufferAttribute(end, 1))
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: this.time, strength: this.strength, tint: { value: new THREE.Color(color).convertLinearToSRGB() } },
      vertexShader: `
        uniform float time; attribute float end; varying float fade;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - time * 15.0, 14.0) - 0.6;
          fade = (1.0 - end) * smoothstep(-0.6, 0.6, p.y);
          p += end * vec3(-0.05, 0.55, 0.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float strength; uniform vec3 tint; varying float fade; void main() { gl_FragColor = vec4(tint, fade * 0.5 * strength); }`,
    })
    this.mesh = new THREE.LineSegments(geometry, material)
    this.mesh.frustumCulled = false
  }

  update(wall: number, strength: number) {
    this.time.value = wall % 1000
    this.strength.value = strength
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

/** Specks that hang in the air and drift: dust in the sun, or paper at a festival. */
export class Motes implements Air {
  readonly mesh: THREE.Points
  private readonly time = { value: 0 }
  private readonly strength = { value: 1 }
  private readonly pixels = { value: 2000 }

  /** They stay between `low` and `high`, and sink by `fall` per second. `size` is their width in the room. */
  constructor({ low, high, colors, count, size, fall }: { low: Vec; high: Vec; colors: string[]; count: number; size: number; fall: number }) {
    const at = new Float32Array(count * 3), tint = new Float32Array(count * 3), seed = new Float32Array(count)
    const color = new THREE.Color()
    for (let i = 0; i < count; i++) {
      at.set(low.map((from, axis) => from + Math.random() * (high[axis]! - from)), i * 3)
      color.set(colors[i % colors.length]!).convertLinearToSRGB().toArray(tint, i * 3)
      seed[i] = Math.random()
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3))
    geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3))
    geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
    this.mesh = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: this.time, strength: this.strength, size: { value: size }, pixels: this.pixels, fall: { value: fall }, low: { value: low[1] }, tall: { value: high[1] - low[1] } },
      vertexShader: `
        uniform float time, size, pixels, fall, low, tall; attribute vec3 tint; attribute float seed; varying vec4 v;
        void main() {
          vec3 p = position;
          p.x += sin(time * (0.25 + seed * 0.3) + seed * 40.0) * 0.45;
          p.z += cos(time * (0.2 + seed * 0.25) + seed * 70.0) * 0.4;
          p.y = low + mod(p.y - low - time * fall * (0.6 + seed), tall);
          float k = (p.y - low) / tall;
          v = vec4(tint, smoothstep(0.0, 0.15, k) * smoothstep(1.0, 0.8, k) * (0.55 + 0.45 * sin(time * (0.8 + seed) + seed * 30.0)));
          vec4 at = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = size * (0.6 + seed * 0.8) * pixels / -at.z;
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: `uniform float strength; varying vec4 v; void main() { gl_FragColor = vec4(v.rgb, v.a * strength * smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5))); }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }
  update(wall: number, strength: number, pixels: number) { this.time.value = wall % 5000; this.strength.value = strength; this.pixels.value = pixels }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
