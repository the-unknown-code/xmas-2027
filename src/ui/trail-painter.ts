/**
 * Draws the mouse trail and the line left on the glass. Runs in a worker on an OffscreenCanvas
 * (trail-worker.ts), or on the page when the browser can't hand the canvas over.
 * It holds no input logic: the page sends it the pointer, the ink points and the settings.
 */
export type TrailCfg = { on: boolean; points: number; width: number; follow: number; spring: number; opacity: number; colour: string; sparks: number; sparkLife: number; sparkSize: number; taper: number; ink: boolean; inkHold: number; inkFade: number }
export type Circle = { x: number; y: number; r: number } | null
export type TrailMsg =
  | { k: 'init'; canvas: OffscreenCanvas; w: number; h: number; cfg: TrailCfg }
  | { k: 'size'; w: number; h: number }
  | { k: 'cfg'; cfg: TrailCfg }
  | { k: 'move'; x: number; y: number }
  | { k: 'ink'; x: number; y: number; c: Circle }
  | { k: 'break' }
  | { k: 'hide'; x: number; y: number }
  | { k: 'up'; x: number; y: number }

type P = { x: number; y: number }
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
const DPR = 0.5 // (drawn at half size and scaled up: a soft trail needs no more, and it costs a quarter)
const raf: (f: (t: number) => void) => number = typeof requestAnimationFrame === 'function'
  ? (f) => requestAnimationFrame(f)
  : (f) => setTimeout(() => f(performance.now()), 16) as unknown as number
const caf: (id: number) => void = typeof cancelAnimationFrame === 'function' ? (id) => cancelAnimationFrame(id) : (id) => clearTimeout(id)

export class TrailPainter {
  private pts: { x: number; y: number; vx: number; vy: number }[] = []
  private target = { x: 0, y: 0 }
  private seen = false
  private raf = 0
  private last = 0
  private w = 0
  private h = 0
  private circle: Circle = null
  private ink: ({ x: number; y: number; t: number } | null)[] = []
  /** the gold specks left behind (x, y, drift, age, life); at most SPARKS_MAX */
  private sparks: { x: number; y: number; vx: number; vy: number; age: number; life: number; s: number }[] = []
  private moved = 0
  private ctx: Ctx

  constructor(private canvas: HTMLCanvasElement | OffscreenCanvas, private cfg: TrailCfg, w: number, h: number) {
    this.ctx = canvas.getContext('2d') as Ctx
    this.size(w, h)
  }

  handle(m: TrailMsg) {
    switch (m.k) {
      case 'size': this.size(m.w, m.h); break
      case 'cfg': this.cfg = m.cfg; break
      case 'move': this.move(m.x, m.y); break
      case 'ink': this.circle = m.c; if (this.cfg.ink) { this.ink.push({ x: m.x, y: m.y, t: performance.now() / 1000 }); this.wake() } break
      case 'break': if (this.ink[this.ink.length - 1]) this.ink.push(null); break
      case 'hide': this.hide(m.x, m.y); break
      case 'up': this.reset(m.x, m.y); this.target.x = m.x; this.target.y = m.y; break
    }
  }

  private size(w: number, h: number) {
    this.w = w; this.h = h
    this.canvas.width = Math.round(w * DPR)
    this.canvas.height = Math.round(h * DPR)
  }

  private wake() { if (!this.raf) { this.last = performance.now(); this.raf = raf(this.tick) } }

  private move(x: number, y: number) {
    if (!this.cfg.on) return
    // (a few gold specks left behind as it moves: by the distance travelled, never more than a handful alive)
    if (this.seen && this.cfg.sparks > 0) {
      this.moved += Math.hypot(x - this.target.x, y - this.target.y) * this.cfg.sparks / 100
      while (this.moved >= 1) {
        this.moved -= 1
        if (this.sparks.length < 60) this.sparks.push({ x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 14, vy: 6 + Math.random() * 18, age: 0, life: this.cfg.sparkLife * (0.6 + Math.random() * 0.6), s: this.cfg.sparkSize * (0.5 + Math.random() * 0.7) })
      }
    }
    this.target.x = x; this.target.y = y
    if (!this.seen) { this.seen = true; this.reset(x, y) }
    this.wake()
  }

