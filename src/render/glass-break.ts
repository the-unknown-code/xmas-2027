import * as THREE from 'three/webgpu'
import { attribute, cross, dFdx, dFdy, float, instancedBufferAttribute, mix, positionView, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl'
import { GLOBE } from '../core/dims'
import { FLOOR } from '../physics/baubles'
import { GlassScratches } from './glass-scratches'
import { NEAR_MISS } from '../core/near-miss'

/** scratch the glass long enough and it gives: cracks run out from the last scratch through the glass, it holds a breath,
 *  then the top bursts — thick shards flung out (for a beat in slow motion), falling and settling on the floor — and
 *  half a globe is left, its rim jagged, the broken edge showing the glass's thickness.
 *  after: scratches before it breaks · crack: seconds the cracks run · hold: the breath before it bursts (s) ·
 *  cut: where it breaks (height of the rim, × radius from the middle) · jag: how jagged the rim (× radius) ·
 *  thick: the glass's thickness (× radius) · shards: about half as many pieces as the top breaks into (it breaks as glass
 *  does: cracks out from the point it gave, rings of cracks across them) · crumbs: tiny chips from round that point ·
 *  force: how hard they fly · spin: how fast they tumble · slow: slow motion at the burst (× speed) and how long (s) ·
 *  gravity · bounce: off the floor · shine: how bright the broken glass · shake: the picture's jolt at the burst (px) ·
 *  leak: how far the water level sinks as it cracks (of the globe's height) — and at the burst it runs out to below the rim ·
 *  drips: how much water runs out of the cracks (× drops) · dripSize: a drop's size (× radius) */
const DROPS = 220
type Drop = { p: THREE.Vector3; v: THREE.Vector3; free: boolean; life: number }
/** the tornado and the broken glass on the floor: the shards peel up off the floor, whirl round the globe rising, and
 *  fall back as it dies. swirl (round) · lift (up) · pull (in toward it) · drag (the air holding them back) · peel
 *  (how fast they leave the floor) · top (the highest they go, above the globe's centre, × its radius) */
/** broken glass on the floor, when the ground shakes (the train): whether it hops, how high (× as the baubles), how often (×) */
export const SHARD_HOP = { on: true, high: 0.8, often: 1 }
export const SHARD_WIND = { on: true, swirl: 4, lift: 7, pull: 2.2, drag: 1.4, peel: 2.5, top: 1.3 }
export const BREAK = { on: true, leak: 0.15, drips: 1.6, dripSize: 0.05, after: 160, crack: 1.8, hold: 0.35, cut: 0.12, jag: 0.22, thick: 0.035, shards: 70, crumbs: 40, force: 1.6, spin: 9, slow: 0.25, slowFor: 0.8, gravity: 5, bounce: 0.3, shine: uniform(0.9), shake: 9 }

const tri = (x: number) => Math.abs(x - Math.floor(x) - 0.5) * 2
/** the rim's height round the glass, at angle `s` (0 … 1 round, as atan2(z, x)/2π + ½), × radius — as the glass's cut in globe.ts */
export function rimAt(s: number) {
  const j = tri(s * 7 + 0.13) * 0.55 + tri(s * 17 + 0.71) * 0.3 + tri(s * 41 + 0.37) * 0.15
  return BREAK.cut + BREAK.jag * (j - 0.5)
}

type Shard = { c: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; q: THREE.Quaternion; local: Float32Array; at: number; rest: boolean }

/** thick broken glass, lit by its own light: faces brighter as they turn to us, the cut edges (where its thickness shows)
 *  brightest of all, and the faces themselves faint, as glass is */
function brokenGlass(edgeAttr: string) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
  const n = cross(dFdx(positionView), dFdy(positionView)).normalize()
  const face = n.z.abs()
  const edge = attribute(edgeAttr, 'float')
  const glint = smoothstep(0.82, 1, face).mul(0.7)
  m.colorNode = vec3(mix(face.mul(0.35).add(0.25).add(glint), float(1.05), edge)).mul(BREAK.shine)
  m.opacityNode = mix(face.oneMinus().mul(0.35).add(0.22).add(glint.mul(0.5)), float(0.95), edge)
  m.fog = false
  return m
}

