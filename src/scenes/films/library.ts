import * as THREE from 'three/webgpu'
import { float, sin, time, uniform, uv, vec3, smoothstep } from 'three/tsl'
import { texNoise } from '../../render/noise'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { Hourglass, neverTint } from './hourglass'
import { OrigamiFrog, FROG } from './origami-frog'

/** the library round the NeverEnding Story's globe: how far back its wall of bookcases stands and how tall they are
 *  (× the globe's radius; each case its own share of that); where the reading candle stands (x, z × the radius) and how bright its flame is; how high
 *  the globe must be lifted before it is dropped for the books to fall off the shelves (units), and how many of the
 *  loose books fall at the hardest drop (a share) */
/** the thin smoke each candle gives off as it goes out: how long it lasts (s), how fast it rises (a second, of its
 *  column's height), how much it shows, how much it curls, how thin it is */
export const CANDLE_SMOKE = { on: true, last: 3.5, rise: 0.55, show: 0.7, curl: 1, thin: 1 }
/** the room's things hop as the globe is set down from up high: from what lift (shake units), at what lift the most,
 *  how high then (× globe radius), how long the hop (s), and how far apart they start (s) */
export const LIB_HOP = { on: true, from: 0.25, full: 1.6, height: 0.06, time: 0.3, stagger: 0.08 }
export const LIBRARY = { dark: 0.4, back: 1.6, height: 2.6, candleX: -1.3, candleZ: 0.6, candle: 1.6, props: 1, flame: uniform(1), dropLift: 0.35, fall: 0.55, whirl: 18 }

/** the two bookcases (× the globe's radius): where each stands, how it is turned, how tall and how wide it is */
export const CASES: { x: number; z: number; turn: number; h: number; w: number }[] = [
  { x: -2.3, z: 0.35, turn: 0.3, h: 1.15, w: 1 }, // (tall, on the left)
  { x: 1.55, z: -0.25, turn: -0.12, h: 0.8, w: 1.25 }, // (lower and wider, behind on the right)
]

/** the library ladder: which bookcase it leans on (0 or 1), where along that case's front (−1 left … 1 right), how
 *  tall it is (× the case's height) and how far it leans back against it (degrees) */
export const LADDER = { on: 1, along: -0.35, tall: 1.05, lean: 12 }

/** a loose book: where it stands on its shelf (the bookcase's own frame), and its flight once it falls */
interface Loose { flying?: boolean; fa?: number; fr?: number; fh?: number; w: number; h: number; d: number; s: THREE.Vector3; local: THREE.Matrix4; at: number; falling: boolean; down: boolean; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; spin: THREE.Vector3; wait: number; lie: THREE.Quaternion | null }

/**
 * The NeverEnding Story's room: two old bookcases of different sizes round the globe, in a soft dusk light, their shelves full and untidy — books tall and short, leaning, a gap here and there, a few lying
 * flat in a stack — and on the floor before the globe a reading candle, its flame breathing. The room stands where the
 * globe stood when the scene came, and stays there however the globe is dragged about. Bring the globe down hard from
 * high up and the room shakes: books slide out of the shelves, tip, and fall to the floor, tumbling and landing flat.
 * (Three bookcase builds, shared by all; the books that can fall are one instanced mesh.)
 */
export class Library {
  readonly group = new THREE.Group()
  private candle = new THREE.Group()
  /** the other candles: one on each of the other stacks of books (in the props' space), one on the hourglass */
  private stackCandles: THREE.Group[] = []
  private glassCandle = new THREE.Group()
  private makeCandle!: (into: THREE.Group, h: number) => THREE.Group
  /** how lit the candles are now (1 … 0): the room darkens as they go out */
  get litLevel() { return this.lit.value }
  /** the candles are out (or going: the room goes dark at once) */
  get candlesOut() { return this.litTo === 0 }
  /** time since the candles went out (s; −1: no smoke) */
  private smokeT = uniform(-1)
  private smokeU = { rise: uniform(0.55), show: uniform(0.45), curl: uniform(1), thin: uniform(1) }
  private wasLit = true
  /** the flame: 1 burning … 0 out (a shake of the room or the wind puts it out; it is lit again next time) */
  private lit = uniform(1)
  private litTo = 1
  /** what the tornado takes up besides the books: the candle, its stack, the frog in front */
  private flyers: { o: THREE.Object3D; a: number; r: number; h: number; spin: THREE.Vector3; y: number; vy: number; cx: number; cz: number; flying: boolean }[] = []
  private cases: THREE.Group[] = []
  private loose: Loose[] = []
  private looseMesh: THREE.InstancedMesh
  private radius = 1
  private placed = false
  private anchorX = 0
  private anchorZ = 0
  private moving = false
  /** a book landing on the floor (how hard, 0 … 1) */
  onBookHit: ((hard: number) => void) | null = null
  /** the candle has gone out (by a jolt, the wind or the tornado) */
  onSnuff: (() => void) | null = null

