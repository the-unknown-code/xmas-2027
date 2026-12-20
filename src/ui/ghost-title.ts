import * as THREE from 'three/webgpu'
import { If, float, screenUV, texture, uniform, vec2 } from 'three/tsl'

/** the film's title again, behind the title sequence: huge, faint, on the black, centred, slowly growing — and fading
 *  as it grows. size: its letters' height at first (of the screen's: 1 = top to bottom) · blur: how soft (of the screen's
 *  height) · alpha: how much it shows · grow: how much bigger it gets a second (0.06 = 6%) · fade: how much of it is gone
 *  by the time it is twice its size (1 = all) · fadeIn: how long it takes to come up (s) */
export const GHOST_TITLE = { on: true, size: 1, blur: 0.009, alpha: 0.055, grow: 0.06, fade: 1.6, fadeIn: 1.2 }

const PX = 320

export class GhostTitle {
  private canvas = document.createElement('canvas')
  private tex: THREE.CanvasTexture
  private k = uniform(0)
  private rect = uniform(new THREE.Vector4(0.5, 0.5, 1, 0.75)) // centre x, centre y, width, height (of the screen)
  private aspect = 4
  private fill = 1.2
  private blur = uniform(0)
  private aspectU = uniform(4)
  private t = -1

  constructor() {
    this.canvas.width = 4; this.canvas.height = 4
    this.canvas.getContext('2d') // (a 2D context from the start: a canvas without one is not a picture the GPU can take, and WebGPU skips the upload with a warning)
    this.tex = new THREE.CanvasTexture(this.canvas)
    this.tex.colorSpace = THREE.NoColorSpace
    this.tex.generateMipmaps = false
    this.tex.minFilter = THREE.LinearFilter
  }

  /** paint the title and start it */
  start(text: string) {
    const font = `500 ${PX}px Didot, "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif`
    const g = this.canvas.getContext('2d')!
    const T = text.toUpperCase()
    g.font = font
    const m = g.measureText(T), asc = m.actualBoundingBoxAscent, glyphH = asc + m.actualBoundingBoxDescent
    const pad = Math.ceil(PX * 0.1) // (room for the blur round the letters)
    const w = Math.ceil(m.width + pad * 2), h = Math.ceil(glyphH + pad * 2)
    this.canvas.width = w; this.canvas.height = h
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'
    g.clearRect(0, 0, w, h)
    g.fillText(T, w / 2, pad + asc)
    this.aspect = w / h; this.fill = h / glyphH // (the picture's height to its letters': so `size` 1 has the letters fill the screen top to bottom)
    this.tex.dispose() // (a new size: the texture is made again on the GPU)
    this.tex.needsUpdate = true
    this.t = GHOST_TITLE.on ? 0 : -1
  }

  stop() { this.t = -1; this.k.value = 0 }

  update(dt: number) {
    if (this.t < 0) { this.k.value = 0; return }
    const G = GHOST_TITLE, t = (this.t += dt)
    const a = Math.min(1, t / Math.max(0.05, G.fadeIn))
    const s = 1 + G.grow * t // (slowly growing…)
    const gone = Math.min(1, (s - 1) * G.fade) // (…and fading as it grows)
    this.k.value = G.on ? G.alpha * a * a * (3 - 2 * a) * (1 - gone) : 0
    const hh = G.size * this.fill * s, w = (hh * this.aspect * innerHeight) / innerWidth
    this.rect.value.set(0.5, 0.5, w, hh)
    this.aspectU.value = this.aspect
    this.blur.value = G.blur / hh // (in the picture's own height)
  }

  /** how much of the ghost's white lies over this pixel (0 … alpha) */
  node() {
    const out = float(0).toVar()
    If(this.k.greaterThan(0.0005), () => {
      const R = this.rect
      const p = vec2(screenUV.x.sub(R.x).div(R.z).add(0.5), screenUV.y.oneMinus().sub(R.y).div(R.w).add(0.5))
      If(p.x.greaterThan(0).and(p.x.lessThan(1)).and(p.y.greaterThan(0)).and(p.y.lessThan(1)), () => {
        // soft: the centre and two rings of taps round it
        const b = this.blur, A = this.aspectU
        let s: any = texture(this.tex, p).level(float(0)).a.mul(0.2)
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2, r = i % 2 ? 1 : 0.5
          s = s.add(texture(this.tex, p.add(vec2(b.mul(Math.cos(a) * r).div(A), b.mul(Math.sin(a) * r)))).level(float(0)).a.mul(0.1))
        }
        out.assign(s.mul(this.k))
      })
    })
    return out
  }
}
