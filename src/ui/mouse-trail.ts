/**
 * A single stylised trail behind the pointer: a chain of points, each following the one before it
 * (the first follows the pointer), drawn as one smooth ribbon that tapers to nothing at its tail.
 * Over the globe the same ribbon is also left on the glass: the path the pointer took, the same shape and
 * the same taper, held a moment and then thinning away to nothing — so you see that drawing on it does something.
 * A light 2D canvas over the page; it stops drawing once the trail has caught up and the line has gone.
 */
export const MOUSE_TRAIL = {
  on: true,
  /** points in the chain: a longer tail */
  points: 24,
  /** thickness at the head, in CSS pixels */
  width: 6,
  /** how quickly each point catches up with the one ahead (0…1 a frame at 60 fps) */
  follow: 0.42,
  /** springiness: 0 = it just follows, higher = it overshoots and whips */
  spring: 0,
  opacity: 0.85,
  /** grey of the trail (0 black … 1 white) */
  tone: 1,
  /** how the width runs to the tail: 1 = evenly, higher = thin sooner, lower = thick longer */
  taper: 1,
  /** drawing on the globe: the trail left on the glass where the pointer passes */
  ink: true,
  /** how long the line lasts on the glass (s): together, the time from fresh to gone, tapering as the trail does */
  inkHold: 1.6,
  inkFade: 0.8,
}

type P = { x: number; y: number }

export class MouseTrail {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  private pts: { x: number; y: number; vx: number; vy: number }[] = []
  private target = { x: 0, y: 0 }
  private seen = false
  private raf = 0
  private last = 0
  private dpr = 1
  private down = false
  /** the stroke on the glass, as drawn (for the ∞ gesture) */
  private stroke: { x: number; y: number; t: number }[] = []
  /** the path left on the globe: points with the time each was laid; a break between strokes is null */
  private ink: ({ x: number; y: number; t: number } | null)[] = []
  /** is this point over the globe? (set by the experience) */
  overGlobe: (x: number, y: number) => boolean = () => false
  /** the glass on screen, to keep the line on it (set by the experience) */
  globeCircle: () => { x: number; y: number; r: number } | null = () => null
  /** the stroke on the glass so far, after each new point of it */
  onStroke: ((stroke: readonly { x: number; y: number; t: number }[]) => void) | null = null

