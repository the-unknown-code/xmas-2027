import * as THREE from 'three/webgpu'
import * as CANNON from 'cannon-es'
import { float, hash, instanceIndex, reflectVector, vec3 } from 'three/tsl'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { GiftDrop, type DropConfig, type Gift } from './gift-drop'
import { NeverBook } from './never-book'
import { LIGHT } from '../../render/materials'

/** the emeralds that fall round the globe when the Tin Man (Oz) scene comes: how many (a random count from min to
 *  max), their size, brightness, how near and far from the globe they land, the wait before the first and between
 *  them (s), the height they fall from, gravity, bounce, grip on the floor, how much the pointer pushes them, and how
 *  heavy a Christmas ball is to them */
export const EMERALDS: DropConfig = { min: 30, max: 40, size: 1, bright: 0.9, near: 1.3, far: 3.0, delay: 0.8, gap: 0.05, height: 4, gravity: 9.8, bounce: 0.35, grip: 0.45, nudge: 1, ballMass: 0.6 }

type P = [number, number, number]
/** a ring of n points round the y axis, radius rx × rz, at height y, turned by `turn` of a step */
const ring = (n: number, rx: number, rz: number, y: number, turn = 0): P[] =>
  Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * Math.PI * 2; return [Math.cos(a) * rx, y, Math.sin(a) * rz] as P })
/** a ring with its corners cut: a rectangle w × d, corners c, at height y (an emerald cut's outline) */
const octagon = (w: number, d: number, c: number, y: number): P[] =>
  [[-w + c, y, -d], [w - c, y, -d], [w, y, -d + c], [w, y, d - c], [w - c, y, d], [-w + c, y, d], [-w, y, d - c], [-w, y, -d + c]]

/**
 * The cuts, each a set of points whose hull is the stone (so every one is closed, with all its facets facing out):
 * the emerald cut (stepped, corners cut, a keel below), a round brilliant, an oval, a princess (square, a pyramid
 * below), a baguette (long and stepped), and a rough crystal (a six-sided prism, pointed at both ends) — about a unit
 * across. How often each falls: `weight`.
 */
const CUTS: { name: string; weight: number; points: () => P[] }[] = [
  { name: 'emerald', weight: 3, points: () => [...octagon(0.5, 0.36, 0.12, 0), ...octagon(0.31, 0.2, 0.07, 0.2), ...octagon(0.4, 0.27, 0.09, -0.16), [-0.24, -0.3, 0], [0.24, -0.3, 0]] },
  { name: 'round', weight: 2, points: () => [...ring(16, 0.5, 0.5, 0), ...ring(8, 0.3, 0.3, 0.19, 0.5), ...ring(8, 0.42, 0.42, 0.1), ...ring(8, 0.3, 0.3, -0.22, 0.5), [0, -0.43, 0]] },
  { name: 'oval', weight: 2, points: () => [...ring(16, 0.62, 0.42, 0), ...ring(8, 0.38, 0.25, 0.18, 0.5), ...ring(8, 0.52, 0.35, 0.1), ...ring(8, 0.36, 0.24, -0.2, 0.5), [0, -0.38, 0]] },
  { name: 'princess', weight: 2, points: () => [...octagon(0.45, 0.45, 0.02, 0), ...octagon(0.29, 0.29, 0.01, 0.18), ...octagon(0.24, 0.24, 0.01, -0.24), [0, -0.46, 0]] },
  { name: 'baguette', weight: 1, points: () => [...octagon(0.55, 0.2, 0.01, 0), ...octagon(0.42, 0.11, 0.01, 0.15), ...octagon(0.45, 0.12, 0.01, -0.12), [-0.38, -0.22, 0], [0.38, -0.22, 0]] },
  { name: 'crystal', weight: 2, points: () => [...ring(6, 0.22, 0.22, 0.32), ...ring(6, 0.22, 0.22, -0.32), [0, 0.52, 0], [0, -0.5, 0]] },
]

