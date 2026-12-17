import * as THREE from 'three/webgpu'
import { abs, mix, normalLocal, step, uniform, vec3 } from 'three/tsl'

/**
 * The moon guards' polearms, as in Méliès' film (our own cut: a long pole, a tall arrow-head blade
 * with two hooked barbs, a short crossbar under it): once the capsule has struck the moon, a few
 * are dropped down out of the sky around the globe, like flats lowered from the flies, and stand
 * in the moon's floor, wobbling to rest. Card again, faint — barely there against the backdrop.
 * Everything is one draw (instanced), and once they stand nothing is updated.
 * count · start (s after the strike) · stagger (s between them) · fall (s each takes) · tone (grey) · opacity (0 gone … 1 solid) · height (× world units)
 */
export const MOON_SPEARS = { count: 9, start: 1.4, stagger: 0.35, fall: 0.55, tone: uniform(0.08), opacity: uniform(0.35), height: 2.1 }

const FLOOR_Y = -1.126 // (the world's floor, where the globe's base stands)

function spearGeometry() {
  // drawn 1 tall, its foot at 0
  const s = new THREE.Shape(), w = 0.009, hb = 0.8 // pole half-width; where the blade starts
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, hb - 0.03)
  s.lineTo(0.045, hb - 0.03); s.lineTo(0.045, hb - 0.015); s.lineTo(w, hb - 0.015) // (the crossbar, right)
  s.lineTo(w, hb); s.lineTo(0.05, hb - 0.035); s.lineTo(0.035, hb + 0.03) // (a barb, hooking down)
  s.lineTo(0, 1) // (the point)
  s.lineTo(-0.035, hb + 0.03); s.lineTo(-0.05, hb - 0.035); s.lineTo(-w, hb)
  s.lineTo(-w, hb - 0.015); s.lineTo(-0.045, hb - 0.015); s.lineTo(-0.045, hb - 0.03); s.lineTo(-w, hb - 0.03)
  s.lineTo(-w, 0)
  const slit = new THREE.Path() // (a slot cut down the blade)
  slit.moveTo(-0.006, hb + 0.04); slit.lineTo(0.006, hb + 0.04); slit.lineTo(0, hb + 0.13); slit.lineTo(-0.006, hb + 0.04)
  s.holes.push(slit)
  return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006)
}

export class MoonSpears {
  readonly group = new THREE.Group()
  private mesh: THREE.InstancedMesh
  private slots: { x: number; z: number; lean: number; turn: number; h: number; at: number }[] = []
  private t = -1
  private readonly m4 = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly e = new THREE.Euler()
  private readonly v = new THREE.Vector3()
  private readonly s = new THREE.Vector3()

  constructor() {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    mat.colorNode = vec3(mix(MOON_SPEARS.tone.add(0.12), MOON_SPEARS.tone, step(0.5, abs(normalLocal.z))))
    mat.opacityNode = MOON_SPEARS.opacity
    mat.fog = false
    this.mesh = new THREE.InstancedMesh(spearGeometry(), mat, 24)
    this.mesh.frustumCulled = false
    this.group.add(this.mesh)
    this.group.visible = false
    this.layout()
  }

  /** where they stand: either side of the globe, some behind, never straight behind it */
  layout() {
    const n = Math.max(0, Math.min(24, Math.round(MOON_SPEARS.count)))
    let q = 7
    const rnd = () => ((q = (q * 9301 + 49297) % 233280) / 233280)
    this.slots = []
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1
      this.slots.push({
        x: side * (1.45 + rnd() * 2.6), z: -0.4 - rnd() * 2.4, lean: (rnd() - 0.5) * 0.14, turn: (rnd() - 0.5) * 0.5,
        h: MOON_SPEARS.height * (0.8 + rnd() * 0.35), at: 0,
      })
    }
    // (the order they come down in, shuffled)
    const order = this.slots.map((_, i) => i).sort(() => rnd() - 0.5)
    order.forEach((k, i) => (this.slots[k].at = i))
    this.mesh.count = n
    this.dirty = true // (placed again at once, as they stand now)
  }
  /** their fall again (after a timing change) */
  replay() { if (this.t >= 0) this.t = 0 }
  private dirty = false

  /** struck: seconds since the capsule struck the moon (< 0: not struck — none there) */
  update(dt: number, struck: number) {
    if (struck < 0) { if (this.t !== -1) { this.t = -1; this.group.visible = false } return }
    if (this.t < 0) this.t = 0
    const S = MOON_SPEARS, end = S.start + S.stagger * this.slots.length + S.fall + 1.5
    if (this.t > end && !this.dirty) return // (all standing: nothing to do)
    this.dirty = false
    this.t = Math.min(this.t + dt, end + 0.01)
    this.group.visible = true
    this.slots.forEach((p, i) => {
      const u = (this.t - S.start - S.stagger * p.at) / Math.max(0.05, S.fall)
      const after = Math.max(0, u - 1)
      const y = u <= 0 ? 40 : FLOOR_Y - 0.08 + (1 - Math.min(1, u) ** 2) * 6 // (above the picture until its turn; falls faster and faster)
      const wob = u > 1 ? Math.exp(-after * 3) * Math.sin(after * 14) * 0.08 : 0 // (stuck in, it shivers to rest)
      this.e.set(0, p.turn, p.lean + wob)
      this.m4.compose(this.v.set(p.x, y, p.z), this.q.setFromEuler(this.e), this.s.set(p.h, p.h, p.h))
      this.mesh.setMatrixAt(i, this.m4)
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
