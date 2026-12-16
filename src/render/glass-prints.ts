import * as THREE from 'three/webgpu'
import { dot, float, length, max, normalize, sin, smoothstep, uniform, vec2 } from 'three/tsl'

/** Fingerprints: wherever the globe is taken hold of, a faint oily print stays on the glass — its ridges catching the
 *  light toward the rim and the lamp — fading away over `fade` s. Four at most (the oldest gives way); worked out in the
 *  glass's own colour, no texture: a few sums per pixel of the glass.
 *  bright: how much they show · size: how big a print is (of the radius) · ridges: how fine its lines · fade: gone after (s) */
export const PRINTS = { on: true, bright: 0.1, size: 0.16, ridges: 1, fade: 60 }

const N = 4

export class GlassPrints {
  /** each print: where on the glass (a direction from its middle, its own coordinates) and how strong now */
  private at = Array.from({ length: N }, () => uniform(new THREE.Vector4(0, 1, 0, 0)))
  /** each print's own across and up on the glass (a fingertip points up, give or take a little) */
  private ax = Array.from({ length: N }, () => uniform(new THREE.Vector3(1, 0, 0)))
  private ay = Array.from({ length: N }, () => uniform(new THREE.Vector3(0, 0, 1)))
  private age = new Array(N).fill(-1)
  private seed = new Array(N).fill(0)
  private next = 0
  private size = uniform(PRINTS.size)
  private fine = uniform(PRINTS.ridges)

  /** taken hold of at `local` (the glass's own coordinates) */
  press(local: THREE.Vector3) {
    if (!PRINTS.on) return
    const d = local.clone().normalize()
    // (a hand coming back to the same place lays a fresh print there, not a second one beside it)
    let i = this.at.findIndex((u, k) => this.age[k] >= 0 && new THREE.Vector3(u.value.x, u.value.y, u.value.z).distanceTo(d) < PRINTS.size * 0.7)
    if (i < 0) { i = this.next; this.next = (this.next + 1) % N }
    this.at[i].value.set(d.x, d.y, d.z, 0); this.age[i] = 0; this.seed[i] = Math.random() * 6.28
    // (across: level round the glass; up: toward its top — then the whole print turned a little, as a hand comes in at a slant)
    const across = new THREE.Vector3(0, 1, 0).cross(d); if (across.lengthSq() < 1e-4) across.set(1, 0, 0); across.normalize()
    const up = d.clone().cross(across).normalize(), tilt = (Math.random() - 0.5) * 0.9
    this.ax[i].value.copy(across).multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt))
    this.ay[i].value.copy(up).multiplyScalar(Math.cos(tilt)).addScaledVector(across, -Math.sin(tilt))
  }

  update(dt: number) {
    this.size.value = PRINTS.size; this.fine.value = PRINTS.ridges
    for (let i = 0; i < N; i++) {
      if (this.age[i] < 0) continue
      const a = (this.age[i] += dt), f = Math.max(1, PRINTS.fade)
      // (pressed on in a moment, then slowly gone: most of it in the first half, the last trace lingering)
      const k = PRINTS.on ? Math.min(1, a / 0.25) * Math.pow(Math.max(0, 1 - a / f), 1.6) : 0
      this.at[i].value.w = k * PRINTS.bright
      if (a >= f) { this.age[i] = -1; this.at[i].value.w = 0 }
    }
  }

  /** clean glass (a new scene, a new globe) */
  clear() { for (let i = 0; i < N; i++) { this.age[i] = -1; this.at[i].value.w = 0 } }

  /** how much print there is where the glass is at `p` (its own coordinates) */
  node(p: any): any {
    const n: any = normalize(p)
    let sum: any = float(0)
    for (let i = 0; i < N; i++) {
      const u = this.at[i]
      // a fingertip's print: narrow, long, round at the top; pressed hardest round its middle, fading toward the joint
      const o = n.sub(u.xyz), x = dot(o, this.ax[i]).div(this.size), y = dot(o, this.ay[i]).div(this.size)
      const shape = length(vec2(x.div(0.55), y.div(y.greaterThan(0).select(float(0.95), float(1.25)))))
      const pad = smoothstep(1, 0.7, shape).mul(smoothstep(-1.2, -0.35, y))
      // its ridges: loops round a core a little below the middle, long up and down, wavering as real ones do
      const wav = sin(n.x.mul(37).add(n.z.mul(29)).add(n.y.mul(23))).mul(1.1).add(sin(n.y.mul(61).sub(n.x.mul(17))).mul(0.6))
      const core = length(vec2(x.div(0.5), y.add(0.12).div(0.85)))
      const ridge = sin(core.mul(this.fine.mul(30)).add(wav)).mul(0.5).add(0.5)
      sum = sum.add(pad.mul(ridge.mul(0.7).add(0.3)).mul(u.w))
    }
    return max(sum, 0)
  }
}
