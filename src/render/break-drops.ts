import * as THREE from 'three/webgpu'
import { If, abs, float, mix, screenUV, sin, smoothstep, uniform, uniformArray, vec2, vec3 } from 'three/tsl'

/**
 * The glass broken: the water left in it seeps out below the break and runs down the outside of the ball, in beads,
 * as water does on glass (after Algan, Kabak, Özgüç & Capin, "Simulation of water drops on a surface", and the
 * rain-on-a-window simulations that follow it):
 *  · a bead stays put until its weight, along the slope under it, beats the glass's grip — so small beads stay where
 *    they are, and big ones slide; and the steeper the glass, the less it takes (near the flat top, almost none go);
 *  · the glass is not even: specks hold a bead back, so it goes in starts, and it wanders a little left and right
 *    toward where the glass holds least, rather than running straight;
 *  · a sliding bead leaves a little of itself behind, now and then, as a tiny bead that stays — so it slowly shrinks,
 *    and may stop;
 *  · beads that touch run together into one (and the bigger one may then go): drawn as one shape, as metaballs;
 *  · seeping beads grow where they are until heavy enough to go;
 *  · they run on round the ball, under its widest point, right down to where it meets the base, and go in there;
 *  · and in the end they all dry, the smallest first.
 * Each is drawn as the lighthouse's rain on the lens: the lumpy bead bending the picture behind it.
 * on · amount (how many at the break, 0 … 1) · size (× a bead) · grip (how heavy a bead must be to slide) · speed ·
 * wander (how far it strays left and right) · stick (how much the specks hold it) · residue (how often it leaves a
 * tiny bead behind) · bend · lasts (s the water keeps seeping) · dry (s for the last ones to dry)
 */
export const BREAK_DROPS = { on: true, amount: 0.75, size: 1, grip: 0.9, speed: 0.5, wander: 0.08, stick: 0.6, residue: 0.5, bend: 0.22, lasts: 6, dry: 10 }

const N = 28
type Bead = { on: boolean; th: number; ph: number; V: number; v: number; trav: number; feed: number; seed: number }

/** how much the glass holds a bead here (0 … 1): its specks and smears, the same every time */
const holdAt = (th: number, ph: number) => 0.5 + 0.25 * Math.sin(th * 37 + ph * 11 + Math.sin(ph * 23) * 2) + 0.25 * Math.sin(ph * 29 - th * 17 + Math.sin(th * 41))

export class BreakDrops {
  private k = uniform(0)
  /** the globe on screen: centre x, y (y down), radius — in screen heights */
  private at = uniform(new THREE.Vector3(0.5, 0.5, 0.25))
  private bend = uniform(0.22)
  // per bead: where (x, y, screen heights), its radius, how drawn out · which way it goes (x, y), how much narrower at the ball's edge, there (0/1)
  private posAt = Array.from({ length: N }, () => new THREE.Vector4(-9, -9, 0.001, 1))
  private dirAt = Array.from({ length: N }, () => new THREE.Vector4(0, 1, 1, 0))
  private pos = uniformArray(this.posAt, 'vec4')
  private dir = uniformArray(this.dirAt, 'vec4')
  private beads: Bead[] = Array.from({ length: N }, () => ({ on: false, th: 0, ph: 0, V: 0, v: 0, trav: 0, feed: 0, seed: 0 }))
  private age = -1

