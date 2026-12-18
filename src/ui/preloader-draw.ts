/**
 * The preloader's drawing: a small snow globe in a single fine line, drawn on stroke by stroke as it loads (the glass,
 * then its plinth, then the tree, then the highlight); snow falling softly inside and settling, the drift rising as
 * loading goes on; the band of its plinth filling, the loading bar. At the end, a gentle shake: it rocks, the settled snow swirls up.
 * (Shared: run in a worker on its own canvas, so the main thread being busy loading never makes it stutter — or, where
 * a worker can't draw, on the page itself.)
 */
interface Flake { x: number; y: number; vx: number; vy: number; r: number; ph: number; burst?: boolean; life?: number }
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export class GlobeDrawer {
  W = 1
  H = 1
  /** pixels drawn per screen pixel (1 on a computer; a phone's sharp screen asks for more) */
  scale = 1
  private shown = 0
  private target = 0
  private t0 = performance.now()
  private last = performance.now()
  private flakes: Flake[] = [] // (in the globe's own measure: its middle 0,0, its radius 1)
  private shakeT = -1

  constructor(private ctx: Ctx) {
    for (let i = 0; i < 70; i++) this.flakes.push(this.newFlake(Math.random() * 1.8 - 0.95))
  }

  /** how far loading has got (0 … 1) */
  set(k: number) {
    this.target = Math.max(this.target, Math.min(1, k))
  }

  /** a click while it loads: the globe jolts and rocks, and a burst of flakes flies up out of the drift — the drift
   *  itself stays as loading has made it */
  stir() {
    this.stirT = 0
    for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 0.9 + Math.random() * 1.6
      this.flakes.push({ x: (Math.random() * 2 - 1) * 0.55, y: 0.9 - this.shown * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.6 + Math.random() * 1.2, ph: Math.random() * 6, burst: true })
    }
  }
  private stirT = -1
  /** sound chosen: a burst of gold sparks from the middle of the globe, blooming out against the glass and fading */
  gold() {
    this.goldT = 0
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * Math.PI * 2, v = 0.8 + Math.random() * 2.6
      this.flakes.push({ x: 0, y: 0.05, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.5 + Math.random() * 1.4, ph: Math.random() * 6, burst: true, life: 0.9 + Math.random() * 0.9 })
    }
  }
  private goldT = -1
  /** as the globe lifts once loaded: the game's white ribbons whipped round it, as a shake makes them (s since, −1 none) */
  private ribT = -1
  ribbon() { this.ribT = 0 }
  /** the gentle shake at the end: the settled snow lifted into the water */
  shake() {
    this.set(1)
    this.shakeT = 0
    for (let i = 0; i < 140; i++) {
      this.flakes.push({ x: (Math.random() * 2 - 1) * 0.8, y: 0.4 + Math.random() * 0.4, vx: (Math.random() - 0.5) * 1.6, vy: -(0.9 + Math.random() * 1.6), r: 0.6 + Math.random() * 1.2, ph: Math.random() * 6 })
    }
  }

  private newFlake(y = -0.95): Flake {
    return { x: Math.random() * 1.7 - 0.85, y, vx: 0, vy: 0.08 + Math.random() * 0.1, r: 0.5 + Math.random() * 1.1, ph: Math.random() * 6 }
  }

  frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000), t = (now - this.t0) / 1000
    this.last = now
    // (the count creeps on even while files come in slowly, so it never looks stuck; real progress overtakes it)
    const creep = 0.9 * (1 - Math.exp(-(now - this.t0) / 14000))
    const goal = Math.max(this.target, creep)
    this.shown += (goal - this.shown) * Math.min(1, dt * 6)
    if (goal - this.shown < 0.002) this.shown = goal
    const c = this.ctx, W = this.W, H = this.H
    const S = this.scale
    if (c.canvas.width !== Math.round(W * S) || c.canvas.height !== Math.round(H * S)) { c.canvas.width = Math.round(W * S); c.canvas.height = Math.round(H * S) }
    c.setTransform(S, 0, 0, S, 0, 0)
    c.clearRect(0, 0, W, H)
    const R = Math.min(W, H) * 0.085, cx = W / 2, cy = H / 2 - R * 0.35
    // the shake: it rocks on its base, settling
    const st = this.shakeT
    if (st >= 0) this.shakeT += dt
    const sr = this.stirT
    if (sr >= 0) { this.stirT += dt; if (this.stirT > 4) this.stirT = -1 }
    const rock = (st >= 0 ? 0.12 * Math.exp(-st * 2.6) * Math.sin(st * 13) : 0) + (sr >= 0 ? 0.09 * Math.exp(-sr * 3.2) * Math.sin(sr * 15) : 0)
    const line = 'rgba(236,232,224,.78)'
    // the drawing-on: a stroke at a time, carried by the clock at first and by loading after
    const d = Math.max(1 - (1 - Math.min(1, t / 2.6)) ** 2.2, Math.min(1, this.shown * 1.6))
    const seg = (a: number, b: number) => Math.max(0, Math.min(1, (d - a) / (b - a)))
    const draw = (len: number, k: number) => c.setLineDash(k >= 1 ? [] : [len * k, len])
    c.save()
    c.translate(cx, cy + R * 1.18); c.rotate(rock); c.translate(0, -R * 1.18)
    c.lineWidth = 1; c.strokeStyle = line; c.lineCap = 'round'; c.lineJoin = 'round'

    // inside the glass
    // (the glass is cut where it sits in the base, as the real one: its contents too)
    const by = R * 0.7 // (where the glass sinks into the collar)
    c.save(); c.beginPath(); c.arc(0, 0, R - 1.5, 0, Math.PI * 2); c.clip() // (the whole sphere: its snow fills it to the bottom, the base drawn over its foot)
    c.globalAlpha = seg(0.25, 0.8)
    // a faint glow, as if lit from within
    const glow = c.createRadialGradient(0, R * 0.2, 0, 0, 0, R)
    glow.addColorStop(0, 'rgba(255,248,235,.07)'); glow.addColorStop(1, 'rgba(255,248,235,0)')
    c.fillStyle = glow; c.fillRect(-R, -R, R * 2, R * 2)
    // the drift: rising as loading goes on (lifted away in the shake), its top softly uneven
    const level = 0.7 - this.shown * 0.24 + (st >= 0 ? Math.min(0.24, st * 0.4) : 0) // (between the glass's cut and the trees' feet)
    c.fillStyle = 'rgba(240,236,228,.9)'
    const inA = seg(0.25, 0.8)
    c.globalAlpha = inA
    c.beginPath(); c.moveTo(-R, R)
    for (let i = 0; i <= 40; i++) { const x = -1 + (i / 40) * 2; c.lineTo(x * R, (level + 0.025 * Math.sin(x * 5 + 1.3) + 0.015 * Math.sin(x * 11)) * R) }
    c.lineTo(R, R); c.fill()
    // the forest standing in it, as in the globe: tall ragged pines, the tallest in the middle with a warm star on top
    const ty = 0.5 * R // (their feet on the drift once it has risen)
    const pine = (x: number, h: number, w: number) => { // (one fine line: up one ragged side, down the other, its trunk)
      const top = ty - h * R, n = 5
      c.moveTo(x * R, top)
      for (let i = 1; i <= n; i++) { const k = i / n, y = top + (ty - top) * k; c.lineTo((x - w * k) * R, y); if (i < n) c.lineTo((x - w * k * 0.45) * R, y) }
      c.lineTo((x + w) * R, ty)
      for (let i = n - 1; i >= 0; i--) { const k = i / n, y = top + (ty - top) * k; if (i > 0) { c.lineTo((x + w * k * 0.45) * R, y); c.lineTo((x + w * k) * R, y) } else c.lineTo(x * R, top) }
      c.moveTo(x * R, ty); c.lineTo(x * R, ty + R * 0.06)
    }
    c.globalAlpha = 1; draw(R * 9, seg(0.45, 0.95))
    c.beginPath()
    pine(0, 0.86, 0.2); pine(-0.3, 0.58, 0.15); pine(0.3, 0.62, 0.15); pine(-0.55, 0.36, 0.11); pine(0.56, 0.4, 0.11)
    c.stroke()
    c.setLineDash([]); c.globalAlpha = seg(0.9, 1)
    c.fillStyle = 'rgba(255,236,196,.95)'
    { const sy = ty - R * 0.9, r1 = Math.max(2.2, R / 24), r2 = r1 * 0.45; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? r2 : r1; c.lineTo(Math.cos(a) * r, sy + Math.sin(a) * r) } c.closePath(); c.fill() }
    // the snow: drifting down slowly, swaying, settling into the drift (and new flakes coming from above)
    if (this.goldT >= 0) { // (the gold burst's bloom: a warm glow in the glass, gone in a second)
      this.goldT += dt; const g = Math.exp(-this.goldT * 3) * inA
      if (g > 0.01) { const gr = c.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, `rgba(243,201,106,${0.55 * g})`); gr.addColorStop(1, 'rgba(227,176,75,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill() }
    }
    const swirl = (st >= 0 ? Math.exp(-st * 1.2) : 0) + (sr >= 0 ? 0.6 * Math.exp(-sr * 1.5) : 0)
    for (let fi = this.flakes.length - 1; fi >= 0; fi--) {
      const f = this.flakes[fi]
      f.vx += (Math.sin(t * 0.8 + f.ph) * 0.05 - f.vx) * dt * 2 + swirl * Math.sin(t * 3 + f.ph) * dt * 2
      f.vy += (0.08 + f.r * 0.04 - f.vy) * dt * (st >= 0 || f.burst ? 1.2 : 3)
      if (f.life !== undefined) { f.life -= dt; if (f.life <= 0) { this.flakes.splice(fi, 1); continue } }
      f.x += f.vx * dt; f.y += f.vy * dt
      const d = f.x * f.x + f.y * f.y
      if (d > 0.9) { const k = Math.sqrt(0.9 / d); f.x *= k; f.y *= k; f.vx *= -0.3 }
      if (st >= 1.2 && f.y > 0.66 && f.vy > 0) { if (f.burst || this.flakes.length > 100) { this.flakes.splice(fi, 1); continue } Object.assign(f, this.newFlake()) } // (after the shake, the snow keeps on falling: it comes again from the top — the lifted extra thinned back out)
      if (st < 0 && f.y > level && f.vy > 0) { if (f.burst) { this.flakes.splice(fi, 1); continue } Object.assign(f, this.newFlake()) } // (a burst flake settles back into the drift: gone)
      c.fillStyle = f.burst ? '#e3b04b' : 'rgba(250,247,240,1)' // (the burst a click throws up: gold, as the secrets are)
      c.globalAlpha = (f.life !== undefined ? Math.min(1, f.life / 0.6) : 0.45 + 0.55 * Math.sin(t * 2 + f.ph) ** 2) * inA
      c.beginPath(); c.arc(f.x * R, f.y * R, f.r * (R / 90), 0, Math.PI * 2); c.fill()
    }
    c.globalAlpha = 1
    c.restore()

    // the glass: one fine line, and a soft highlight high on the left
    draw(Math.PI * 2 * R, seg(0, 0.55))
    c.beginPath(); c.arc(0, 0, R, -Math.PI / 2, Math.PI * 1.5); c.stroke()
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5
    draw(R * 0.8, seg(0.75, 1))
    c.beginPath(); c.arc(0, 0, R * 0.84, Math.PI * 1.08, Math.PI * 1.36); c.stroke()
    // the base, as in the globe: under the glass a narrow collar of two turned rings, then a low, broad band with
    // rounded, bulging sides (its thirteen faces turning slowly round), seen a little from above
    c.strokeStyle = line; c.lineWidth = 1
    const turn = t * 0.35, ry = R * 0.1
    const cw = R * 0.75, c1 = by + R * 0.045, c2 = by + R * 0.09 // (the collar: its two rings)
    const bt = by + R * 0.1, bb = bt + R * 0.26, bw0 = R * 0.84, bwM = R * 0.92, bw1 = R * 0.86 // (the band: top, foot; its widths)
    const bwAt = (u: number) => (1 - u) * (1 - u) * bw0 + 2 * u * (1 - u) * bwM * 1.04 + u * u * bw1 // (its bulge, top to foot)
    const shape = () => { // (the base's outline, for its dark fill)
      c.beginPath(); c.moveTo(cw, by); c.ellipse(0, by, cw, ry * 0.8, 0, 0, Math.PI); c.lineTo(-cw, bt); c.lineTo(-bw0, bt) // (its top: the collar's rim in front, the glass's foot sunk in it)
      for (let i = 1; i <= 8; i++) { const u = i / 8; c.lineTo(-bwAt(u), bt + (bb - bt) * u) }
      c.ellipse(0, bb, bw1, ry, 0, Math.PI, 0, true)
      for (let i = 7; i >= 0; i--) { const u = i / 8; c.lineTo(bwAt(u), bt + (bb - bt) * u) }
      c.lineTo(cw, bt); c.lineTo(cw, by); c.closePath()
    }
    c.save()
    c.globalAlpha = seg(0.3, 0.85); c.fillStyle = '#101010'; shape(); c.fill(); c.globalAlpha = 1
    draw(R * 10, seg(0.3, 0.85))
    c.beginPath()
    for (const [y, w] of [[by, cw], [c1, cw * 1.02], [c2, cw * 1.03]] as [number, number][]) { c.moveTo(w, y); c.ellipse(0, y, w, ry * 0.8, 0, 0, Math.PI) } // (the collar's rings, in front)
    c.moveTo(-cw, by); c.lineTo(-cw * 1.03, c2); c.moveTo(cw, by); c.lineTo(cw * 1.03, c2)
    c.moveTo(bw0, bt); c.ellipse(0, bt, bw0, ry, 0, 0, Math.PI) // (the band's top edge, in front)
    c.moveTo(-bw0, bt); for (let i = 1; i <= 8; i++) { const u = i / 8; c.lineTo(-bwAt(u), bt + (bb - bt) * u) } // (its rounded sides)
    c.moveTo(bw0, bt); for (let i = 1; i <= 8; i++) { const u = i / 8; c.lineTo(bwAt(u), bt + (bb - bt) * u) }
    c.moveTo(bw1, bb); c.ellipse(0, bb, bw1, ry, 0, 0, Math.PI) // (its foot)
    c.stroke(); c.setLineDash([])
    const edgesA = seg(0.3, 0.85)
    for (let i = 0; i < 13; i++) { // (the thirteen faces turning round: the edges on the near side, following the bulge, fading as they turn away)
      const a = ((i + 0.5) / 13) * Math.PI * 2 + turn, x = Math.sin(a), z = Math.cos(a)
      if (z <= 0.02) continue
      c.globalAlpha = edgesA * Math.min(1, z * 2.5) * 0.85
      c.beginPath()
      for (let k = 0; k <= 8; k++) { const u = k / 8, px = x * bwAt(u), py = bt + (bb - bt) * u + z * ry; if (k) c.lineTo(px, py); else c.moveTo(px, py) }
      c.stroke()
    }
    // the loading bar: a thick line along the band's foot, round the front from left to right (a faint track ahead of it)
    { const A = seg(0.3, 0.85), k = Math.min(1, this.shown)
      c.globalAlpha = A * 0.25; c.strokeStyle = line; c.lineWidth = 5
      c.beginPath(); c.ellipse(0, bb, bw1, ry, 0, Math.PI, 0, true); c.stroke() // (the track)
      if (k > 0.002) { c.globalAlpha = A; c.strokeStyle = 'rgba(244,240,232,1)'; c.beginPath(); c.ellipse(0, bb, bw1, ry, 0, Math.PI, Math.PI - Math.PI * k, true); c.stroke() }
      c.lineWidth = 1; c.strokeStyle = line; c.globalAlpha = 1 }
    c.globalAlpha = 1
    c.restore()
    if (this.ribT >= 0) this.drawRibbons(c, R, dt)
    c.restore()
  }

  /** two white ribbons whipping round the globe on tilted paths, as the game's do when it is shaken: each a tapered band
   *  whose head races ahead and whose tail catches up, fainter where it passes behind the glass; gone in about 1.3 s */
  private drawRibbons(c: Ctx, R: number, dt: number) {
    const T = (this.ribT += dt), LONG = 1.3
    if (T > LONG) { this.ribT = -1; return }
    const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3
    for (const [tilt, rx, ry, a0, dir, lag] of [[-0.32, 1.28, 0.36, -2.4, 1, 0], [0.22, 1.2, 0.3, 0.9, 1, 0.08]] as const) {
      const kk = (T - lag) / (LONG - lag); if (kk <= 0) continue
      const head = a0 + dir * ease(kk * 1.15) * Math.PI * 2.1, tail = a0 + dir * ease(kk * 1.15 - 0.42) * Math.PI * 2.1
      const fade = Math.min(1, kk * 6) * (1 - ease((kk - 0.7) / 0.3))
      const N = 48
      for (let i = 0; i < N; i++) {
        const u0 = i / N, u1 = (i + 1) / N, a = tail + (head - tail) * u0, b = tail + (head - tail) * u1
        const p = (t: number) => { const x = Math.cos(t) * rx * R, y = Math.sin(t) * ry * R; return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt) - R * 0.05] }
        const [x0, y0] = p(a), [x1, y1] = p(b), front = Math.sin((a + b) / 2) > 0 // (the near half of the path: over the glass)
        c.globalAlpha = fade * (front ? 0.95 : 0.3) * Math.sin(Math.PI * u0) ** 0.6
        c.strokeStyle = '#fbf8f2'; c.lineCap = 'round'; c.lineWidth = Math.max(0.6, R * 0.05 * Math.sin(Math.PI * u0) ** 1.2)
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke()
      }
    }
    c.globalAlpha = 1; c.lineWidth = 1
  }
}
