/** gold dust drifting slowly through the black behind a film's title (the reveal), fading as the ink opens onto the
 *  scene: how many motes, their size (px), how fast they drift (px a second), how much they show (0 … 1) */
export const TITLE_DUST = { on: true, count: 46, size: 1.8, drift: 14, opacity: 0.55, colour: '#e3b04b' }

/**
 * A 2-D layer over the picture: soft gold motes floating up and sideways, each twinkling on its own beat. Drawn only
 * while it shows (`k` > 0); cheap — one pre-drawn dot stamped per mote.
 */
export class TitleDust {
  private canvas = document.createElement('canvas')
  private g = this.canvas.getContext('2d')!
  private dot = document.createElement('canvas')
  private motes: { x: number; y: number; vx: number; vy: number; ph: number; r: number }[] = []
  private k = 0
  private colour = ''

  constructor() {
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '46' })
    this.canvas.setAttribute('aria-hidden', 'true')
    document.body.appendChild(this.canvas)
    this.dot.width = this.dot.height = 32
  }

  /** (the dot, in the dust's colour: drawn again only when that changes) */
  private paintDot() {
    if (this.colour === TITLE_DUST.colour) return
    this.colour = TITLE_DUST.colour
    const n = parseInt(this.colour.replace('#', ''), 16) || 0xe3b04b, rgb = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`
    const g = this.dot.getContext('2d')!, grd = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, `rgba(${rgb},1)`); grd.addColorStop(0.35, `rgba(${rgb},.45)`); grd.addColorStop(1, `rgba(${rgb},0)`)
    g.clearRect(0, 0, 32, 32); g.fillStyle = grd; g.fillRect(0, 0, 32, 32)
  }

  private seed() {
    const W = innerWidth, H = innerHeight, D = TITLE_DUST
    this.motes = Array.from({ length: Math.max(0, Math.round(D.count)) }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * D.drift * 0.8, vy: -(0.3 + Math.random() * 0.7) * D.drift,
      ph: Math.random() * Math.PI * 2, r: D.size * (0.5 + Math.random()),
    }))
  }

  /** each frame: `k` how much it shows now (0 = gone) */
  update(dt: number, k: number) {
    const D = TITLE_DUST
    k = D.on ? Math.max(0, Math.min(1, k)) : 0
    if (k <= 0.001) { if (this.k > 0) { this.k = 0; this.g.clearRect(0, 0, this.canvas.width, this.canvas.height) } return }
    const W = innerWidth, H = innerHeight
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H }
    if (this.k <= 0.001 || this.motes.length !== Math.round(D.count)) this.seed() // (each title: a fresh scatter)
    this.k = k
    this.paintDot()
    const g = this.g, t = performance.now() / 1000
    g.clearRect(0, 0, W, H)
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(t * 0.6 + m.ph) * D.drift * 0.25) * dt; m.y += m.vy * dt
      if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W }
      if (m.x < -10) m.x = W + 10; else if (m.x > W + 10) m.x = -10
      g.globalAlpha = k * D.opacity * (0.35 + 0.65 * Math.sin(t * 1.7 + m.ph) ** 2)
      const s = m.r * 4
      g.drawImage(this.dot, m.x - s / 2, m.y - s / 2, s, s)
    }
    g.globalAlpha = 1
  }
}
