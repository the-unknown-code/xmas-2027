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
    c.save(); c.beginPath(); c.arc(0, 0, R - 1.5, 0, Math.PI * 2); c.clip()
    c.globalAlpha = seg(0.25, 0.8)
    // a faint glow, as if lit from within
    const glow = c.createRadialGradient(0, R * 0.2, 0, 0, 0, R)
    glow.addColorStop(0, 'rgba(255,248,235,.07)'); glow.addColorStop(1, 'rgba(255,248,235,0)')
    c.fillStyle = glow; c.fillRect(-R, -R, R * 2, R * 2)
    // the drift: rising as loading goes on (lifted away in the shake), its top softly uneven
    const level = 0.94 - this.shown * 0.5 + (st >= 0 ? Math.min(0.5, st * 0.9) : 0)
    c.fillStyle = 'rgba(240,236,228,.9)'
    const inA = seg(0.25, 0.8)
    c.globalAlpha = inA
    c.beginPath(); c.moveTo(-R, R)
    for (let i = 0; i <= 40; i++) { const x = -1 + (i / 40) * 2; c.lineTo(x * R, (level + 0.025 * Math.sin(x * 5 + 1.3) + 0.015 * Math.sin(x * 11)) * R) }
    c.lineTo(R, R); c.fill()
    // a tiny tree standing in it, in one fine line, a warm star on top
    const ty = 0.5 * R
    c.globalAlpha = 1; draw(R * 2.2, seg(0.45, 0.95))
    c.beginPath(); c.moveTo(0, ty - R * 0.62); c.lineTo(-R * 0.2, ty); c.lineTo(R * 0.2, ty); c.closePath()
    c.moveTo(-R * 0.13, ty - R * 0.2); c.lineTo(0, ty - R * 0.3); c.lineTo(R * 0.13, ty - R * 0.2)
    c.moveTo(0, ty); c.lineTo(0, ty + R * 0.1)
    c.stroke()
    c.setLineDash([]); c.globalAlpha = seg(0.9, 1)
    c.fillStyle = 'rgba(255,236,196,.95)'; c.beginPath(); c.arc(0, ty - R * 0.66, Math.max(1.4, R / 60), 0, Math.PI * 2); c.fill()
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
      if (st >= 1.2 && f.y > 0.72 && f.vy > 0) { if (f.burst || this.flakes.length > 100) { this.flakes.splice(fi, 1); continue } Object.assign(f, this.newFlake()) } // (after the shake, the snow keeps on falling: it comes again from the top — the lifted extra thinned back out)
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
    // the base: a turned plinth, in outline
    c.strokeStyle = line; c.lineWidth = 1
    const by = R * 0.86
    c.save(); c.beginPath(); c.rect(-R * 2, -R * 2, R * 4, R * 4); c.arc(0, 0, R, 0, Math.PI * 2, true); c.clip() // (none of it shows through the glass)
    draw(R * 4.6, seg(0.3, 0.85))
    c.beginPath()
    c.moveTo(-R * 0.62, by); c.bezierCurveTo(-R * 0.66, by + R * 0.12, -R * 0.78, by + R * 0.18, -R * 0.8, by + R * 0.32)
    c.moveTo(R * 0.62, by); c.bezierCurveTo(R * 0.66, by + R * 0.12, R * 0.78, by + R * 0.18, R * 0.8, by + R * 0.32)
    c.moveTo(-R * 0.86, by + R * 0.32); c.lineTo(R * 0.86, by + R * 0.32); c.lineTo(R * 0.86, by + R * 0.4); c.lineTo(-R * 0.86, by + R * 0.4); c.closePath()
    c.stroke()
    // the loading bar: the plinth's band filling from left to right
    c.setLineDash([]); c.globalAlpha = seg(0.3, 0.85) * 0.9
    c.fillStyle = 'rgba(240,236,228,1)'
    c.fillRect(-R * 0.86, by + R * 0.32, R * 1.72 * this.shown, R * 0.08)
    c.globalAlpha = 1
    c.restore()
    c.restore()
  }
}