  /** the glass has just burst: a spill of beads of every size below the break */
  start() {
    if (!BREAK_DROPS.on) return
    this.age = 0
    for (const b of this.beads) b.on = false
    this.pending = Math.round(N * 0.7 * BREAK_DROPS.amount) // (laid on the glass at the next update: where it is broken, and which side faces us, known then)
  }
  private pending = 0
  /** the glass's own frame (beads ride round with it as it turns), the camera, and the highest a bead may be: below
   *  the broken rim (θ from the top, radians) */
  private toWorld = new THREE.Matrix4()
  private inv = new THREE.Matrix4()
  private cam: THREE.Camera | null = null
  private thMin = 0
  /** where the ball meets its base (θ from the top): a bead goes no further */
  private thEnd = Math.acos(-0.66)
  private faceAz = 0
  private gR = 1
  private v3 = new THREE.Vector3()
  private v3b = new THREE.Vector3()
  private v3c = new THREE.Vector3()
  private camPos = new THREE.Vector3()
  private centre = new THREE.Vector3()
  stop() { this.age = -1; this.k.value = 0; for (const b of this.beads) b.on = false; for (const d of this.dirAt) d.w = 0 }

  private put(th: number, ph: number, V: number, feed: number) {
    const b = this.beads.find((x) => !x.on)
    if (!b) return null
    Object.assign(b, { on: true, th: Math.max(th, this.thMin + 0.06), ph, V, v: 0, trav: 0, feed, seed: Math.random() })
    return b
  }