  constructor() {
    const c = this.canvas
    c.setAttribute('aria-hidden', 'true')
    Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '50', mixBlendMode: 'difference' })
    document.body.appendChild(c)
    this.resize()
    addEventListener('resize', () => this.resize())
    // only while the pointer moves free: pressing (anywhere) hides the trail, and it comes back from where the press ends
    const opt = { passive: true, capture: true }
    addEventListener('pointermove', (e) => {
      const all = e.getCoalescedEvents?.() ?? []
      const pts = all.length > 1 ? all : [e]
      // (the gesture hears every move — pressed or not, trail on or off: drawing is drawing)
      for (const c of pts) { this.gesture(c.clientX, c.clientY); this.inkAt(c.clientX, c.clientY, this.down || e.buttons > 0) } // (the line on the glass only when free: pressing leaves none)
      if (this.down || e.buttons) return
      for (const c of pts) this.move(c.clientX, c.clientY)
    }, opt)
    addEventListener('pointerdown', (e) => { this.down = true; this.hide(e.clientX, e.clientY) }, opt)
    const up = (e: PointerEvent) => { this.down = false; this.reset(e.clientX, e.clientY); this.target.x = e.clientX; this.target.y = e.clientY }
    addEventListener('pointerup', up, opt)
    addEventListener('pointercancel', up, opt)
  }

  private resize() {
    // (the same caps as the scene: 1 on a plain screen, 1.5 on Retina)
    this.dpr = 0.5 // (drawn at half the window's size and scaled up: a soft trail needs no more, and it costs a quarter)
    this.canvas.width = Math.round(innerWidth * this.dpr)
    this.canvas.height = Math.round(innerHeight * this.dpr)
  }

  private onGlass(x: number, y: number) {
    const g = this.globeCircle()
    return g ? Math.hypot(x - g.x, y - g.y) < g.r * 0.98 : this.overGlobe(x, y)
  }

  /** the stroke for the ∞: kept while the pointer is on the globe or near it (a big ∞ runs a little off the glass) */
  private gesture(x: number, y: number) {
    const g = this.globeCircle()
    const near = g ? Math.hypot(x - g.x, y - g.y) < g.r * 1.3 : this.overGlobe(x, y)
    if (!near) { this.stroke.length = 0; return }
    const p = { x, y, t: performance.now() / 1000 }
    this.stroke.push(p)
    while (this.stroke.length && p.t - this.stroke[0].t > 6) this.stroke.shift()
    this.onStroke?.(this.stroke)
  }

  /** the line left on the glass where the pointer passes */
  /** the pointer moving over the glass: how fast (glass radii a second) and where across the screen (−1 … 1) — for the squeak of a finger on it */
  onSmear: ((speed: number, pan: number) => void) | null = null
  private smearAt: { x: number; y: number; t: number } | null = null
  private inkAt(x: number, y: number, pressed = false) {
    const now = performance.now() / 1000, on = this.onGlass(x, y)
    if (on && this.onSmear && !this.down) { // (the trail's squeak: the free pointer, not a hand holding the globe)
      const g = this.globeCircle(), p = this.smearAt
      if (p && g && now > p.t) this.onSmear(Math.hypot(x - p.x, y - p.y) / g.r / Math.max(0.008, now - p.t), (x / innerWidth) * 2 - 1)
      this.smearAt = { x, y, t: now }
    } else this.smearAt = null
    if (!MOUSE_TRAIL.ink) return
    if (on && !pressed) this.ink.push({ x, y, t: now })
    else if (this.ink[this.ink.length - 1]) this.ink.push(null) // (off the glass, or pressed: the stroke ends)
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) }
  }

  private move(x: number, y: number) {
    if (!MOUSE_TRAIL.on) return
    this.target.x = x; this.target.y = y
    if (!this.seen) { this.seen = true; this.reset(x, y) }
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) }
  }

  /** pressed: the trail and the line on the glass gone at once */
  private hide(x: number, y: number) {
    this.target.x = x; this.target.y = y
    this.reset(x, y)
    this.ink.length = 0 // (and the line already on the glass)
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0 }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  private reset(x: number, y: number) {
    this.pts = Array.from({ length: Math.max(2, Math.round(MOUSE_TRAIL.points)) }, () => ({ x, y, vx: 0, vy: 0 }))
  }

  private tick = (now: number) => {
    const T = MOUSE_TRAIL
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now
    const n = Math.max(2, Math.round(T.points))
    if (this.pts.length !== n) this.reset(this.target.x, this.target.y)
    // each point follows the one ahead of it (the first the pointer), framerate-independent
    const f = 1 - Math.pow(1 - T.follow, dt * 60), damp = Math.pow(T.spring * 0.9, dt * 60)
    let ahead: P = this.target, spread = 0
    for (const p of this.pts) {
      p.vx = p.vx * damp + (ahead.x - p.x) * f
      p.vy = p.vy * damp + (ahead.y - p.y) * f
      p.x += p.vx; p.y += p.vy
      spread += Math.abs(p.x - ahead.x) + Math.abs(p.y - ahead.y)
      ahead = p
    }
    const c = this.ctx, d = this.dpr
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, innerWidth, innerHeight)
    const inking = this.drawInk(now / 1000)
    if (T.on) this.drawTrail()
    // (stop once the tail has caught up and the line on the glass has gone: nothing left to draw)
    if (spread < 0.5 && !inking) { c.clearRect(0, 0, innerWidth, innerHeight); this.raf = 0; return }
    this.raf = requestAnimationFrame(this.tick)
  }

  /** the width at a point that is `k` of the way from the tail (0) to the head (1): round at the head, to a point at the tail */
  private width(k: number) {
    const T = MOUSE_TRAIL
    return (T.width / 2) * Math.sin(Math.pow(Math.max(0, Math.min(1, k)), T.taper) * Math.PI * 0.5)
  }

  /** one ribbon: points head first, each with its half-width; both edges along the normals, smoothed, filled */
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
    const T = MOUSE_TRAIL, g = Math.round(T.tone * 255)
    this.ctx.fillStyle = `rgba(${g},${g},${g},${T.opacity})`
  }

  private drawTrail() {
    const P = this.pts, n = P.length
    const pts: P[] = [this.target, ...P], w = pts.map((_, i) => this.width(1 - i / n))
    this.fill()
    this.ribbon(pts, w)
  }

  /** the path on the glass, drawn as the same ribbon: full width where fresh, tapering by age to nothing, as the trail does — false once gone */
  private drawInk(now: number) {
    const T = MOUSE_TRAIL, life = T.inkHold + T.inkFade
    while (this.ink.length && (this.ink[0] === null || now - this.ink[0]!.t > life)) this.ink.shift()
    if (!this.ink.length || !T.ink) return this.ink.length > 0
    const c = this.ctx, g = this.globeCircle()
    c.save()
    if (g) { c.beginPath(); c.arc(g.x, g.y, g.r * 0.97, 0, Math.PI * 2); c.clip() } // (only on the glass)
    this.fill()
    // each stroke, newest point first (as the trail runs: head to tail)
    let stroke: { x: number; y: number; t: number }[] = []
    const flush = () => {
      if (stroke.length > 1) {
        const pts = stroke.slice().reverse()
        const w = pts.map((p) => this.width(1 - (now - p.t) / life)) // (the trail's own taper, by age)
        this.ribbon(pts, w)
      }
      stroke = []
    }
    for (const p of this.ink) { if (p) stroke.push(p); else flush() }
    flush()
    c.restore()
    return true
  }
}
