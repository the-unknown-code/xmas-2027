import * as THREE from 'three/webgpu'
import { distance, positionLocal, pow, smoothstep, uniform, vec3 } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLOOR } from '../../physics/baubles'
import { rimmed, tube, v3 } from './halloween-gate'

/** a Christmas tree "redecorated": a crooked dead tree beside the railings, hung with shrunken heads and eyeballs on
 *  threads and a spider web in a fork; a shake of the globe sets its ornaments rattling. Where it stands (left/right
 *  and forward/back, × the globe's radius), its height (×), how dark its bark, how hard a shake swings the ornaments,
 *  how fast they settle, how big they are */
export const DEAD_TREE = { x: -1.5, z: -1.1, height: 2.3, tone: uniform(0.07), rattle: 1, settle: 1.6, ornament: 2.2, wind: 1, window: 1 }
/** (wind: how much the wind outside sways them — always a little, much more in a blizzard; window: how hard a shake of
 *  the window throws them about) */

type V = THREE.Vector3

/** a dead tree a unit tall, its foot at the origin: one crooked trunk, bent branches with twigs, every end thinning to a
 *  point; returns its geometries and the points ornaments hang from */
function treeShape() {
  const geos: THREE.BufferGeometry[] = []
  const hooks: V[] = []
  const branches: THREE.CatmullRomCurve3[] = []
  // the trunk: leaning, kinked twice, flaring at the foot
  const trunk = [v3(0, 0), v3(0.02, 0.18, 0.01), v3(-0.04, 0.38, 0), v3(0.05, 0.58, -0.02), v3(0.02, 0.78, 0), v3(0.09, 0.98, 0.01)]
  geos.push(tube(trunk, 0.06, 0.012, 7))
  // (the trunk's own curve, the one its tube follows: each branch starts exactly on its middle line, so it grows out of
  // the bark with no gap; and each twig starts on its branch's middle line the same way)
  const trunkCurve = new THREE.CatmullRomCurve3(trunk), along = trunkCurve.getSpacedPoints(400)
  const trunkAt = (h: number) => along.reduce((a, b) => (Math.abs(b.y - h) < Math.abs(a.y - h) ? b : a)).clone()
  geos.push(tube([v3(0, 0.05), v3(-0.07, 0.01, 0.02), v3(-0.13, -0.01, 0.03)], 0.028, 0.006, 5)) // (a root)
  geos.push(tube([v3(0, 0.05), v3(0.08, 0.01, -0.02), v3(0.14, -0.01, -0.03)], 0.026, 0.006, 5))
  // branches: from a height up the trunk, out to one side, bent, drooping at the end; a twig off each
  const B: [number, number, number, number, number][] = [ // [height, side, reach, lift, z]
    [0.36, -1, 0.34, 0.1, 0.04], [0.47, 1, 0.38, 0.14, -0.03], [0.6, -1, 0.3, 0.16, -0.05], [0.7, 1, 0.3, 0.12, 0.05], [0.84, -1, 0.22, 0.12, 0.02], [0.88, 1, 0.2, 0.18, -0.02],
  ]
  for (const [h, s, reach, lift, z] of B) {
    const o = trunkAt(h), x0 = o.x
    const pts = [o, v3(x0 + s * reach * 0.35, h + lift * 0.9, o.z + z * 0.5), v3(x0 + s * reach * 0.7, h + lift * 1.1, o.z + z), v3(x0 + s * reach, h + lift * 0.75, o.z + z * 1.2)]
    geos.push(tube(pts, 0.022 * (1.1 - h * 0.5), 0.004, 5))
    const bc = new THREE.CatmullRomCurve3(pts)
    branches.push(bc)
    hooks.push(bc.getPoint(1), bc.getPoint(0.8))
    const tw = bc.getPoint(0.45)
    const twig = [tw, tw.clone().add(v3(s * 0.05, 0.09, 0.01)), tw.clone().add(v3(s * 0.04, 0.15, -0.01))]
    geos.push(tube(twig, 0.008, 0.002, 4))
  }
  return { geos, hooks, trunkAt, branches }
}