export class GlassBreak {
  /** the shards (in the room, once they fly) and the broken rim (on the globe) */
  readonly shards: THREE.Mesh
  readonly rim: THREE.Mesh
  private pieces: Shard[] = []
  /** the tornado's strength (0 → 1) and where its middle is (the globe), set each frame by the experience */
  wind = 0
  readonly windAt = new THREE.Vector3()
  windR = 1
  /** may it break here? (not in every scene) */
  enabled = true
  private state: 'whole' | 'cracking' | 'burst' | 'broken' = 'whole'
  private t = 0
  private cracks: { x: number; y: number; a: number; len: number; w: number; done: number; gen: number }[] = []
  private origin = new THREE.Vector3()
  private tmp = new THREE.Vector3()
  /** the cracks spreading (0 … 1 each crackle), and the burst */
  onCrack: ((k: number) => void) | null = null
  /** the hairline cracks ticked on so far on the way to the break, and the scratch count last seen */
  private ticks = 0
  private ticksAt = 0
  onBurst: (() => void) | null = null
  /** the jolt of the picture, in pixels (read each frame) */
  jolt = 0
  /** the water level it leaves (× radius above the middle; null: untouched) — eased as it leaks, read each frame */
  level: number | null = null
  private levelTo = 1
  /** the scene's backdrop shells inside the glass, cut with it (to be put back) */
  private cutMats = new Set<THREE.Material>()
  /** the water after the break: a slosh that dies away — how far its surface tips (x, z), rises and falls, and how
   *  much it ripples (read each frame) */
  readonly slosh = { x: 0, z: 0, bob: 0, ripple: 0 }
  private sloshT = -1
  /** the water running out: drops that seep from the cracks below the water line, run down the outside of the glass
   *  (leaving wet trails on it), and drip off its foot to the floor */
  readonly drops: THREE.Sprite
  private dropAt = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4)
  private dropList: Drop[] = []
  private seeps: THREE.Vector3[] = [] // (points along the cracks, the glass's own coordinates, where it can seep out)
  private seepDebt = 0

  constructor(private globe: { group: THREE.Group; contents: THREE.Object3D; cut: { value: number }; cutJag: { value: number }; scratches: GlassScratches; cutWorld(m: THREE.Material): void; uncut(m: THREE.Material): void }) {
    const g = new THREE.BufferGeometry()
    this.shards = new THREE.Mesh(g, brokenGlass('edge'))
    this.shards.frustumCulled = false; this.shards.visible = false; this.shards.renderOrder = 5
    this.rim = new THREE.Mesh(new THREE.BufferGeometry(), brokenGlass('edge'))
    this.rim.frustumCulled = false; this.rim.visible = false; this.rim.renderOrder = 5
    globe.group.add(this.rim)
    // the drops: small bright beads of water, a little drawn out the way they run
    const dm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const da = instancedBufferAttribute(this.dropAt) as any
    dm.positionNode = da.xyz
    dm.scaleNode = vec2(da.w.mul(0.75), da.w.mul(1.5))
    const q = uv().sub(0.5).mul(2), r = q.length()
    dm.colorNode = vec3(smoothstep(0.9, 0.1, r).mul(0.5).add(smoothstep(0.5, 0.15, q.sub(vec2(-0.25, 0.3)).length()).mul(0.8)).add(0.35)).mul(BREAK.shine)
    dm.opacityNode = smoothstep(1, 0.75, r).mul(0.85)
    dm.fog = false
    this.drops = new THREE.Sprite(dm); this.drops.count = DROPS; this.drops.frustumCulled = false; this.drops.renderOrder = 6
  }

  get broken() { return this.state !== 'whole' }

  /** each frame: watch the scratches; run the cracks, the burst, the shards */
  /** the ground shaking (the train going by): broken glass lying on the floor hops, now one piece, now another, as the baubles do */
  rumble(k: number, dt: number) {
    if (this.state === 'whole' || this.state === 'cracking' || k <= 0.02 || SHARD_HOP.on === false) return
    const h = Math.min(dt, 1 / 30)
    for (const p of this.pieces) {
      if (!p.rest || Math.random() > h * 9 * k * SHARD_HOP.often) continue
      p.rest = false
      p.v.set((Math.random() - 0.5) * 0.4 * k, (0.8 + Math.random() * 1.4) * k * SHARD_HOP.high, (Math.random() - 0.5) * 0.3 * k)
      p.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(10 * k)
    }
  }
  update(dt: number) {
    const S = this.globe.scratches
    if (this.state === 'whole') {
      if (BREAK.on && this.enabled && S.count >= BREAK.after) this.startCracks(S.lastAt)
      else if (BREAK.on && this.enabled) { // (on the way there: a hairline crack ticks on at half way, and again further on)
        if (S.count < this.ticksAt) this.ticks = 0 // (clean glass again: start over)
        this.ticksAt = S.count
        const f = S.count / Math.max(1, BREAK.after), marks = [NEAR_MISS.crack1, NEAR_MISS.crack2]
        if (NEAR_MISS.on && this.ticks < 2 && f >= marks[this.ticks]) { S.crack(S.lastAt, this.ticks); this.ticks++; if (NEAR_MISS.tink > 0) this.onCrack?.(NEAR_MISS.tink) }
      }
      return
    }
    this.t += dt
    // the water: it seeps out as the glass cracks, and runs out to below the broken rim when the top goes
    this.runDrops(dt)
    if (this.sloshT >= 0) {
      // a slosh: the surface tipping one way and back, round and round, dying away over a few seconds
      const t = (this.sloshT += dt), k = Math.exp(-t / 2.6)
      this.slosh.x = 0.28 * k * Math.sin(t * 5.2); this.slosh.z = 0.2 * k * Math.sin(t * 4.1 + 1.2)
      this.slosh.bob = 0.03 * k * Math.sin(t * 7.5); this.slosh.ripple = Math.min(1, 1.2 * Math.exp(-t / 3.2))
      if (t > 12) { this.sloshT = -1; this.slosh.x = this.slosh.z = this.slosh.bob = this.slosh.ripple = 0 }
    }
    if (this.state === 'cracking') {
      this.growCracks(dt)
      if (this.t > BREAK.crack + BREAK.hold) this.burst()
      return
    }
    // the shards: in slow motion for a beat, then at full speed; falling, tumbling, landing and lying still
    const since = this.t
    const pace = since < BREAK.slowFor ? BREAK.slow : Math.min(1, BREAK.slow + (since - BREAK.slowFor) * 2.5)
    const h = Math.min(dt, 1 / 30) * pace
    this.jolt = BREAK.shake * Math.max(0, 1 - since / 0.6)
    const pos = this.shards.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    const dq = new THREE.Quaternion()
    let moving = false
    const W = SHARD_WIND, k = W.on ? this.wind : 0
    for (const p of this.pieces) {
      // the tornado: lying shards peel up off the floor, one here, one there, and are whirled round the globe
      if (k > 0.02 && p.rest && Math.random() < k * W.peel * h) { p.rest = false; p.v.set(0, 0.6 + Math.random() * 0.8, 0); p.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14) }
      if (!p.rest) {
        moving = true
        p.v.y -= BREAK.gravity * h
        if (k > 0.02) {
          const dx = p.c.x - this.windAt.x, dz = p.c.z - this.windAt.z, r = Math.hypot(dx, dz) || 1e-3, R = this.windR
          const top = this.windAt.y + W.top * R, up = p.c.y < top ? 1 : -0.5
          p.v.x += (-dz / r * W.swirl - dx / r * W.pull * Math.max(0, r / R - 1.1)) * k * h * 3
          p.v.z += (dx / r * W.swirl - dz / r * W.pull * Math.max(0, r / R - 1.1)) * k * h * 3
          p.v.y += (BREAK.gravity + W.lift * up) * k * h
          p.v.multiplyScalar(Math.exp(-W.drag * k * h))
        }
        p.c.addScaledVector(p.v, h)
        p.q.premultiply(dq.setFromAxisAngle(this.tmp.copy(p.w).normalize(), p.w.length() * h))
        if (p.c.y < FLOOR + 0.01) {
          p.c.y = FLOOR + 0.01
          if (Math.abs(p.v.y) > 0.4) { p.v.y = -p.v.y * BREAK.bounce; p.v.x *= 0.5; p.v.z *= 0.5; p.w.multiplyScalar(0.45) }
          else {
            // it settles flat on the floor, the way it came down
            p.rest = true; p.v.set(0, 0, 0)
            const up = this.tmp.set(0, 0, 1).applyQuaternion(p.q)
            const flat = new THREE.Quaternion().setFromUnitVectors(up.normalize(), new THREE.Vector3(0, up.y >= 0 ? 1 : -1, 0))
            p.q.premultiply(flat)
          }
        }
      }
      const L = p.local
      for (let i = 0; i < L.length; i += 3) {
        this.tmp.set(L[i], L[i + 1], L[i + 2]).applyQuaternion(p.q).add(p.c)
        arr[p.at + i] = this.tmp.x; arr[p.at + i + 1] = this.tmp.y; arr[p.at + i + 2] = this.tmp.z
      }
    }
    pos.needsUpdate = true
    if (!moving && this.state === 'burst') this.state = 'broken'
  }

  /** the cracks: from the last scratch, a burst of long jagged lines out through the glass, branching, with rings
   *  crossing them near the start — drawn into the glass's own layer, a little more each frame */
  private startCracks(at: THREE.Vector3) {
    this.state = 'cracking'; this.t = 0
    this.origin.copy(at).normalize()
    const W = GlassScratches.W, H = GlassScratches.H
    const x = (Math.atan2(at.z, at.x) / (Math.PI * 2) + 0.5) * W, y = (Math.acos(THREE.MathUtils.clamp(at.y / at.length(), -1, 1)) / Math.PI) * H
    this.cracks = []
    const n = 9 + Math.floor(Math.random() * 4)
    for (let i = 0; i < n; i++) this.cracks.push({ x, y, a: (i / n) * Math.PI * 2 + Math.random() * 0.5, len: H * (0.35 + Math.random() * 0.45), w: 2.2, done: 0, gen: 0 })
    this.onCrack?.(1)
  }

  private growCracks(dt: number) {
    const g = this.globe.scratches.ctx, W = GlassScratches.W
    const k = Math.min(1, this.t / BREAK.crack)
    const born: typeof this.cracks = []
    g.save(); g.globalCompositeOperation = 'lighten'; g.lineCap = 'round'
    let grew = 0
    for (const c of this.cracks) {
      if (c.done >= c.len) continue
      // (fast at first, slowing — and in jerks, as glass gives)
      const step = Math.min(c.len - c.done, c.len * dt / BREAK.crack * (2.4 - 2 * k) * (Math.random() < 0.3 ? 3 : 1))
      const parts = Math.max(1, Math.round(step / 6))
      for (let s = 0; s < parts; s++) {
        c.a += (Math.random() - 0.5) * 0.5
        const l = step / parts, nx = c.x + Math.cos(c.a) * l, ny = c.y + Math.sin(c.a) * l
        g.strokeStyle = `rgba(255,255,255,${(0.95 - c.gen * 0.18).toFixed(2)})`; g.lineWidth = Math.max(0.6, c.w * (1 - c.done / c.len * 0.6))
        for (const wrap of [0, -W, W]) { g.beginPath(); g.moveTo(c.x + wrap, c.y); g.lineTo(nx + wrap, ny); g.stroke() }
        c.x = nx; c.y = ny; c.done += l; grew += l
        if (Math.random() < 0.25) this.seeps.push(this.fromUv(c.x, c.y))
        if (c.gen < 3 && Math.random() < 0.035) born.push({ x: c.x, y: c.y, a: c.a + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.7), len: (c.len - c.done) * (0.4 + Math.random() * 0.5), w: c.w * 0.65, done: 0, gen: c.gen + 1 })
      }
    }
    // the rings: arcs across the spokes, near where it began (a spider's web of breaks)
    if (Math.random() < 0.18 && k < 0.7) {
      const c0 = this.cracks[0]
      const ox = (Math.atan2(this.origin.z, this.origin.x) / (Math.PI * 2) + 0.5) * W, oy = (Math.acos(this.origin.y) / Math.PI) * GlassScratches.H
      const r = 20 + Math.random() * 120 * (0.3 + k), a0 = Math.random() * Math.PI * 2
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 0.9
      g.beginPath()
      for (let i = 0; i <= 8; i++) { const a = a0 + i * 0.12, rr = r * (1 + (Math.random() - 0.5) * 0.12); i ? g.lineTo(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr) : g.moveTo(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr) }
      g.stroke(); void c0
    }
    g.restore()
    this.cracks.push(...born)
    this.globe.scratches.flush()
    if (grew > 30 && Math.random() < 0.5) this.onCrack?.(0.35 + Math.random() * 0.5)
  }

  /** the burst: the glass above the jagged line gone at once, and in its place the shards it broke into, flung out */
  private burst() {
    this.state = 'burst'; this.t = 0
    const R = GLOBE.radius, T = BREAK.thick * R
    // the jagged rim left behind, with its thickness: the broken face along the top, and a little of the wall under it
    this.globe.cut.value = BREAK.cut; this.globe.cutJag.value = BREAK.jag
    // the water: at once, the moment it breaks — as far down as `leak` says, and never above the lowest point of the rim
    this.levelTo = Math.min(1 - BREAK.leak * 2, BREAK.cut - BREAK.jag / 2 - 0.04)
    this.level = this.levelTo
    this.sloshT = 0 // (and it sloshes, from the jolt)
    // the scene's own backdrop shells inside the glass (a dome, a painted sky round the inside) go with the top: anything
    // big and centred on the globe's middle, rather than the figures that stand in it
    const R0 = GLOBE.radius
    this.globe.contents.traverse((o: any) => {
      if (!o.isMesh || !o.geometry) return
      o.geometry.computeBoundingSphere?.()
      const bs = o.geometry.boundingSphere
      if (!bs) return
      o.updateWorldMatrix(true, false)
      const sc = new THREE.Vector3().setFromMatrixScale(o.matrixWorld).x / Math.max(1e-6, new THREE.Vector3().setFromMatrixScale(this.globe.group.matrixWorld).x)
      const r = bs.radius * sc, c = bs.center.clone().applyMatrix4(o.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(this.globe.group.matrixWorld).invert())
      if (r < R0 * 0.7 || c.length() > R0 * 0.45) return
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { this.globe.cutWorld(m); this.cutMats.add(m) }
    })
    this.buildRim(R, T)
    // the top's pieces, as glass breaks: cracks run out from where it gave (the last scratch) and rings of cracks cross
    // them — so small pieces near that point, long slivers further off — each piece a curved bit of the shell with its
    // thickness, its edges a little wavy; and a shower of tiny crumbs from round the point itself
    this.pieces = []
    const all: number[] = [], edge: number[] = []
    this.globe.group.updateWorldMatrix(true, false)
    const toWorld = this.globe.group.matrixWorld, scale = new THREE.Vector3().setFromMatrixScale(toWorld).x
    const center = new THREE.Vector3().setFromMatrixPosition(toWorld)
    const O = this.origin.clone().normalize()
    // a frame round the point it gave: a crack's direction α, its distance from the point r (radians round the ball)
    const t1 = new THREE.Vector3(0, 1, 0).cross(O); if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0); t1.normalize()
    const t2 = O.clone().cross(t1).normalize()
    const at = (r: number, a: number) => O.clone().multiplyScalar(Math.cos(r)).addScaledVector(t1, Math.sin(r) * Math.cos(a)).addScaledVector(t2, Math.sin(r) * Math.sin(a)).normalize()
    const rimY = (p: THREE.Vector3) => rimAt(Math.atan2(p.z, p.x) / (Math.PI * 2) + 0.5)
    // where the top (the part that goes) lies, seen from the point: how far, and which way
    const capR = Math.acos(THREE.MathUtils.clamp(BREAK.cut - BREAK.jag * 0.5, -1, 1)) + 0.08
    const dTop = Math.acos(THREE.MathUtils.clamp(O.y, -1, 1)), aTop = Math.atan2(t2.y, t1.y)
    const total = 2 * BREAK.shards
    const K = Math.round(THREE.MathUtils.clamp(Math.sqrt(total * 1.6), 5, 18)), J = Math.round(THREE.MathUtils.clamp(total / K, 2, 8))
    const inside = dTop < capR
    const half = inside ? Math.PI : Math.min(Math.PI, Math.asin(Math.min(1, Math.sin(capR) / Math.max(1e-3, Math.sin(dTop)))) + 0.2)
    const a0 = inside ? Math.random() * Math.PI * 2 : aTop - half
    const rA = inside ? 0.05 : Math.max(0.03, dTop - capR - 0.05), rB = Math.min(Math.PI, dTop + capR + 0.05)
    // the cracks: K running out (ragged in angle), J+1 rings across them (closer together near the point)
    const rays: number[] = []
    for (let k = 0; k <= K; k++) rays.push(a0 + (2 * half * k) / K + (k > 0 && k < K ? (Math.random() - 0.5) * (1.1 * half) / K : 0))
    if (inside) rays[K] = rays[0] + Math.PI * 2
    const rings: number[] = []
    for (let j = 0; j <= J; j++) rings.push(rA + (rB - rA) * Math.pow(j / J, 1.5) * (j > 0 && j < J ? 0.88 + Math.random() * 0.24 : 1))
    // the corners where cracks meet, each a little off (shared by the pieces either side)
    const V: [number, number][][] = rings.map((r, j) => rays.map((a, k) => [r + (j > 0 && j < J ? (Math.random() - 0.5) * 0.25 * (rings[Math.min(J, j + 1)] - rings[j - 1]) / 2 : 0), a + (k > 0 && k < K ? (Math.random() - 0.5) * 0.15 : 0)]))
    if (inside) for (const row of V) { row[K] = [row[0][0], row[0][1] + Math.PI * 2] }
    // each crack between two corners: a few points along it, wandering a little (the same for both pieces it parts)
    const edges = new Map<string, [number, number][]>()
    const crack = (ja: number, ka: number, jb: number, kb: number) => {
      const key = ja < jb || (ja === jb && ka < kb) ? `${ja},${ka % (inside ? K : 99)}|${jb},${kb % (inside ? K : 99)}` : `${jb},${kb % (inside ? K : 99)}|${ja},${ka % (inside ? K : 99)}`
      const A = V[ja][ka], B = V[jb][kb]
      let line = edges.get(key)
      if (!line) {
        line = []
        for (let i = 1; i < 4; i++) { const u = i / 4, w = (Math.random() - 0.5) * 0.06 * Math.sin(u * Math.PI); line.push([A[0] + (B[0] - A[0]) * u + w, A[1] + (B[1] - A[1]) * u + w / Math.max(0.15, Math.sin(A[0] + (B[0] - A[0]) * u))]) }
        edges.set(key, line)
        return line
      }
      return line.slice().reverse() // (the other piece walks it the other way: the same points — a whole turn round, where it wraps, lands on the same place)
    }
    const polys: THREE.Vector3[][] = []
    for (let j = 0; j < J; j++) for (let k = 0; k < K; k++) {
      // the piece between two rings and two cracks: its outline, corner to corner along the cracks
      const corners: [number, number][] = [V[j][k], ...crack(j, k, j, k + 1), V[j][k + 1], ...crack(j, k + 1, j + 1, k + 1), V[j + 1][k + 1], ...crack(j + 1, k + 1, j + 1, k), V[j + 1][k], ...crack(j + 1, k, j, k)]
      let pts = corners.map(([r, a]) => at(Math.max(0.001, r), a))
      // only what was above the rim goes; what reaches below it is cut off there
      const mid = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).normalize()
      if (mid.y < rimY(mid) + 0.03) continue
      pts = pts.map((p) => { const y = rimY(p) + 0.006; if (p.y >= y) return p; const h = Math.sqrt(Math.max(0, 1 - y * y)), l = Math.hypot(p.x, p.z) || 1; return new THREE.Vector3(p.x / l * h, y, p.z / l * h) })
      // now and then a piece breaks once more across its middle
      if (Math.random() < 0.3 && pts.length >= 8) { const n2 = pts.length >> 1; polys.push(pts.slice(0, n2 + 1)); polys.push([...pts.slice(n2), pts[0]]) } else polys.push(pts)
    }
    // the crumbs: little chips from round the point (or the top's nearest edge to it), flung harder
    const crumbs = Math.round(BREAK.crumbs)
    const cA = inside ? O : at(Math.max(0.03, dTop - capR + 0.12), aTop)
    for (let i = 0, tries = 0; i < crumbs && tries < crumbs * 8; tries++) {
      const c = cA.clone().addScaledVector(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), 0.35).normalize()
      if (c.y < rimY(c) + 0.02) continue // (only from the part that goes)
      i++
      const s = 0.012 + Math.random() * 0.03, u1 = new THREE.Vector3(0, 1, 0).cross(c).normalize(), u2 = c.clone().cross(u1)
      const n = 3 + Math.floor(Math.random() * 2), pts: THREE.Vector3[] = []
      for (let q = 0; q < n; q++) { const a = (q / n) * Math.PI * 2 + Math.random() * 0.8, rr = s * (0.6 + Math.random() * 0.7); pts.push(c.clone().addScaledVector(u1, Math.cos(a) * rr).addScaledVector(u2, Math.sin(a) * rr).normalize()) }
      polys.push(pts)
    }
    // each piece: its outer face (curved: a fan from its middle on the ball), the inner face under it, and the broken
    // edges between, where its thickness shows — set in its own frame (its face toward +z), so it lands lying flat
    const k0 = 1 - T / R
    const toZ = new THREE.Quaternion()
    for (const poly of polys) {
      const c = poly.reduce((s, p) => s.add(p), new THREE.Vector3()).normalize()
      const outer = poly.map((p) => p.clone().multiplyScalar(R).applyMatrix4(toWorld)), inner = poly.map((p) => p.clone().multiplyScalar(R * k0).applyMatrix4(toWorld))
      const cO = c.clone().multiplyScalar(R).applyMatrix4(toWorld), cI = c.clone().multiplyScalar(R * k0).applyMatrix4(toWorld)
      const cw = cO.clone().add(cI).multiplyScalar(0.5)
      const nW = cO.clone().sub(center).normalize()
      toZ.setFromUnitVectors(nW, new THREE.Vector3(0, 0, 1))
      const L = (p: THREE.Vector3) => p.clone().sub(cw).applyQuaternion(toZ)
      const local: number[] = []
      const put = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, e: number) => { for (const v of [a, b, d]) { const l = L(v); local.push(l.x, l.y, l.z); edge.push(e) } }
      const n = poly.length
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n
        put(cO, outer[i], outer[i2], 0); put(cI, inner[i2], inner[i], 0) // (its two faces)
        put(outer[i], inner[i], outer[i2], 1); put(outer[i2], inner[i], inner[i2], 1) // (its broken edge)
      }
      // flung out from the middle — hardest near where it gave, the crumbs hardest of all — with a lift; tumbling
      const near = 0.6 + 0.8 * Math.max(0, c.dot(O)), small = n <= 4 ? 1.6 : 1
      const v = nW.clone().multiplyScalar(BREAK.force * near * small * (0.6 + Math.random() * 0.8) * scale).add(new THREE.Vector3(0, (0.4 + Math.random() * 0.8) * BREAK.force * scale, 0))
      const w = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(BREAK.spin * 2 * small)
      const p = { c: cw, v, w, q: toZ.clone().invert(), local: new Float32Array(local), at: all.length, rest: false }
      this.pieces.push(p)
      const tmp = new THREE.Vector3()
      for (let i = 0; i < local.length; i += 3) { tmp.set(local[i], local[i + 1], local[i + 2]).applyQuaternion(p.q).add(cw); all.push(tmp.x, tmp.y, tmp.z) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(all, 3))
    g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1))
    this.shards.geometry.dispose(); this.shards.geometry = g
    this.shards.visible = true
    this.onBurst?.()
  }

  /** the rim: round the jagged line, the broken face (inner to outer: the glass's thickness) and a short band of wall
   *  below it, outside and in, so the edge reads as solid glass */
  private buildRim(R: number, T: number) {
    const N = 360, band = 0.025 * R, pos: number[] = [], edge: number[] = []
    const P = (s: number, y: number, r: number) => { const rr = Math.sqrt(Math.max(0, r * r - y * y)), a = (s - 0.5) * Math.PI * 2; return [Math.cos(a) * rr, y, Math.sin(a) * rr] }
    const quad = (a: number[], b: number[], c: number[], d: number[], e: number) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) edge.push(e) }
    for (let i = 0; i < N; i++) {
      const s0 = i / N, s1 = (i + 1) / N, y0 = rimAt(s0) * R, y1 = rimAt(s1) * R
      quad(P(s0, y0, R), P(s1, y1, R), P(s1, y1, R - T), P(s0, y0, R - T), 1) // (the broken face)
      quad(P(s0, y0 - band, R), P(s1, y1 - band, R), P(s1, y1, R), P(s0, y0, R), 0.35) // (the wall just under it, outside…)
      quad(P(s0, y0, R - T), P(s1, y1, R - T), P(s1, y1 - band, R - T), P(s0, y0 - band, R - T), 0.35) // (…and in)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1))
    this.rim.geometry.dispose(); this.rim.geometry = g
    this.rim.visible = true
  }

  /** whole again (a new scene: a new globe) */
  /** a point of the unrolled glass (its picture's pixels) back on the glass (its own coordinates) */
  private fromUv(x: number, y: number) {
    const W = GlassScratches.W, H = GlassScratches.H, R = GLOBE.radius
    const a = ((((x % W) + W) % W) / W - 0.5) * Math.PI * 2, th = (y / H) * Math.PI
    return new THREE.Vector3(Math.sin(th) * Math.cos(a) * R, Math.cos(th) * R, Math.sin(th) * Math.sin(a) * R)
  }

  /** the water running out: while there is water above a crack it seeps out there, in beads that run down the glass's
   *  outside — drawn on by its curve, wandering a little — until at its foot they drip to the floor */
  private runDrops(dt: number) {
    if (!this.drops.parent) return
    const g = this.globe.group, R = GLOBE.radius
    g.updateWorldMatrix(true, false)
    const M = g.matrixWorld, inv = new THREE.Matrix4().copy(M).invert(), sc = new THREE.Vector3().setFromMatrixScale(M).x, c = new THREE.Vector3().setFromMatrixPosition(M)
    // (new beads: only from crack points under the water, and only while it is still running out)
    const lvl = (this.level ?? 1) * R
    if (this.state === 'cracking' || (this.state === 'burst' && this.t < 1.5)) {
      this.seepDebt += dt * 55 * BREAK.drips
      const wet = this.seeps.filter((p) => p.y < lvl - 0.02) // (cracks under the water; while it is still whole the water is at the brim)
      while (this.seepDebt >= 1 && wet.length && this.dropList.length < DROPS) {
        this.seepDebt -= 1
        const at = wet[Math.floor(Math.random() * wet.length)].clone().multiplyScalar(1.004).applyMatrix4(M)
        this.dropList.push({ p: at, v: new THREE.Vector3((Math.random() - 0.5) * 0.05, 0, (Math.random() - 0.5) * 0.05).multiplyScalar(sc), free: false, life: 0 })
      }
      if (!wet.length) this.seepDebt = 0
    }
    const G = 2.2 * sc, Rw = R * sc * 1.004, foot = -0.62 * R
    const n = new THREE.Vector3(), loc = new THREE.Vector3()
    this.dropList = this.dropList.filter((d) => {
      d.life += dt
      if (!d.free) {
        // on the glass: gravity along its surface, a little drag, a little wander; kept on it
        n.copy(d.p).sub(c).normalize()
        const gt = new THREE.Vector3(0, -G, 0).addScaledVector(n, G * n.y) // (gravity less its part into the glass)
        d.v.addScaledVector(gt, dt).multiplyScalar(1 - Math.min(0.9, dt * 2.5))
        d.v.x += (Math.random() - 0.5) * 0.4 * sc * dt; d.v.z += (Math.random() - 0.5) * 0.4 * sc * dt
        d.p.addScaledVector(d.v, dt)
        n.copy(d.p).sub(c).normalize(); d.p.copy(c).addScaledVector(n, Rw)
        loc.copy(d.p).applyMatrix4(inv)
        // (past the curve of its underside, or at its foot, it lets go)
        if (loc.y < foot || (n.y < -0.35 && Math.random() < dt * 1.5)) { d.free = true; d.v.multiplyScalar(0.6) }
      } else {
        d.v.y -= 6 * sc * dt
        d.p.addScaledVector(d.v, dt)
        if (d.p.y < FLOOR) return false // (on the floor: gone)
      }
      return d.life < 12
    })
    const a = this.dropAt.array as Float32Array, size = BREAK.dripSize * R * sc
    for (let i = 0; i < DROPS; i++) {
      const d = this.dropList[i]
      if (d) { a[i * 4] = d.p.x; a[i * 4 + 1] = d.p.y; a[i * 4 + 2] = d.p.z; a[i * 4 + 3] = size * (d.free ? 0.8 : 1) } else a[i * 4 + 3] = 0
    }
    this.dropAt.needsUpdate = true
  }

  reset() {
    for (const m of this.cutMats) this.globe.uncut(m)
    this.cutMats.clear()
    this.sloshT = -1; this.slosh.x = this.slosh.z = this.slosh.bob = this.slosh.ripple = 0
    this.dropList = []; this.seeps = []; this.seepDebt = 0
    { const a = this.dropAt.array as Float32Array; for (let i = 3; i < a.length; i += 4) a[i] = 0; this.dropAt.needsUpdate = true }
    if (this.state === 'whole') return
    this.state = 'whole'; this.t = 0; this.jolt = 0; this.level = null; this.cracks = []; this.pieces = []
    this.globe.cut.value = 9; this.globe.cutJag.value = 0
    this.rim.visible = false; this.shards.visible = false
  }
}
