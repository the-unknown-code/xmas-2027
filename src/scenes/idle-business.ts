import type { SceneFrame } from './shared'

/** Idle "business": left alone, each scene's figure does one small thing of its own now and then — the life between
 *  the beats. from, to: how often (s, a random wait between) · calm: the globe left alone at least this long first (s) ·
 *  amount: how big (1 = as designed) · and each scene's own on / off. `hold` is set by the experience each frame
 *  (a title, the menu, a change of scene, an event: nothing then). */
export const IDLE_BUSINESS = {
  on: true, from: 10, to: 15, calm: 3, amount: 1, hold: false,
  lighthouse: true, igloo: true, musicBox: true, crooked: true, house: true, plasma: true,
}
export type IdleKey = 'lighthouse' | 'igloo' | 'musicBox' | 'crooked' | 'house' | 'plasma'

/** one scene's clock for its habit: step() each frame gives how far through it is (0 … 1), or −1 between them */
export class IdleBeat {
  private t = -1
  private wait: number
  private still = 0
  /** true on the frame a habit starts (pick what it does then) */
  fresh = false
  constructor(private key: IdleKey, private dur: number) { this.wait = this.next() }
  private next() { const B = IDLE_BUSINESS; return B.from + Math.random() * Math.max(0, B.to - B.from) }
  step(dt: number, f?: SceneFrame): number {
    const B = IDLE_BUSINESS
    this.fresh = false
    if (!B.on || !B[this.key]) { this.t = -1; return -1 }
    const busy = B.hold || !!f?.handled || (f?.turbulence ?? 0) > 0.15
    this.still = busy ? 0 : this.still + dt
    if (this.t < 0) {
      this.wait -= dt
      if (this.wait > 0) return -1
      if (busy || this.still < B.calm) { this.wait = 1; return -1 } // (not now: look again in a second)
      this.t = 0; this.fresh = true
    } else this.t += dt
    if (this.t >= this.dur) { this.t = -1; this.wait = this.next(); return -1 }
    return this.t / this.dur
  }
}

/** a curve through keys [time, value] (0 … 1), eased between each — anticipation, action, overshoot, settle */
export function keys(p: number, k: [number, number][]) {
  if (p <= k[0][0]) return k[0][1]
  for (let i = 1; i < k.length; i++) if (p <= k[i][0]) {
    const u = (p - k[i - 1][0]) / Math.max(1e-6, k[i][0] - k[i - 1][0]), e = u * u * (3 - 2 * u)
    return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * e
  }
  return k[k.length - 1][1]
}
