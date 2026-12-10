import * as THREE from 'three/webgpu'

const cache = new Map<string, THREE.Texture>()

/**
 * A soft-edged cut-out picture for the backdrop (its shape in alpha, pre-blurred): loaded once however often it is
 * asked for, smooth when drawn small or large (mipmapped, linear), clamped at its edges.
 */
export function softCutout(url: string) {
  let t = cache.get(url)
  if (!t) {
    t = new THREE.TextureLoader().load(url)
    t.colorSpace = THREE.NoColorSpace
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.magFilter = THREE.LinearFilter
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    cache.set(url, t)
  }
  return t
}