/** a shrunken head: wrinkled, a little pinched, two sunken eyes, a stitched-shut mouth, a tuft of hair it hangs by */
function shrunkenHead(mat: THREE.Material, dark: THREE.Material) {
  const g = new THREE.Group()
  const geo = new THREE.SphereGeometry(0.03, 14, 10)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const wr = 1 + Math.sin(y * 420 + x * 90) * 0.04 + Math.sin(x * 300 - z * 200) * 0.03
    p.setXYZ(i, x * 0.85 * wr * (1 - y * 4), y * 1.15 * wr, z * 0.9 * wr)
  }
  geo.computeVertexNormals()
  g.add(new THREE.Mesh(geo, mat))
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), dark); e.position.set(s * 0.011, 0.006, 0.024); g.add(e) }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0025, 0.004), dark); mouth.position.set(0, -0.014, 0.025); g.add(mouth)
  for (let k = -1; k <= 1; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.008, 0.004), dark); st.position.set(k * 0.006, -0.014, 0.026); g.add(st) } // (the stitches)
  for (let k = 0; k < 4; k++) { const h = new THREE.Mesh(tube([v3(0, 0.03), v3((k - 1.5) * 0.004, 0.042, 0), v3((k - 1.5) * 0.006, 0.05, (k % 2) * 0.004)], 0.0018, 0.0008, 3), dark); g.add(h) }
  g.position.y = -0.05 // (hangs below its knot)
  return g
}

/** an eyeball: a white ball, its dark iris and pupil turned toward the viewer */
function eyeball(white: THREE.Material, dark: THREE.Material) {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), white))
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0105, 16), dark)
  iris.position.z = 0.0205
  g.add(iris)
  g.position.y = -0.03
  g.userData.looks = true
  return g
}

/** the spider web in the dead tree's lower fork: its threads' thickness (× the tree's height) and colour */
export const SPIDER_WEB = { thick: 0.0011, color: uniform(new THREE.Color('#b8b8b8')), pull: 0.1, breakFrom: 7, breakTo: 10, fly: 1 }
/** (pull: how far its middle can be drawn out, × the tree's height; it snaps after a random number of pulls from
 *  breakFrom to breakTo; fly: how hard its pieces come at you when it does) */

/** the web as real threads, tied to the tree on every side: spokes from its middle out to points on the trunk and on
 *  the two lower left branches, frame threads sagging from one tie to the next, a spiral sagging between the spokes,
 *  and two broken strands hanging loose */
function webGeometry(anchors: V[], thick: number) {
  const c = anchors.reduce((a, b) => a.add(b), v3(0, 0)).multiplyScalar(1 / anchors.length)
  c.z += 0.006
  // the spokes, in order round the middle
  const ends = [...anchors].sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x))
  const parts: THREE.BufferGeometry[] = []
  const thread = (pts: V[], k = 1) => parts.push(tube(pts, thick * k, thick * k * 0.8, 3))
  const sag = (a: V, b: V, d: number) => { const m = a.clone().add(b).multiplyScalar(0.5); m.y -= d; return m }
  for (const e of ends) thread([c, c.clone().lerp(e, 0.5).add(v3(0, -0.002)), e], 1.15)
  // frame threads, tie to tie, sagging under their own weight
  ends.forEach((e, i) => { const f = ends[(i + 1) % ends.length]; thread([e, sag(e, f, 0.012 + e.distanceTo(f) * 0.08), f], 1.05) })
  // the spiral: rings round the spokes, each span sagging a little toward the middle and down
  const R = 9
  for (let r = 1; r <= R; r++) {
    const f = r / (R + 0.8) + Math.sin(r * 2.1) * 0.012 // (unevenly spaced: spun by hand)
    const ring = ends.map((e) => c.clone().lerp(e, f))
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      const m = sag(a, b, 0.002 + a.distanceTo(b) * 0.06).lerp(c, 0.06)
      thread([a, m, b], 0.85)
    })
  }
  // two broken strands, hanging loose from the frame
  const loose = (e: V, len: number, sway: number) => thread([e, e.clone().add(v3(sway * 0.4, -len * 0.5, 0.003)), e.clone().add(v3(sway, -len, 0.004))], 0.8)
  loose(ends[0].clone().lerp(ends[1], 0.4), 0.06, 0.01)
  loose(ends[Math.floor(ends.length / 2)].clone().lerp(ends[Math.floor(ends.length / 2) + 1] ?? ends[0], 0.6), 0.045, -0.008)
  const g = mergeGeometries(parts)!
  g.userData.parts = parts // (kept: the pieces it flies apart into, when it snaps)
  g.userData.middle = c
  return g
}

/** What is left on the tree when the web snaps: the top of it, torn. The frame threads along the top branch stay
 *  tied; from every tie up there a torn spoke hangs long and limp, curling at its broken end; and between
 *  neighbouring torn spokes, rags of the spiral still sag from one to the other — a ripped curtain of web, heavier
 *  at its bottom, the way wet lace hangs. (In the tree's own coordinates, `pivot` taken off: it swings from there.) */
