import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { NeverBook } from './never-book'
import { NEVER_COLOUR, neverTint } from './hourglass'

/** the origami frog in front of the globe: how far in front of it (× the globe's radius), how far it ranges each way,
 *  its size, how long and how high each hop, how long it waits between hops (s), and its paper's brightness */
export const FROG = { z: 1.05, range: 1.5, size: 0.42, hop: 0.32, height: 0.28, pause: 0.7, tone: uniform(0.5) } // (a step below white: its folds read as light and shade)

type P = [number, number, number]

/**
 * An origami jumping frog, the classic fold: a pointed head with two inked eyes, the body's two broad flaps meeting at a
 * valley crease, small front feet pointing forward, long triangular back legs, and the pleated spring under its tail. It hops across the floor in front of the globe, from one side to the
 * other and back: a crouch (anticipation), a spring up in an arc — stretched long in the air, nose up as it leaves and
 * down as it lands — a squash as it lands, a little wait; and at the end of its run it turns round with a small hop
 * and goes back the other way.
 */
export class OrigamiFrog {
  readonly group = new THREE.Group()
  /** how far in front of the globe it hops (× radius): its own, for a copy elsewhere (null: FROG.z) */
  z: number | null = null
  /** extra paper brightness, its own (a copy elsewhere, on a darker floor) */
  readonly glow = uniform(0)
  /** how far it hops to either side (× radius): its own, for a copy elsewhere (null: FROG.range) */
  range: number | null = null
  readonly frog = new THREE.Group() // (the folded paper itself: a tornado's swarm of frogs is made of copies of it)
  private x = 0
  private dir = 1
  private t = 0
  private phase: 'wait' | 'crouch' | 'air' | 'land' | 'turn' = 'wait'
  /** how high the hop in the air is (× its usual): startled, it leaps */
  private leap = 1
  private ray = new THREE.Raycaster()
  /** is the pointer on it (shown, in sight) */
  over(x: number, y: number, camera: THREE.Camera) {
    if (!this.group.visible) return false
    let shown = true; this.group.traverseAncestors((a) => { if (!a.visible) shown = false })
    if (!shown) return false
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera)
    return this.ray.intersectObject(this.group, true).length > 0
  }
  /** clicked: startled, it leaps — at once, twice as high (not while already in the air) */
  startle() {
    if (this.phase === 'air') return
    this.leap = 2.2; this.phase = 'crouch'; this.t = 0.12
  }
  private from = 0
  private to = 0
  private at = new THREE.Vector3()
  private radius = 1
  private waitFor = 0.5

  constructor() {
    const mat = NeverBook.look(0.45, 0.6, 0, 0)
    mat.side = THREE.DoubleSide
    const paper = (mat.colorNode as any).add(FROG.tone)
    mat.colorNode = neverTint(paper, [0.3, 0.72, 0.28]).mul(NEVER_COLOUR.k.mul(-0.2).add(1)).add(this.glow) // (green paper, in colour)
    // the classic jumping frog, folded from one sheet (nose toward +x, up +y, its left side +z; mirrored for the
    // right): a pointed head; the body two broad flaps meeting at a valley crease down the middle, raised a little
    // either side of it as folded paper springs; two small front feet pointing forward and out; two big back legs,
    // long triangles reaching back and out; and under its back end the pleated spring (the Z-fold) it jumps with
    const half: [P, P, P][] = [
      // the head: a point, its two faces
      [[0.5, 0.06, 0], [0.24, 0.16, 0], [0.26, 0.08, 0.16]],
      // the body: the left flap, from the valley crease (low in the middle) up to its raised fold and out to its edge
      [[0.24, 0.16, 0], [-0.24, 0.12, 0], [0.02, 0.2, 0.1]],
      [[0.24, 0.16, 0], [0.02, 0.2, 0.1], [0.26, 0.08, 0.16]],
      [[-0.24, 0.12, 0], [-0.2, 0.08, 0.2], [0.02, 0.2, 0.1]],
      [[0.02, 0.2, 0.1], [-0.2, 0.08, 0.2], [0.26, 0.08, 0.16]],
      [[0.26, 0.08, 0.16], [-0.2, 0.08, 0.2], [0.02, 0.03, 0.24]], // (its side, down to the floor)
      // a front foot: a narrow point, forward and out
      [[0.24, 0.07, 0.12], [0.14, 0.05, 0.2], [0.46, 0.01, 0.34]],
      [[0.24, 0.07, 0.12], [0.46, 0.01, 0.34], [0.3, 0.03, 0.2]],
      // a back leg: a long triangle, back and out, a fold along it
      [[-0.12, 0.07, 0.2], [-0.24, 0.07, 0.12], [-0.5, 0.0, 0.44]],
      [[-0.12, 0.07, 0.2], [-0.5, 0.0, 0.44], [-0.04, 0.02, 0.27]],
    ]
    const pts: number[] = []
    for (const s of [1, -1]) for (const tri of half) for (const p of (s > 0 ? tri : [tri[0], tri[2], tri[1]])) pts.push(p[0], p[1] * 1.6, p[2] * s)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    geo.computeVertexNormals()
    // the pleats under its back end: three layers of folded paper, stacked, each a little set back
    const pleats = [0, 1, 2].map((k) => { const b = new THREE.BoxGeometry(0.16, 0.022, 0.36 - k * 0.04).toNonIndexed(); b.deleteAttribute('uv'); b.translate(-0.24 - k * 0.03, 0.012 + k * 0.024, 0); return b })
    const body = mergeGeometries([geo, ...pleats])!
    this.frog.add(new THREE.Mesh(body, mat))
    // its eyes: two small dark dots of ink on the head
    const ink = NeverBook.look(0, 0, 0, 0.02)
    for (const z of [-0.05, 0.05]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), ink); e.position.set(0.36, 0.115 * 1.6 + 0.004, z); e.rotation.x = -Math.PI / 2 + 0.35; this.frog.add(e) }
    this.group.add(this.frog)
    this.group.name = 'origami-frog'
  }

  /** stood where the room is (its floor point) */
  place(floor: THREE.Vector3, radius: number) { this.at.copy(floor); this.radius = radius }

  update(dt: number) {
    const C = FROG, R = this.radius, range = (this.range ?? C.range) * R
    this.t += dt
    let y = 0, sy = 1, sx = 1, pitch = 0
    if (this.phase === 'wait' && this.t > this.waitFor) {
      // at the end of its run it turns round; otherwise it hops on
      if (this.x * this.dir >= range) { this.phase = 'turn'; this.t = 0 } else { this.phase = 'crouch'; this.t = 0 }
    }
    if (this.phase === 'crouch') {
      const u = Math.min(1, this.t / 0.18)
      sy = 1 - 0.22 * Math.sin((u * Math.PI) / 2); sx = 1 + 0.12 * Math.sin((u * Math.PI) / 2)
      pitch = -0.12 * u // (its nose dips as it gathers itself)
      if (u >= 1) { this.phase = 'air'; this.t = 0; this.from = this.x; this.to = Math.max(-range, Math.min(range, this.x + this.dir * C.hop * R)) }
    } else if (this.phase === 'air') {
      const T = 0.42, u = Math.min(1, this.t / T)
      this.x = this.from + (this.to - this.from) * u
      y = 4 * u * (1 - u) * C.height * R * this.leap
      sy = 1 + 0.18 * Math.sin(Math.PI * u); sx = 1 - 0.08 * Math.sin(Math.PI * u) // (stretched long in the air)
      pitch = 0.5 * Math.cos(Math.PI * u) // (nose up as it leaves, down as it comes in)
      if (u >= 1) { this.phase = 'land'; this.t = 0; this.leap = 1 }
    } else if (this.phase === 'land') {
      const u = Math.min(1, this.t / 0.16)
      sy = 1 - 0.25 * Math.sin(Math.PI * u); sx = 1 + 0.15 * Math.sin(Math.PI * u) // (a squash)
      if (u >= 1) { this.phase = 'wait'; this.t = 0; this.waitFor = C.pause * (0.6 + Math.random() * 0.8) }
    } else if (this.phase === 'turn') {
      const u = Math.min(1, this.t / 0.45)
      y = 4 * u * (1 - u) * C.height * R * 0.35
      this.frog.rotation.y = (this.dir > 0 ? 0 : Math.PI) + Math.PI * (u * u * (3 - 2 * u))
      if (u >= 1) { this.dir = -this.dir; this.phase = 'wait'; this.t = 0; this.waitFor = C.pause }
    }
    if (this.phase !== 'turn') this.frog.rotation.y = this.dir > 0 ? 0 : Math.PI
    this.frog.rotation.z = pitch * (this.dir > 0 ? 1 : 1)
    this.frog.scale.set(sx, sy, 1)
    this.group.position.set(this.at.x + this.x, this.at.y + y, this.at.z + (this.z ?? C.z) * R)
    this.group.scale.setScalar(C.size * R)
  }
}
