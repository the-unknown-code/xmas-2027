import * as THREE from 'three/webgpu'
import { dot, float, length, max, normalize, sin, smoothstep, uniform, vec2 } from 'three/tsl'

/** Fingerprints: wherever the globe is taken hold of, a hand's worth of faint oily prints stays on the glass — four
 *  fingertips fanned above the point and the thumb off to one side, as a hand grips a ball — their ridges catching the
 *  light toward the rim and the lamp, fading away over `fade` s. Two hands at most (the older gives way); worked out in
 *  the glass's own colour, no texture: a few sums per pixel of the glass.
 *  bright: how much they show · size: one fingertip (of the radius) · spread: the hand (middle fingertip from the point,
 *  of the radius) · ridges: how fine its lines · fade: gone after (s) */
export const PRINTS = { on: true, bright: 0.1, size: 0.08, spread: 0.36, ridges: 1, fade: 60 }

const HANDS = 2, N = HANDS * 5
/** the hand, in its own frame (x across, y toward the fingers; the middle fingertip at 1): where each print sits, which
 *  way it points (rad, from straight up), how big (× size) and how hard it's pressed — thumb, index, middle, ring, little */
const FINGERS: [number, number, number, number, number][] = [
  [-0.86, 0.02, -1.05, 1.2, 0.85], [-0.4, 0.9, -0.3, 1, 1], [0, 1, 0, 1.05, 0.95], [0.37, 0.88, 0.28, 0.97, 0.85], [0.68, 0.64, 0.6, 0.82, 0.7]]

export class GlassPrints {
  /** each print: where on the glass (a direction from its middle, its own coordinates) and how strong now */
  private at = Array.from({ length: N }, () => uniform(new THREE.Vector4(0, 1, 0, 0)))
  /** each print's own across and up on the glass (along the finger), already divided by its size */
  private ax = Array.from({ length: N }, () => uniform(new THREE.Vector3(1, 0, 0)))
  private ay = Array.from({ length: N }, () => uniform(new THREE.Vector3(0, 0, 1)))
  /** per hand: how long it's been on, where it was pressed; per print: how hard */
  private age = new Array(HANDS).fill(-1)
  private mid = Array.from({ length: HANDS }, () => new THREE.Vector3())
  private hard = new Array(N).fill(0)
  private next = 0
  private fine = uniform(PRINTS.ridges)

  /** taken hold of at `local` (the glass's own coordinates): a hand's prints round it */
  press(local: THREE.Vector3) {
    if (!PRINTS.on) return
    const d = local.clone().normalize()
    // (a hand coming back to the same place lays fresh prints there, not a second hand beside it)
    let h = this.mid.findIndex((m, k) => this.age[k] >= 0 && m.distanceTo(d) < PRINTS.spread * 0.5)
    if (h < 0) { h = this.next; this.next = (this.next + 1) % HANDS }
    this.mid[h].copy(d); this.age[h] = 0
    // the hand's frame: across (level round the glass) and up (toward its top), turned as a hand comes in at a slant;
    // a left or a right hand, by chance
    const across = new THREE.Vector3(0, 1, 0).cross(d); if (across.lengthSq() < 1e-4) across.set(1, 0, 0); across.normalize()
    const up = d.clone().cross(across).normalize(), tilt = (Math.random() - 0.5) * 0.7, side = Math.random() < 0.5 ? 1 : -1
    const hx = across.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt)).multiplyScalar(side)
    const hy = up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(across, -Math.sin(tilt))
    const R = PRINTS.spread, at = new THREE.Vector3(), fy = new THREE.Vector3(), fx = new THREE.Vector3()
    FINGERS.forEach(([x, y, turn, big, press], f) => {
      const i = h * 5 + f, j = () => (Math.random() - 0.5)
      // where: on the glass, the hand's offset laid along it (a little off each time, as no two grips are the same)
      at.copy(d).addScaledVector(hx, (x + j() * 0.08) * R).addScaledVector(hy, (y + j() * 0.08) * R).normalize()
      // which way: the finger's own up, laid flat on the glass where the print is
      const a = turn + j() * 0.25
      fy.copy(hy).multiplyScalar(Math.cos(a)).addScaledVector(hx, Math.sin(a))
      fy.addScaledVector(at, -fy.dot(at)).normalize(); fx.crossVectors(fy, at).multiplyScalar(side)
      const sz = Math.max(1e-3, PRINTS.size * big)
      this.at[i].value.set(at.x, at.y, at.z, 0)
      this.ax[i].value.copy(fx).divideScalar(sz); this.ay[i].value.copy(fy).divideScalar(sz)
      this.hard[i] = press * (0.8 + Math.random() * 0.35)
    })
  }

  update(dt: number) {
    this.fine.value = PRINTS.ridges
    for (let h = 0; h < HANDS; h++) {
      if (this.age[h] < 0) continue
      const a = (this.age[h] += dt), f = Math.max(1, PRINTS.fade)
      for (let g = 0; g < 5; g++) {
        const i = h * 5 + g
        // (pressed on in a moment, the thumb last; then slowly gone: most of it in the first half, the last trace lingering)
        const k = PRINTS.on && a < f ? Math.min(1, Math.max(0, a - (g === 0 ? 0.08 : g * 0.02)) / 0.22) * Math.pow(1 - a / f, 1.6) : 0
        this.at[i].value.w = k * PRINTS.bright * this.hard[i]
      }
      if (a >= f) this.age[h] = -1
    }
  }

  /** clean glass (a new scene, a new globe) */
  clear() { this.age.fill(-1); for (const u of this.at) u.value.w = 0 }

  /** how much print there is where the glass is at `p` (its own coordinates) */
  node(p: any): any {
    const n: any = normalize(p)
    let sum: any = float(0)
    // (the ridges' waver: the same for every print, worked out once)
    const wav = sin(n.x.mul(37).add(n.z.mul(29)).add(n.y.mul(23))).mul(1.1).add(sin(n.y.mul(61).sub(n.x.mul(17))).mul(0.6))
    for (let i = 0; i < N; i++) {
      const u = this.at[i]
      // a fingertip's print: narrow, long, round at the top; pressed hardest round its middle, fading toward the joint
      const o = n.sub(u.xyz), x = dot(o, this.ax[i]), y = dot(o, this.ay[i])
      const shape = length(vec2(x.div(0.55), y.div(y.greaterThan(0).select(float(0.95), float(1.25)))))
      const pad = smoothstep(1, 0.7, shape).mul(smoothstep(-1.2, -0.35, y))
      // its ridges: loops round a core a little below the middle, long up and down, wavering as real ones do
      const core = length(vec2(x.div(0.5), y.add(0.12).div(0.85)))
      const ridge = sin(core.mul(this.fine.mul(30)).add(wav)).mul(0.5).add(0.5)
      sum = sum.add(pad.mul(ridge.mul(0.7).add(0.3)).mul(u.w))
    }
    return max(sum, 0)
  }
}
