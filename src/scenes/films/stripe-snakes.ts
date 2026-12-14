import * as THREE from 'three/webgpu'
import { color, normalWorld, uniform } from 'three/tsl'

/** The third knock in the Model House: striped snakes, black and white, break up through the table beside the globe,
 *  coil round it outside the glass, rising and dipping, and dive back down through the table, out of sight — throwing
 *  long shadows up the wall behind, and leaving broken holes in the table where they came and went.
 *  count · time (s, each snake's whole trip) · stagger (s between them) · orbit (how far round the glass, × its radius)
 *  · turns (times round) · length (body, × the radius) · thick (× the radius) · wiggle (up and down as they go)
 *  · stripe (segments to a stripe) */
export const STRIPE_SNAKES = { count: 3, time: 3.4, stagger: 0.35, orbit: 1.2, turns: 1.2, length: 2.4, thick: 0.085, wiggle: 0.22, stripe: 4 }
/** their shadows on the wall: the lamp is low in front of the globe (x, y, z: × its radius, from its centre), the wall
 *  `back` radii behind it; `dark` how dark (0 → 1); `most` the largest a shadow may grow (× its snake) */
export const SNAKE_SHADOWS = { on: true, x: 0.9, y: -0.35, z: 2.4, back: 3.2, dark: uniform(0.55), most: 4 }
/** the holes they break in the table: `size` (× their thickness), `open` (s to break open) */
export const SNAKE_HOLES = { on: true, size: 2.6, open: 0.22 }

const N = 64, MAXS = 6

export class StripeSnakes {
  readonly group = new THREE.Group()
  /** a snake's head has broken through the table: up (out) or down (in); where (world) */
  onBreak: ((up: boolean, at: THREE.Vector3) => void) | null = null
  private body = new THREE.Group()
  private light: THREE.InstancedMesh
  private dark: THREE.InstancedMesh
  private shade: THREE.InstancedMesh
  private holes: { m: THREE.Group; at: number }[] = []
  private holeGeo: THREE.BufferGeometry
  private holeMat: THREE.Material
  private above: boolean[] = []
  private t = -1
  private c = new THREE.Vector3()
  private R = 1
  private floor = 0
  private m = new THREE.Matrix4()
  private p = new THREE.Vector3()
  private q = new THREE.Vector3()
  private s = new THREE.Vector3()
  private side = new THREE.Vector3()
  private up = new THREE.Vector3(0, 1, 0)
  private lamp = new THREE.Vector3()
  private id = new THREE.Quaternion()

