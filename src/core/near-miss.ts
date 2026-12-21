/** Near misses: doing almost the right thing, and the world showing it noticed — warmer the closer it was, cooling off
 *  by itself. No words: only the room answering.
 *  knockShake: a knock short of the train — the ground trembles (× the landing shake), more for each knock ·
 *  knockWhistle: one knock short — the train's whistle, very far off (and the northern lights with it) ·
 *  spinGust: a spin let go before the tornado — a gust of it outside, whirling the snow and the ornaments (0 … 1) ·
 *  gustOver: how long that gust takes to die away (s) · inside: how much of it whirls the snow in the globe too (× the gust) ·
 *  chimeGlow: Wonka's chimes — each right note's ornament lit and kept lit, all out at a wrong one (how bright) ·
 *  crack1, crack2: scratching the glass — a hairline crack ticks on at this share of the way to the break, and again ·
 *  crackSize: how far those hairline cracks reach (×) ·
 *  tink: how loud its little sound · sparks: 88 — spun close to it, sparks crackle over the glass (how much) from
 *  `sparksFrom` mph · windowJolt: the window shaken not quite enough — the picture jolts (× the landing shake) ·
 *  frameTip: …and the dark frame tips, as if it almost went over (degrees) */
export const NEAR_MISS = { on: true, knockShake: 0.5, knockWhistle: 0.3, spinGust: 0.8, gustOver: 2.2, inside: 0.6, chimeGlow: 1.2, crack1: 0.5, crack2: 0.75, crackSize: 1.8, tink: 0.15, sparks: 1, sparksFrom: 60, windowJolt: 0.6, frameTip: 1.2 }

export class NearMiss {
  /** the near-tornado's gust now (0 … 1): added to the wind outside */
  gust = 0
  private gustPeak = 0
  private gustT = -1

  /** a spin let go short: how close it came to the tornado (0 … 1) */
  spinShort(close: number) {
    if (!NEAR_MISS.on || close <= 0) return
    this.gustPeak = (0.5 + 0.5 * Math.min(1, close)) * NEAR_MISS.spinGust // (any near miss is seen; closer, stronger)
    this.gustT = 0
  }

  /** the dark frame round the picture, tipped by a window shaken not quite enough (degrees, springing back) */
  tip = 0
  private tipV = 0
  frameKick(k: number) { if (NEAR_MISS.on) this.tipV += (Math.random() < 0.5 ? -1 : 1) * NEAR_MISS.frameTip * k * 22 }
  private stepTip(dt: number) {
    dt = Math.min(dt, 1 / 30)
    this.tipV += (-120 * this.tip - 2 * 11 * 0.3 * this.tipV) * dt
    this.tip += this.tipV * dt
    if (Math.abs(this.tip) < 1e-3 && Math.abs(this.tipV) < 1e-2) { this.tip = 0; this.tipV = 0 }
  }

  update(dt: number) {
    this.stepTip(dt)
    if (this.gustT < 0) { this.gust = 0; return }
    const t = (this.gustT += dt), D = Math.max(0.2, NEAR_MISS.gustOver)
    // (it gusts up quickly, then dies away)
    this.gust = this.gustPeak * Math.min(1, t / 0.25) * Math.max(0, 1 - Math.max(0, t - 0.25) / D) ** 1.5
    if (t > D + 0.25) { this.gustT = -1; this.gust = 0 }
  }
}