function webRemnant(anchors: V[], thick: number, pivot: V, keep = 0.3) {
  const c = anchors.reduce((a, b) => a.add(b), v3(0, 0)).multiplyScalar(1 / anchors.length)
  c.z += 0.006
  const ys = anchors.map((a) => a.y), top = Math.max(...ys), cutY = top - (top - Math.min(...ys)) * keep
  const ends = [...anchors].sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x))
  const parts: THREE.BufferGeometry[] = []
  const thread = (pts: V[], k = 1) => parts.push(tube(pts, thick * k, thick * k * 0.75, 3))
  const sag = (a: V, b: V, d: number) => { const m = a.clone().add(b).multiplyScalar(0.5); m.y -= d; return m }
  // the frame threads along the top: still tied, a little slack now
  ends.forEach((e, i) => { const f = ends[(i + 1) % ends.length]; if (e.y >= cutY && f.y >= cutY) thread([e, sag(e, f, 0.02 + e.distanceTo(f) * 0.12), f], 1.1) })
  // the torn spokes: long, limp, swinging in a slow S, with a curl where they broke
  const tops = ends.filter((e) => e.y >= cutY)
  const hangs = tops.map((e, i) => {
    const len = e.distanceTo(c) * (0.55 + ((i * 0.41) % 0.35)), s = i % 2 ? 1 : -1
    const curve = new THREE.CatmullRomCurve3([e, e.clone().add(v3(s * len * 0.1, -len * 0.3, 0.002)), e.clone().add(v3(-s * len * 0.06, -len * 0.62, 0.003)), e.clone().add(v3(s * len * 0.05, -len * 0.9, 0.004)),
      e.clone().add(v3(s * len * 0.13, -len * 0.97, 0.004)), e.clone().add(v3(s * len * 0.12, -len * 0.88, 0.004))]) // (the curl)
    parts.push(tube(curve.getPoints(18), thick * 1.15, thick * 0.7, 3))
    return curve
  })
  // rags of spiral between neighbouring torn spokes: sagging deeper the lower they hang, some snapped half-way and dangling
  for (let i = 0; i + 1 < hangs.length; i++) {
    const A = hangs[i], B = hangs[i + 1]
    ;[0.18, 0.34, 0.52, 0.7].forEach((t, k) => {
      const a = A.getPoint(t), b = B.getPoint(t + (k % 2 ? 0.05 : -0.04))
      if (a.distanceTo(b) > 0.25 * A.getPoint(0).distanceTo(B.getPoint(0)) + 0.04) return
      if ((i + k) % 3 === 2) { // (snapped: half of it hangs from one side)
        const m = a.clone().lerp(b, 0.45)
        thread([a, sag(a, m, 0.01 + 0.02 * t), m.clone().add(v3(0, -0.012 - 0.02 * t, 0.002))], 0.9)
      } else thread([a, sag(a, b, 0.006 + a.distanceTo(b) * (0.15 + 0.3 * t)), b], 0.9)
    })
  }
  const g = mergeGeometries(parts)!
  parts.forEach((x) => x.dispose())
  g.translate(-pivot.x, -pivot.y, -pivot.z)
  return g
}

/** a flying piece of the web: a rag (a sector of spiral and spokes, still hanging together) or a single strand.
 *  `lens`: it is coming for the camera — `stuck` is where on the glass (camera's own coordinates) once it lands */
interface Piece { m: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; t: number; flutter: number; lens: boolean; from?: THREE.Vector3; stuck?: THREE.Vector3; landT?: number; size: number; turn: number }

interface Hanging { pivot: THREE.Group; holder: THREE.Group; thing: THREE.Object3D; ax: number; az: number; vx: number; vz: number; len: number; fly: { v: THREE.Vector3; spin: THREE.Vector3; delay: number } | null }

