/**
 * The NeverEnding Story's secret: an ∞ drawn on the globe with the pointer (moving free, no button held).
 * InfinityGesture finds it in the line left on the glass; FogSymbol then breathes the AURYN's sign onto the glass.
 */

type Pt = { x: number; y: number; t: number }
type Circle = { x: number; y: number; r: number }

/** how strict the recognition is (sizes in radii of the glass) */
export const INFINITY = {
  /** seconds of drawing looked at */
  window: 6,
  /** smallest loop, each side (radius ~ √(area/π)) */
  minLoop: 0.1,
  /** the two loops' sizes may differ at most this many times */
  sizeRatio: 3,
  /** lying down: the loops side by side at least this many times more than one above the other */
  flat: 0.9,
  /** how near the second loop must come back to the crossing to close */
  close: 0.14,
  /** no sharp corners: the sharpest turn allowed along it (degrees over a short step) — a square's corners fail */
  corner: 70,
  /** how close to a true lemniscate its shape must be (mean distance, its half-width = 1) */
  shape: 0.25,
}

export class InfinityGesture {
  /** debug: what the last look at the stroke found */
  info = ''
  /** the line on the glass so far (one stroke); true when it holds an ∞ */
  feed(stroke: readonly Pt[], g: Circle, now: number) {
    if (stroke.length < 12) return false // (looked at after every point: the one that closes it must not be skipped)
    const from = now - INFINITY.window
    const raw = stroke.filter((p) => p.t >= from)
    if (raw.length < 12) return false
    const P = resample(raw, 72)
    const R = g.r
    let crossings = 0, closes = 0
    why = '—'; whyStage = -1
    let budget = 150 // (at most this many full checks a point: a scribble can cross itself everywhere)
    // every crossing of the line with itself: the first loop is closed there…
    // (newest first: the ∞ is what was drawn last, and whatever wandering came before must not use up the checks)
    for (let i = P.length - 2; i >= 0; i--) {
      for (let j = i + 3; j < P.length - 1; j++) {
        // (the line crosses itself here — or passes back through the very same spot, as when it starts at the crossing)
        const X = cross(P[i], P[i + 1], P[j], P[j + 1])
          ?? (j - i >= 10 && Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) < 0.06 * R ? { x: (P[i].x + P[j].x) / 2, y: (P[i].y + P[j].y) / 2, t: 0 } : null)
        if (!X) continue
        crossings++
        const A = P.slice(i + 1, j + 1)
        // …and the other loop is what lies outside it, before i and after j, once the line closes on itself:
        // it comes back to where that part began (to the crossing, when it was begun there)
        // (looked at after every point, so only the latest points can be the one that closes it: no need to try them all)
        for (let e = Math.max(j + 4, P.length - 3); e < P.length; e++) {
          let tries = 0
          for (let s = i; s >= 0 && tries < 2; s--) {
            if (Math.hypot(P[e].x - P[s].x, P[e].y - P[s].y) > INFINITY.close * R) continue
            tries++
            closes++
            if (--budget < 0) { this.info = `${raw.length} pts · ${crossings} crossings · ${closes} closed · out of checks · ${why}`; return false }
            if (isEight(A, [...P.slice(j + 1, e + 1), ...P.slice(s, i + 1)], X, R, P.slice(s, e + 1))) { this.info = '∞ found'; return true }
          }
        }
      }
    }
    this.info = `${raw.length} pts in ${(raw[raw.length - 1].t - raw[0].t).toFixed(1)}s · ${crossings} crossings · ${closes} closed · ${why}`
    return false
  }
}

/** (debug: why the candidate that got furthest failed) */
let why = '—', whyStage = -1
const fail = (stage: number, msg: string) => { if (stage >= whyStage) { whyStage = stage; why = msg } return false }

