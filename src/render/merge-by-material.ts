import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Fewer draw calls for a model built of many small static meshes: every direct child mesh of `group` (not those
 * in `keep`, nor anything deeper) is baked into one geometry per material — its own position, turn and scale
 * applied — and replaced by a single mesh for that material. Returns the new meshes (in material order).
 * The meshes merged must not be animated separately afterwards.
 */
export function mergeByMaterial(group: THREE.Object3D, keep: Set<THREE.Object3D> = new Set()) {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const old: THREE.Mesh[] = []
  for (const o of group.children) {
    const m = o as THREE.Mesh
    if (!m.isMesh || keep.has(m) || Array.isArray(m.material) || (m as THREE.InstancedMesh).isInstancedMesh) continue
    m.updateMatrix()
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix)
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k)
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((geo.attributes.position.count) * 2), 2))
    const list = byMat.get(m.material) ?? []
    list.push(geo)
    byMat.set(m.material, list)
    old.push(m)
  }
  for (const m of old) group.remove(m) // (their geometries are not disposed: many are shared — a box, a sphere — by other models; never drawn, these hold nothing on the GPU)
  const made: THREE.Mesh[] = []
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(geos)!
    for (const g of geos) g.dispose()
    const mesh = new THREE.Mesh(merged, mat)
    mesh.castShadow = true
    group.add(mesh)
    made.push(mesh)
  }
  return made
}
