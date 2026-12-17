/** Ribbons that go with the globe's own moves, as effects on it, never hints (pale, not the hints' gold):
 *  spun → one winds round its base, the way it turns, as fast as it turns · lifted → two climb round the glass as it
 *  rises · shaken → two whip round the glass, trailing behind it. Each grows in and dies away softly, and every point
 *  of a ribbon follows where the globe was a moment before, so it trails, overshoots and settles with it.
 *  Drawn on one flat canvas only while one shows (nothing at all at rest).
 *  on · colour · alpha (how bright, all) · oSpin, oLift, oShake, oLand, oKnock, oGrab, oPull: each one's own opacity (× alpha; the scene change's is wrapAlpha) · thick (px) · glow · twist (how much the band turns over along its length, 0 … 1) · lag (s: how far behind the globe a ribbon's tail is) ·
 *  in / out (s to grow in, to die away) · spinFrom / spinFull (turns a second) · spinSize (× the base) · baseAt (the base's
 *  middle, below the glass's: × its radius) · baseWide (the base's half-width, × the glass's radius) ·
 *  landed: rings spread across the floor from the base — landFrom (how hard a landing, 0 … 1) · landSpread (how far, ×
 *  the base) · landTime (s) · landRings · knocked (a clean knock, counted): rings round the glass snap out and ring like
 *  a plucked string, one more for each knock in the run — knockTime (s) · knockGrow (× the glass) · knockWobble ·
 *  a change of scene: bands wrap the globe as the blizzard rises, and unwind as the new world settles — wrapBands ·
 *  wrapTilt (how much each band leans) · wrapAlpha
 *  taken hold of: rings close in round the glass and settle on it — grabFrom (× the glass, where they start) · grabTime (s) ·
 *  grabRings · an ornament pulled: a ribbon winds up its thread, faster the further it is pulled — pullSpeed · pullWidth
 *  (px round the thread) · pullTurns (on its way up) · let go: it slides back down and rings round the ball — dropTime (s)
 *  riseFrom / riseFull (up speed, globe units/s) · riseTurns (turns on the way up) · riseTime (s for a wave to go
 *  from under the base to off the top) · riseGap (s between waves while it keeps rising) · riseStrands · riseThick (× thick) · shakeFrom / shakeFull (speed, globe units/s) · size (× the glass) */
export const MOTION_RIBBON = {
  on: true, colour: '#f6f1e4', alpha: 1, oSpin: 1, oLift: 1, oShake: 1, oLand: 1, oKnock: 1, oGrab: 1, oPull: 1, thick: 3.2, glow: 1.2, twist: 0.6, lag: 0.22, in: 0.25, out: 0.9,
  spinFrom: 0.25, spinFull: 1.2, spinSize: 1.3, spinLen: 0.75, baseAt: 1.08, baseWide: 0.82, spinStack: 5, spinMax: 1.6, spinGap: 0.16, // (spun faster: more rings stacked up the glass — the most, the turns a second for all of them, the gap between them × the glass's radius)
  riseFrom: 0.15, riseFull: 1.2, riseTurns: 1.6, riseTime: 1.25, riseGap: 0.7, riseStrands: 3, riseThick: 1.7,
  shakeFrom: 0.6, shakeFull: 3, shakeLen: 0.6, size: 1.14,
  landOn: true, landFrom: 0.12, landSpread: 2.2, landTime: 1.1, landRings: 2,
  knockOn: true, knockTime: 0.8, knockGrow: 0.22, knockWobble: 0.05,
  wrapOn: true, wrapBands: 5, wrapTilt: 0.35, wrapAlpha: 0.9,
  grabOn: true, grabFrom: 1.4, grabTime: 0.55, grabRings: 2,
  pullOn: true, pullSpeed: 1.1, pullWidth: 7, pullTurns: 9, dropTime: 0.6,
}

const N = 44 // points along each ribbon
const HIST = 48

