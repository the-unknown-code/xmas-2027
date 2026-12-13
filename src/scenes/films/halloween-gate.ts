import * as THREE from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cameraPosition, float, normalWorld, positionWorld, uniform, vec3 } from 'three/tsl'
import { LIGHT } from '../../render/materials'
import { FLOOR } from '../../physics/baubles'

/** the iron railings behind the pumpkin globe and the crosses: how far behind the globe the railings run and how far
 *  out each side (× the globe's radius), their height (×), how far they are sunk into the floor (× the radius); the
 *  crosses' colour, their size, how far they are sunk into the floor (× their size), where they stand (left/right and
 *  forward/back, × the radius); and the light that catches their edges — its direction round (°, 0 = from behind) and
 *  up (°), and how bright */
export const GATE = { behind: 2.3, reach: 3.2, height: 1, sink: 0, crossColor: uniform(new THREE.Color('#9c9c9c')), crossSize: 1.6, crossX: 1.45, crossZ: 0.55, crossSink: 0, lightAround: 20, lightUp: 35, rim: uniform(1) }

/** the light on their edges (set from the sliders each frame) */
const LIT = uniform(new THREE.Vector3(-0.35, 0.6, -0.72).normalize())
/** smooth, no grain: the colour of what it is, the key light softly, its edges caught by the light behind */
export function rimmed(base: number | THREE.Node<'vec3'>) {
  const m = new THREE.MeshBasicNodeMaterial()
  const n = normalWorld, view = cameraPosition.sub(positionWorld).normalize()
  const key = n.dot(LIGHT.keyDir).add(0.35).div(1.35).clamp(0, 1)
  const fres = float(1).sub(n.dot(view).clamp(0, 1)).pow(2.2)
  const toward = n.dot(LIT as any).add(0.2).clamp(0, 1)
  const rim = fres.mul(toward.mul(0.85).add(0.15)).add(toward.pow(6).mul(0.25)).mul(GATE.rim)
  const albedo = typeof base === 'number' ? vec3(base) : base
  m.colorNode = albedo.mul(key.mul(0.8).add(0.2)).add(vec3(0.8, 0.86, 1).mul(rim))
  return m
}

type V = THREE.Vector3
export const v3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
/** a tube along points, thinning from r0 to r1 */
export function tube(pts: V[], r0: number, r1: number, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(pts)
  const seg = Math.max(8, pts.length * 3)
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false), pa = g.attributes.position, c = new THREE.Vector3(), w = new THREE.Vector3()
  for (let i = 0; i < pa.count; i++) {
    const f = Math.floor(i / (radial + 1)) / seg
    curve.getPoint(f, c)
    w.fromBufferAttribute(pa, i).sub(c).normalize().multiplyScalar(r0 + (r1 - r0) * f).add(c)
    pa.setXYZ(i, w.x, w.y, w.z)
  }
  return g
}
/** a curl: from `at` heading `a0`, going `len`, then winding `turns` round, ever tighter (`dir` which way) */
function curl(at: V, a0: number, len: number, turns: number, r0: number, dir: number) {
  const pts: V[] = [at.clone()]
  let x = at.x, y = at.y, a = a0
  for (let i = 1; i <= 5; i++) { a += dir * 0.05; x += Math.cos(a) * (len / 5); y += Math.sin(a) * (len / 5); pts.push(v3(x, y, at.z)) }
  let r = r0
  const n = Math.round(22 * turns), s = (Math.PI * 2 * turns) / n
  for (let i = 0; i < n; i++) { a += dir * s; r *= 0.955; x += Math.cos(a) * r * s; y += Math.sin(a) * r * s; pts.push(v3(x, y, at.z)) }
  return pts
}
const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), v3(1, 1, 1)))
const merged = (gs: THREE.BufferGeometry[]) => {
  const m = mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g }), false)!
  m.computeVertexNormals()
  return m
}
const bar = (x0: number, y0: number, x1: number, y1: number, r: number) => tube([v3(x0, y0), v3((x0 + x1) / 2, (y0 + y1) / 2), v3(x1, y1)], r, r * 0.9, 5)