export class DeadTree {
  readonly group = new THREE.Group()
  private tree = new THREE.Group()
  private hang: Hanging[] = []
  private anchor = new THREE.Vector3()
  private placed = false
  private bark: THREE.MeshBasicNodeMaterial
  private cam = new THREE.Vector3()
  private tmp = new THREE.Vector3()
  private web!: THREE.Mesh
  private webMatPieces!: THREE.MeshBasicNodeMaterial
  private webAnchors: V[] = []
  private webThick = 0
  // pulling the web: where its middle is (the tree's own coordinates), how big it is, how far it is drawn out now
  private webMid = new THREE.Vector3()
  private webRad = 0.1
  private pullU = uniform(new THREE.Vector3())
  private pullV = new THREE.Vector3()
  private dragging = false
  private pulls = 0
  private breakAt = 8
  private broken = false
  /** where the web's middle is and how big round it is (world), for the hint ribbon; null once it has snapped */
  webAt(out: THREE.Vector3) {
    if (this.broken || !this.group.visible) return null
    this.tree.updateWorldMatrix(true, false)
    return { at: this.tree.localToWorld(out.copy(this.webMid)), size: this.webRad * this.tree.getWorldScale(new THREE.Vector3()).x } // (the web hangs in the tree, not the group: in the tree's own frame)
  }
  private remnant: THREE.Mesh | null = null
  private remnantT = 0
  private pieces: Piece[] = []
  private trembleT = -1 // (the last pull: the web holds, quivering, a heartbeat before it goes)
  private snapCam: THREE.Camera | null = null
  private stepAcc = 0 // (its pieces move at 12 frames a second, like a puppet animated by hand)
  /** a rag of it slapping onto the lens */
  onWebSplat: (() => void) | null = null
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane()
  /** how far it is being pulled now (0 … 1: for the elastic's creak), and what happens when let go / when it snaps */
  webStretch = 0
  onWebRelease: ((k: number) => void) | null = null
  onWebSnap: (() => void) | null = null