export type MotionIn = {
  /** the glass on screen (px) */
  glass: { x: number; y: number; r: number }
  /** turning (rad/s, + one way), the globe's velocity (world units/s), and whether they may show now */
  spin: number; vx: number; vy: number; vz: number; allowed: boolean
  /** a change of scene: how far through (0 … 1: the blizzard), and whether it is unwinding now (the new world in); null: none */
  change: { k: number; out: boolean } | null
  /** an ornament being pulled: where its thread ties to the ball (px), the ball's radius (px), how far pulled (0 … 1); null: none */
  pull: { x: number; y: number; r: number; k: number } | null
}

export class MotionRibbons {
  private cv: HTMLCanvasElement | null = null
  private kSpin = 0; private kShake = 0; private kStack = 0
  private aSpin = 0; private aShake = 0
  private spinDir = 1; private shakeDir = 1
  private speed = 0
  private drawn = false
  // where the glass and base were, the last moments (a ring, newest at `h`)
  private hx = new Float32Array(HIST); private hy = new Float32Array(HIST)
  private bx = new Float32Array(HIST); private by = new Float32Array(HIST)
  private ht = new Float32Array(HIST); private h = 0; private filled = 0
  private t = 0
  private lands: { t0: number; k: number }[] = []
  private knocks: { t0: number; n: number; of: number }[] = []
  private wrapK = 0; private wrapOut = false
  private grabs: number[] = []
  private pullNow: { x: number; y: number; r: number; k: number } | null = null
  private pullKs = 0; private pullHead = 0
  private drops: { t0: number; x: number; y: number; r: number; k: number; from: number }[] = []
  /** the globe taken hold of */
  grab() { if (MOTION_RIBBON.on && MOTION_RIBBON.grabOn) this.grabs.push(this.t) }
  /** the globe set down (how hard, 0 … 1) */
  land(k: number) { if (MOTION_RIBBON.on && MOTION_RIBBON.landOn && k >= MOTION_RIBBON.landFrom) this.lands.push({ t0: this.t, k: Math.min(1, k) }) }
  /** a clean knock: the n-th of `of` in a run */
  knock(n: number, of: number) { if (MOTION_RIBBON.on && MOTION_RIBBON.knockOn) this.knocks.push({ t0: this.t, n: Math.max(1, n), of: Math.max(1, of) }) }
  /** lifted: waves of ribbons, each one sweep from under the base, up round the glass and away off its top — when it
   *  started (s), how strong, and its turn */
  private waves: { t0: number; k: number; a: number; dur: number }[] = []