/** one panel of railing, `w` wide, `h` tall, from x = 0, in one of five designs, each a little crooked */
function panel(kind: number, w: number, h: number, r: () => number): THREE.BufferGeometry[] {
  const g: THREE.BufferGeometry[] = [], R = 0.014
  const rails = (ys: number[], sag = 0) => ys.forEach((y) => g.push(tube([0, 0.25, 0.5, 0.75, 1].map((t) => v3(t * w, y * h - Math.sin(Math.PI * t) * sag + (r() - 0.5) * 0.02)), R * 0.85, R * 0.85, 5)))
  if (kind === 0) { // spears: straight bars, each tipped with a spear head
    const n = 7
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * w, t = h * (0.95 + (r() - 0.5) * 0.08); g.push(bar(x, 0, x + (r() - 0.5) * 0.03, t, R)); g.push(put(new THREE.ConeGeometry(0.03, 0.1, 4), x, t + 0.04, 0)) }
    rails([0.18, 0.82])
  } else if (kind === 1) { // spirals: leaning bars, each winding into a curl at the top
    const n = 6
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * w, t = h * (0.82 + r() * 0.12), lean = (r() - 0.5) * 0.2; const top = v3(x + Math.sin(lean) * t, t); g.push(bar(x, 0, top.x, top.y, R)); g.push(tube(curl(top, Math.PI / 2 + lean, 0.05, 1.3, 0.09, i % 2 ? 1 : -1), R * 0.9, R * 0.5, 5)) }
    rails([0.2, 0.6], 0.03)
  } else if (kind === 2) { // arched: bars rising to an arch in the middle, a pair of scrolls in the heart of it
    const n = 9
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = t * w, top = h * (0.75 + 0.3 * Math.sin(Math.PI * t)); g.push(bar(x, 0, x, top, R)); g.push(put(new THREE.SphereGeometry(0.022, 8, 6), x, top + 0.015, 0)) }
    g.push(tube([0, 0.5, 1].map((t) => v3(t * w, h * (0.75 + 0.3 * Math.sin(Math.PI * t)) - 0.04)), R * 0.9, R * 0.9, 5))
    rails([0.15])
    for (const s of [-1, 1]) g.push(tube(curl(v3(w / 2 + s * 0.02, h * 0.45), s > 0 ? 0.4 : Math.PI - 0.4, 0.12, 1.2, 0.13, s > 0 ? 1 : -1), R * 0.9, R * 0.5, 5))
  } else if (kind === 3) { // crooked: bars out of true, one rail broken and sagging, a curl hanging off it
    const n = 6
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * w, t = h * (0.7 + r() * 0.3), lean = (r() - 0.5) * 0.35; g.push(bar(x, 0, x + Math.sin(lean) * t, t, R)); g.push(put(new THREE.ConeGeometry(0.025, 0.08, 4), x + Math.sin(lean) * t, t + 0.035, 0, 0, 0, -lean)) }
    rails([0.25])
    g.push(tube([v3(0, h * 0.7), v3(w * 0.35, h * 0.6), v3(w * 0.55, h * 0.42)], R * 0.85, R * 0.85, 5))
    g.push(tube(curl(v3(w * 0.55, h * 0.42), -1.2, 0.04, 1, 0.07, 1), R * 0.8, R * 0.5, 5))
  } else { // loops: plain bars with rings strung between the rails
    const n = 7
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * w; g.push(bar(x, 0, x, h * 0.9, R)); g.push(put(new THREE.ConeGeometry(0.022, 0.07, 4), x, h * 0.9 + 0.03, 0)) }
    rails([0.2, 0.62])
    for (let i = 0; i < n - 1; i++) g.push(put(new THREE.TorusGeometry(w / n / 2 - 0.012, 0.009, 6, 18), ((i + 1) / n) * w, h * 0.41, 0))
  }
  return g
}

