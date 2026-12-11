import * as THREE from 'three/webgpu'
import { texture, uniform, uv, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { rimmed, tube } from './halloween-gate'

/** a Christmas tree "redecorated": a crooked dead tree beside the railings, hung with shrunken heads and eyeballs on
 *  threads and a spider web in a fork; a shake of the globe sets its ornaments rattling. Where it stands (left/right
 *  and forward/back, × the globe's radius), its height (×), how dark its bark, how hard a shake swings the ornaments,
 *  how fast they settle, how big they are */
export const DEAD_TREE = { x: -1.5, z: -1.1, height: 2.3, tone: uniform(0.07), rattle: 1, settle: 1.6, ornament: 2.2 }

type V = THREE.Vector3
const v3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

/** a dead tree a unit tall, its foot at the origin: one crooked trunk, bent branches with twigs, every end thinning to a
 *  point; returns its geometries and the points ornaments hang from */
function treeShape() {
  const geos: THREE.BufferGeometry[] = []
  const hooks: V[] = []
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
    hooks.push(bc.getPoint(1), bc.getPoint(0.8))
    const tw = bc.getPoint(0.45)
    const twig = [tw, tw.clone().add(v3(s * 0.05, 0.09, 0.01)), tw.clone().add(v3(s * 0.04, 0.15, -0.01))]
    geos.push(tube(twig, 0.008, 0.002, 4))
  }
  return { geos, hooks }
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

/** a spider web: threads out from a middle, rings round between them, sagging (red = the threads) */
function webTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!
  x.strokeStyle = '#ff0000'; x.lineWidth = 2.2
  const N = 9, cx = 128, cy = 120
  const ends: [number, number][] = []
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + 0.2, r = 118 - (i % 3) * 8; ends.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]) }
  for (const [ex, ey] of ends) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(ex, ey); x.stroke() }
  x.lineWidth = 1.6
  for (let ring = 1; ring <= 7; ring++) {
    const f = ring / 7.6
    x.beginPath()
    for (let i = 0; i <= N; i++) {
      const [ax, ay] = ends[i % N], [bx, by] = ends[(i + 1) % N]
      const p0 = [cx + (ax - cx) * f, cy + (ay - cy) * f], p1 = [cx + (bx - cx) * f, cy + (by - cy) * f]
      if (i === 0) x.moveTo(p0[0], p0[1])
      x.quadraticCurveTo((p0[0] + p1[0]) / 2 + (cx - (p0[0] + p1[0]) / 2) * 0.12, (p0[1] + p1[1]) / 2 + (cy - (p0[1] + p1[1]) / 2) * 0.12, p1[0], p1[1])
    }
    x.stroke()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace
  return t
}

interface Hanging { pivot: THREE.Group; thing: THREE.Object3D; ax: number; az: number; vx: number; vz: number; len: number }

export class DeadTree {
  readonly group = new THREE.Group()
  private tree = new THREE.Group()
  private hang: Hanging[] = []
  private anchor = new THREE.Vector3()
  private placed = false
  private bark: THREE.MeshBasicNodeMaterial
  private cam = new THREE.Vector3()
  private tmp = new THREE.Vector3()

  constructor() {
    const { geos, hooks } = treeShape()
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
      this.hang.push({ pivot, thing, ax: 0, az: 0, vx: 0, vz: 0, len })
    })
    // the web, stretched in the fork of the lowest two branches
    const webMat = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.35, side: THREE.DoubleSide })
    const wt = webTexture()
    webMat.colorNode = vec3(0.75)
    webMat.opacityNode = (texture as any)(wt, uv()).r
    webMat.fog = false
    const web = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), webMat)
    web.position.set(-0.12, 0.5, 0.03)
    web.rotation.set(0, 0.25, 0.3)
    web.onBeforeRender = (_r, _s, c) => this.cam.copy(c.position)
    this.tree.add(web)
    this.group.add(this.tree)
    this.group.name = 'dead-tree'
  }

  reset() { this.placed = false; for (const h of this.hang) { h.ax = h.az = h.vx = h.vz = 0 } }

  /** placed by the globe where it stood when the scene came; `shake` = how stirred the globe is (0 … 1+) */
  update(dt: number, globe: THREE.Vector3, radius: number, shake: number) {
    if (!this.placed) { this.anchor.copy(globe); this.placed = true }
    const C = DEAD_TREE
    this.tree.position.set(this.anchor.x + C.x * radius, FLOOR - 0.01 * radius, this.anchor.z + C.z * radius)
    this.tree.scale.setScalar(C.height * radius)
    // each ornament a pendulum: the shake kicks it, a spring pulls it back, and it settles
    const kick = Math.max(0, shake - 0.05) * C.rattle
    const t = performance.now() / 1000
    for (const [i, h] of this.hang.entries()) {
      const g = 9.8 / (h.len * 18)
      if (kick > 0) { h.vx += (Math.sin(t * 13 + i * 2.1) * 2 - 0.2) * kick * dt * 18; h.vz += Math.cos(t * 11 + i * 1.7) * kick * dt * 18 }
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