  constructor() {
    const { geos, hooks, trunkAt, branches } = treeShape()
    this.bark = rimmed(vec3(DEAD_TREE.tone) as any)
    for (const g of geos) this.tree.add(new THREE.Mesh(g, this.bark))
    const skin = rimmed(0.3), white = rimmed(0.85), dark = new THREE.MeshBasicNodeMaterial({ color: '#0a0a0a' })
    const thread = new THREE.LineBasicNodeMaterial({ color: '#777777' })
    // the ornaments: heads and eyeballs taking turns along the branch ends, each on its own length of thread
    hooks.forEach((h, i) => {
      if (i % 4 === 3) return // (a few ends left bare)
      const pivot = new THREE.Group()
      pivot.position.copy(h)
      const len = 0.05 + ((i * 37) % 5) * 0.012
      const thing = i % 2 ? eyeball(white, dark) : shrunkenHead(skin, dark)
      const holder = new THREE.Group()
      holder.position.y = -len
      holder.add(thing)
      const lg = new THREE.BufferGeometry().setFromPoints([v3(0, 0), v3(0, -len)])
      pivot.add(new THREE.Line(lg, thread), holder)
      this.tree.add(pivot)
      this.hang.push({ pivot, holder, thing, ax: 0, az: 0, vx: 0, vz: 0, len, fly: null })
    })
    // the web, in the fork between the trunk and the two lower left branches: tied to each of them
    this.webAnchors = [trunkAt(0.41), trunkAt(0.5), trunkAt(0.58), branches[0].getPoint(0.32), branches[0].getPoint(0.58), branches[0].getPoint(0.82), branches[2].getPoint(0.3), branches[2].getPoint(0.55), branches[2].getPoint(0.78)]
    const webMat = new THREE.MeshBasicNodeMaterial()
    webMat.colorNode = SPIDER_WEB.color as any
    webMat.fog = false
    // drawn out toward the pointer: most at its middle, nothing at its ties to the bark
    this.webMid.copy(this.webAnchors.reduce((a, b) => a.add(b), v3(0, 0)).multiplyScalar(1 / this.webAnchors.length))
    this.webRad = Math.max(...this.webAnchors.map((a) => a.distanceTo(this.webMid)))
    const midU = uniform(this.webMid), radU = uniform(this.webRad)
    webMat.positionNode = positionLocal.add(this.pullU.mul(pow(smoothstep(radU, 0, distance(positionLocal, midU)), 1.3)))
    this.webMatPieces = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); this.webMatPieces.colorNode = SPIDER_WEB.color as any; this.webMatPieces.fog = false
    this.web = new THREE.Mesh(webGeometry(this.webAnchors.map((v) => v.clone()), SPIDER_WEB.thick), webMat)
    this.webThick = SPIDER_WEB.thick
    this.web.onBeforeRender = (_r, _s, c) => this.cam.copy(c.position)
    this.tree.add(this.web)
    this.group.add(this.tree)
    this.group.name = 'dead-tree'
  }

  reset() {
    this.placed = false
    // the web, whole again (and how many pulls it will take this time)
    for (const p of this.pieces) { p.m.removeFromParent() }
    if (this.remnant) { this.remnant.removeFromParent(); this.remnant.geometry.dispose(); this.remnant = null }
    this.pieces = []
    this.broken = false; this.web.visible = true; this.pulls = 0; this.dragging = false; this.trembleT = -1
    this.breakAt = SPIDER_WEB.breakFrom + Math.floor(Math.random() * (Math.max(SPIDER_WEB.breakFrom, SPIDER_WEB.breakTo) - SPIDER_WEB.breakFrom + 1))
    this.pullU.value.set(0, 0, 0); this.pullV.set(0, 0, 0)
    for (const h of this.hang) {
      h.ax = h.az = h.vx = h.vz = 0
      if (h.fly) { h.pivot.add(h.holder); h.holder.position.set(0, -h.len, 0); h.holder.quaternion.identity(); h.holder.scale.setScalar(1); h.fly = null } // (back on its thread)
    }
  }

  /** the tornado (strength 0 … 1, the way it turns): the ornaments snap off their threads one after another and are
   *  swept round the globe with the snow, tumbling (the eyeballs still trying to look at you) */
  private twist(dt: number, tw: number, dir: number, globe: THREE.Vector3, radius: number) {
    const tmp = this.tmp
    this.hang.forEach((h, i) => {
      if (!h.fly) {
        if (tw < 0.18 + (i % 5) * 0.06) return // (one after another, as it strengthens)
        this.group.attach(h.holder) // (snapped off: from here on it moves in the world)
        h.fly = { v: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4).multiplyScalar(radius), spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14), delay: 0 }
      }
      const f = h.fly, p = h.holder.position
      const dx = p.x - globe.x, dz = p.z - globe.z, r = Math.hypot(dx, dz) || 1e-3
      const orbit = (1.9 + (i % 3) * 0.35) * radius, height = globe.y + (0.15 + 0.9 * tw + 0.25 * Math.sin(i * 1.7)) * radius
      const k = 1 - Math.exp(-dt * 2.2 * Math.max(0.2, tw))
      const spd = (2.2 + 3 * tw) * radius
      f.v.x += ((dz / r) * dir * spd + (dx / r) * (orbit - r) * 1.2 - f.v.x) * k
      f.v.z += ((-dx / r) * dir * spd + (dz / r) * (orbit - r) * 1.2 - f.v.z) * k
      f.v.y += ((height - p.y) * 4 - f.v.y * 1.8) * dt + Math.sin(performance.now() / 300 + i) * 0.4 * radius * dt
      p.addScaledVector(f.v, dt)
      h.holder.rotateOnAxis(tmp.copy(f.spin).normalize(), f.spin.length() * (0.4 + tw) * dt)
    })
  }


  /** placed by the globe where it stood when the scene came; `shake` = how stirred the globe is (0 … 1+) */
  /** the pointer at (x, y) pressed: does it take hold of the web's middle? */
  grabWeb(x: number, y: number, camera: THREE.Camera) {
    if (this.broken || !this.group.visible) return false
    this.tree.updateWorldMatrix(true, false)
    const mid = this.tree.localToWorld(this.webMid.clone()), edge = this.tree.localToWorld(this.webMid.clone().add(v3(this.webRad * 0.45, 0)))
    const a = mid.clone().project(camera), b = edge.clone().project(camera)
    const px = ((a.x + 1) / 2) * innerWidth, py = ((1 - a.y) / 2) * innerHeight, rr = Math.max(14, Math.abs(b.x - a.x) / 2 * innerWidth)
    if (Math.hypot(x - px, y - py) > rr) return false
    this.dragging = true
    this.plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(this.tmp).negate(), mid)
    return true
  }
  /** dragged: the web's middle drawn toward the pointer (only so far) */
  dragWeb(x: number, y: number, camera: THREE.Camera) {
    if (!this.dragging) return
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const hit = this.ray.ray.intersectPlane(this.plane, this.tmp)
    if (!hit) return
    const local = this.tree.worldToLocal(hit.clone()).sub(this.webMid)
    if (local.length() > SPIDER_WEB.pull) local.setLength(SPIDER_WEB.pull)
    this.pullU.value.copy(local)
    this.pullV.set(0, 0, 0)
  }
  /** let go: it springs back — or, at the pull it was due to give way, it snaps */
  releaseWeb(camera: THREE.Camera) {
    if (!this.dragging) return
    this.dragging = false
    const k = this.pullU.value.length() / SPIDER_WEB.pull
    if (k < 0.2) { this.onWebRelease?.(0); return } // (barely touched: not a pull)
    if (++this.pulls >= this.breakAt) { dispatchEvent(new CustomEvent('sf-secret', { detail: 'E23' })) /* (a secret: the web breaks) */; this.trembleT = 0; this.snapCam = camera; this.pullU.value.setLength(SPIDER_WEB.pull * 1.15); return }
    this.onWebRelease?.(k)
  }
  /** It snaps. The last pull is held a heartbeat, the web quivering, over-stretched — then it goes all at once from
   *  the middle: its lower part tears into rags (each a wedge of spiral still hanging together) and loose strands
   *  that burst outward, tumble and flutter down like torn lace; two of the rags come straight at you and slap
   *  onto the lens, cling there, slide a little, and peel away. Its top stays on the branch, torn and swinging.
   *  All of it moves on twos — twelve poses a second — like a puppet animated by hand. */
  private snapWeb(camera: THREE.Camera) {
    this.broken = true
    this.trembleT = -1
    this.web.visible = false
    this.onWebSnap?.()
    const parts: THREE.BufferGeometry[] = this.web.geometry.userData.parts ?? []
    const pull = this.pullU.value.clone()
    this.tree.updateWorldMatrix(true, false)
    const root = this.group.parent ?? this.group
    root.updateWorldMatrix(true, false)
    const toRoot = root.matrixWorld.clone().invert().multiply(this.tree.matrixWorld) // (tree coordinates → root's)
    const ys = this.webAnchors.map((a) => a.y), top = Math.max(...ys), cutY = top - (top - Math.min(...ys)) * 0.3
    // what stays
    const pivot = v3(this.webMid.x, top, this.webMid.z)
    this.remnant = new THREE.Mesh(webRemnant(this.webAnchors.map((v) => v.clone()), this.webThick, pivot), this.webMatPieces)
    this.remnant.frustumCulled = false
    this.remnant.position.copy(pivot)
    this.tree.add(this.remnant); this.remnantT = 0
    // what goes: the spiral and spokes in six wedges round the middle; the frame threads one by one
    const S = 6, wedges: THREE.BufferGeometry[][] = Array.from({ length: S }, () => []), strands: THREE.BufferGeometry[] = []
    parts.forEach((g, i) => {
      g.computeBoundingBox()
      const c = g.boundingBox!.getCenter(new THREE.Vector3())
      if (c.y >= cutY) return // (up by the branch: that part stays)
      if (i >= 9 && i < 18) { strands.push(g); return } // (the frame threads)
      const a = Math.atan2(c.y - this.webMid.y, c.x - this.webMid.x)
      wedges[Math.min(S - 1, Math.floor(((a + Math.PI) / (Math.PI * 2)) * S))].push(g)
    })
    const camPos = camera.getWorldPosition(new THREE.Vector3())
    const mid = this.webMid.clone().applyMatrix4(toRoot)
    const toCam = camPos.clone().sub(mid).normalize()
    const H = this.tree.scale.x * SPIDER_WEB.fly
    const make = (list: THREE.BufferGeometry[]) => {
      if (!list.length) return null
      const geo = mergeGeometries(list.map((g) => g.clone()))!
      // where it was at the moment it snapped: drawn out with the rest of the web
      geo.computeBoundingSphere()
      const c0 = geo.boundingSphere!.center.clone()
      geo.translate(pull.x * 0.7, pull.y * 0.7, pull.z * 0.7)
      geo.applyMatrix4(toRoot)
      geo.computeBoundingSphere()
      const c = geo.boundingSphere!.center.clone()
      geo.translate(-c.x, -c.y, -c.z)
      const m = new THREE.Mesh(geo, this.webMatPieces)
      m.position.copy(c); m.frustumCulled = false
      root.add(m)
      return { m, out: c0.sub(this.webMid).normalize().applyQuaternion(this.tree.quaternion), size: geo.boundingSphere!.radius }
    }
    // the two biggest wedges are the ones that come for the lens
    const order = wedges.map((w, i) => [w.length, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1])
    wedges.forEach((w, i) => {
      const p = make(w); if (!p) return
      const lens = i === order[0] || i === order[1]
      const v = lens ? new THREE.Vector3() : p.out.clone().multiplyScalar(1.6 + Math.random() * 1.2).add(toCam.clone().multiplyScalar(0.8 + Math.random())).add(v3(0, 0.8 + Math.random() * 0.8, 0)).multiplyScalar(H)
      this.pieces.push({ m: p.m, v, spin: v3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(9), t: 0, flutter: Math.random() * 6, lens, from: p.m.position.clone(), size: p.size, turn: (Math.random() - 0.5) * 0.9,
        stuck: lens ? v3((i === order[0] ? -1 : 1) * (0.18 + Math.random() * 0.12), 0.05 + Math.random() * 0.15, 0) : undefined })
    })
    for (const g of strands) {
      const p = make([g]); if (!p) continue
      const v = p.out.clone().multiplyScalar(2 + Math.random() * 1.6).add(v3(0, 1 + Math.random(), 0)).multiplyScalar(H)
      this.pieces.push({ m: p.m, v, spin: v3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14), t: 0, flutter: Math.random() * 6, lens: false, size: p.size, turn: 0 })
    }
    this.snapCam = camera
    this.stepAcc = 0
    this.pullU.value.set(0, 0, 0)
  }
  private flyPieces(dt: number) {
    // on twos: the pieces hold each pose for a twelfth of a second, then jump to the next
    this.stepAcc += dt
    if (this.stepAcc < 1 / 12) return
    const h = Math.min(this.stepAcc, 0.25); this.stepAcc = 0
    const cam = this.snapCam as THREE.PerspectiveCamera | null
    const H = this.tree.scale.x
    for (const p of this.pieces) {
      p.t += h
      // a beat when it all hangs in the air (barely moving), then everything at once
      const k = p.t < 0.25 ? 0.08 : 1
      if (p.lens && cam && p.stuck && p.from) {
        // straight at the lens, faster and faster, turning to face it — and SLAP, it lands on the glass
        const fly = 0.42
        const d = 0.55 // (how far in front of the lens it clings)
        const fov = THREE.MathUtils.degToRad(cam.fov ?? 40)
        const want = (2 * d * Math.tan(fov / 2)) * 0.55 // (as big as half the frame)
        if (p.t < 0.25) { p.m.position.y += 0.002 * H; continue }
        const u = Math.min(1, (p.t - 0.25) / fly)
        const there = p.stuck.clone().multiplyScalar(d * 2 * Math.tan(fov / 2)).setZ(-d)
        if (u >= 1 && p.landT === undefined) { p.landT = p.t; this.onWebSplat?.() }
        if (p.landT !== undefined) {
          const on = p.t - p.landT
          // clinging: a squash on landing, then it slides slowly down the glass, then peels off and drops away
          there.y -= on * 0.04 + (on > 1.8 ? (on - 1.8) ** 2 * 1.4 : 0)
          there.x += (on > 1.8 ? (on - 1.8) * p.turn * 0.4 : 0)
          p.m.scale.setScalar((want / (2 * p.size)) * (1 + 0.12 * Math.exp(-on * 9)) * (1 + (Math.random() - 0.5) * 0.02)) // (and it boils, a hair, from pose to pose)
          p.m.position.copy(cam.localToWorld(there))
          p.m.quaternion.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), p.turn + (on > 1.8 ? (on - 1.8) * p.turn * 2 : 0)))
          if (on > 3) p.t = 99
          continue
        }
        const e = u * u * u // (it comes faster and faster)
        p.m.position.copy(p.from).lerp(cam.localToWorld(there.clone()), e)
        p.m.scale.setScalar(THREE.MathUtils.lerp(1, want / (2 * p.size), e))
        p.m.quaternion.slerp(cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), p.turn)), Math.min(1, u * 1.5))
        continue
      }
      // a rag or a strand flung out: drag of the air on lace, a little gravity, fluttering side to side as it falls
      p.v.multiplyScalar(Math.exp(-1.6 * h * k))
      p.v.y -= 1.1 * H * h * k
      p.m.position.addScaledVector(p.v, h * k)
      p.m.position.x += Math.sin(p.t * 5 + p.flutter) * 0.05 * H * h * k
      p.m.rotateOnAxis(this.tmp.copy(p.spin).normalize(), p.spin.length() * h * k * Math.exp(-p.t * 0.6))
    }
    this.pieces = this.pieces.filter((p) => { if (p.t > 4.5) { p.m.removeFromParent(); p.m.geometry.dispose(); return false } return true })
  }

  /** `wind`: the wind outside now (its speed and gusts, the blizzard's included, signed by its direction);
   *  `jolt`: the window being shaken (its push this moment, sideways) */
  update(dt: number, globe: THREE.Vector3, radius: number, shake: number, wind = 0, jolt = 0, tw = 0, twistDir = 1) {
    if (!this.placed) { this.anchor.copy(globe); this.placed = true }
    const C = DEAD_TREE
    if (SPIDER_WEB.thick !== this.webThick) { this.webThick = SPIDER_WEB.thick; this.web.geometry.dispose(); this.web.geometry = webGeometry(this.webAnchors.map((v) => v.clone()), this.webThick) }
    this.tree.position.set(this.anchor.x + C.x * radius, FLOOR - 0.01 * radius, this.anchor.z + C.z * radius)
    this.tree.scale.setScalar(C.height * radius)
    // each ornament a pendulum: the shake kicks it, a spring pulls it back, and it settles
    if (tw > 0.01 || this.hang.some((h) => h.fly)) this.twist(dt, tw, twistDir, globe, radius)
    // the web: held, or springing back with a wobble once let go; its pieces flying
    // the last pull: held there a heartbeat, the web quivering, stretched past what it can bear
    if (this.trembleT >= 0) {
      this.trembleT += dt
      const pu = this.pullU.value, L = SPIDER_WEB.pull * (1.15 + this.trembleT * 0.5)
      pu.setLength(L).add(v3((Math.random() - 0.5), (Math.random() - 0.5), 0).multiplyScalar(SPIDER_WEB.pull * 0.12))
      this.webStretch = 1
      if (this.trembleT > 0.3 && this.snapCam) this.snapWeb(this.snapCam)
    }
    if (!this.dragging && !this.broken && this.trembleT < 0) {
      const pu = this.pullU.value
      for (let n = 0; n < 3; n++) { const h = dt / 3; this.pullV.addScaledVector(pu, -260 * h).multiplyScalar(Math.exp(-7 * h)); pu.addScaledVector(this.pullV, h) }
    }
    if (this.trembleT < 0) this.webStretch = this.dragging ? this.pullU.value.length() / SPIDER_WEB.pull : 0
    if (this.pieces.length) this.flyPieces(dt)
    // what is left: whipped by the snap, then stirring in the wind
    if (this.remnant) {
      this.remnantT += dt
      // whipped back by the snap, swinging down to a slow stir in the wind — posed on twos, like the rest of it
      const t = Math.floor(this.remnantT * 12) / 12
      this.remnant.rotation.x = -0.35 * Math.exp(-t * 1.3) * Math.cos(t * 6.5) + 0.04 * Math.sin(t * 1.6)
      this.remnant.rotation.z = 0.12 * Math.exp(-t * 1.1) * Math.sin(t * 5.1) + 0.025 * Math.sin(t * 1.1 + 1)
    }
    const kick = Math.max(0, shake - 0.05) * C.rattle
    const t = performance.now() / 1000
    for (const [i, h] of this.hang.entries()) {
      const g = 9.8 / (h.len * 18)
      if (kick > 0) { h.vx += (Math.sin(t * 13 + i * 2.1) * 2 - 0.2) * kick * dt * 18; h.vz += Math.cos(t * 11 + i * 1.7) * kick * dt * 18 }
      // the wind outside: it leans them its way and, as it gusts, keeps them swinging — each a little out of step
      const flutter = 1 + 0.55 * Math.sin(t * 1.3 + i * 1.9) + 0.3 * Math.sin(t * 3.4 + i * 2.7)
      h.vx += wind * C.wind * 0.25 * flutter * dt * 30
      h.vz += Math.abs(wind) * C.wind * 0.12 * Math.sin(t * 2.1 + i * 1.3) * dt * 30
      // the window shaken: thrown the other way to the push (they hang on, the room moves)
      if (jolt) h.vx -= jolt * C.window * 0.06 * (0.75 + 0.5 * Math.sin(i * 2.3)) * dt * 30
      h.vx += -h.ax * g * dt * 30; h.vz += -h.az * g * dt * 30
      const damp = Math.exp(-dt * C.settle)
      h.vx *= damp; h.vz *= damp
      h.ax = THREE.MathUtils.clamp(h.ax + h.vx * dt, -1, 1); h.az = THREE.MathUtils.clamp(h.az + h.vz * dt, -1, 1)
      h.pivot.rotation.set(h.az, 0, h.ax)
      h.thing.scale.setScalar(C.ornament)
      // the eyeballs keep watching the viewer, however they swing
      if (h.thing.userData.looks) { h.thing.getWorldPosition(this.tmp); h.thing.lookAt(this.cam.lengthSq() ? this.cam : this.tmp.clone().add(v3(0, 0, 1))) }
    }
  }
}
