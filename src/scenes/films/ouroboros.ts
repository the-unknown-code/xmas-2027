import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** the ouroboros on the book's cover: ring radius, body thickness, how far the head rises over the tail, facets round the body */
export const OUROBOROS = { radius: 0.085, girth: 0.009, rise: 0.011, facets: 7, up: 0.06 }

/**
 * An ouroboros, the old sign of a snake swallowing its own tail: one low-poly body round a ring, flattened like
 * a relief, thin at the tail, full through the body, swelling to a head that rises over the tail and takes it in
 * its jaws, with two small eyes. Lies in the XZ plane, standing up +Y off the surface it is set on.
 */
export class Ouroboros {
  static all = new Set<THREE.Mesh>()

  static geometry() {
    const { radius: R, girth: G, rise, facets } = OUROBOROS
    const TS = 96, RS = Math.max(3, Math.round(facets))
    const a0 = -Math.PI / 2, span = Math.PI * 2 * 1.03
    const sm = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
    const y = (u: number) => G * 0.75 + rise * sm(0.86, 0.97, u) - 0.35 * G * (1 - sm(0, 0.12, u))
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 64; k++) {
      const u = k / 64, a = a0 + u * span
      pts.push(new THREE.Vector3(R * Math.cos(a), y(u), R * Math.sin(a)))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    const tube = new THREE.TubeGeometry(curve, TS, G, RS, false)
    // thickness along the body: a thin tail, the full body, a narrow neck, a swollen head closing to the snout
    const w = (u: number) =>
      (0.22 + 0.78 * sm(0, 0.3, u)) * (1 - 0.15 * sm(0.84, 0.9, u)) + 0.6 * sm(0.89, 0.95, u) - 1.05 * sm(0.95, 1, u)
    const pos = tube.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      const u = Math.floor(i / (RS + 1)) / TS
      curve.getPointAt(Math.min(1, u), c)
      v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(Math.max(0.12, w(u)))
      v.y *= 0.75 // flattened, a relief on the board
      v.add(c)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    tube.computeVertexNormals()
    // two eyes on the head, either side, a little up
    const parts: THREE.BufferGeometry[] = [tube.toNonIndexed()]
    const ue = 0.945, ae = a0 + ue * span, he = curve.getPointAt(ue), out = new THREE.Vector3(Math.cos(ae), 0, Math.sin(ae))
    const r = G * 1.3
    for (const s of [-1, 1]) {
      parts.push(new THREE.IcosahedronGeometry(G * 0.28, 0).translate(he.x + out.x * s * r * 0.8, he.y + r * 0.55, he.z + out.z * s * r * 0.8))
    }
    return mergeGeometries(parts)!
  }

  static mesh(mat: THREE.Material) {
    const m = new THREE.Mesh(Ouroboros.geometry(), mat)
    m.castShadow = true
    Ouroboros.all.add(m)
    return m
  }

  /** rebuild every ouroboros after a debug change */
  static rebuild() {
    for (const m of Ouroboros.all) { m.geometry.dispose(); m.geometry = Ouroboros.geometry(); m.position.z = -OUROBOROS.up }
  }
}
