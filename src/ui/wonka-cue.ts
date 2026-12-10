/**
 * The Willy Wonka trigger's first two rounds (played outside his scene): each right sequence of the three
 * chimes brings up a line of the film at the bottom of the screen — a subtitle that writes itself in, letter
 * by letter out of a blur, in a burst of glittering dust that swirls up round it and drifts away — and,
 * if its clip is there, the line itself spoken. The third round changes the scene, as before.
 *
 * The voice clips are not made here: put them in src/assets/audio/voice/ as `round-1.mp3` and `round-2.mp3`
 * (a file you have the right to use); with none there, the caption and the dust play alone.
 */
export const WONKA_CUE = { lines: ['Hurry, Violet!', 'This way, Grandpa!'], hold: 2.2, dust: 140, size: 1 }

const VOICES = import.meta.glob('../assets/audio/voice/round-*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const voiceUrl = (round: number) => VOICES[`../assets/audio/voice/round-${round}.mp3`]

type Mote = { x: number; y: number; vx: number; vy: number; life: number; age: number; r: number; spin: number; tw: number }

export class WonkaCue {
  private root: HTMLDivElement
  private line: HTMLDivElement
  private canvas: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private sprite: HTMLCanvasElement
  private motes: Mote[] = []
  private raf = 0
  private hideAt = 0

  constructor() {
    this.root = document.createElement('div')
    this.root.className = 'wonka-cue'
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'wonka-cue__dust'
    this.line = document.createElement('div')
    this.line.className = 'wonka-cue__line'
    this.root.append(this.canvas, this.line)
    document.body.append(this.root)
    this.g = this.canvas.getContext('2d')!
    // one soft dot of light, drawn once and stamped for every mote (no gradient made per mote per frame)
    this.sprite = document.createElement('canvas')
    this.sprite.width = this.sprite.height = 32
    const sg = this.sprite.getContext('2d')!, grd = sg.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(235,235,235,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    sg.fillStyle = grd; sg.fillRect(0, 0, 32, 32)
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
  }

  /** a line: written in letter by letter, with its burst of dust; gone again after `hold` seconds */
  show(text: string) {
    const L = this.line
    L.textContent = ''
    ;[...text].forEach((ch, i) => {
      const s = document.createElement('span')
      s.className = 'wonka-cue__ch'
      s.textContent = ch === ' ' ? ' ' : ch
      s.style.animationDelay = `${0.12 + i * 0.045}s`
      L.append(s)
    })
    L.style.setProperty('--size', String(WONKA_CUE.size))
    this.root.classList.remove('is-out')
    this.root.classList.add('is-on')
    clearTimeout(this.hideAt)
    this.hideAt = window.setTimeout(() => this.root.classList.add('is-out'), (WONKA_CUE.hold + text.length * 0.045) * 1000)
    this.burst()
  }

  /** the dust: a ring of motes thrown out from the caption, swirling up and twinkling as they fade */
  private burst() {
    const dpr = Math.min(devicePixelRatio, 1.5)
    const W = innerWidth, H = innerHeight
    this.canvas.width = W * dpr
    this.canvas.height = H * dpr
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cx = W / 2, cy = H * 0.86, wide = Math.min(W * 0.5, 504) * WONKA_CUE.size
    for (let i = 0; i < WONKA_CUE.dust; i++) {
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

  dispose() { cancelAnimationFrame(this.raf); clearTimeout(this.hideAt); this.root.remove() }
}

// (only opacity and transform are animated, on their own layers: nothing is laid out or blurred frame by frame)
const CSS = `
.wonka-cue { position: fixed; inset: 0; pointer-events: none; z-index: 40; }
.wonka-cue__dust { position: absolute; inset: 0; width: 100%; height: 100%; }
.wonka-cue__line {
  position: absolute; left: 0; right: 0; bottom: 14vh; text-align: center;
  font: italic 500 calc(clamp(16.8px, 2.16vw, 28.8px) * var(--size, 1)) / 1.1 Georgia, 'Times New Roman', serif;
  letter-spacing: 0.02em; color: #f4f4f4; white-space: nowrap;
  text-shadow: 0 0 2px #000, 0 2px 10px rgba(0,0,0,.8), 0 0 22px rgba(255,255,255,.3);
  opacity: 0; transition: opacity .8s ease, transform .8s ease; will-change: opacity, transform;
}
.wonka-cue.is-on .wonka-cue__line { opacity: 1; }
.wonka-cue__ch { display: inline-block; opacity: 0; transform: translate3d(0, 0.4em, 0); will-change: opacity, transform; backface-visibility: hidden; }
.wonka-cue.is-on .wonka-cue__ch { animation: wonka-cue-in 0.6s cubic-bezier(.22,.8,.3,1) forwards; }
.wonka-cue.is-out .wonka-cue__line { opacity: 0; transform: translate3d(0, -0.3em, 0); }
@keyframes wonka-cue-in {
  from { opacity: 0; transform: translate3d(0, 0.4em, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
`
