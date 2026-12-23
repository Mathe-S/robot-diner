import * as THREE from 'three'

/** Rain around the building, never inside it. It moves on the graphics card. */
export class Rain {
  readonly mesh: THREE.LineSegments
  private readonly time = { value: 0 }
  private readonly strength = { value: 1 }

  constructor(inside: { x: number; z: number }, drops = 520, spread = 36) {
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
      uniforms: { time: this.time, strength: this.strength },
      vertexShader: `
        uniform float time; attribute float end; varying float fade;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - time * 15.0, 14.0) - 0.6;
          fade = (1.0 - end) * smoothstep(-0.6, 0.6, p.y);
          p += end * vec3(-0.05, 0.55, 0.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float strength; varying float fade; void main() { gl_FragColor = vec4(0.62, 0.71, 1.0, fade * 0.5 * strength); }`,
    })
    this.mesh = new THREE.LineSegments(geometry, material)
    this.mesh.frustumCulled = false
  }

  update(wall: number, strength = 1) {
    this.time.value = wall % 1000
    this.strength.value = strength
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