/** two loops, turning opposite ways, of like size, side by side on either side of their crossing */
function isEight(A: { x: number; y: number }[], B: { x: number; y: number }[], X: { x: number; y: number }, R: number, drawn: { x: number; y: number }[]) {
  if (A.length < 6 || B.length < 6) return fail(0, 'loops too short')
  const a = area(A), b = area(B)
  if (Math.sign(a) === Math.sign(b)) return fail(1, 'loops turn the same way') // (a spiral, or one loop drawn twice)
  const ra = Math.sqrt(Math.abs(a) / Math.PI) / R, rb = Math.sqrt(Math.abs(b) / Math.PI) / R
  if (Math.min(ra, rb) < INFINITY.minLoop) return fail(2, `loop too small ${Math.min(ra, rb).toFixed(2)} < ${INFINITY.minLoop}`)
  if (Math.max(ra, rb) / Math.min(ra, rb) > INFINITY.sizeRatio) return fail(3, `loops differ ×${(Math.max(ra, rb) / Math.min(ra, rb)).toFixed(1)} > ${INFINITY.sizeRatio}`)
  const ca = centroid(A), cb = centroid(B)
  if ((ca.x - X.x) * (cb.x - X.x) >= 0) return fail(4, 'loops on one side') // (both on one side: not either side of the crossing)
  const dx = Math.abs(ca.x - cb.x), dy = Math.abs(ca.y - cb.y)
  if (!(dx > INFINITY.flat * dy)) return fail(5, `not lying flat ${(dx / Math.max(1e-6, dy)).toFixed(1)} < ${INFINITY.flat}`)
  if (!(dx > (ra + rb) * R * 0.8)) return fail(6, 'loops overlap')
  return likeLemniscate([...A, ...B], X, drawn, R)
}

function area(P: { x: number; y: number }[]) {
  let s = 0
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p.x * q.y - q.x * p.y }
  return s / 2
}
function centroid(P: { x: number; y: number }[]) {
  let x = 0, y = 0
  for (const p of P) { x += p.x; y += p.y }
  return { x: x / P.length, y: y / P.length }
}
/** where segments ab and cd cross, if they do */
function cross(a: Pt, b: Pt, c: Pt, d: Pt) {
  const r1 = b.x - a.x, r2 = b.y - a.y, s1 = d.x - c.x, s2 = d.y - c.y
  const den = r1 * s2 - r2 * s1
  if (Math.abs(den) < 1e-9) return null
  const t = ((c.x - a.x) * s2 - (c.y - a.y) * s1) / den, u = ((c.x - a.x) * r2 - (c.y - a.y) * r1) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + t * r1, y: a.y + t * r2, t: 0 } : null
}
/** the line as n points evenly spaced along it */
function resample(P: Pt[], n: number) {
  let L = 0
  for (let i = 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)
  const step = L / (n - 1), out: Pt[] = [{ ...P[0] }]
  let acc = 0
  for (let i = 1; i < P.length && out.length < n; i++) {
    let a = P[i - 1]
    const b = P[i]
    let d = Math.hypot(b.x - a.x, b.y - a.y)
    while (acc + d >= step && out.length < n) {
      const k = (step - acc) / d
      const q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, t: a.t + (b.t - a.t) * k }
      out.push(q); a = q; d = Math.hypot(b.x - a.x, b.y - a.y); acc = 0
    }
    acc += d
  }
  while (out.length < n) out.push({ ...P[P.length - 1] })
  return out
}

