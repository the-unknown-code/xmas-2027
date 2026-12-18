import * as THREE from 'three/webgpu'
import type { GlassMist } from '../render/glass-mist'
import { ABOUT_LINKS } from './about-links'

/**
 * The lesson's words, written on the glass: as it starts, the globe mists over as if breathed on, and each step is
 * written in the mist with a fingertip (a black breath, the letters drawn in white). The breath stays for the whole
 * lesson: a step done, its words fade back into the mist, last letter first, and the next step is written in their
 * place. The lesson over, the breath dries away.
 * (Drawn by the glass's own mist, glass-mist.ts, as the films' titles are; this only paints the words and keeps time.)
 * on · mistIn: the breath spreads over (s) · write: the words written over (s) · wipe: a step done, its words fade back
 * into the mist over (s) · out: the breath dries away at the end over (s) · wide: the words' half-width on the ball
 * (rad) · up: their middle above the ball's (rad) · room: how dark the room goes meanwhile (× the lesson's own dark) ·
 * smoke: the black smoke in the glass behind the words · centre: how much thicker its middle · tint: the breath's colour
 * (black) · through: how much of the scene shows through it · inkCol: the letters' colour (white) · mist: how milky · patchy · size: the breath's size
 */
export const GLASS_LESSON = { on: true, mistIn: 1.8, write: 1.3, wipe: 0.6, out: 1.2, wide: 0.62, up: 0.12, mist: 1, patchy: 0.1, centre: 0.2, size: 1.35, tint: '#060606', through: 0.08, inkCol: '#f4efe6', room: 0.35, smoke: 0 }

const CW = 1024, CH = 384
const FONT = (px: number) => `italic 500 ${px}px Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif`

export class GlassLesson {
  private cv = document.createElement('canvas')
  private tex = new THREE.CanvasTexture(this.cv)
  private breathT = -1
  private writeT = -1
  private writeFrom = 0
  private eraseT = -1
  private outT = -1
  private written = 0
  private active = false
  constructor() { this.cv.width = CW; this.cv.height = CH; this.tex.colorSpace = THREE.NoColorSpace }
  get on() { return this.active }

  /** a step's words (| = a new line): written in the breath (the glass breathed on first, if it is not yet) */
  show(text: string, scale = 1, icons: Icon[] = []) {
    this.scale = scale; this.icons = icons; this.text = text
    this.paint(text)
    const late = icons.filter((i) => !i.img.complete)
    if (late.length) void Promise.all(late.map((i) => i.img.decode().catch(() => {}))).then(() => { if (this.text === text && this.icons === icons) this.paint(text) })
    if (!this.active || this.outT >= 0) { this.breathT = 0; this.outT = -1; this.active = true; this.writeFrom = GLASS_LESSON.mistIn * 0.6 } else this.writeFrom = 0
    this.writeT = 0; this.eraseT = -1; this.outAfterWipe = false
  }
  /** the step done: its words fade back into the mist */
  wipe() { if (this.active && this.eraseT < 0) this.eraseT = 0 }
  /** the clock opened over the lesson: the breath dries off quickly, out of the clock's way (the glass left to it), and
   *  comes back when it closes */
  away(on: boolean) { this.awayOn = on; if (on) this.wipe() } // (its words wiped meanwhile: the next step's come with the breath)
  private awayOn = false
  /** clickable icons under the words (the about sign's links), and where they were painted (u, v, radius in u) */
  private icons: Icon[] = []
  private spots: { u: number; v: number; ru: number; href: string }[] = []
  private text = ''
  private p0 = new THREE.Vector3()
  private p1 = new THREE.Vector3()
  /** the link under the screen point (x, y: client px), once the icons are written; null if none */
  linkAt(x: number, y: number, m: GlassMist, camera: THREE.Camera, radius: number, el: HTMLElement) {
    if (!this.active || !this.spots.length || this.outT >= 0 || this.eraseT >= 0 || this.written < 0.95) return null
    const b = el.getBoundingClientRect(), sx = (n: THREE.Vector3) => b.left + (n.x + 1) / 2 * b.width, sy = (n: THREE.Vector3) => b.top + (1 - n.y) / 2 * b.height
    for (const s of this.spots) {
      const c = m.screenOf(s.u, s.v, camera, radius, this.p0), e = m.screenOf(s.u + s.ru, s.v, camera, radius, this.p1)
      if (!c || !e) return null
      const r = Math.hypot(sx(e) - sx(c), sy(e) - sy(c))
      if (Math.hypot(x - sx(c), y - sy(c)) < r * 1.15) return s.href
    }
    return null
  }
  /** this text's size (× GLASS_LESSON's) */
  scale = 1
  private awayK = 0
  private released = false
  /** the lesson over: the breath dries away — `wipeFirst`: its words fade back into the mist first (the about sign), not
   *  left standing on the glass to vanish all at once as it dries */
  out(wipeFirst = false) {
    if (!this.active || this.outT >= 0) return
    if (wipeFirst && this.written > 0.01) { this.wipe(); this.outAfterWipe = true } else this.outT = 0
  }
  private outAfterWipe = false

