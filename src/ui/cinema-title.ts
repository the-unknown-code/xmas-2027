import { ease } from '../core/util'
/** the cinematic frame round a film's title: black bars close in from top and bottom, the picture dims a little and the
 *  music drops out for a beat; then the title burns in (as it always has), and when it has gone the bars pull away
 *  and the music comes back.
 *  bars: their height (of the screen's), barsIn: how long they take to come (s), beat: the silent beat before the title
 *  (s), out: how long they take to go (s), dim: how dark the picture goes while the title is up (0 … 1) */
export const CINEMA_TITLE = { bars: 0.13, barsIn: 0.45, beat: 0.5, out: 0.7, dim: 0.35 }

export class CinemaTitle {
  private t = -1
  /** how far each bar has come in now (of the screen's height): drawn in the picture itself, under the title, so the
   *  title can sit in the bottom bar */
  barsNow = 0
  /** how much the picture is dimmed now (0 … 1): done in the picture itself, under the title, so the title stays bright */
  dimNow = 0
  private hold = 0
  private onTitle: (() => void) | null = null
  /** the music silenced for the beat */
  hush: ((seconds: number) => void) | null = null

  /** frame a title that lasts `seconds`: the bars and the beat first, then `title()` is called to bring it in */
  frame(seconds: number, title: () => void) {
    this.hold = seconds
    this.onTitle = title
    this.t = 0
    this.hush?.(CINEMA_TITLE.barsIn + CINEMA_TITLE.beat)
  }

  get busy() { return this.t >= 0 }
  /** seconds since the bars came in and the title began (−1: not showing) */
  get since() { const C = CINEMA_TITLE; return this.t < 0 ? -1 : this.t - (C.barsIn + C.beat) }
  hide() { this.t = -1; this.onTitle = null; this.dimNow = 0; this.barsNow = 0 }

  update(dt: number) {
    if (this.t < 0) return
    const C = CINEMA_TITLE, t = (this.t += dt)
    const FL = C.barsIn + C.beat, H = FL + this.hold, E = H + C.out
    if (t >= FL && this.onTitle) { const f = this.onTitle; this.onTitle = null; f() }
    const bars = t < H ? ease(t / C.barsIn) : 1 - ease((t - H) / C.out)
    this.barsNow = C.bars * bars
    this.dimNow = C.dim * bars
    if (t > E) this.hide()
  }
}