  /** each frame: the globe on screen (page px), or null */
  /** each frame: the globe on screen (page px) or null; the glass mesh (its frame), the camera, the glass's radius, and
   *  where it is broken (the rim's height, of the radius, and how jagged; 9 when whole) */
  update(dt: number, c: { x: number; y: number; r: number } | null, g?: { mesh: THREE.Object3D; camera: THREE.Camera; radius: number; cut: number; jag: number }) {
    const P = BREAK_DROPS
    this.bend.value = P.bend
    if (this.age < 0 || !c) { this.k.value = 0; return }
    this.age += dt
    const R = c.r / innerHeight, cx = c.x / innerHeight, cy = c.y / innerHeight
    this.at.value.set(cx, cy, R)
    if (g) {
      g.mesh.updateWorldMatrix(true, false); this.toWorld.copy(g.mesh.matrixWorld); this.cam = g.camera; this.gR = g.radius; this.thEnd = Math.acos(Math.max(-1, -0.66 / g.radius))
      this.camPos.setFromMatrixPosition(g.camera.matrixWorld); this.centre.setFromMatrixPosition(this.toWorld)
      // (the rim's lowest dip, and a little more: nothing above it — the glass is gone there)
      this.thMin = g.cut > 1.5 ? 0 : Math.acos(Math.max(-1, Math.min(1, g.cut - g.jag * 0.5 - 0.05)))
      const lc = this.v3.copy(this.camPos).applyMatrix4(this.inv.copy(this.toWorld).invert())
      this.faceAz = Math.atan2(lc.x, lc.z) // (the side of the ball facing us, round its own axis)
    }
    if (this.pending > 0) { for (let i = 0; i < this.pending; i++) this.put(this.thMin + 0.08 + Math.random() * (1.6 - this.thMin * 0.5), this.faceAz + (Math.random() * 2 - 1) * 1.25, Math.pow(Math.random(), 1.6) * 2.4 + 0.12, 0); this.pending = 0 }
    const seeping = this.age < P.lasts, drying = this.age > P.lasts
    // the water still seeping out below the break: now and then a new bead there, growing as it is fed
    if (seeping && Math.random() < dt * 2.2 * P.amount) this.put(this.thMin + 0.08 + Math.random() * 0.35, this.faceAz + (Math.random() * 2 - 1) * 1.3, 0.15, 0.25 + Math.random() * 0.5)
    const rad = (V: number) => 0.012 * P.size * Math.cbrt(Math.max(V, 0.001)) // (its radius on screen, screen heights)
    let alive = 0
    for (const b of this.beads) {
      if (!b.on) continue
      alive++
      if (b.feed > 0 && seeping) b.V += b.feed * dt
      if (drying) b.V -= dt * (0.25 + 0.6 / Math.max(1, P.dry)) * Math.max(0.15, 1 / (1 + b.V)) * (b.V < 0.3 ? 2 : 0.5) // (drying: the smallest first)
      if (b.V < 0.03) { b.on = false; continue }
      // its weight along the slope against the glass's grip here (the specks hold it harder)
      const slope = Math.sin(b.th), hold = P.grip * (1 - P.stick * 0.5 + P.stick * holdAt(b.th, b.ph))
      const pull = b.V * slope - hold
      const want = pull > 0 ? P.speed * Math.pow(pull, 0.7) : 0
      b.v += (want - b.v) * (1 - Math.exp(-dt * (want > b.v ? 6 : 14))) // (quick to stop at a speck, a moment to get going)
      if (b.v > 1e-4) {
        const step = b.v * dt
        b.th += step
        // wandering toward where the glass holds least, left or right
        const e = 0.02, dh = (holdAt(b.th, b.ph + e) - holdAt(b.th, b.ph - e)) / (2 * e)
        b.ph -= dh * P.wander * step * 0.25 / Math.max(0.3, slope)
        // leaving a little of itself behind as it goes
        b.trav += step
        if (b.trav > 0.07) { b.trav = 0; if (Math.random() < P.residue && b.V > 0.4) { const v = 0.04 + Math.random() * 0.1; if (this.put(b.th - 0.02, b.ph, v, 0)) b.V -= v } }
      }
      // under the ball: heavy enough, it lets go
      // (all the way down the ball, to where it meets the base: there it runs in under the collar, and is gone)
      if (b.th >= this.thEnd) b.on = false
    }
    // beads that touch run together into one (the lower keeps its place, a little toward the other)
    // (touching: measured on the ball itself, in radians round it — a bead's radius on screen over the ball's)
    const ang = (a: Bead, b: Bead) => Math.acos(Math.max(-1, Math.min(1, Math.cos(a.th) * Math.cos(b.th) + Math.sin(a.th) * Math.sin(b.th) * Math.cos(a.ph - b.ph))))
    for (let i = 0; i < N; i++) {
      const a = this.beads[i]; if (!a.on) continue
      for (let j = i + 1; j < N; j++) {
        const b = this.beads[j]; if (!b.on) continue
        if (ang(a, b) < ((rad(a.V) + rad(b.V)) * 0.85) / Math.max(0.02, R)) {
          const [big, small] = a.th >= b.th ? [a, b] : [b, a], w = small.V / (a.V + b.V)
          big.ph += (small.ph - big.ph) * w * 0.5; big.V += small.V; big.feed = Math.max(big.feed, small.feed); small.on = false
          if (big === b) break
        }
      }
    }
    // on screen
    this.beads.forEach((b, i) => {
      const p = this.posAt[i], d = this.dirAt[i]
      if (!b.on) { d.w = 0; p.set(-9, -9, 0.001, 1); return }
      if (b.th < this.thMin + 0.04) { b.on = false; d.w = 0; return } // (the glass gone there)
      const fade = Math.min(1, Math.max(0, (this.thEnd - b.th) / 0.15)) // (fading as it reaches the base)
      // on the glass as it is now (turned, tilted, lifted): where on screen, which way down its curve, facing us how much
      const [x, y, face] = this.scr(b, cx, cy, R)
      const [x2, y2] = this.scr({ ...b, th: b.th + 0.03 }, cx, cy, R)
      let dx = x2 - x, dy = y2 - y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l
      const going = Math.min(1, b.v / Math.max(0.05, P.speed))
      p.set(x, y, rad(b.V), 1 + going * 0.45)
      d.set(dx, dy, Math.max(0.4, face), face > 0.05 ? Math.min(1, face * 5) * fade : 0) // (round the back of the ball: not drawn)
    })
    this.k.value = alive > 0 ? 1 : 0
    if (alive === 0 && !seeping) this.stop()
  }