/**
 * Emeralds of several cuts raining down round the globe when the Tin Man's scene comes, thirty or forty of them, each
 * its own size; they bounce and skitter and come to rest on whatever facet they land, and from then on they are things
 * on the floor like the gifts and the Christmas balls: they knock into each other, the gifts and the balls, the globe
 * shoves them when it is dragged, the pointer pushes them, they can be picked up and thrown, and the tornado sweeps
 * them up. Each catches the light as it turns. One instanced mesh for each cut; the physics the gifts' own, each stone
 * a box body (cheap to test against the others).
 */
export class EmeraldDrop extends GiftDrop {
  protected C = EMERALDS
  private cuts: { mesh: THREE.InstancedMesh; half: CANNON.Vec3; order: Gift[] }[] = []
  static MAX = 48

  constructor() {
    super()
    this.group.name = 'emeralds'
    const mat = NeverBook.look(0.9, 0.5, 0, 0.18, this.bright)
    // a glint as a facet turns the light to us, each stone a little its own shade
    const glint = reflectVector.dot(vec3(LIGHT.keyDir as any)).max(0).pow(24).mul(1.8)
    const shade = hash(float(instanceIndex).mul(3.7)).mul(0.3).add(0.85)
    mat.colorNode = (mat.colorNode as any).mul(shade).add(glint)
    for (const cut of CUTS) {
      const geo = new ConvexGeometry(cut.points().map(([x, y, z]) => new THREE.Vector3(x, y, z)))
      geo.computeBoundingBox()
      const c = geo.boundingBox!.getCenter(new THREE.Vector3())
      geo.translate(-c.x, -c.y, -c.z)
      // its body: a box a touch inside its bounds (the stone rests on its broad facets)
      const size = geo.boundingBox!.getSize(new THREE.Vector3()).multiplyScalar(0.46)
      const half = new CANNON.Vec3(size.x, size.y, size.z)
      const mesh = new THREE.InstancedMesh(geo, mat, EmeraldDrop.MAX)
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.castShadow = true
      mesh.name = `emerald-${cut.name}`
      this.group.add(mesh)
      this.cuts.push({ mesh, half, order: [] })
    }
  }

  /** one stone: a cut chosen by weight, its size; an invisible holder (its cut's instanced mesh draws it), a body of its shape */
  protected spawn() {
    const total = CUTS.reduce((a, c) => a + c.weight, 0)
    let pick = Math.random() * total, k = 0
    while (k < CUTS.length - 1 && (pick -= CUTS[k].weight) > 0) k++
    const s = (0.08 + Math.random() * 0.07) * this.C.size
    const cut = this.cuts[k]
    const holder = new THREE.Object3D()
    holder.visible = false
    holder.userData.cut = k
    // (its body a box round it: a hull of many facets costs far more to test against every other stone each step)
    const shape = new CANNON.Box(cut.half.scale(s))
    return { mesh: holder, shape, mass: s * s * s * 0.5 * 260, size: s }
  }

  /** each stone's place written into its cut's instanced mesh */
  protected sync() {
    super.sync()
    const m = new THREE.Matrix4(), sc = new THREE.Vector3()
    for (const c of this.cuts) c.order = []
    for (const gf of this.gifts) if (gf.on) this.cuts[gf.mesh.userData.cut as number].order.push(gf)
    for (const c of this.cuts) {
      const n = Math.min(EmeraldDrop.MAX, c.order.length)
      for (let i = 0; i < n; i++) {
        const gf = c.order[i]
        sc.setScalar(gf.size)
        c.mesh.setMatrixAt(i, m.compose(gf.mesh.position, gf.mesh.quaternion, sc))
      }
      c.mesh.count = n
      c.mesh.instanceMatrix.needsUpdate = true
    }
  }

  /** the stone under the pointer: the nearest hit on any cut's instanced mesh */
  protected pick(ray: THREE.Raycaster, live: Gift[]) {
    let best: Gift | null = null, near = Infinity
    for (const c of this.cuts) {
      if (!c.mesh.count) continue
      c.mesh.computeBoundingSphere()
      const hit = ray.intersectObject(c.mesh, false)[0]
      if (hit && hit.instanceId !== undefined && hit.distance < near) {
        const gf = c.order[hit.instanceId]
        if (gf && live.includes(gf)) { best = gf; near = hit.distance }
      }
    }
    return best
  }
}
