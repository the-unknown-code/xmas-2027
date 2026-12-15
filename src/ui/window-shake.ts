import { frameOffset } from './frame-shake'
/** shaking the browser window side to side (or up and down): how many changes of direction it takes, how far each swing must go (px),
 *  within how long (s), and the rest after one is caught before the next can be (s) */
export const WINDOW_SHAKE = { turns: 3, swing: 30, within: 1.5, rest: 1.5 }
/** the same, for letting the Home Alone paint cans go: a small shake is enough */
export const CAN_SHAKE = { turns: 2, swing: 15, within: 1, rest: 1 }

/**
 * Notices the browser window itself being shaken from side to side (dragged back and forth on the desktop): the
 * window's place on the screen is read each frame, and when it has swung `swing` px one way and back again `turns`
 * times within `within` seconds, `onShake` is called. Cheap: one number read a frame.
 */
export class WindowShake {
  /** which way to watch: side to side (x) or up and down (y) */
  constructor(private axis: 'x' | 'y' = 'x', private C: typeof WINDOW_SHAKE = WINDOW_SHAKE) { this.from = this.peak = this.pos() }
  private pos() { return this.axis === 'x' ? screenX + frameOffset.x : screenY + frameOffset.y } // (+ the frame dragged about, where the window's place is hidden: frame-shake.ts)
  onShake?: () => void
  /** the way it is going (−1, 0, 1), where this swing began, and the farthest it has got */
  private dir = 0
  private from = 0
  private peak = 0
  private turnsAt: number[] = []
  private quietUntil = 0
  private raf = 0

  start() {
    const tick = (now: number) => {
      this.step(now / 1000)
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
    return this
  }

  stop() { cancelAnimationFrame(this.raf) }

  /** the swing under way has already been counted */
  private counted = false
  private step(t: number) {
    const C = this.C, x = this.pos()
    if (x === this.peak) return
    const d = Math.sign(x - this.peak)
    if (this.dir !== 0 && d !== this.dir) { this.from = this.peak; this.counted = false } // (it has turned: a new swing)
    this.dir = d
    this.peak = x
    // a swing counts the moment it has gone far enough (not when it turns back: so the last one needs no turn after it,
    // and a quick, simple shake — over, back, over — is enough)
    if (this.counted || Math.abs(this.peak - this.from) < C.swing) return
    this.counted = true
    this.turnsAt = this.turnsAt.filter((s) => t - s < C.within)
    this.turnsAt.push(t)
    if (this.turnsAt.length >= C.turns && t > this.quietUntil) {
      this.turnsAt = []
      this.quietUntil = t + C.rest
      this.onShake?.()
    }
  }
}
