import * as THREE from 'three'

export type Shared = { power: { value: number }; rim: { value: THREE.Color } }

/** One material for everything solid: what differs is stored in the vertices. See Shape. */
export function toyMaterial(shared: Shared) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.power = shared.power
    shader.uniforms.rim = shared.rim
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 finish;\nvarying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFinish;\nuniform float power;\nuniform vec3 rim;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      // A thin edge of light keeps the shapes readable, above all in the dark.
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += diffuseColor.rgb * (vFinish.z > 0.0 ? vFinish.z * power : -vFinish.z);
        float edge = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
        totalEmissiveRadiance += rim * edge * edge * edge;`)
  }
  return material
}
