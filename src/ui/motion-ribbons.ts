/** Ribbons that go with the globe's own moves, as effects on it, never hints (pale, not the hints' gold):
 *  spun → one winds round its base, the way it turns, as fast as it turns · lifted → two climb round the glass as it
 *  rises · shaken → two whip round the glass, trailing behind it. Each grows in and dies away softly, and every point
 *  of a ribbon follows where the globe was a moment before, so it trails, overshoots and settles with it.
 *  Drawn on one flat canvas only while one shows (nothing at all at rest).
 *  on · colour · alpha (how bright) · thick (px) · glow · twist (how much the band turns over along its length, 0 … 1) · lag (s: how far behind the globe a ribbon's tail is) ·
 *  in / out (s to grow in, to die away) · spinFrom / spinFull (turns a second) · spinSize (× the base) · baseAt (the base's
 *  middle, below the glass's: × its radius) · baseWide (the base's half-width, × the glass's radius) ·
 *  riseFrom / riseFull (up speed, globe units/s) · shakeFrom / shakeFull (speed, globe units/s) · size (× the glass) */
export const MOTION_RIBBON = {
  on: true, colour: '#f6f1e4', alpha: 1, thick: 3.2, glow: 1.2, twist: 0.6, lag: 0.22, in: 0.25, out: 0.9,
  spinFrom: 0.25, spinFull: 1.2, spinSize: 1.3, spinLen: 0.75, baseAt: 1.08, baseWide: 0.82,
  riseFrom: 0.15, riseFull: 1.2, riseTurns: 2.2, riseSpeed: 0.55,
  shakeFrom: 0.6, shakeFull: 3, shakeLen: 0.6, size: 1.14,
}

const N = 44 // points along each ribbon
const HIST = 48

export type MotionIn = {
  /** the glass on screen (px) */
  glass: { x: number; y: number; r: number }
  /** turning (rad/s, + one way), the globe's velocity (world units/s), and whether they may show now */
  spin: number; vx: number; vy: number; vz: number; allowed: boolean
}

export class MotionRibbons {
  private cv: HTMLCanvasElement | null = null
  private kSpin = 0; private kRise = 0; private kShake = 0
  private aSpin = 0; private aRise = 0; private aShake = 0
  private spinDir = 1; private shakeDir = 1
  private speed = 0
  private drawn = false
  // where the glass and base were, the last moments (a ring, newest at `h`)
  private hx = new Float32Array(HIST); private hy = new Float32Array(HIST)
  private bx = new Float32Array(HIST); private by = new Float32Array(HIST)
  private ht = new Float32Array(HIST); private h = 0; private filled = 0
  private t = 0