/** a figure of eight that is a lying ∞: smooth all the way round (no corners), and close in shape to the curve itself */
function likeLemniscate(path: { x: number; y: number }[], X: { x: number; y: number }, drawn: { x: number; y: number }[], R: number) {
  const n = 96
  // (the drawn line at even steps of a fiftieth of the glass's radius: so a turn is measured over the same distance however big it is drawn)
  let len = 0
  for (let i = 1; i < drawn.length; i++) len += Math.hypot(drawn[i].x - drawn[i - 1].x, drawn[i].y - drawn[i - 1].y)
  const D = resample(drawn.map((p) => ({ x: p.x, y: p.y, t: 0 })), Math.max(8, Math.min(400, Math.round(len / (0.02 * R)))))
  const C = resample(path.map((p) => ({ x: p.x, y: p.y, t: 0 })), n)
  // corners: the turn between the way it goes here and two steps on
  const dir = (i: number) => Math.atan2(D[i + 1].y - D[i].y, D[i + 1].x - D[i].x)
  // (the turn over a short stretch — 0.08 of the radius: a round bend spreads its turning along it, a corner makes it all at once)
  const K = 4
  for (let i = 0; i + K + 1 < D.length; i++) {
    let d = Math.abs(dir(i + K) - dir(i))
    if (d > Math.PI) d = 2 * Math.PI - d
    if ((d * 180) / Math.PI > INFINITY.corner) return fail(7, `corner ${((d * 180) / Math.PI).toFixed(0)}° > ${INFINITY.corner}°`)
  }
  // the shape: round the crossing, laid along its length, its width and height each made 1; then against the curve
  let sxx = 0, syy = 0, sxy = 0
  for (const p of C) { const x = p.x - X.x, y = p.y - X.y; sxx += x * x; syy += y * y; sxy += x * y }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), c = Math.cos(th), s = Math.sin(th)
  const Q = C.map((p) => { const x = p.x - X.x, y = p.y - X.y; return { x: x * c + y * s, y: -x * s + y * c } })
  const mx = Math.max(...Q.map((q) => Math.abs(q.x))) || 1, my = Math.max(...Q.map((q) => Math.abs(q.y))) || 1
  for (const q of Q) { q.x /= mx; q.y /= my }
  const T = Array.from({ length: n }, (_, i) => { const t = Math.PI / 2 + (i / (n - 1)) * Math.PI * 2, sn = Math.sin(t), d = 1 + sn * sn; return { x: Math.cos(t) / d, y: (sn * Math.cos(t)) / d } })
  const tmy = Math.max(...T.map((q) => Math.abs(q.y)))
  for (const q of T) q.y /= tmy
  // (each way round: how far each point of one lies from the nearest of the other)
  const near = (P1: { x: number; y: number }[], P2: { x: number; y: number }[]) => {
    let sum = 0
    for (const p of P1) { let m = Infinity; for (const q of P2) { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2; if (d < m) m = d } sum += Math.sqrt(m) }
    return sum / P1.length
  }
  const best = Math.max(near(Q, T), near(T, Q));
  if (best >= INFINITY.shape) fail(8, `shape off ${best.toFixed(2)} > ${INFINITY.shape}`)
  return best < INFINITY.shape
}

/** the ∞ written on the glass with a finger */
export const FOG_SIGN = {
  /** width of the ∞, in radii of the glass (measured over its curve) */
  size: 1.1,
  /** width of the finger's line, in radii */
  thick: 0.05,
  /** how bright the line is (0 … 1) */
  ink: 0.9,
  /** soft glow round it (px) */
  glow: 6,
  /** how unsteady the hand is: 0 a perfect curve … 2 very wobbly */
  hand: 1,
  /** seconds to write the ∞, end to end */
  draw: 5,
  /** seconds it holds, written, before the flash */
  hold: 0.5,
  /** where it sits on the glass: up (+) or down (−) from the middle we look at, radians */
  lat: 0,
  /** glittering dust thrown off the fingertip while it writes, as round the Wonka caption (motes a second) */
  dust: 70,
  /** the points it is drawn with: how many make up the whole ∞ */
  dots: 900,
  /** their size, of the line's width */
  dotSize: 0.5,
  /** how solid the line fills in under the points as they gather (0 points only … 1) */
  fill: 0.35,
}

/**
 * The ∞ written on the glass by three fingertips at once, each starting at its own place on it and drawing on round
 * until it meets where the next began, the line gathering from many points as they pass, as on a window: never a perfect curve — the hand wobbles, one loop
 * comes out a little bigger than the other, the whole thing leans a little, the stroke starts a touch past where it
 * ends, and it is wider where the finger presses harder; the line tapers in where it starts and out where it lifts.
 * Drawn over the globe only where the line is (bent over the glass's curve), as the mouse's line on the glass is.
 */