  constructor() {
    const geo = new THREE.SphereGeometry(1, 12, 9)
    const mk = (hex: string) => {
      const mat = new THREE.MeshBasicNodeMaterial()
      mat.colorNode = color(hex).mul(normalWorld.y.mul(0.22).add(normalWorld.z.mul(0.1)).add(0.8))
      const im = new THREE.InstancedMesh(geo, mat, MAXS * (N + 2))
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false
      this.body.add(im); return im
    }
    this.light = mk('#f2f1ec'); this.dark = mk('#151516')
    // the shadows: flat discs, all on the wall's one plane — where one has been drawn the next fails the depth test,
    // so overlaps never darken twice: one even shadow, as a real one
    const sm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, depthFunc: THREE.LessDepth })
    sm.colorNode = color('#000'); sm.opacityNode = SNAKE_SHADOWS.dark; sm.fog = false
    this.shade = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), sm, MAXS * N)
    this.shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.shade.frustumCulled = false; this.shade.renderOrder = 1
    this.body.add(this.shade)
    // a hole: a ragged dark break with cracks running out from it
    const sh = new THREE.Shape()
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2, r = 1 + (Math.sin(i * 7.3) * 0.5 + Math.sin(i * 2.1) * 0.5) * 0.28; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r) }
    const parts: THREE.BufferGeometry[] = [new THREE.ShapeGeometry(sh)]
    for (let i = 0; i < 6; i++) { const a = i * 1.07 + 0.3, len = 0.9 + (i % 3) * 0.45; parts.push(new THREE.PlaneGeometry(len, 0.07).translate(1 + len / 2 - 0.2, 0, 0).rotateZ(a)) }
    this.holeGeo = mergeFlat(parts).rotateX(-Math.PI / 2)
    const hm = new THREE.MeshBasicNodeMaterial(); hm.colorNode = color('#060606'); this.holeMat = hm
    this.group.add(this.body)
    this.body.visible = false
  }

  /** set off from round a globe centred at `c` of radius `R`, standing on a table at height `floor` */
  start(c: THREE.Vector3, R: number, floor: number) {
    this.c.copy(c); this.R = R; this.floor = floor; this.t = 0; this.body.visible = true
    this.above = []
  }

  /** out and about (from the call until the last tail is gone) */
  get active() { return this.t >= 0 }

  stop() { this.t = -1; this.body.visible = false }

  /** the holes cleared away (a new scene) */
  clear() { for (const h of this.holes) this.group.remove(h.m); this.holes = []; this.stop() }

  /** where snake `k`'s head is at `u` (0 → 1 its trip), in world space */
  private at(k: number, u: number, out: THREE.Vector3) {
    const S = STRIPE_SNAKES, n = Math.max(1, S.count - 1), dir = k % 2 ? -1 : 1
    const a = 0.6 + (k / S.count) * Math.PI * 2 + dir * u * S.turns * Math.PI * 2
    const sm = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
    const up = sm(0, 0.16, u) * (1 - sm(0.8, 1, u)) // (out of the table, and back into it)
    const rr = S.orbit * (1 + 0.08 * Math.sin(u * Math.PI * 5 + k)) + (1 - up) * 0.25
    const fl = (this.floor - this.c.y) / this.R
    const y = fl - 0.7 + up * (0.7 - fl + (-0.35 + 0.6 * k / n) + S.wiggle * Math.sin(u * Math.PI * 6 + k * 2.1))
    return out.set(this.c.x + Math.sin(a) * rr * this.R, this.c.y + y * this.R, this.c.z + Math.cos(a) * rr * this.R)
  }

  private hole(at: THREE.Vector3) {
    if (!SNAKE_HOLES.on) return
    const g = new THREE.Group(), m = new THREE.Mesh(this.holeGeo, this.holeMat)
    m.rotation.y = Math.random() * Math.PI * 2; g.add(m)
    g.position.set(at.x, this.floor + 0.002, at.z); g.scale.setScalar(0.001)
    this.group.add(g); this.holes.push({ m: g, at: 0 })
  }

  update(dt: number) {
    // the holes break open, quickly, and stay
    for (const h of this.holes) if (h.at < 1) {
      h.at = Math.min(1, h.at + dt / Math.max(0.01, SNAKE_HOLES.open))
      const e = 1 - (1 - h.at) ** 3
      h.m.scale.setScalar(Math.max(0.001, e * SNAKE_HOLES.size * STRIPE_SNAKES.thick * this.R))
    }
    if (this.t < 0) return
    this.t += dt
    const S = STRIPE_SNAKES, L = SNAKE_SHADOWS, R = this.R, count = Math.min(MAXS, S.count)
    const ds = S.length / (2 * Math.PI * S.orbit * S.turns) / N, body = ds * N
    const wallZ = this.c.z - L.back * R
    this.lamp.set(this.c.x + L.x * R, this.c.y + L.y * R, this.c.z + L.z * R)
    let li = 0, di = 0, si = 0, alive = false
    const put = (im: THREE.InstancedMesh, i: number, pos: THREE.Vector3, r: number) => { this.m.compose(pos, this.id, this.s.setScalar(r)); im.setMatrixAt(i, this.m) }
    for (let k = 0; k < count; k++) {
      const uh = ((this.t - k * S.stagger) / S.time) * (1 + body)
      if (uh < 1 + body) alive = true
      for (let i = 0; i < N; i++) {
        const u = uh - i * ds, f = i / N
        let r = S.thick * R * (i < 3 ? 1.18 - i * 0.04 : 1 - 0.85 * f ** 1.6)
        if (u < 0 || u > 1) r = 0
        this.at(k, Math.min(1, Math.max(0, u)), this.p)
        if (this.p.y < this.floor - 0.005) r = 0 // (under the table: gone through it)
        if (Math.floor(i / S.stripe) % 2 === 0) put(this.light, li++, this.p, r); else put(this.dark, di++, this.p, r)
        // its shadow, thrown from the lamp up onto the wall: bigger the nearer it is to the lamp
        let sr = 0
        const dz = this.p.z - this.lamp.z
        if (L.on && r > 0 && dz < -1e-3) {
          const t = Math.min(L.most, (wallZ - this.lamp.z) / dz)
          this.q.copy(this.p).sub(this.lamp).multiplyScalar(t).add(this.lamp); this.q.z = wallZ
          if (this.q.y > this.floor) sr = r * t
        }
        put(this.shade, si++, sr > 0 ? this.q : this.p, sr)
      }
      // the eyes, white with black pupils, on the head, looking where it goes
      const u0 = Math.min(1, Math.max(0, uh)), rh = S.thick * R * 1.18
      this.at(k, u0, this.p); this.at(k, Math.min(1, u0 + 0.004), this.q)
      // breaking through the table: up, and later down
      const isUp = this.p.y > this.floor && uh > 0 && uh < 1
      if (this.above[k] === undefined) this.above[k] = false
      if (isUp !== this.above[k]) { this.above[k] = isUp; this.hole(this.p); this.onBreak?.(isUp, this.p) }
      const fw = this.q.sub(this.p).normalize(); this.side.crossVectors(fw, this.up).normalize()
      const hidden = uh < 0 || uh > 1 || this.p.y < this.floor
      for (const sgn of [-1, 1]) {
        const e = this.p.clone().addScaledVector(fw, rh * 0.55).addScaledVector(this.up, rh * 0.55).addScaledVector(this.side, sgn * rh * 0.45)
        put(this.light, li++, e, hidden ? 0 : rh * 0.36)
        put(this.dark, di++, e.addScaledVector(fw, rh * 0.22), hidden ? 0 : rh * 0.2)
      }
    }
    this.light.count = li; this.dark.count = di; this.shade.count = si
    this.light.instanceMatrix.needsUpdate = this.dark.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = true
    if (!alive) this.stop()
  }
}

/** non-indexed geometries (position only) into one */
function mergeFlat(parts: THREE.BufferGeometry[]) {
  const arr: number[] = []
  for (const g of parts) { const ng = g.index ? g.toNonIndexed() : g, p = ng.attributes.position; for (let i = 0; i < p.count; i++) arr.push(p.getX(i), p.getY(i), p.getZ(i)) }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); out.computeVertexNormals(); return out
}