  constructor() {
    // (self-lit: near-black, each face a step lighter as it turns, a pale line where faces meet — so the shelves and
    // the books' spines read even in the dark)
    const wood = NeverBook.look(0.4, 0.4, 0.05, 0.05)
    const books = NeverBook.look(0.5, 0.45, 0.06, 0.08)
    const builds = [3, 11, 23].map((seed) => this.bookcase(seed)) // (one build each)
    const looseSpec: { w: number; h: number; d: number; local: THREE.Matrix4; cs: number }[] = []
    CASES.forEach((c, i) => {
      const b = builds[i % builds.length]
      const g = new THREE.Group()
      g.add(new THREE.Mesh(b.frame, wood), new THREE.Mesh(b.books, books))
      g.userData.spot = c
      this.group.add(g)
      this.cases.push(g)
      for (const l of b.loose) looseSpec.push({ ...l, cs: i })
    })
    // (the books on the shelves: each its own instance, so any of them can be shaken off)
    this.looseMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), books, looseSpec.length)
    this.looseMesh.frustumCulled = false
    this.group.add(this.looseMesh)
    this.loose = looseSpec.map((l) => ({ w: l.w, h: l.h, d: l.d, s: new THREE.Vector3(1, 1, 1), local: l.local, at: l.cs, falling: false, down: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), spin: new THREE.Vector3(), wait: 0, lie: null }))
    // the candle: a stub of wax on a dish, a drip down its side, a flame that breathes — and more of them, each its own
    // height, on the other stacks of books and on top of the hourglass (all lit and put out together)
    const wax = NeverBook.look(0.2, 0.25, 0.01, 0.78)
    wax.colorNode = neverTint(wax.colorNode as any, [0.95, 0.82, 0.64]) // (warm ivory wax, in colour)
    const dish = NeverBook.look(0.5, 0.5, 0, 0.08)
    const fm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const q = uv().sub(0.5), fl = sin(time.mul(11)).mul(0.04).add(sin(time.mul(17.3)).mul(0.03)).add(1)
    const body = smoothstep(0.5, 0.0, q.x.mul(2.2).length().add(q.y.add(0.15).max(0).mul(1.1)).add(q.y.sub(0.1).min(0).abs().mul(0.6)))
    fm.colorNode = neverTint(vec3(1, 0.93, 0.8), [1, 0.55, 0.15]).mul(body).mul(LIBRARY.flame).mul(fl).mul(this.lit)
    fm.opacityNode = float(1)
    const halo = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    halo.colorNode = neverTint(vec3(1, 0.9, 0.75), [1, 0.55, 0.15]).mul(smoothstep(0.5, 0, uv().sub(0.5).length()).pow(2.5)).mul(0.35).mul(LIBRARY.flame).mul(fl).mul(this.lit)
    // the smoke as a candle goes out: a thin thread rising off the wick, curling as it climbs, spreading and thinning
    // to nothing (one picture shared by them all; each candle's turned its own way, so they do not curl alike)
    const sm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    {
      const S = this.smokeU, p = uv(), y = p.y, t = this.smokeT
      const front = t.mul(S.rise) // (how far up it has got)
      const curl = sin(y.mul(9).sub(t.mul(2.2))).mul(0.1).add(texNoise(vec3(y.mul(5).sub(t.mul(0.8)), t.mul(0.3), 4.0)).mul(0.12)).mul(y).mul(S.curl)
      const w = float(0.05).add(y.mul(0.16)).mul(S.thin)
      const line = smoothstep(w, w.mul(0.2), p.x.sub(0.5).sub(curl).abs())
      const up = smoothstep(front, front.sub(0.15), y) // (not yet above where it has risen to)
      const age = float(1).sub(t.div(CANDLE_SMOKE.last).clamp(0, 1)).pow(1.5)
      const thinOut = float(1).sub(y).pow(1.3).mul(smoothstep(0, 0.04, y))
      sm.colorNode = vec3(0.78, 0.76, 0.74)
      sm.opacityNode = line.mul(up).mul(age).mul(thinOut).mul(S.show).mul(t.greaterThanEqual(0).select(1, 0))
    }
    const candle = (into: THREE.Group, h: number) => {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.012, 24), dish); d.position.y = 0.006
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, h, 18), wax); c.position.y = 0.012 + h / 2
      const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.04, 4, 8), wax); drip.position.set(0.03, 0.012 + h * 0.65, 0.005)
      const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.014, 6), dish); wick.position.y = 0.019 + h
      const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.09), fm); flame.position.y = 0.06 + h
      flame.onBeforeRender = (_r, _s, cam) => flame.quaternion.copy(cam.quaternion)
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), halo); glow.position.y = 0.05 + h
      glow.onBeforeRender = (_r, _s, cam) => glow.quaternion.copy(cam.quaternion)
      const smoke = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.5), sm); smoke.position.y = 0.026 + h + 0.25
      smoke.onBeforeRender = (_r, _s, cam) => smoke.quaternion.copy(cam.quaternion)
      smoke.renderOrder = 2
      into.add(d, c, drip, wick, glow, flame, smoke)
      return into
    }
    candle(this.candle, 0.12)
    this.makeCandle = candle
    this.group.add(this.candle)
    this.buildProps()
    // (each a different height: some burnt down, some fresh)
    const heights = [0.07, 0.17, 0.1, 0.14]
    this.stacks.forEach((st, i) => { const g = this.makeCandle(new THREE.Group(), heights[i % heights.length]); g.position.set(st.x, st.h, st.z); g.rotation.y = i * 1.7; this.stackCandles.push(g); this.props.add(g) })
    this.makeCandle(this.glassCandle, 0.09); this.glassCandle.position.y = 1; this.hourglass.group.add(this.glassCandle) // (its dish flat on the top end: that end's face is at 1)
    // the ladder: a unit tall, its feet at the origin, rails and rungs
    { const wood = NeverBook.look(0.5, 0.5, 0.05, 0.07), parts: THREE.BufferGeometry[] = []
      for (const sx of [-1, 1]) { const g = new THREE.BoxGeometry(0.018, 1, 0.013); g.translate(sx * 0.075, 0.5, 0); parts.push(g) }
      for (let i = 1; i < 10; i++) { const g = new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6); g.rotateZ(Math.PI / 2); g.translate(0, i / 10, 0); parts.push(g) }
      this.ladder.add(new THREE.Mesh(mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g))!, wood)) }
    this.group.add(this.ladder, this.hourglass.group, this.frog.group)
    this.group.name = 'library'
  }

  /** the room's furnishings (in the globe's radius, about its foot): stacks of books on the floor and loose pages
   *  scattered — two meshes, the dark things and the pale ones */
  private props = new THREE.Group()
  private candleStack = new THREE.Group()
  private candleTop = 0
  private ladder = new THREE.Group()
  readonly hourglass = new Hourglass()
  readonly frog = new OrigamiFrog()
  // the tornado: twenty more frogs come out of nowhere and whirl round with it (copies of the one, sharing its paper)
  private swarm: { g: THREE.Group; a: number; r: number; h: number; spin: THREE.Vector3; y: number; vy: number; s: number }[] = []
  private swarmOn = false
  private frogFlying = false
  private twisting = 0
  /** the hourglass has run out: time to wake from the dream */
  onDreamEnd: (() => void) | null = null
  private floorAt = new THREE.Vector3()
  /** the book stacks on the floor (in the props' own space): where, how wide round, how tall */
  private stacks: { x: number; z: number; r: number; h: number }[] = []
  /** the stacks as solid drums on the floor, where they stand now (world space; heights above the floor) — for the
   *  Christmas balls to knock against and come to rest on. Empty while the room is not shown */
  solids(out: { x: number; z: number; r: number; h: number }[]) {
    out.length = 0
    if (!this.group.visible) return out
    if (this.props.visible) {
      const k = this.props.scale.x, p = this.props.position
      for (const s of this.stacks) out.push({ x: p.x + s.x * k, z: p.z + s.z * k, r: s.r * k, h: s.h * k })
    }
    const c = this.candleStack, ck = c.scale.x
    if (c.visible && c.position.y < FLOOR + 0.01) out.push({ x: c.position.x, z: c.position.z, r: 0.19 * ck, h: this.candleTop * ck }) // (not while the tornado has it up)
    return out
  }
  private buildProps() {
    let r = 7
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 }
    const dark: THREE.BufferGeometry[] = [], pale: THREE.BufferGeometry[] = []
    const put = (to: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => {
      g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); to.push(g)
    }
    // stacks of books on the floor: heavy volumes, each a little askew, their page edges pale
    const stack = (x: number, z: number, n: number, turn: number, dark0 = dark, pale0 = pale) => {
      const dark = dark0, pale = pale0
      let y = 0
      for (let i = 0; i < n; i++) {
        const w = 0.34 + rnd() * 0.14, d = 0.24 + rnd() * 0.08, h = 0.05 + rnd() * 0.035, ry = turn + (rnd() - 0.5) * 0.5
        put(dark, new THREE.BoxGeometry(w, h, d), x + (rnd() - 0.5) * 0.04, y + h / 2, z + (rnd() - 0.5) * 0.04, ry)
        put(pale, new THREE.BoxGeometry(w - 0.02, h * 0.7, d + 0.002), x + (rnd() - 0.5) * 0.01, y + h / 2, z, ry) // (the pages, showing at the edges)
        y += h
      }
      this.stacks.push({ x, z, r: 0.19, h: y })
      return y
    }
    // the stack on the left carries the candle: it is its own, stood wherever the candle is put
    const cd: THREE.BufferGeometry[] = [], cp: THREE.BufferGeometry[] = []
    this.candleTop = stack(0, 0, 6, 0.3, cd, cp)
    this.stacks.length = 0 // (that one is the candle's own, counted where the candle stands)
    stack(-1.2, 0.85, 3, -0.4); stack(1.3, 0.8, 5, 0.6); stack(1.95, -0.1, 7, -0.2)
    // loose pages scattered on the floor
    for (let i = 0; i < 6; i++) {
      const g = new THREE.PlaneGeometry(0.16, 0.22, 4, 1), pos = g.attributes.position as THREE.BufferAttribute
      for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.abs(pos.getX(k)) ** 2 * 1.4) // (curling at its edges)
      g.computeVertexNormals()
      put(pale, g, -0.6 + rnd() * 1.6 - (i % 2) * 1.4, 0.004 + i * 0.0005, 0.9 + rnd() * 0.5, rnd() * 6.28, -Math.PI / 2)
    }
    const darkM = new THREE.Mesh(mergeGeometries(dark.map((g) => g.index ? g.toNonIndexed() : g))!, NeverBook.look(0.5, 0.5, 0.05, 0.07))
    const paleM = new THREE.Mesh(mergeGeometries(pale.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n }))!, NeverBook.look(0.25, 0.4, 0.02, 0.62))
    ;(paleM.material as THREE.Material).side = THREE.DoubleSide
    darkM.geometry.deleteAttribute('uv')
    this.props.add(darkM, paleM)
    const strip = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; if (n.attributes.uv) n.deleteAttribute('uv'); return n }
    this.candleStack.add(new THREE.Mesh(mergeGeometries(cd.map(strip))!, darkM.material), new THREE.Mesh(mergeGeometries(cp.map(strip))!, paleM.material))
    this.group.add(this.candleStack)
    this.group.add(this.props)
  }

  /** a bookcase a unit tall: its frame, its books (one mesh), and the loose ones that can fall (`seed` makes each its own) */
  private bookcase(seed: number) {
    let r = seed
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 }
    const W = 0.34, Dp = 0.1, T = 0.012, shelves = 6
    const f: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = []
    const loose: { w: number; h: number; d: number; local: THREE.Matrix4 }[] = []
    const box = (to: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); g.translate(x, y, z); to.push(g)
    }
    box(f, T, 1, Dp, -W / 2, 0.5, 0); box(f, T, 1, Dp, W / 2, 0.5, 0); box(f, W + T, T, Dp, 0, 1, 0); box(f, W, 1, 0.006, 0, 0.5, -Dp / 2)
    box(f, W + 0.05, 0.03, Dp + 0.02, 0, 1.015, 0.004) // (its cornice)
    for (let k = 0; k < shelves; k++) {
      const y0 = 0.04 + (k * 0.94) / shelves, gap = 0.94 / shelves - T
      box(f, W, T, Dp, 0, y0, 0)
      let x = -W / 2 + T
      while (x < W / 2 - 0.03) {
        const roll = rnd()
        if (roll < 0.06) { x += 0.02 + rnd() * 0.03; continue } // (a gap)
        if (roll < 0.1) { // (a few lying flat, stacked)
          for (let j = 0; j < 2 + Math.floor(rnd() * 2); j++) box(b, 0.07 + rnd() * 0.02, 0.011, Dp * 0.8, x + 0.04, y0 + T / 2 + 0.006 + j * 0.012, 0)
          x += 0.09; continue
        }
        const w = 0.008 + rnd() * 0.012, h = gap * (0.65 + rnd() * 0.3), d = Dp * (0.75 + rnd() * 0.2)
        const lean = rnd() < 0.12 ? (rnd() - 0.2) * 0.35 : 0
        const cx = x + w / 2 + (lean ? h * 0.15 : 0), cy = y0 + T / 2 + h / 2
        // (every standing book is a book of its own — the very ones on the shelves are the ones that fall)
        loose.push({ w, h, d, local: new THREE.Matrix4().makeTranslation(cx, cy, 0).multiply(new THREE.Matrix4().makeRotationZ(-lean)) })
        x += w + 0.0015
      }
    }
    return { frame: mergeGeometries(f)!, books: b.length ? mergeGeometries(b)! : new THREE.BufferGeometry(), loose }
  }

  /** the room, where the globe stands now (once, as the scene comes: after that it stays put) */
  private place(globe: THREE.Vector3, radius: number) {
    this.anchorX = globe.x; this.anchorZ = globe.z
    this.radius = radius
    const C = LIBRARY
    for (const g of this.cases) {
      const s = g.userData.spot as { x: number; z: number; turn: number; h: number; w: number }
      g.position.set(globe.x + s.x * radius, FLOOR, globe.z - C.back * radius + s.z * radius)
      g.scale.set(C.height * radius * s.h * s.w, C.height * radius * s.h, C.height * radius * s.h)
      g.rotation.y = s.turn
      g.updateMatrix()
    }
    // the candle stands on its stack of books
    this.candleStack.position.set(globe.x + C.candleX * radius, FLOOR, globe.z + C.candleZ * radius)
    this.candleStack.scale.setScalar(radius * LIBRARY.props)
    this.candleStack.visible = LIBRARY.props > 0.01
    this.candle.position.set(globe.x + C.candleX * radius, FLOOR + (this.candleStack.visible ? this.candleTop * radius * LIBRARY.props : 0), globe.z + C.candleZ * radius)
    this.props.position.set(globe.x, FLOOR, globe.z)
    this.floorAt.set(globe.x, FLOOR, globe.z)
    this.hourglass.place(this.floorAt, radius)
    this.frog.place(this.floorAt, radius)
    { // the ladder: its top against the front of its case, its feet out on the floor in front
      const L = LADDER, cs = this.cases[Math.max(0, Math.min(this.cases.length - 1, Math.round(L.on)))]
      const H = cs.scale.y * L.tall, lean = (L.lean * Math.PI) / 180, front = cs.scale.z * 0.06
      const out = H * Math.sin(lean)
      const local = new THREE.Vector3(L.along * 0.15 * cs.scale.x, 0, 0).applyQuaternion(cs.quaternion) // (along its front, in the case's own width)
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(cs.quaternion)
      this.ladder.position.copy(cs.position).add(local).addScaledVector(fwd, front + out)
      this.ladder.quaternion.copy(cs.quaternion)
      this.ladder.rotateX(-lean) // (its top back against the shelves)
      this.ladder.scale.setScalar(H)
    }
    this.props.scale.setScalar(radius * LIBRARY.props)
    this.props.visible = LIBRARY.props > 0.01
    this.candle.scale.setScalar(radius * C.candle)
    for (const g of this.stackCandles) g.scale.setScalar(C.candle / Math.max(0.01, LIBRARY.props)) // (in the props' space: the same size as the reading candle)
    // every loose book back on its shelf
    const m = new THREE.Matrix4(), sc = new THREE.Vector3()
    this.loose.forEach((l, i) => {
      l.falling = l.down = false; l.lie = null
      m.multiplyMatrices(this.cases[l.at].matrix, l.local).decompose(l.p, l.q, sc)
      l.s.copy(this.cases[l.at].scale)
      this.looseMesh.setMatrixAt(i, m.compose(l.p, l.q, sc.set(l.w * l.s.x, l.h * l.s.y, l.d * l.s.z)))
    })
    this.looseMesh.instanceMatrix.needsUpdate = true
    this.placed = true
  }

  /** the scene has gone: next time it comes, the room is set up afresh where the globe stands then */
  reset() { this.hops = []; this.placed = false; this.litTo = 1; this.lit.value = 1; this.smokeT.value = -1; this.wasLit = true; this.flyers.forEach(f => (f.flying = false)); this.frogFlying = false; this.moving = false; this.swarmOn = false; for (const f of this.swarm) f.g.visible = false; for (const l of this.loose) l.flying = false }

  /** the globe set down from up high: the bookcases, the candle on its books, the stacks and the hourglass hop a little —
   *  the higher it fell from, the higher (lift: how high it was, in the shake's units) */
  bump(lift: number) {
    const H = LIB_HOP
    if (!H.on || !this.placed || lift < H.from) return
    const k = Math.min(1, (lift - H.from) / Math.max(0.01, H.full - H.from)), A = H.height * k * this.radius
    const flying = (o: THREE.Object3D) => this.flyers.some((f) => f.flying && f.o === o)
    const all: THREE.Object3D[] = [...this.cases, this.candleStack, this.props, this.hourglass.group, this.candle]
    all.forEach((o, i) => {
      if (flying(o)) return
      const was = this.hops.find((h) => h.o === o)
      const h = was ?? { o, t: 0, wait: 0, a: 0, off: 0, isCase: i < this.cases.length }
      h.t = 0; h.wait = Math.random() * H.stagger; h.a = A * (0.7 + Math.random() * 0.6)
      if (o === this.candle) h.a *= 1.25 // (light: it jumps the most)
      if (!was) this.hops.push(h)
    })
  }
  private hops: { o: THREE.Object3D; t: number; wait: number; a: number; off: number; isCase: boolean }[] = []
  private hopUpdate(dt: number) {
    if (!this.hops.length) return
    const T = Math.max(0.05, LIB_HOP.time)
    let cases = false
    this.hops = this.hops.filter((h) => {
      h.t += dt
      const u = h.t - h.wait
      const y = u <= 0 ? 0 : u < T ? h.a * Math.sin((Math.PI * u) / T) : u < T * 1.6 ? h.a * 0.22 * Math.sin((Math.PI * (u - T)) / (T * 0.6)) : 0 // (up and down, and a little bounce)
      h.o.position.y += h.o === this.hourglass.group ? y : y - h.off; h.off = y // (the hourglass is put back in place each frame by its own update: its hop is added afresh)
      if (h.isCase) { h.o.updateMatrix(); cases = true }
      return u < T * 1.6
    })
    if (cases) { // (the books still on the shelves go up and down with their case)
      const m = new THREE.Matrix4(), sc = new THREE.Vector3()
      this.loose.forEach((l, i) => {
        if (l.falling || l.down) return
        m.multiplyMatrices(this.cases[l.at].matrix, l.local).decompose(l.p, l.q, sc)
        this.looseMesh.setMatrixAt(i, m.compose(l.p, l.q, sc.set(l.w * l.s.x, l.h * l.s.y, l.d * l.s.z)))
      })
      this.looseMesh.instanceMatrix.needsUpdate = true
    }
  }

  /** the globe brought down hard: the room shakes, and books fall off the shelves (more, the harder) */
  drop(hard: number) {
    if (!this.placed) return
    this.litTo = 0 // (the jolt puts the candle out)
    const share = LIBRARY.fall * Math.min(1, 0.35 + hard)
    for (const l of this.loose) {
      if (l.falling || l.down || Math.random() > share) continue
      const g = this.cases[l.at]
      // out toward the room, a little to the side, the top ones a beat later (the shake reaching up the case)
      const out = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion)
      l.falling = true
      l.wait = Math.random() * 0.25 + ((l.p.y - FLOOR) / l.s.y) * 0.2
      l.v.copy(out).multiplyScalar((0.4 + Math.random() * 0.6) * this.radius).add(new THREE.Vector3((Math.random() - 0.5) * 0.3 * this.radius, 0.2 * this.radius * Math.random(), 0))
      l.spin.set(Math.random() * 6 + 3, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3).applyQuaternion(g.quaternion)
      this.moving = true
    }
  }

  /** the tornado: frogs by the score whirled round the globe, and the books on the floor taken up with them; when it
   *  dies down, they all fall — the frogs vanish as they land, the books come down to lie where they fall */
  private tornado(dt: number, globe: THREE.Vector3, tw: number, dir: number) {
    const R = this.radius
    this.twisting = tw
    if (tw > 0.05 && !this.swarmOn) {
      this.swarmOn = true
      if (!this.swarm.length) for (let i = 0; i < 20; i++) {
        const g = new THREE.Group(); g.add(this.frog.frog.clone()); this.group.add(g)
        this.swarm.push({ g, a: 0, r: 0, h: 0, spin: new THREE.Vector3(), y: 0, vy: 0, s: 1 })
      }
      for (const f of this.swarm) {
        f.a = Math.random() * Math.PI * 2; f.r = (1.2 + Math.random() * 0.7) * R; f.h = (0.2 + Math.random() * 1.4) * R
        f.spin.set(Math.random() * 6 - 3, Math.random() * 8 - 4, Math.random() * 6 - 3); f.y = FLOOR; f.vy = 0; f.s = 0
        f.g.visible = true
      }
      // the candle (out at once) and the frog in front go up with them (its stack of books stays where it is)
      this.litTo = 0
      this.frogFlying = true
      this.flyers = [this.candle, this.frog.group].filter(o => o.visible).map((o, i) => {
        const d = Math.hypot(o.position.x - globe.x, o.position.z - globe.z)
        return { o, a: Math.atan2(o.position.z - globe.z, o.position.x - globe.x), r: Math.min(1.8 * R, Math.max(1.2 * R, d)), h: (0.4 + i * 0.35 + Math.random() * 0.4) * R,
          spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), y: o.position.y, vy: 0, cx: globe.x, cz: globe.z, flying: true }
      })
      // the books on the floor are taken up too
      let taken = 0
      for (const l of this.loose) if ((l.down || l.falling) && taken++ < LIBRARY.whirl) { l.flying = true; l.falling = false; l.down = false; l.fa = Math.atan2(l.p.z - globe.z, l.p.x - globe.x) + Math.random() * Math.PI * 2; l.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); l.fr = (1.3 + Math.random() * 0.6) * R; l.fh = (0.5 + Math.random() * 1.6) * R; this.moving = true }
    }
    if (!this.swarmOn) return
    const S = FROG.size * R
    // the candle, its stack and the frog: round with the wind, tumbling; when it drops, down they come and stay where they land
    const dq = new THREE.Quaternion()
    for (const f of this.flyers) {
      if (!f.flying) continue
      if (tw > 0.02) {
        f.a += dir * (1.2 + 2 * tw) * dt * (1.6 * R / f.r)
        f.y += (FLOOR + f.h * tw - f.y) * (1 - Math.exp(-dt * 2.5))
        f.o.quaternion.premultiply(dq.setFromAxisAngle(f.spin, (2 + 3 * tw) * dt))
      } else {
        f.vy -= 9.8 * 0.5 * R * dt; f.y += f.vy * dt
        if (f.y <= FLOOR) { f.y = FLOOR; f.flying = false; f.o.quaternion.identity() }
      }
      f.o.position.set(f.cx + Math.cos(f.a) * f.r, f.y, f.cz + Math.sin(f.a) * f.r)
    }
    let alive = 0
    for (const f of this.swarm) {
      if (!f.g.visible) continue
      alive++
      if (tw > 0.02) {
        f.a += dir * (1.4 + 2.2 * tw) * dt * (1.6 * R / f.r)
        f.y += (FLOOR + f.h * tw + Math.sin(f.a * 3) * 0.1 * R - f.y) * (1 - Math.exp(-dt * 3))
        f.s = Math.min(1, f.s + dt * 2.5) // (popping out of nowhere)
        f.g.rotation.x += f.spin.x * dt; f.g.rotation.y += f.spin.y * dt; f.g.rotation.z += f.spin.z * dt
      } else {
        // the wind has gone: down they fall, and are gone as they land
        f.vy -= 9.8 * 0.5 * R * dt; f.y += f.vy * dt
        if (f.y < FLOOR) { f.y = FLOOR; f.s -= dt * 3; if (f.s <= 0) f.g.visible = false }
      }
      f.g.position.set(globe.x + Math.cos(f.a) * f.r, f.y, globe.z + Math.sin(f.a) * f.r)
      f.g.scale.setScalar(S * Math.max(0, f.s))
    }
    if (!alive && tw <= 0.02) this.swarmOn = false
  }

  /** each frame while the scene is up */
  update(dt: number, globe: THREE.Vector3, radius: number, tw = 0, twistDir = 1) {
    if (!this.placed) { this.place(globe, radius); this.hourglass.onDone = () => this.onDreamEnd?.() }
    this.hourglass.update(Math.min(dt, 1 / 20))
    this.hopUpdate(Math.min(dt, 1 / 20))
    if (!this.frogFlying) this.frog.update(Math.min(dt, 1 / 20))
    this.lit.value += (this.litTo - this.lit.value) * (1 - Math.exp(-dt * (this.litTo ? 2 : 40))) // (out: at once, as a candle is blown out)
    { // the smoke off the wicks, as they go out (only if they were burning)
      const C = CANDLE_SMOKE, S = this.smokeU
      if (this.litTo === 0 && this.wasLit && C.on) this.smokeT.value = 0
      if (this.litTo === 0 && this.wasLit) this.onSnuff?.() // (the flame gone: a puff)
      this.wasLit = this.litTo !== 0
      if (this.smokeT.value >= 0) { this.smokeT.value += dt; if (this.smokeT.value > C.last) this.smokeT.value = -1 }
      S.rise.value = C.rise; S.show.value = C.show; S.curl.value = C.curl; S.thin.value = C.thin
    }
    { const hs = this.hourglass.group.scale.x; if (hs > 0) this.glassCandle.scale.setScalar(this.candle.scale.x / hs) } // (the hourglass's own: the same size as the others)
    this.tornado(Math.min(dt, 1 / 20), globe, tw, twistDir)
    if (!this.moving) return
    dt = Math.min(dt, 1 / 30)
    const sc = new THREE.Vector3(), m = new THREE.Matrix4(), dq = new THREE.Quaternion()
    let any = false
    this.loose.forEach((l, i) => {
      if (l.flying) {
        any = true
        const tw = this.twisting
        if (tw > 0.02) {
          l.fa! += (1.2 + 2 * tw) * dt * (1.6 * this.radius / l.fr!)
          const want = new THREE.Vector3(this.anchorX + Math.cos(l.fa!) * l.fr!, FLOOR + l.fh! * tw, this.anchorZ + Math.sin(l.fa!) * l.fr!)
          l.v.copy(want).sub(l.p).multiplyScalar(3)
          l.p.addScaledVector(l.v, dt)
          l.q.premultiply(dq.setFromAxisAngle(l.spin, (3 + (i % 4)) * dt)) // (each tumbling its own way)
          l.lie = null
        } else { l.flying = false; l.falling = true; l.wait = 0; l.spin.set(Math.random() * 5, Math.random() * 3, Math.random() * 4) } // (the wind gone: it falls)
        this.looseMesh.setMatrixAt(i, m.compose(l.p, l.q, sc.set(l.w * l.s.x, l.h * l.s.y, l.d * l.s.z)))
        return
      }
      if (!l.falling) return
      any = true
      if (l.wait > 0) { l.wait -= dt; return }
      const half = Math.min(l.w * l.s.x, l.d * l.s.z) * 0.5
      l.v.y -= 9.8 * 0.55 * this.radius * dt
      l.p.addScaledVector(l.v, dt)
      if (!l.lie) { const a = l.spin.length(); if (a > 1e-4) l.q.premultiply(dq.setFromAxisAngle(sc.copy(l.spin).normalize(), a * dt)) }
      if (l.p.y < FLOOR + half) {
        // the floor: it lands, bounces a little, slides, and comes to rest lying on its side
        const hit = Math.min(1, -l.v.y / (2 * this.radius))
        if (hit > 0.08) this.onBookHit?.(hit)
        l.p.y = FLOOR + half
        l.v.y = -l.v.y > 0.25 * this.radius ? -l.v.y * 0.2 : 0 // (a little bounce, then still)
        l.v.x *= 0.55; l.v.z *= 0.55
        if (!l.lie) {
          const e = new THREE.Euler().setFromQuaternion(l.q, 'YXZ')
          l.lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.y, (Math.PI / 2) * (Math.random() < 0.5 ? 1 : -1), 'YXZ')) // (its thinnest side down)
        }
      }
      if (l.lie) {
        l.q.slerp(l.lie, 1 - Math.exp(-dt * 14))
        if (l.p.y <= FLOOR + half + 1e-4) { l.v.x *= Math.exp(-dt * 6); l.v.z *= Math.exp(-dt * 6) }
        if (Math.abs(l.v.y) < 0.02 && l.v.lengthSq() < 1e-4 && l.p.y <= FLOOR + half + 1e-3) { l.falling = false; l.down = true }
      }
      this.looseMesh.setMatrixAt(i, m.compose(l.p, l.q, sc.set(l.w * l.s.x, l.h * l.s.y, l.d * l.s.z)))
    })
    this.looseMesh.instanceMatrix.needsUpdate = true
    this.moving = any
  }
}
