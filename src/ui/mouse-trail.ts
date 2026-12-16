/**
 * A single stylised trail behind the pointer: a chain of points, each following the one before it
 * (the first follows the pointer), drawn as one smooth ribbon that tapers to nothing at its tail.
 * Over the globe the same ribbon is also left on the glass: the path the pointer took, the same shape and
 * the same taper, held a moment and then thinning away to nothing — so you see that drawing on it does something.
 * Input is read here; the drawing runs in a worker on an OffscreenCanvas (trail-painter.ts), or here when the browser can't.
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
  /** its colour: gold, as the clock's and the ribbons' */
  colour: '#e3b04b',
  /** a few gold specks left behind it as it moves: how many per 100 px moved (0 = none), how long each lasts (s), how big (px) */
  sparks: 3, sparkLife: 0.9, sparkSize: 2.2,
  /** how the width runs to the tail: 1 = evenly, higher = thin sooner, lower = thick longer */
  taper: 1,
  /** drawing on the globe: the trail left on the glass where the pointer passes */
  ink: false, // (no line drawn on the glass: the scratches are left there instead)
  /** how long the line lasts on the glass (s): together, the time from fresh to gone, tapering as the trail does */
  inkHold: 1.6,
  inkFade: 0.8,
}

import { TrailPainter, type TrailMsg, type TrailCfg } from './trail-painter'

export class MouseTrail {
  private canvas = document.createElement('canvas')
  private send: (m: TrailMsg) => void
  private down = false
  private cfgKey = ''
  /** the stroke on the glass, as drawn (for the ∞ gesture) */
  private stroke: { x: number; y: number; t: number }[] = []
  private inkOpen = false
  /** is this point over the globe? (set by the experience) */
  overGlobe: (x: number, y: number) => boolean = () => false
  /** the glass on screen, to keep the line on it (set by the experience) */
  globeCircle: () => { x: number; y: number; r: number } | null = () => null
  /** the stroke on the glass so far, after each new point of it */
  onStroke: ((stroke: readonly { x: number; y: number; t: number }[]) => void) | null = null
  /** the pointer moving over the glass: how fast (glass radii a second) and where across the screen (−1 … 1) — for the squeak */
  onSmear: ((speed: number, pan: number) => void) | null = null
  private smearAt: { x: number; y: number; t: number } | null = null

  constructor() {
    const c = this.canvas
    c.setAttribute('aria-hidden', 'true')
    Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '50' }) // (no blend: gold over light and dark alike — 'difference' turned it blue over the pale backdrop)
    document.body.appendChild(c)
    const cfg = this.cfg()
    if ('transferControlToOffscreen' in c) {
      const off = c.transferControlToOffscreen()
      const w = new Worker(new URL('./trail-worker.ts', import.meta.url), { type: 'module' })
      w.postMessage({ k: 'init', canvas: off, w: innerWidth, h: innerHeight, cfg } satisfies TrailMsg, [off])
      this.send = (m) => w.postMessage(m)
    } else {
      const p = new TrailPainter(c, cfg, innerWidth, innerHeight)
      this.send = (m) => p.handle(m)
    }
    addEventListener('resize', () => this.send({ k: 'size', w: innerWidth, h: innerHeight }))
    // only while the pointer moves free: pressing (anywhere) hides the trail, and it comes back from where the press ends
    const opt = { passive: true, capture: true }
    addEventListener('pointermove', (e) => {
      this.syncCfg()
      const all = e.getCoalescedEvents?.() ?? []
      const pts = all.length > 1 ? all : [e]
      for (const c of pts) { this.gesture(c.clientX, c.clientY); this.inkAt(c.clientX, c.clientY, this.down || e.buttons > 0) }
      if (this.down || e.buttons || !MOUSE_TRAIL.on) return
      for (const c of pts) this.send({ k: 'move', x: c.clientX, y: c.clientY })
    }, opt)
    addEventListener('pointerdown', (e) => { this.down = true; this.inkOpen = false; this.send({ k: 'hide', x: e.clientX, y: e.clientY }) }, opt)
    const up = (e: PointerEvent) => { this.down = false; this.send({ k: 'up', x: e.clientX, y: e.clientY }) }
    addEventListener('pointerup', up, opt)
    addEventListener('pointercancel', up, opt)
  }

  private cfg(): TrailCfg { return { ...MOUSE_TRAIL } }
  /** the settings to the painter, only when a slider changed them */
  private syncCfg() {
    const T = MOUSE_TRAIL, key = `${T.on}${T.points}${T.width}${T.follow}${T.spring}${T.opacity}${T.colour}${T.sparks}${T.sparkLife}${T.sparkSize}${T.taper}${T.ink}${T.inkHold}${T.inkFade}`
    if (key !== this.cfgKey) { this.cfgKey = key; this.send({ k: 'cfg', cfg: this.cfg() }) }
  }

  private onGlass(x: number, y: number) {
    const g = this.globeCircle()
    return g ? Math.hypot(x - g.x, y - g.y) < g.r * 0.98 : this.overGlobe(x, y)
  }

  /** the stroke for the ∞: kept while the pointer is on the globe or near it */
  private gesture(x: number, y: number) {
    const g = this.globeCircle()
    const near = g ? Math.hypot(x - g.x, y - g.y) < g.r * 1.3 : this.overGlobe(x, y)
    if (!near) { this.stroke.length = 0; return }
    const p = { x, y, t: performance.now() / 1000 }
    this.stroke.push(p)
    while (this.stroke.length && p.t - this.stroke[0].t > 6) this.stroke.shift()
    this.onStroke?.(this.stroke)
  }

  /** the line on the glass where the free pointer passes, and the squeak of it */
  private inkAt(x: number, y: number, pressed = false) {
    const now = performance.now() / 1000, on = this.onGlass(x, y)
    if (on && this.onSmear && !this.down) {
      const g = this.globeCircle(), p = this.smearAt
      if (p && g && now > p.t) this.onSmear(Math.hypot(x - p.x, y - p.y) / g.r / Math.max(0.008, now - p.t), (x / innerWidth) * 2 - 1)
      this.smearAt = { x, y, t: now }
    } else this.smearAt = null
    if (!MOUSE_TRAIL.ink) return
    if (on && !pressed) { this.send({ k: 'ink', x, y, c: this.globeCircle() }); this.inkOpen = true }
    else if (this.inkOpen) { this.send({ k: 'break' }); this.inkOpen = false }
  }
}