  /** each frame: the glass's mist set to where the words are */
  update(dt: number, m: GlassMist) {
    if (!this.active) return
    const G = GLASS_LESSON, ease = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u) }
    this.breathT += dt; this.writeT += dt
    const form = ease(this.breathT / Math.max(0.05, G.mistIn))
    let write = Math.min(1, Math.max(0, (this.writeT - this.writeFrom) / Math.max(0.05, G.write)))
    if (this.eraseT >= 0) { this.eraseT += dt; write = this.written * (1 - ease(this.eraseT / Math.max(0.05, G.wipe))); if (this.outAfterWipe && this.eraseT >= G.wipe) { this.outAfterWipe = false; this.outT = 0 } } else this.written = write
    let dry = 0
    if (this.outT >= 0) { this.outT += dt; dry = ease(this.outT / Math.max(0.05, G.out)) }
    this.awayK += ((this.awayOn ? 1 : 0) - this.awayK) * (1 - Math.exp(-dt * (this.awayOn ? 9 : 3)))
    if (this.awayOn && this.awayK > 0.98) { if (!this.released) { this.released = true; this.idle(m) } if (this.outT >= 0) { this.active = false; this.awayOn = false; this.awayK = 0 } return } // (gone: the glass is the clock's meanwhile)
    this.released = false
    dry = Math.max(dry, ease(this.awayK))
    m.form.value = form; m.dry.value = dry; m.write.value = write
    m.setText(this.tex, CW / CH)
    m.opacity.value = G.mist; m.tint.value.set(G.tint); m.through.value = G.through; m.inkCol.value.set(G.inkCol); m.ink.value = 1; m.clear.value = 0.95; m.centre.value = G.centre; m.patchy.value = G.patchy
    m.size.value.set(1.4 * G.size * this.scale, 1.1 * G.size * this.scale); m.text.value.x = G.wide * this.scale; m.text.value.y = G.up
    if (this.outT >= 0 && dry >= 1) { this.active = false; this.idle(m) }
  }
  /** the glass's mist as the films' titles want it, none on it */
  private idle(m: GlassMist) { m.form.value = 0; m.dry.value = 1; m.write.value = 0; m.tint.value.setRGB(0.66, 0.67, 0.69); m.through.value = 0.3; m.ink.value = 0 }

  /** the words: r — the letters (thick, as a fingertip writes), g — when each comes (left to right, line by line) */
  private paint(text: string) {
    const g = this.cv.getContext('2d')!, lines = text.split('|').map((l) => l.trim()).filter(Boolean)
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH)
    const I = this.icons.length ? ABOUT_LINKS.above + ABOUT_LINKS.size : 0 // (the icons' row, × the letter size)
    let px = 120
    g.font = FONT(px)
    const widest = Math.max(...lines.map((l) => g.measureText(l).width))
    if (widest > CW * 0.94) px *= (CW * 0.94) / widest
    if (px * (1.15 * lines.length + I) > CH * 0.92) px *= (CH * 0.92) / (px * (1.15 * lines.length + I))
    const top = CH / 2 - (px * (1.15 * lines.length + I)) / 2
    g.font = FONT(px); g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.07
    const total = lines.reduce((n, l) => n + l.length, 0)
    let at = 0
    lines.forEach((l, i) => {
      const y = top + (i + 0.5) * px * 1.15
      let x = CW / 2 - g.measureText(l).width / 2
      for (const ch of l) {
        const w = g.measureText(ch).width, o = Math.round((at / Math.max(1, total)) * 230)
        g.fillStyle = g.strokeStyle = `rgb(255,${o},0)`
        g.fillText(ch, x, y); g.strokeText(ch, x, y)
        x += w; at++
      }
    })
    // the icons: a row under the words, written last (r: each mark, white)
    this.spots = []
    if (this.icons.length) {
      const s = Math.round(px * ABOUT_LINKS.size), gap = px * ABOUT_LINKS.gap, n = this.icons.length
      const cy = top + px * (1.15 * lines.length + ABOUT_LINKS.above) + s / 2
      const t = document.createElement('canvas'); t.width = t.height = s
      const tg = t.getContext('2d', { willReadFrequently: true })!
      this.icons.forEach((ic, i) => {
        const cx = CW / 2 + (i - (n - 1) / 2) * (s + gap)
        if (ic.img.complete && ic.img.naturalWidth) {
          tg.clearRect(0, 0, s, s); tg.drawImage(ic.img, 0, 0, s, s)
          const d = tg.getImageData(0, 0, s, s), p = d.data
          for (let k = 0; k < p.length; k += 4) { p[k] = (p[k] * p[k + 3]) / 255; p[k + 1] = 235; p[k + 2] = 0; p[k + 3] = 255 }
          g.putImageData(d, Math.round(cx - s / 2), Math.round(cy - s / 2))
        }
        this.spots.push({ u: cx / CW, v: 1 - cy / CH, ru: s / 2 / CW, href: ic.href })
      })
    }
    this.tex.needsUpdate = true
  }
}
type Icon = { img: HTMLImageElement; href: string }