  update(dt: number, m: MotionIn) {
    const P = MOTION_RIBBON
    this.t += dt
    const sm = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / Math.max(1e-4, b - a))); return u * u * (3 - 2 * u) }
    const ease = (k: number, want: number) => k + (want - k) * (1 - Math.exp(-dt / Math.max(0.02, want > k ? P.in : P.out)))
    const ok = P.on && m.allowed
    // speed: held a moment, as a shake swings to and fro through stillness
    const sp = Math.hypot(m.vx, m.vy, m.vz)
    this.speed = Math.max(sp, this.speed * Math.exp(-dt * 3))
    const shakeW = ok ? sm(P.shakeFrom, P.shakeFull, this.speed) : 0
    const turns = Math.abs(m.spin) / (Math.PI * 2)
    const spinW = ok ? sm(P.spinFrom, P.spinFull, turns) : 0
    const riseW = ok ? sm(P.riseFrom, P.riseFull, m.vy) * (1 - shakeW * 0.8) : 0
    this.kSpin = ease(this.kSpin, spinW); this.kRise = ease(this.kRise, riseW); this.kShake = ease(this.kShake, shakeW)
    // each ribbon's head runs on: the spin's with the base, the rise's up the glass, the shake's round it with the swing
    if (Math.abs(m.spin) > 0.05) this.spinDir = Math.sign(m.spin)
    this.aSpin += (m.spin * 0.55 + this.spinDir * 1.2 * this.kSpin) * dt
    this.aRise += dt * P.riseSpeed * (0.6 + Math.max(0, m.vy))
    if (this.kShake < 0.05 && Math.abs(m.vx) > 0.3) this.shakeDir = m.vx > 0 ? -1 : 1 // (which way round: set as a shake starts, kept through it)
    this.aShake += this.shakeDir * dt * (2.2 + this.speed * 1.4)
    // remember where the glass is
    this.h = (this.h + 1) % HIST; this.filled = Math.min(HIST, this.filled + 1)
    this.hx[this.h] = m.glass.x; this.hy[this.h] = m.glass.y; this.bx[this.h] = m.glass.x; this.by[this.h] = m.glass.y + m.glass.r * P.baseAt; this.ht[this.h] = this.t
    const live = this.kSpin > 0.004 || this.kRise > 0.004 || this.kShake > 0.004
    if (!live) { if (this.drawn) { this.ctx().clearRect(0, 0, this.cv!.width, this.cv!.height); this.drawn = false } return }
    this.draw(m)
  }

  /** where the glass (or base) was `age` s ago */
  private past(age: number, base: boolean, out: { x: number; y: number }) {
    const X = base ? this.bx : this.hx, Y = base ? this.by : this.hy, want = this.t - age
    let i = this.h
    for (let n = 1; n < this.filled; n++) {
      const j = (this.h - n + HIST) % HIST
      if (this.ht[j] <= want) { const f = (want - this.ht[j]) / Math.max(1e-5, this.ht[i] - this.ht[j]); out.x = X[j] + (X[i] - X[j]) * f; out.y = Y[j] + (Y[i] - Y[j]) * f; return out }
      i = j
    }
    out.x = X[i]; out.y = Y[i]; return out
  }

  private ctx() {
    if (!this.cv) {
      const c = this.cv = document.createElement('canvas')
      c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:58;pointer-events:none'
      document.body.append(c)
    }
    return this.cv.getContext('2d')!
  }

  private pts = new Float32Array((N + 1) * 2)
  private al = new Float32Array(N + 1)
  private o = { x: 0, y: 0 }

  private draw(m: MotionIn) {
    const P = MOTION_RIBBON, c = this.ctx(), cv = this.cv!, W = innerWidth, H = innerHeight
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
    c.clearRect(0, 0, W, H); this.drawn = true
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = P.colour
    const batches = new Map<number, Path2D>()
    const stroke = () => { // (pieces of like brightness stroked together: glow under, line over)
      for (const [key, p] of batches) { const a = (key >> 8) / 20, w = (key & 255) / 4
        if (P.glow > 0) { c.globalAlpha = a * 0.13 * P.glow; c.lineWidth = w * 5; c.stroke(p) }
        c.globalAlpha = a; c.lineWidth = Math.max(0.3, w); c.stroke(p) }
      batches.clear()
    }
    const add = (k: number, thick: number) => {
      for (let i = 0; i < N; i++) {
        const a = (this.al[i] + this.al[i + 1]) * 0.5 * k * P.alpha
        if (a < 0.02) continue
        // (a band, not a line: it turns over along its length — wide where it faces us, thin on its edge — and narrows to its tail)
        const head = 1 - i / N, turn = Math.abs(Math.cos(i * 0.22 - this.t * 2.4)), w = thick * (0.25 + 0.75 * head) * (1 - P.twist + P.twist * turn)
        const key = (Math.min(20, Math.round(a * 20)) << 8) | Math.min(255, Math.round(w * 4))
        let p = batches.get(key); if (!p) batches.set(key, p = new Path2D())
        p.moveTo(this.pts[i * 2], this.pts[i * 2 + 1]); p.lineTo(this.pts[i * 2 + 2], this.pts[i * 2 + 3])
      }
    }
    const lag = P.lag
    // spun: one ribbon (and a fainter second, opposite) lying round the base, its far side faint behind it
    if (this.kSpin > 0.004) for (let s = 0; s < 2; s++) {
      const rx = m.glass.r * P.baseWide * P.spinSize * (1 + s * 0.08), ry = rx * 0.2, span = Math.PI * 2 * P.spinLen * (0.4 + 0.6 * this.kSpin)
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = this.aSpin + s * Math.PI - this.spinDir * span * t, at = this.past(t * lag, true, this.o)
        const sn = Math.sin(a)
        this.pts[i * 2] = at.x + Math.cos(a) * rx; this.pts[i * 2 + 1] = at.y + sn * ry
        const front = Math.min(1, Math.max(0, (sn + 0.2) / 0.4))
        this.al[i] = Math.pow(1 - t, 1.3) * (0.12 + 0.88 * front) * (s ? 0.55 : 1)
      }
      add(this.kSpin, P.thick * (s ? 0.7 : 1))
    }
    // lifted: two climbing round the glass, hugging it (narrow low and high), faint behind it, fading at its foot and top
    if (this.kRise > 0.004) for (let s = 0; s < 2; s++) {
      const R = m.glass.r * P.size, head = ((this.aRise + s * 0.5) % 1) * 2.6 - 1.3
      for (let i = 0; i <= N; i++) {
        const t = i / N, hgt = head - t * 0.9, at = this.past(t * lag, false, this.o)
        const hc = Math.max(-1, Math.min(1, hgt)), a = hgt * P.riseTurns * Math.PI + s * Math.PI, rr = R * Math.sqrt(Math.max(0.04, 1 - hc * hc))
        const sn = Math.sin(a)
        this.pts[i * 2] = at.x + Math.cos(a) * rr; this.pts[i * 2 + 1] = at.y - hc * R + sn * rr * 0.22
        const ends = Math.min(1, Math.max(0, (1 - Math.abs(hgt)) / 0.35)), front = Math.min(1, Math.max(0, (sn + 0.2) / 0.4))
        this.al[i] = Math.pow(1 - t, 1.2) * ends * (0.1 + 0.9 * front)
      }
      add(this.kRise, P.thick)
    }
    // shaken: two whipping round the glass, behind it as it goes — the trail drawn from where it was, so they stream
    if (this.kShake > 0.004) for (let s = 0; s < 2; s++) {
      const R = m.glass.r * P.size * (1 + s * 0.06), span = Math.PI * 2 * P.shakeLen * (0.5 + 0.5 * this.kShake)
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = this.aShake + s * Math.PI - this.shakeDir * span * t, at = this.past(t * lag * 1.6, false, this.o)
        this.pts[i * 2] = at.x + Math.cos(a) * R; this.pts[i * 2 + 1] = at.y + Math.sin(a) * R
        this.al[i] = Math.pow(1 - t, 1.4) * (s ? 0.6 : 1)
      }
      add(this.kShake, P.thick * (s ? 0.75 : 1))
    }
    stroke()
    c.globalAlpha = 1
  }
}
