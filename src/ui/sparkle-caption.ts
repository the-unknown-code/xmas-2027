/**
 * A caption with a burst of glittering dust (the Willy Wonka lines, and every hint): see SparkleCaption.
 */
type Mote = { x: number; y: number; vx: number; vy: number; life: number; age: number; r: number; spin: number; tw: number }

/** how a caption looks and lasts: seconds it stays (plus a little per letter), how many motes of dust, its size (×) */
/** where every caption sits: how far up from the bottom (% of the screen height), and left/right of the middle (% of the width) */
export const CAPTION_PLACE = { bottom: 14, across: 0 }

/**
 * how a caption looks and lasts: seconds it stays (plus a little per letter), how many motes of dust, its size (×);
 * `speed` = how quickly it writes in (×); and its brush line: `curve` = how much it waves (0 = no line), `lineTime` = seconds
 * the line takes to sweep across, `lineLead` = seconds the line is ahead before the letters follow, `lineWidth` = its
 * thickness at the middle (px; it tapers to a point at both ends); `ripple`/`rippleSize` = how fast and how big the wave
 * that keeps running along it while it shows
 */
export type CaptionLook = { hold: number; dust: number; size: number; speed?: number; curve?: number; lineTime?: number; lineLead?: number; lineWidth?: number; ripple?: number; rippleSize?: number }

/**
 * A line of text at the foot of the picture that writes itself in, letter by letter out of a blur, in a burst of
 * glittering dust that swirls up round it and drifts away — and fades out after a while. Used for the Willy Wonka
 * lines and for every hint. `look` is read at each showing (so sliders change it live); `onShow` plays its sound.
 */
export class SparkleCaption {
  protected root: HTMLDivElement
  private line: HTMLDivElement
  private canvas: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private sprite: HTMLCanvasElement
  private motes: Mote[] = []
  private raf = 0
  private hideAt = 0
  private svg: SVGSVGElement
  private path: SVGPathElement
  private lineRaf = 0
  private samples: { x: number; y: number }[] = []

