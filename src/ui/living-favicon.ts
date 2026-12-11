/** the browser tab's icon, alive: how many times a second it is redrawn, and how fast the reel in the glass turns
 *  (turns a second) */
export const LIVING_FAVICON = { fps: 12, spin: 0.18 }

/**
 * The favicon is the Snowreel mark (proposal C) — a snow globe with a film reel in the glass, seated on a black base —
 * with the reel turning. A 64 px canvas redrawn `fps` times a second and handed to the tab
 * as its icon.
 */
export class LivingFavicon {
  private c = document.createElement('canvas')
  private g = this.c.getContext('2d')!
  private link: HTMLLinkElement
  private last = 0
  private turn = 0
  private timer = 0
  /** the base, as in the mark (its top follows the glass) */
  private base = new Path2D('M54 150 A74 74 0 0 0 146 150 L156 200 L44 200 Z')

  constructor() {
    this.c.width = this.c.height = 64 // (drawn at twice the tab's size: the browser shrinks it, crisply)
    this.link = (document.querySelector('link[rel="icon"]') as HTMLLinkElement) ?? Object.assign(document.createElement('link'), { rel: 'icon' })
    this.link.type = 'image/png'
    if (!this.link.parentNode) document.head.appendChild(this.link)
  }

  start() {
    const step = () => {
      const now = performance.now() / 1000
      this.update(Math.min(0.5, now - (this.last || now)))
      this.last = now
      this.timer = window.setTimeout(step, 1000 / Math.max(1, LIVING_FAVICON.fps))
    }
    step()
    return this
  }

  stop() { clearTimeout(this.timer) }

  private update(dt: number) {
    const g = this.g, INK = '#0e0e0e', GLASS = '#f2f2f2'
    this.turn += dt * Math.PI * 2 * LIVING_FAVICON.spin
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, 64, 64)
    // (the mark's own drawing space, 200 × 210, fitted to the icon)
    const s = 64 / 206
    g.setTransform(s, 0, 0, s, (64 - 200 * s) / 2, -2 * s)
    // the glass
    g.fillStyle = GLASS; g.strokeStyle = INK; g.lineWidth = 7
    g.beginPath(); g.arc(100, 92, 74, 0, Math.PI * 2); g.fill(); g.stroke()
    // a film reel in the glass, turning: a black disc with six round windows and a hub
    g.fillStyle = INK
    g.beginPath(); g.arc(100, 92, 50, 0, Math.PI * 2); g.fill()
    g.fillStyle = GLASS
    for (let k = 0; k < 6; k++) { const a = this.turn + (k * Math.PI) / 3; g.beginPath(); g.arc(100 + 28 * Math.cos(a), 92 + 28 * Math.sin(a), 12, 0, Math.PI * 2); g.fill() }
    g.beginPath(); g.arc(100, 92, 7, 0, Math.PI * 2); g.fill()
    // the base: plain black
    g.fillStyle = '#000000'
    g.fill(this.base)
    this.link.href = this.c.toDataURL('image/png')
  }
}
