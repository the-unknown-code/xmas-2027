/** Wherever a click is let go: a little burst of sparks — a bright flash at the point, then gold and white sparks flung
 *  out in every direction, slowing in the air, falling a little, twinkling and burning out, as from a sparkler.
 *  on · count (sparks a burst) · speed (px/s, the fastest) · life (s) · gravity (px/s²) · drag (how fast the air slows
 *  them) · size (px) · flash (how bright the flash at the point, 0 … 1) · glow (the soft light round each, 0 … 2).
 *  Drawn on one flat canvas over the page, only while a burst is in the air. */
export const CLICK_SPARKS = { on: true, count: 70, speed: 760, life: 1, gravity: 420, drag: 2.8, size: 2.6, flash: 1, glow: 1.2 }

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; hot: number; tw: number }
type Flash = { x: number; y: number; age: number }

export class ClickSparks {
  private cv = document.createElement('canvas')
  private g = this.cv.getContext('2d')!
  private sparks: Spark[] = []
  private flashes: Flash[] = []
  private last = 0
  private running = false
  private dot = document.createElement('canvas')

  constructor() {
    this.cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:59;pointer-events:none'
    document.body.append(this.cv)
    // (a soft round light, drawn once: each spark is this, small and tinted)
    const d = this.dot; d.width = d.height = 32
    const c = d.getContext('2d')!, rg = c.createRadialGradient(16, 16, 0, 16, 16, 16)
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,240,205,.85)'); rg.addColorStop(1, 'rgba(255,200,110,0)')
    c.fillStyle = rg; c.fillRect(0, 0, 32, 32)
    // (caught on the way in, before anything else on the page — the globe, the clock, the safe's dial — can stop the event going further)
    addEventListener('pointerup', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') this.burst(e.clientX, e.clientY) }, { passive: true, capture: true })
  }

  burst(x: number, y: number) {
    const P = CLICK_SPARKS
    if (!P.on) return
    const n = Math.round(P.count)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = P.speed * (0.25 + 0.75 * Math.pow(Math.random(), 0.6))
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - P.speed * 0.15, age: 0, life: P.life * (0.45 + Math.random() * 0.75), r: P.size * (0.6 + Math.random() * 0.9), hot: Math.random(), tw: Math.random() * 40 })
    }
    if (this.sparks.length > 600) this.sparks.splice(0, this.sparks.length - 600)
    if (P.flash > 0) this.flashes.push({ x, y, age: 0 })
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame) }
  }

  private frame = (now: number) => {
    try { this.draw(now) } catch (e) { this.sparks = []; this.flashes = []; console.warn('click sparks:', e) } // (whatever happens, the next click still bursts)
    if (this.sparks.length || this.flashes.length) requestAnimationFrame(this.frame)
    else { this.running = false; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.cv.width, this.cv.height) }
  }
  private draw(now: number) {
    const P = CLICK_SPARKS, dt = Math.min(0.05, (now - this.last) / 1000); this.last = now
    const dpr = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr)
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H }
    const g = this.g
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.globalCompositeOperation = 'lighter'
    // the flash at the point: a quick bloom, gone in a moment
    for (const f of this.flashes) {
      f.age += dt
      const k = f.age / 0.22
      if (k >= 1) continue
      const r = 10 + 46 * Math.sqrt(k), a = ((1 - k) * (1 - k) * P.flash).toFixed(3), a2 = ((1 - k) * (1 - k) * P.flash * 0.5).toFixed(3) // (fixed decimals: a tiny number written as 1e-7 is no colour, and stopped the sparks for good)
      const rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r)
      rg.addColorStop(0, `rgba(255,250,235,${a})`); rg.addColorStop(0.35, `rgba(255,220,150,${a2})`); rg.addColorStop(1, 'rgba(255,190,90,0)')
      g.fillStyle = rg; g.beginPath(); g.arc(f.x, f.y, r, 0, Math.PI * 2); g.fill()
    }
    this.flashes = this.flashes.filter((f) => f.age < 0.22)
    // the sparks: flung out, slowed by the air, falling; white hot at first, cooling to gold; twinkling as they burn out
    const drag = Math.exp(-P.drag * dt)
    for (const s of this.sparks) {
      s.age += dt
      s.vx *= drag; s.vy = s.vy * drag + P.gravity * dt
      const px = s.x, py = s.y
      s.x += s.vx * dt; s.y += s.vy * dt
      const u = s.age / s.life
      if (u >= 1) continue
      const tw = 0.65 + 0.35 * Math.sin(s.tw + s.age * 38)
      const a = Math.pow(1 - u, 1.4) * tw
      const heat = Math.max(0, 1 - u * 1.6 + s.hot * 0.3)
      // its streak (where it was a moment ago to where it is): a thin hot line, long while it is fast
      g.strokeStyle = `rgba(255,${Math.round(205 + 50 * heat)},${Math.round(120 + 120 * heat)},${(a * 0.9).toFixed(3)})`
      g.lineWidth = s.r * (1 - u * 0.6); g.lineCap = 'round'
      g.beginPath(); g.moveTo(px - (s.x - px) * 1.5, py - (s.y - py) * 1.5); g.lineTo(s.x, s.y); g.stroke()
      if (P.glow > 0) { const R = s.r * 5 * P.glow * (1 - u * 0.5); g.globalAlpha = a * 0.6; g.drawImage(this.dot, s.x - R, s.y - R, R * 2, R * 2); g.globalAlpha = 1 }
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life)
    g.globalCompositeOperation = 'source-over'
  }
}