  constructor(private look: CaptionLook, private onShow?: () => void) {
    this.root = document.createElement('div')
    this.root.className = 'wonka-cue'
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'wonka-cue__dust'
    this.line = document.createElement('div')
    this.line.className = 'wonka-cue__line'
    // the flourish: one fine line that sweeps through the words as they write themselves in
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    this.svg.setAttribute('class', 'wonka-cue__curve')
    this.path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    this.svg.append(this.path)
    this.root.append(this.canvas, this.svg, this.line)
    document.body.append(this.root)
    this.g = this.canvas.getContext('2d')!
    // one soft dot of light, drawn once and stamped for every mote (no gradient made per mote per frame)
    this.sprite = document.createElement('canvas')
    this.sprite.width = this.sprite.height = 32
    const sg = this.sprite.getContext('2d')!, grd = sg.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(235,235,235,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    sg.fillStyle = grd; sg.fillRect(0, 0, 32, 32)
    if (!document.getElementById('wonka-cue-css')) { const style = document.createElement('style'); style.id = 'wonka-cue-css'; style.textContent = CSS; document.head.append(style) }
  }

  /** a line: written in letter by letter, with its burst of dust; gone again after `hold` seconds */
  /** the caption on screen now (of every kind: hints, Willy Wonka's lines…): a new one takes its place, never on top of it */
  private static live: SparkleCaption | null = null
  /** while a film comes or goes (its transition, its title) no caption shows: the one up is taken away, new ones wait */
  private static blocked = false
  static block(on: boolean) {
    if (on && !SparkleCaption.blocked) SparkleCaption.live?.hide()
    SparkleCaption.blocked = on
  }
  static get isBlocked() { return SparkleCaption.blocked }
  /** when the last caption began to go (ms), so nothing else comes up at the foot while it is still fading */
  private static outAt = -1e9
  /** a caption is up, or still fading away (nothing else at the foot meanwhile: the gold riddles wait) */
  static get showing() { return !!SparkleCaption.live || performance.now() - SparkleCaption.outAt < 900 }
  /** `rounds`: [done, of] — a row of small boxes over it, so many filled (Willy Wonka's rounds, as the lesson's strip) */
  show(text: string, rounds: [number, number] | null = null) {
    if (SparkleCaption.blocked) return
    if (SparkleCaption.live && SparkleCaption.live !== this) SparkleCaption.live.hide()
    SparkleCaption.live = this
    const L = this.line
    const lead = (this.look.curve ?? 0) > 0 ? (this.look.lineLead ?? 0) : 0
    L.textContent = ''
    if (rounds) { const a = document.createElement('span'); a.className = 'wonka-cue__above'; for (let i = 0; i < rounds[1]; i++) { const d = document.createElement('i'); if (i < rounds[0]) d.className = 'is-done'; a.append(d) } L.append(a) }
    ;[...text].forEach((ch, i) => {
      const s = document.createElement('span')
      s.className = 'wonka-cue__ch'
      s.textContent = ch === ' ' ? ' ' : ch
      const sp = this.look.speed ?? 1
      s.style.animationDelay = `${lead + (0.12 + i * 0.045) / sp}s` // (the line first; the letters follow it)
      s.style.animationDuration = `${0.6 / sp}s`
      L.append(s)
    })
    L.style.setProperty('--size', String(this.look.size))
    { // (where it sits is settled now, once: kept above the gold words and the hint button at the foot, and not moved
      //  while it is up — nothing at the foot may push it about)
      const cs = getComputedStyle(document.documentElement), px = (v: string) => parseFloat(cs.getPropertyValue(v)) || 0
      L.style.bottom = `${Math.ceil(Math.max(innerHeight * CAPTION_PLACE.bottom / 100, px('--cap-min'), (px('--ic-bottom') || 14) + px('--hint-h')))}px`
    } // (kept above the gold key at the foot while it is up: clock-legend.ts)
    L.style.left = `${CAPTION_PLACE.across}vw`; L.style.right = `${-CAPTION_PLACE.across}vw`
    this.root.classList.remove('is-out')
    this.root.classList.add('is-on')
    clearTimeout(this.hideAt)
    this.hideAt = window.setTimeout(() => { this.root.classList.add('is-out'); SparkleCaption.outAt = performance.now(); if (SparkleCaption.live === this) SparkleCaption.live = null }, (lead + this.look.hold + (text.length * 0.045) / (this.look.speed ?? 1)) * 1000)
    this.burst()
    this.flourish()
    this.onShow?.()
  }

  /**
   * A fine, flowing line drawn through the caption while it writes itself in: it enters from the left a little below
   * the words, rises through them in two long, easy waves and a small loop, and leaves to the right a little above —
   * its head drawing on just ahead of the letters, its tail thinning away behind.
   */
  private flourish() {
    const k = this.look.curve ?? 0
    cancelAnimationFrame(this.lineRaf)
    this.path.setAttribute('d', '')
    if (k <= 0) return
    const r = this.line.getBoundingClientRect(), root = this.root.getBoundingClientRect()
    const textW = Math.min(r.width, [...this.line.children].reduce((w, c) => w + (c as HTMLElement).offsetWidth, 0) || r.width)
    const x0 = (r.width - textW) / 2 - 40, w = textW + 80, h = r.height, y = r.top - root.top + h * 0.55
    this.svg.setAttribute('viewBox', `0 0 ${root.width} ${root.height}`)
    const X = (f: number) => (r.left - root.left) + x0 + w * f, A = h * 0.55 * k
    // the spine: two waves and a little loop near two-thirds of the way, as a pen would flourish
    const spine = `M ${X(0)} ${y + A * 0.5} C ${X(0.12)} ${y + A * 1.1}, ${X(0.22)} ${y - A * 0.9}, ${X(0.36)} ${y - A * 0.2} `
      + `S ${X(0.5)} ${y + A * 0.9}, ${X(0.6)} ${y + A * 0.1} `
      + `C ${X(0.66)} ${y - A * 0.6}, ${X(0.74)} ${y - A * 0.7}, ${X(0.71)} ${y - A * 0.15} `
      + `C ${X(0.69)} ${y + A * 0.25}, ${X(0.78)} ${y + A * 0.35}, ${X(0.86)} ${y - A * 0.1} `
      + `S ${X(0.95)} ${y - A * 0.75}, ${X(1)} ${y - A * 0.55}`
    this.path.setAttribute('d', spine)
    const len = this.path.getTotalLength(), N = 140
    this.samples = Array.from({ length: N + 1 }, (_, i) => { const p = this.path.getPointAtLength((len * i) / N); return { x: p.x, y: p.y } })
    this.path.setAttribute('d', '')
    // a brush stroke along it, as a pen draws one: it is drawn on from the left — its head always a fine point — then
    // held a breath, then lifted off from the left, its tail always a point too, until the last of it vanishes into the
    // point it ends on. Never cut off: both ends of what shows are always tapered.
    const T = Math.max(0.1, this.look.lineTime ?? 1), W = this.look.lineWidth ?? 3, t0 = performance.now()
    const S = this.samples
    const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 1000 / T)
      const on = ease(Math.min(1, t / 0.55)), off = ease(Math.max(0, (t - 0.45) / 0.55)) // (drawn on, and lifted off as it finishes: never still)
      const a = off, b = on
      if (b - a < 0.004) { this.path.setAttribute('d', ''); if (t < 1) this.lineRaf = requestAnimationFrame(tick); return }
      const left: string[] = [], right: string[] = []
      const span = b - a, steps = Math.max(6, Math.ceil(span * N))
      // (and the whole line keeps rippling as it goes: a wave runs along it, so no part of it ever stands still)
      const ph = (now - t0) / 1000 * (this.look.ripple ?? 7)
      const at = (f: number) => { const x = f * N, i = Math.min(N - 1, Math.floor(x)), k = x - i, p = S[i], q = S[i + 1]; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k + Math.sin(f * 11 - ph) * A * (this.look.rippleSize ?? 0.22) * Math.sin(Math.PI * f) } }
      // (thickest a little behind the head while it is drawn on, as a pen pressed down then easing up)
      const peak = t < 0.55 ? 0.62 : 0.5
      for (let j = 0; j <= steps; j++) {
        const u = j / steps, f = a + span * u
        const p = at(f), q = at(Math.min(1, f + 0.004)), o = at(Math.max(0, f - 0.004))
        let nx = -(q.y - o.y), ny = q.x - o.x
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l
        const shape = u < peak ? Math.sin((u / peak) * Math.PI * 0.5) : Math.cos(((u - peak) / (1 - peak)) * Math.PI * 0.5)
        const half = (W / 2) * Math.pow(Math.max(0, shape), 0.7) * Math.min(1, span * 6)
        left.push(`${(p.x + nx * half).toFixed(1)},${(p.y + ny * half).toFixed(1)}`)
        right.push(`${(p.x - nx * half).toFixed(1)},${(p.y - ny * half).toFixed(1)}`)
      }
      this.path.setAttribute('d', `M ${left.join(' L ')} L ${right.reverse().join(' L ')} Z`)
      if (t < 1) this.lineRaf = requestAnimationFrame(tick)
      else this.path.setAttribute('d', '')
    }
    this.lineRaf = requestAnimationFrame(tick)
  }

  /** the dust: a ring of motes thrown out from the caption, swirling up and twinkling as they fade */
  private burst() {
    const dpr = Math.min(devicePixelRatio, 1.5)
    const W = innerWidth, H = innerHeight
    this.canvas.width = W * dpr
    this.canvas.height = H * dpr
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0)
    // (from where the words really are: the caption can be moved, and is as wide as its text)
    const r = this.line.getBoundingClientRect()
    const textW = [...this.line.children].reduce((w, c) => w + (c as HTMLElement).offsetWidth, 0) || r.width
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.55, wide = Math.min(textW, W * 0.9)
    for (let i = 0; i < this.look.dust; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 220
      this.motes.push({
        x: cx + (Math.random() - 0.5) * wide, y: cy + (Math.random() - 0.5) * 29,
        vx: Math.cos(a) * sp * 0.7, vy: Math.sin(a) * sp * 0.45 - 60 - Math.random() * 80,
        life: 1.4 + Math.random() * 1.6, age: -Math.random() * 0.35, r: 0.25 + Math.random() * 0.8, spin: (Math.random() - 0.5) * 3, tw: Math.random() * 6,
      })
    }
    if (!this.raf) { let last = performance.now(); const step = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; this.draw(dt); this.raf = this.motes.length ? requestAnimationFrame(step) : 0 }; this.raf = requestAnimationFrame(step) }
  }

  private draw(dt: number) {
    const g = this.g
    g.clearRect(0, 0, innerWidth, innerHeight)
    g.globalCompositeOperation = 'lighter'
    this.motes = this.motes.filter((m) => {
      m.age += dt
      if (m.age < 0) return true
      const k = m.age / m.life
      if (k >= 1) return false
      // a swirl: drag, a lift, and a slow turn about its own path
      m.vx *= 1 - dt * 1.6; m.vy = m.vy * (1 - dt * 1.2) - dt * 30
      const sw = Math.sin(m.age * m.spin * 2 + m.tw) * 18
      m.x += (m.vx + sw) * dt; m.y += m.vy * dt
      const tw = 0.55 + 0.45 * Math.sin(m.age * 14 + m.tw)
      const a = (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88) * tw
      const r = m.r * (1 + (1 - k) * 0.6)
      const d = r * 5
      g.globalAlpha = a
      g.drawImage(this.sprite, m.x - d / 2, m.y - d / 2, d, d)
      g.globalAlpha = 1
      return true
    })
    g.globalCompositeOperation = 'source-over'
  }

  /** take it away now (its line too); the dust already thrown drifts off on its own */
  hide() {
    if (SparkleCaption.live === this) SparkleCaption.live = null
    clearTimeout(this.hideAt)
    cancelAnimationFrame(this.lineRaf)
    this.path.setAttribute('d', '')
    this.root.classList.add('is-out')
    SparkleCaption.outAt = performance.now()
  }

  dispose() { cancelAnimationFrame(this.raf); clearTimeout(this.hideAt); this.root.remove() }
}