  private hide(x: number, y: number) {
    this.target.x = x; this.target.y = y
    this.reset(x, y)
    this.ink.length = 0
    if (this.raf) { caf(this.raf); this.raf = 0 }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  private reset(x: number, y: number) {
    this.pts = Array.from({ length: Math.max(2, Math.round(this.cfg.points)) }, () => ({ x, y, vx: 0, vy: 0 }))
  }

  private tick = (now: number) => {
    const T = this.cfg
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now
    const n = Math.max(2, Math.round(T.points))
    if (this.pts.length !== n) this.reset(this.target.x, this.target.y)
    const f = 1 - Math.pow(1 - T.follow, dt * 60), damp = Math.pow(T.spring * 0.9, dt * 60)
    let ahead: P = this.target, spread = 0
    for (const p of this.pts) {
      p.vx = p.vx * damp + (ahead.x - p.x) * f
      p.vy = p.vy * damp + (ahead.y - p.y) * f
      p.x += p.vx; p.y += p.vy
      spread += Math.abs(p.x - ahead.x) + Math.abs(p.y - ahead.y)
      ahead = p
    }
    const c = this.ctx
    c.setTransform(DPR, 0, 0, DPR, 0, 0)
    c.clearRect(0, 0, this.w, this.h)
    const inking = this.drawInk(performance.now() / 1000)
    if (T.on) this.drawTrail()
    const sparking = this.drawSparks(dt)
    if (spread < 0.5 && !inking && !sparking) { c.clearRect(0, 0, this.w, this.h); this.raf = 0; return }
    this.raf = raf(this.tick)
  }

  /** the width `k` of the way from the tail (0) to the head (1) */
  private width(k: number) {
    return (this.cfg.width / 2) * Math.sin(Math.pow(Math.max(0, Math.min(1, k)), this.cfg.taper) * Math.PI * 0.5)
  }

  private ribbon(pts: P[], w: number[]) {
    const n = pts.length
    if (n < 2) return
    const c = this.ctx, L: [number, number][] = [], R: [number, number][] = []
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]
      let nx = -(b.y - a.y), ny = b.x - a.x
      const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len
      L.push([pts[i].x + nx * w[i], pts[i].y + ny * w[i]]); R.push([pts[i].x - nx * w[i], pts[i].y - ny * w[i]])
    }
    const side = (S: [number, number][], first: boolean) => {
      if (first) c.moveTo(S[0][0], S[0][1]); else c.lineTo(S[0][0], S[0][1])
      for (let i = 1; i < S.length - 1; i++) c.quadraticCurveTo(S[i][0], S[i][1], (S[i][0] + S[i + 1][0]) / 2, (S[i][1] + S[i + 1][1]) / 2)
      c.lineTo(S[S.length - 1][0], S[S.length - 1][1])
    }
    c.beginPath()
    side(L, true)
    side(R.reverse(), false)
    c.closePath()
    c.fill()
  }

  private fill() {
    this.ctx.globalAlpha = this.cfg.opacity
    this.ctx.fillStyle = this.cfg.colour
  }

  /** the specks: drifting down a little, fading — squares, cheap; false once none are left */
  private drawSparks(dt: number) {
    if (!this.sparks.length) return false
    const c = this.ctx
    c.fillStyle = this.cfg.colour
    this.sparks = this.sparks.filter((p) => (p.age += dt) < p.life)
    for (const p of this.sparks) {
      p.x += p.vx * dt; p.y += p.vy * dt
      const k = 1 - p.age / p.life
      c.globalAlpha = k * k * this.cfg.opacity
      const s = p.s * (0.4 + 0.6 * k)
      c.fillRect(p.x - s / 2, p.y - s / 2, s, s)
    }
    c.globalAlpha = 1
    return this.sparks.length > 0
  }

  private drawTrail() {
    const P = this.pts, n = P.length
    const pts: P[] = [this.target, ...P], w = pts.map((_, i) => this.width(1 - i / n))
    this.fill()
    this.ribbon(pts, w)
  }

  /** the path on the glass, tapering by age to nothing — false once gone */
  private drawInk(now: number) {
    const T = this.cfg, life = T.inkHold + T.inkFade
    while (this.ink.length && (this.ink[0] === null || now - this.ink[0]!.t > life)) this.ink.shift()
    if (!this.ink.length || !T.ink) return this.ink.length > 0
    const c = this.ctx, g = this.circle
    c.save()
    if (g) { c.beginPath(); c.arc(g.x, g.y, g.r * 0.97, 0, Math.PI * 2); c.clip() }
    this.fill()
    let stroke: { x: number; y: number; t: number }[] = []
    const flush = () => {
      if (stroke.length > 1) {
        const pts = stroke.slice().reverse()
        this.ribbon(pts, pts.map((p) => this.width(1 - (now - p.t) / life)))
      }
      stroke = []
    }
    for (const p of this.ink) { if (p) stroke.push(p); else flush() }
    flush()
    c.restore()
    return true
  }
}