  update(dt: number, m: MotionIn) {
    const P = MOTION_RIBBON
    this.t += dt
    const sm = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / Math.max(1e-4, b - a))); return u * u * (3 - 2 * u) }
    const ease = (k: number, want: number) => k + (want - k) * (1 - Math.exp(-dt / Math.max(0.02, want > k ? P.in : P.out)))
    const ok = P.on && m.allowed
    // speed: held a moment, as a shake swings to and fro through stillness
    const sp = Math.hypot(m.vx, m.vz, Math.min(0, m.vy)) // (a lift is not a shake: only its falls count, with the sideways)
    this.speed = Math.max(sp, this.speed * Math.exp(-dt * 3))
    const shakeW = ok ? sm(P.shakeFrom, P.shakeFull, this.speed) : 0
    const turns = Math.abs(m.spin) / (Math.PI * 2)
    const spinW = ok ? sm(P.spinFrom, P.spinFull, turns) : 0
    const riseW = ok ? sm(P.riseFrom, P.riseFull, m.vy) * (1 - shakeW * 0.8) : 0
    this.kSpin = ease(this.kSpin, spinW); this.kStack = ease(this.kStack, ok ? sm(P.spinFrom, Math.max(P.spinFrom + 0.05, P.spinMax), turns) : 0); this.kShake = ease(this.kShake, shakeW)
    // each ribbon's head runs on: the spin's with the base, the rise's up the glass, the shake's round it with the swing
    if (Math.abs(m.spin) > 0.05) this.spinDir = Math.sign(m.spin)
    this.aSpin += (m.spin * 0.55 + this.spinDir * 1.2 * this.kSpin) * dt
    // (a wave goes up as the lift starts — anticipation: it springs from under the base — and another while it keeps rising;
    //  each runs its whole way once begun, so the ribbons finish their gesture after the hand has stopped)
    const last = this.waves[this.waves.length - 1]
    if (riseW > 0.25 && (!last || this.t - last.t0 > P.riseGap)) this.waves.push({ t0: this.t, k: Math.max(0.5, riseW), a: Math.random() * Math.PI * 2, dur: P.riseTime / (0.8 + 0.25 * Math.min(2, Math.max(0, m.vy))) })
    else if (last && riseW > last.k && this.t - last.t0 < 0.2) last.k = riseW
    this.waves = this.waves.filter((w) => this.t - w.t0 < w.dur + P.lag * 2 + 0.1)
    if (this.kShake < 0.05 && Math.abs(m.vx) > 0.3) this.shakeDir = m.vx > 0 ? -1 : 1 // (which way round: set as a shake starts, kept through it)
    this.aShake += this.shakeDir * dt * (2.2 + this.speed * 1.4)
    // remember where the glass is
    this.h = (this.h + 1) % HIST; this.filled = Math.min(HIST, this.filled + 1)
    this.hx[this.h] = m.glass.x; this.hy[this.h] = m.glass.y; this.bx[this.h] = m.glass.x; this.by[this.h] = m.glass.y + m.glass.r * P.baseAt; this.ht[this.h] = this.t
    this.lands = this.lands.filter((l) => this.t - l.t0 < P.landTime + 0.3)
    this.knocks = this.knocks.filter((k) => this.t - k.t0 < P.knockTime + 0.3)
    this.wrapK = P.on && P.wrapOn && m.change ? m.change.k : 0; this.wrapOut = !!m.change?.out
    this.grabs = this.grabs.filter((g) => this.t - g < P.grabTime + 0.1)
    // an ornament pulled: the ribbon winds up its thread; let go, it falls back down to the ball and rings round it
    const pull = P.on && P.pullOn && m.allowed ? m.pull : null
    if (pull) { this.pullNow = pull; this.pullKs += (Math.min(1, pull.k * 2.2) - this.pullKs) * (1 - Math.exp(-dt * 8)); this.pullHead += dt * P.pullSpeed * (0.4 + pull.k) }
    else if (this.pullNow) { if (this.pullKs > 0.05) this.drops.push({ t0: this.t, x: this.pullNow.x, y: this.pullNow.y, r: this.pullNow.r, k: this.pullKs, from: this.pullHead % 1 }); this.pullNow = null; this.pullKs = 0; this.pullHead = 0 }
    this.drops = this.drops.filter((d) => this.t - d.t0 < P.dropTime + 0.1)
    const live = this.kSpin > 0.004 || this.waves.length > 0 || this.kShake > 0.004 || this.lands.length > 0 || this.knocks.length > 0 || this.wrapK > 0.004 || this.grabs.length > 0 || !!this.pullNow || this.drops.length > 0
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
      c.className = 'mr-cv'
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
    const add = (k: number, thick: number, taper = true) => {
      for (let i = 0; i < N; i++) {
        const a = (this.al[i] + this.al[i + 1]) * 0.5 * k * P.alpha
        if (a < 0.02) continue
        // (a band, not a line: it turns over along its length — wide where it faces us, thin on its edge — and narrows to its tail)
        const head = taper ? 1 - i / N : 1, turn = Math.abs(Math.cos(i * 0.22 - this.t * 2.4)), w = thick * (0.25 + 0.75 * head) * (1 - P.twist + P.twist * turn)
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
      add(this.kSpin * P.oSpin, P.thick * (s ? 0.7 : 1))
    }
    // spun faster: more rings stacked up the glass above it, each coming in as the spin passes its speed — each a little
    // smaller, a little behind the one under it, running a touch quicker, so the stack shears as it turns
    if (this.kSpin > 0.004 && this.kStack > 0.004) for (let j = 1; j < Math.max(1, Math.round(P.spinStack)); j++) {
      const kj = Math.min(1, Math.max(0, this.kStack * (Math.round(P.spinStack) - 1) - (j - 1)))
      if (kj < 0.01) continue
      const rx = m.glass.r * P.baseWide * P.spinSize * (1 - j * 0.035), ry = rx * 0.2, span = Math.PI * 2 * P.spinLen * (0.4 + 0.6 * kj) * (1 - j * 0.06)
      const lift = j * P.spinGap * m.glass.r
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = this.aSpin * (1 + j * 0.12) + j * 1.9 - this.spinDir * span * t, at = this.past(t * lag + j * 0.02, true, this.o)
        const sn = Math.sin(a)
        this.pts[i * 2] = at.x + Math.cos(a) * rx; this.pts[i * 2 + 1] = at.y - lift + sn * ry
        const front = Math.min(1, Math.max(0, (sn + 0.2) / 0.4))
        this.al[i] = Math.pow(1 - t, 1.3) * (0.12 + 0.88 * front) * (1 - j * 0.1)
      }
      add(this.kSpin * kj * P.oSpin, P.thick * (1 - j * 0.08))
    }
    // lifted: each wave, its strands one after another — springing from under the base (wide, round it), climbing round
    // the glass and hugging it (narrow low and high), faint behind it, then curling small and drifting off its top
    for (const w of this.waves) for (let s = 0; s < P.riseStrands; s++) {
      const u = (this.t - w.t0 - s * 0.09) / w.dur
      if (u <= 0 || u >= 1.25) continue
      const e = 1 - Math.pow(1 - Math.min(1, u), 2.2) + Math.max(0, u - 1) * 0.6 // (fast off the mark, slowing as it rises; on past the top)
      const head = -1.35 + e * 2.9, env = Math.min(1, u / 0.12) * Math.min(1, Math.max(0, (1.25 - u) / 0.45))
      const r = m.glass.r, R = r * P.size, ph = w.a + (s * Math.PI * 2) / P.riseStrands
      for (let i = 0; i <= N; i++) {
        const t = i / N, hgt = head - t * 1.05, at = this.past(t * lag, false, this.o)
        const hc = Math.max(-1, Math.min(1, hgt))
        const flare = R * 0.92 * Math.min(1, Math.max(0, (-0.7 - hgt) / 0.45)) // (under the glass: out round the base)
        const wisp = R * 0.07 * (1 + Math.max(0, hgt - 1) * 2) // (over the top: a small curl, rising)
        const rr = Math.max(R * Math.sqrt(1 - hc * hc), flare, wisp)
        const a = hgt * P.riseTurns * Math.PI * 2 * 0.5 + ph, sn = Math.sin(a)
        this.pts[i * 2] = at.x + Math.cos(a) * rr; this.pts[i * 2 + 1] = at.y - hgt * r + sn * rr * 0.24
        const front = Math.min(1, Math.max(0, (sn + 0.2) / 0.4)), ends = Math.min(1, Math.max(0, (1.6 - hgt) / 0.5))
        this.al[i] = Math.pow(1 - t, 1.1) * ends * (0.12 + 0.88 * front) * (s ? 0.8 : 1)
      }
      add(env * w.k * P.oLift, P.thick * P.riseThick * (1 - s * 0.15))
    }
    // shaken: two whipping round the glass, behind it as it goes — the trail drawn from where it was, so they stream
    if (this.kShake > 0.004) for (let s = 0; s < 2; s++) {
      const R = m.glass.r * P.size * (1 + s * 0.06), span = Math.PI * 2 * P.shakeLen * (0.5 + 0.5 * this.kShake)
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = this.aShake + s * Math.PI - this.shakeDir * span * t, at = this.past(t * lag * 1.6, false, this.o)
        this.pts[i * 2] = at.x + Math.cos(a) * R; this.pts[i * 2 + 1] = at.y + Math.sin(a) * R
        this.al[i] = Math.pow(1 - t, 1.4) * (s ? 0.6 : 1)
      }
      add(this.kShake * P.oShake, P.thick * (s ? 0.75 : 1))
    }
    // landed: flat rings run out across the floor from the base, as on water, thinning and fading as they go
    for (const l of this.lands) for (let s = 0; s < P.landRings; s++) {
      const u = (this.t - l.t0 - s * 0.14) / P.landTime
      if (u <= 0 || u >= 1) continue
      const e = 1 - Math.pow(1 - u, 2.6), bx = m.glass.x, by = m.glass.y + m.glass.r * P.baseAt * 1.08
      const rx = m.glass.r * P.baseWide * (1.05 + (P.landSpread - 1.05) * e), ry = rx * 0.16
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, sn = Math.sin(a)
        this.pts[i * 2] = bx + Math.cos(a) * rx; this.pts[i * 2 + 1] = by + sn * ry
        this.al[i] = 0.15 + 0.85 * Math.min(1, Math.max(0, (sn + 0.3) / 0.5)) // (its far side faint, behind the base)
      }
      add(P.oLand * l.k * Math.pow(1 - u, 1.5) * Math.min(1, u * 8) * (s ? 0.6 : 1), P.thick * (1.4 - u) * (s ? 0.7 : 1), false)
    }
    // knocked: rings round the glass snap out and ring like a plucked string, settling — one for each knock so far in
    // the run, the last knock's all together and brightest
    for (const kn of this.knocks) for (let s = 0; s < kn.n; s++) {
      const u = (this.t - kn.t0 - s * 0.05) / P.knockTime
      if (u <= 0 || u >= 1) continue
      const full = kn.n >= kn.of, R0 = m.glass.r * (1.02 + s * 0.05)
      const grow = R0 * P.knockGrow * (1 - Math.pow(1 - Math.min(1, u * 2.5), 3)) // (out fast, then held)
      const ring = Math.sin(u * Math.PI * 7) * Math.exp(-u * 4) * m.glass.r * P.knockWobble // (the pluck, dying)
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, rr = R0 + grow + ring * Math.cos(a * 3 + s)
        this.pts[i * 2] = m.glass.x + Math.cos(a) * rr; this.pts[i * 2 + 1] = m.glass.y + Math.sin(a) * rr
        this.al[i] = 1
      }
      add(P.oKnock * (full ? 1 : 0.65) * Math.pow(1 - u, 1.6) * Math.min(1, u * 10), P.thick * (full ? 1.2 : 0.9), false)
    }
    // a change of scene: bands wrap round the globe one after another as the blizzard rises — round the front, behind,
    // and round again, leaning a little each — and as the new world settles, unwind the same way, off the far end
    if (this.wrapK > 0.004) for (let j = 0; j < P.wrapBands; j++) {
      const kj = Math.min(1, Math.max(0, this.wrapK * 1.5 - j * (0.5 / P.wrapBands)))
      if (kj <= 0) continue
      const ease = kj * kj * (3 - 2 * kj), span = Math.PI * 2 * 1.15 * ease
      const hgt = P.wrapBands > 1 ? -0.75 + 1.5 * (j / (P.wrapBands - 1)) : 0, tilt = (j % 2 ? -1 : 1) * P.wrapTilt
      const R = m.glass.r * P.size, rr = R * Math.sqrt(1 - hgt * hgt * 0.8)
      const a0 = j * 1.3, from = this.wrapOut ? a0 + Math.PI * 2 * 1.15 - span : a0, to = this.wrapOut ? a0 + Math.PI * 2 * 1.15 : a0 + span
      for (let i = 0; i <= N; i++) {
        const a = from + (to - from) * (i / N), sn = Math.sin(a), cs = Math.cos(a)
        this.pts[i * 2] = m.glass.x + cs * rr; this.pts[i * 2 + 1] = m.glass.y - hgt * R + sn * rr * 0.25 + cs * rr * tilt * 0.3
        const front = Math.min(1, Math.max(0, (sn + 0.2) / 0.4))
        const tip = Math.min(1, (this.wrapOut ? i / N : 1 - i / N) * 8 + 0.15) // (the end that is travelling: soft)
        this.al[i] = (0.15 + 0.85 * front) * tip
      }
      add(P.wrapAlpha * (this.wrapOut ? ease : 1), P.thick * 1.3, false)
    }
    // taken hold of: rings close in round the glass — a breath in, before it is lifted — overshooting a hair and settling on it
    for (const g0 of this.grabs) for (let s = 0; s < P.grabRings; s++) {
      const u = (this.t - g0 - s * 0.07) / P.grabTime
      if (u <= 0 || u >= 1) continue
      const back = 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2) // (ease out, a little past and back)
      const rr = m.glass.r * (P.grabFrom + (1.02 + s * 0.03 - P.grabFrom) * Math.min(1.08, back))
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; this.pts[i * 2] = m.glass.x + Math.cos(a) * rr; this.pts[i * 2 + 1] = m.glass.y + Math.sin(a) * rr; this.al[i] = 1 }
      add(P.oGrab * Math.min(1, u * 5) * Math.pow(1 - u, 1.2) * (s ? 0.6 : 0.9), P.thick * (0.6 + 0.8 * u), false)
    }
    // an ornament pulled: a fine ribbon winds up its thread from the ball, coil after coil, the faster the further it is pulled
    if (this.pullNow && this.pullKs > 0.01) {
      const p = this.pullNow, top = Math.min(p.y, 40), len = Math.max(1, p.y - top)
      for (let s = 0; s < 2; s++) {
        const head = (this.pullHead + s * 0.5) % 1
        for (let i = 0; i <= N; i++) {
          const t = i / N, u = Math.max(0, head - t * 0.35), y = p.y - u * len, a = u * P.pullTurns * Math.PI * 2 + s * Math.PI
          this.pts[i * 2] = p.x + Math.cos(a) * P.pullWidth * (1 - u * 0.5); this.pts[i * 2 + 1] = y + Math.sin(a) * P.pullWidth * 0.3
          this.al[i] = Math.pow(1 - t, 1.2) * Math.min(1, head * 6) * Math.min(1, (1 - head) * 4) * (0.3 + 0.7 * Math.max(0, Math.cos(a) * 0.5 + 0.5))
        }
        add(this.pullKs * P.oPull, P.thick * 0.8)
      }
    }
    // let go: it slides back down the thread and rings once round the ball as it springs back
    for (const d of this.drops) {
      const u = (this.t - d.t0) / P.dropTime
      if (u <= 0 || u >= 1) continue
      const slide = Math.min(1, u / 0.35), len = Math.max(1, d.y - Math.min(d.y, 40)), from = d.from * (1 - slide)
      if (slide < 1) { // (down the thread)
        for (let i = 0; i <= N; i++) { const t = i / N, y = d.y - (from + t * 0.2 * (1 - slide)) * len; this.pts[i * 2] = d.x; this.pts[i * 2 + 1] = y; this.al[i] = 1 - t }
        add(d.k * P.oPull, P.thick * 0.9)
      }
      const ru = Math.max(0, (u - 0.3) / 0.7) // (…and round the ball, opening out)
      if (ru > 0) {
        const rr = d.r * (1.2 + ru * 0.9), cy = d.y + d.r
        for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; this.pts[i * 2] = d.x + Math.cos(a) * rr; this.pts[i * 2 + 1] = cy + Math.sin(a) * rr; this.al[i] = 1 }
        add(P.oPull * d.k * Math.pow(1 - ru, 1.5) * Math.min(1, ru * 6), P.thick * (1.1 - ru * 0.6), false)
      }
    }
    stroke()
    c.globalAlpha = 1
  }
}