// (only opacity and transform are animated, on their own layers: nothing is laid out or blurred frame by frame)
const CSS = `
.wonka-cue { position: fixed; inset: 0; pointer-events: none; z-index: 40; }
.wonka-cue__dust { position: absolute; inset: 0; width: 100%; height: 100%; }
.wonka-cue__curve { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.wonka-cue__curve path { fill: #f4f4f4; stroke: none; opacity: 0.92;
  filter: drop-shadow(0 0 3px rgba(255,255,255,.55)) drop-shadow(0 1px 6px rgba(0,0,0,.6)); }
.wonka-cue__line {
  position: absolute; left: 0; right: 0; bottom: 14vh; text-align: center;
  font: italic 500 calc(clamp(16.8px, 2.16vw, 28.8px) * var(--size, 1)) / 1.1 Georgia, 'Times New Roman', serif;
  letter-spacing: 0.02em; color: #f4f4f4; white-space: nowrap;
  text-shadow: 0 0 2px #000, 0 2px 10px rgba(0,0,0,.8), 0 0 22px rgba(255,255,255,.3);
  opacity: 0; transition: opacity .8s ease, transform .8s ease; will-change: opacity, transform;
}
.wonka-cue.is-on .wonka-cue__line { opacity: 1; }
.wonka-cue__above { display: flex; justify-content: center; gap: 5px; margin-bottom: .45em; } /* (the rounds, over the line: as the lesson's strip) */
.wonka-cue__above i { width: 16px; height: 11px; border: 1px solid rgba(232,232,232,.55); border-radius: 1px; } .wonka-cue__above i.is-done { background: #e8e8e8; }
/* (Willy Wonka's lines: gold, in the lesson's own letters — as every other line at the foot) */
.wonka-cue--gold .wonka-cue__line { font: italic 400 calc(var(--cl-size, 32px) * var(--size, 1)) / 1.2 Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif; letter-spacing: .01em; color: inherit; text-shadow: 0 1px 2px rgba(0,0,0,.85), 0 0 18px rgba(0,0,0,.75); }
.wonka-cue--gold .wonka-cue__curve path { fill: currentColor; filter: drop-shadow(0 1px 4px rgba(0,0,0,.7)); }
.wonka-cue--gold .wonka-cue__above i { border-color: currentColor; } .wonka-cue--gold .wonka-cue__above i.is-done { background: currentColor; }
.wonka-cue__ch { display: inline-block; opacity: 0; transform: translate3d(0, 0.4em, 0); will-change: opacity, transform; backface-visibility: hidden; }
.wonka-cue.is-on .wonka-cue__ch { animation: wonka-cue-in 0.6s cubic-bezier(.22,.8,.3,1) forwards; }
.wonka-cue.is-out .wonka-cue__line { opacity: 0; transform: translate3d(0, -0.3em, 0); }
@keyframes wonka-cue-in {
  from { opacity: 0; transform: translate3d(0, 0.4em, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
`