/**
 * Behind the pumpkin globe, from one side of the picture to the other, a line of old iron railings — each stretch a
 * different design (spears, spirals, an arch with scrolls, crooked bars on a broken rail, rings) between square posts
 * with a ball on top. To one side, in front, a few big crooked crosses of plain stone. Smooth: no grain, no paint; lit
 * by a light whose direction is set from the panel, catching their edges.
 */
export class HalloweenGate {
  readonly group = new THREE.Group()
  private iron = rimmed(0.035)
  private stone = rimmed(GATE.crossColor as any)
  private anchor = new THREE.Vector3()
  private placed = false
  private rails = new THREE.Group()
  private crosses = new THREE.Group()

  constructor() {
    const r = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647) })()
    // railings: panels of the five designs, in turn (shuffled), posts between them, from far left to far right
    const iron: THREE.BufferGeometry[] = []
    const span = 6.4, N = 8, w = span / N, order = [0, 1, 2, 3, 4, 2, 1, 0]
    for (let i = 0; i < N; i++) {
      const x0 = -span / 2 + i * w, h = 1 + (order[i] === 2 ? 0.05 : (r() - 0.5) * 0.12)
      for (const p of panel(order[i], w - 0.06, h, r)) iron.push(put(p, x0 + 0.03, 0, (r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.05, 0))
    }
    for (let i = 0; i <= N; i++) {
      const x = -span / 2 + i * w, ph = 1.2 + (r() - 0.5) * 0.08
      iron.push(put(new RoundedBoxGeometry(0.07, ph, 0.07, 2, 0.012), x, ph / 2, 0, 0, 0, (r() - 0.5) * 0.04))
      iron.push(put(new THREE.SphereGeometry(0.055, 12, 10), x, ph + 0.05, 0))
    }
    this.rails.add(new THREE.Mesh(merged(iron), this.iron))
    // crosses: two crooked crosses, plain stone, rounded
    const cs: THREE.BufferGeometry[] = []
    cs.push(put(new RoundedBoxGeometry(0.08, 0.66, 0.08, 3, 0.02), 0, 0.33, 0, 0, 0, 0.08))
    cs.push(put(new RoundedBoxGeometry(0.38, 0.075, 0.075, 3, 0.02), 0.025, 0.49, 0, 0, 0, -0.06))
    cs.push(put(new RoundedBoxGeometry(0.07, 0.48, 0.07, 3, 0.02), 0.4, 0.22, -0.13, 0, 0.3, -0.18))
    cs.push(put(new RoundedBoxGeometry(0.3, 0.065, 0.065, 3, 0.02), 0.37, 0.33, -0.13, 0, 0.3, -0.05))
    this.crosses.add(new THREE.Mesh(merged(cs), this.stone))
    this.group.add(this.rails, this.crosses)
    this.group.traverse((o) => { o.frustumCulled = false })
  }

  /** the scene came: placed round where the globe stands (it does not follow the globe when dragged) */
  reset() { this.placed = false }

  update(globe: THREE.Vector3, radius: number) {
    if (!this.placed) { this.anchor.copy(globe); this.placed = true }
    const C = GATE
    const s = (C.reach * radius) / 3.2
    this.rails.position.set(this.anchor.x, FLOOR - C.sink * radius, this.anchor.z - C.behind * radius)
    this.rails.scale.set(s, C.height * radius * 0.72, s)
    const side = Math.sign(C.crossX) || 1
    this.crosses.position.set(this.anchor.x + C.crossX * radius, FLOOR - C.crossSink * C.crossSize * radius, this.anchor.z + C.crossZ * radius)
    this.crosses.rotation.y = -side * 0.35
    this.crosses.scale.setScalar(C.crossSize * radius)
    const a = (C.lightAround * Math.PI) / 180, e = (C.lightUp * Math.PI) / 180
    LIT.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))
  }
}
