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
  const oldBy = new Map<THREE.Material, THREE.Mesh[]>()
  for (const o of group.children) {
    const m = o as THREE.Mesh
    if (!m.isMesh || keep.has(m) || Array.isArray(m.material) || (m as THREE.InstancedMesh).isInstancedMesh) continue
    m.updateMatrix()
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix)
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k)
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((geo.attributes.position.count) * 2), 2))
    if (!geo.attributes.normal) geo.computeVertexNormals() // (every part the same attributes, or they cannot be joined)
    const list = byMat.get(m.material) ?? []
    list.push(geo)
    byMat.set(m.material, list)
    oldBy.set(m.material, [...(oldBy.get(m.material) ?? []), m])
  }
  const made: THREE.Mesh[] = []
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(geos)
    for (const g of geos) g.dispose()
    if (!merged) continue // (could not be joined: the parts stay as they were)
    for (const m of oldBy.get(mat)!) group.remove(m) // (their geometries are not disposed: many are shared — a box, a sphere — by other models; never drawn, these hold nothing on the GPU)
    const mesh = new THREE.Mesh(merged, mat)
    mesh.castShadow = true
    group.add(mesh)
    made.push(mesh)
  }
  return made
}

/** a still sub-group's meshes moved up into its parent, their own place, turn and scale kept (so they can be merged
 *  with the parent's own); the emptied sub-group removed */
export function bakeInto(sub: THREE.Object3D) {
  const parent = sub.parent
  if (!parent) return
  sub.updateMatrix()
  for (const c of [...sub.children]) { c.updateMatrix(); c.matrix.premultiply(sub.matrix).decompose(c.position, c.quaternion, c.scale); parent.add(c) }
  parent.remove(sub)
}

/** every mesh anywhere inside a still model brought up to be its direct child, in its own place (so all of it can be
 *  merged): for a model none of whose inner parts ever move on their own */
export function flattenInto(root: THREE.Object3D) {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert(), deep: THREE.Mesh[] = []
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.parent !== root) deep.push(o as THREE.Mesh) })
  for (const m of deep) { m.matrix.multiplyMatrices(inv, m.matrixWorld).decompose(m.position, m.quaternion, m.scale); root.add(m) }
  for (const c of [...root.children]) if (!(c as THREE.Mesh).isMesh && !c.children.length) root.remove(c)
}