  /** a bead on the glass, on screen: x, y (screen heights), and how much the glass there faces us (−1 … 1) */
  private scr(b: Bead, cx: number, cy: number, R: number): [number, number, number] {
    if (!this.cam) return [cx + R * Math.sin(b.th) * Math.sin(b.ph - this.faceAz), cy - R * Math.cos(b.th), Math.sin(b.th) * Math.cos(b.ph - this.faceAz)]
    const L = this.v3.set(Math.sin(b.th) * Math.sin(b.ph), Math.cos(b.th), Math.sin(b.th) * Math.cos(b.ph)).multiplyScalar(this.gR).applyMatrix4(this.toWorld)
    const n = this.v3b.copy(L).sub(this.centre).normalize(), face = n.dot(this.v3c.copy(this.camPos).sub(L).normalize())
    L.project(this.cam)
    return [(L.x * 0.5 + 0.5) * innerWidth / innerHeight, 0.5 - L.y * 0.5, face]
  }

  /** in the post's last pass, inside its Fn (`out` the picture so far, a var; `sample` reads the picture; asp: its
   *  width / height) */
  draw(out: any, sample: (uv: any) => any, asp: any) {
    If(this.k.greaterThan(0.5), () => {
      const A = this.at
      const Pp = screenUV.mul(vec2(asp, 1)) // (square units, y down: the picture's height = 1)
      If(abs(Pp.x.sub(A.x)).lessThan(A.z.mul(1.55)).and(Pp.y.greaterThan(A.y.sub(A.z.mul(1.2)))), () => {
        // (the rain's slow noise, so the beads are lumpy just as its drops are)
        const nz = vec2(sin(Pp.x.mul(23).add(Pp.y.mul(9)).add(sin(Pp.y.mul(31)).mul(1.5))), sin(Pp.y.mul(19).sub(Pp.x.mul(13)).add(sin(Pp.x.mul(27)).mul(1.5)))).mul(0.5).add(0.5)
        // every bead adds to one field — so two that touch flow into one shape (metaballs) — and to its slope, which
        // tilts the surface: each bead a dome, bending the picture behind it as the rain's drops do
        let F: any = float(0), Gx: any = float(0), Gy: any = float(0)
        for (let i = 0; i < N; i++) {
          const p: any = this.pos.element(i), d: any = this.dir.element(i)
          const o = Pp.sub(p.xy).add(nz.sub(0.5).mul(p.z).mul(0.6)) // (lumpy: the edge pushed about)
          const along = o.x.mul(d.x).add(o.y.mul(d.y)), across = o.x.mul(d.y).sub(o.y.mul(d.x))
          const Rr = p.z.mul(1.6)
          const qa = across.div(d.z).div(Rr), qb = along.div(p.w).div(Rr) // (in its own frame: drawn out along its way, narrowed at the ball's edge)
          // (no two the same: each a little squashed or tall, leaning its own way, and fuller at its front — the way it
          // goes — as a sliding bead is, thinner behind)
          const sq = 0.78 + ((i * 0.618) % 1) * 0.44, skew = (((i * 0.377) % 1) - 0.5) * 0.9
          const qb2 = qb.mul(qb.greaterThan(0).select(float(0.86), float(1.18)))
          const s = qa.mul(qa).mul(sq).add(qb2.mul(qb2).div(sq)).add(qa.mul(qb2).mul(skew)), f = s.oneMinus().max(0).mul(d.w) // (1 at its middle, 0 at 1.6 × its radius)
          F = F.add(f.mul(f))
          // its slope, back on screen (a dome: flat in the middle, leaning out toward its edge)
          const lean = f.mul(2.2)
          const lx = qa.mul(d.y).add(qb.mul(d.x)), ly = qb.mul(d.y).sub(qa.mul(d.x))
          Gx = Gx.add(lx.mul(lean)); Gy = Gy.add(ly.mul(lean))
        }
        const T = 0.372 // (one bead alone: its edge at its radius)
        const here = smoothstep(T, T + 0.06, F)
        const v = (vec3 as any)(Gx, Gy, 1).normalize()
        const seen = sample(screenUV.sub(vec2(v.x.div(asp), v.y).mul(this.bend).mul(0.3)))
        out.assign(mix(out, seen, here))
      })
    })
  }
}