export class FogSymbol {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  /** this time's hand: phases of its wobble and pressure, the loops' sizes, the lean, where it starts, how far it runs on */
  private hand = { p: [0, 0, 0, 0, 0], left: 1, right: 1, lean: 0, from: 0, over: 0 }
  /** the dust: one soft dot of light, stamped for every mote */
  private sprite = document.createElement('canvas')
  /** the points the ∞ is drawn with: where along it (0 … 1), across it (−1 … 1), how late after the finger passes, size, where they fly in from */
  private dots: { s: number; off: number; late: number; r: number; fx: number; fy: number; head: number }[] = []
  /** the three fingers: where each starts round the line (0 … 1), how much of it it draws, how quick it is */
  private heads: { from: number; len: number; pace: number }[] = []
  /** while the fingers write: how fast they go (glass radii a second) and where across the screen (−1 … 1) — the
   *  experience plays the finger-on-glass sound with it */
  onWrite?: (speed: number, pan: number) => void
  private tipsWas: { x: number; y: number }[] = []
  private motes: { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; spin: number; tw: number }[] = []
  private emit = 0
  private dt = 0
  private t = -1
  private out = -1
  private raf = 0
  private last = 0
  /** where a point on the glass (u across, v up, in radians over it from its middle) shows on screen, and how squarely it faces us (set by the experience) */
  project: ((u: number, v: number) => { x: number; y: number; f: number } | null) | null = null
  constructor(private circle: () => Circle | null) {
    const c = this.canvas
    c.setAttribute('aria-hidden', 'true')
    Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '48' })
    document.body.appendChild(c)
    this.sprite.width = this.sprite.height = 32
    const sg = this.sprite.getContext('2d')!, grd = sg.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(235,235,235,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    sg.fillStyle = grd; sg.fillRect(0, 0, 32, 32)
  }

  /** seconds from the start until it is written and held: time for the flash */
  get length() { return FOG_SIGN.draw + FOG_SIGN.hold }

  show() {
    this.t = 0; this.out = -1; this.motes = []; this.emit = 0
    const r = Math.random
    // three fingers start at once, at three places round the ∞, each drawing its stretch at its own pace
    const parts = [0.28 + r() * 0.12, 0.28 + r() * 0.12, 0.28 + r() * 0.12], sum = parts[0] + parts[1] + parts[2]
    let from = r()
    this.heads = parts.map((p) => { const h = { from, len: p / sum, pace: 1 + r() * 0.35 }; from = (from + p / sum) % 1; return h })
    const which = (s: number) => this.heads.findIndex((h) => ((s - h.from) % 1 + 1) % 1 < h.len)
    this.dots = Array.from({ length: Math.round(FOG_SIGN.dots) }, () => {
      const a = Math.random() * Math.PI * 2, d = 0.4 + Math.random(), s = Math.random()
      return { s, off: (Math.random() + Math.random() - 1), late: Math.random() * 0.04, r: 0.5 + Math.random() * 0.8, fx: Math.cos(a) * d, fy: Math.sin(a) * d, head: Math.max(0, which(s)) }
    })
    this.hand = { p: [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28], left: 0.9 + r() * 0.2, right: 0.9 + r() * 0.2, lean: (r() - 0.5) * 0.16, from: (r() - 0.5) * 0.5, over: 0.15 + r() * 0.25 }
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) }
  }
  /** fade away (under the flash) */
  hide() { if (this.t >= 0 && this.out < 0) this.out = 0 }

  private tick = (now: number) => {
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now
    if (this.t >= 0) this.t += dt
    if (this.out >= 0) this.out += dt
    const gone = this.out < 0 ? 1 : Math.max(0, 1 - this.out / 0.4)
    if (gone <= 0) this.t = -1
    this.dt = dt
    this.draw(gone)
    if (this.t < 0 && !this.motes.length) { this.out = -1; this.raf = 0; this.clear(); return }
    this.raf = requestAnimationFrame(this.tick)
  }

  private clear() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  /** a point of the hand-drawn ∞ at `t` (radians round it): where it shows on the glass, and how squarely it faces us */
  private onGlass(t: number, g: Circle) {
    const H = this.hand, k = FOG_SIGN.hand, a = FOG_SIGN.size / 2, s = Math.sin(t), d = 1 + s * s
    let u = (a * Math.cos(t)) / d, v = (a * s * Math.cos(t)) / d // (in radians over the sphere; v up)
    const lobe = u < 0 ? H.left : H.right
    u *= lobe; v *= lobe
    // the hand's wobble: slow drift and a quicker tremor
    u += k * a * (0.035 * Math.sin(1.7 * t + H.p[0]) + 0.012 * Math.sin(6.3 * t + H.p[1]))
    v += k * a * (0.035 * Math.sin(2.3 * t + H.p[2]) + 0.012 * Math.sin(7.1 * t + H.p[3]))
    const cl = Math.cos(H.lean * k), sl = Math.sin(H.lean * k), uu = u * cl - v * sl, vv = u * sl + v * cl
    const p = this.project?.(uu, vv)
    if (p) return p
    const th = Math.hypot(uu, vv), q = th > 1e-6 ? Math.sin(th) / th : 1
    return { x: g.x + uu * q * g.r, y: g.y - vv * q * g.r, f: Math.cos(th) }
  }

  private draw(gone: number) {
    const dpr = Math.min(devicePixelRatio || 1, devicePixelRatio > 1 ? 1.5 : 1)
    const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr)
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H }
    this.clear()
    const g = this.circle()
    if (!g) return
    if (this.t < 0) { this.drawMotes(dpr); return }
    const c = this.ctx, F = FOG_SIGN, R = g.r, hd = this.hand
    const k = Math.min(1, this.t / F.draw), e = k < 0.5 ? 4 * k * k * k : 1 - 4 * (1 - k) ** 3 // (the fingers start slow, gather pace, and slow to a close)
    // the whole closed line, with the pressure along it (s: 0 … 1 round it)
    const N = 300, t0 = Math.PI / 2 + hd.from * F.hand
    const all: { x: number; y: number; w: number }[] = []
    for (let i = 0; i <= N; i++) {
      const s = i / N, t = t0 + s * Math.PI * 2, p = this.onGlass(t, g)
      const press = 1 + 0.5 * (0.5 + 0.5 * Math.sin(2.1 * t + hd.p[4])) * Math.min(1, F.hand) // (1 … 1.5)
      all.push({ x: p.x, y: p.y, w: (F.thick * R * 0.5) * press * (0.55 + 0.45 * p.f) })
    }
    const at = (s: number) => {
      const f = (((s % 1) + 1) % 1) * N, i = Math.min(N - 1, Math.floor(f)), a = all[i], b = all[i + 1], q = f - i
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, w: a.w + (b.w - a.w) * q, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l }
    }
    // three fingers, each starting at its own place on the line and drawing on round it, each at its own pace, until
    // each reaches where the next began
    const heads = this.heads.map((h) => ({ from: h.from, len: h.len, done: h.len * Math.min(1, e * h.pace) }))
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.save()
    c.beginPath(); c.arc(g.x, g.y, R * 0.97, 0, Math.PI * 2); c.clip() // (on the glass only)
    const v = Math.round(255 * Math.min(1, F.ink))
    // under the points, the line fills in faintly behind each finger
    if (F.fill > 0) {
      c.fillStyle = `rgba(${v},${v},${v},${(0.85 * F.fill * gone).toFixed(3)})`
      c.shadowColor = `rgba(255,255,255,${(0.6 * gone).toFixed(3)})`
      c.shadowBlur = F.glow * dpr
      for (const h of heads) {
        if (h.done <= 0.002) continue
        const n = Math.max(2, Math.ceil((h.done * N) / 1.5)), Lp: [number, number][] = [], Rp: [number, number][] = []
        for (let i = 0; i <= n; i++) {
          const u = i / n, p = at(h.from + u * h.done)
          const taper = Math.min(1, (u * h.done) / 0.03) * Math.min(1, ((1 - u) * h.done) / 0.03 + (h.done >= h.len - 1e-4 ? 1 : 0))
          const w = p.w * Math.max(0.15, taper)
          Lp.push([p.x + p.nx * w, p.y + p.ny * w]); Rp.push([p.x - p.nx * w, p.y - p.ny * w])
        }
        c.beginPath(); c.moveTo(Lp[0][0], Lp[0][1])
        for (const q of Lp) c.lineTo(q[0], q[1])
        for (let i = Rp.length - 1; i >= 0; i--) c.lineTo(Rp[i][0], Rp[i][1])
        c.closePath(); c.fill()
      }
    }
    // the points: each comes as a fingertip passes, flying in small from round about and growing into its place
    // across the line, until together they fill it
    c.shadowBlur = 0
    c.fillStyle = `rgba(${v},${v},${v},${(0.9 * gone).toFixed(3)})`
    c.beginPath()
    for (const d of this.dots) {
      const h = heads[d.head], along = ((d.s - h.from) % 1 + 1) % 1
      const gg = Math.min(1, Math.max(0, (h.done - along - d.late) / 0.05))
      if (gg <= 0) continue
      const p = at(d.s)
      const fly = (1 - gg) * (1 - gg) * R * 0.06
      const px = p.x + p.nx * d.off * p.w * 0.8 + d.fx * fly, py = p.y + p.ny * d.off * p.w * 0.8 + d.fy * fly
      const r = Math.max(0.3, p.w * F.dotSize * d.r * (0.15 + 0.85 * gg))
      c.moveTo(px + r, py); c.arc(px, py, r, 0, Math.PI * 2)
    }
    c.fill()
    c.restore()
    // dust thrown off each fingertip while it writes
    const live = this.out < 0 ? heads.filter((h) => h.done > 0 && h.done < h.len - 1e-4) : []
    // the sound of the fingers on the glass: as fast as the tips move
    if (live.length && this.dt > 0) {
      const tips = live.map((h) => at(h.from + h.done))
      let sp = 0
      tips.forEach((p, i) => { const w = this.tipsWas[i]; if (w) sp += Math.hypot(p.x - w.x, p.y - w.y) })
      this.tipsWas = tips.map((p) => ({ x: p.x, y: p.y }))
      const cx = tips.reduce((a, p) => a + p.x, 0) / tips.length
      this.onWrite?.((sp / tips.length / this.dt / R) * 1.4, Math.max(-1, Math.min(1, (cx - g.x) / R)))
    } else this.tipsWas = []
    this.emit = live.length ? this.emit + F.dust * this.dt : 0
    while (this.emit >= 1) {
      this.emit--
      const h = live[Math.floor(Math.random() * live.length)], q = at(h.from + h.done)
      const a = Math.random() * Math.PI * 2, sp = 10 + Math.random() * 45
      this.motes.push({ x: q.x + (Math.random() - 0.5) * q.w * 2, y: q.y + (Math.random() - 0.5) * q.w * 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 15 - Math.random() * 30, age: -Math.random() * 0.05, life: 0.7 + Math.random() * 1.1, r: 0.2 + Math.random() * 0.6, spin: (Math.random() - 0.5) * 3, tw: Math.random() * 6 })
    }
    this.drawMotes(dpr)
  }

  /** the motes, as the caption's: drifting, swirling up, twinkling as they fade */
  private drawMotes(dpr: number) {
    if (!this.motes.length) return
    const c = this.ctx, dt = this.dt
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.globalCompositeOperation = 'lighter'
    this.motes = this.motes.filter((m) => {
      m.age += dt
      if (m.age < 0) return true
      const k = m.age / m.life
      if (k >= 1) return false
      m.vx *= 1 - dt * 1.6; m.vy = m.vy * (1 - dt * 1.2) - dt * 22
      m.x += (m.vx + Math.sin(m.age * m.spin * 2 + m.tw) * 10) * dt; m.y += m.vy * dt
      const tw = 0.55 + 0.45 * Math.sin(m.age * 14 + m.tw)
      c.globalAlpha = (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88) * tw * 0.8
      const d = m.r * (1 + (1 - k) * 0.6) * 5
      c.drawImage(this.sprite, m.x - d / 2, m.y - d / 2, d, d)
      return true
    })
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
}
