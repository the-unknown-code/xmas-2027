/**
 * The preloader: on black, a small snow globe drawn in a single fine line, drawn on as it loads, snow settling in it,
 * the band of its plinth the loading bar; at the end a gentle shake — then the opening title, SNOWREEL in
 * weathered iron (see preloader-title) — and the screen fades into the experience.
 * It is drawn in a worker, on a canvas handed over to it, so it stays smooth while the page is busy loading and
 * compiling; only where a worker cannot draw on a canvas is it drawn here.
 */
import { GlobeDrawer } from './preloader-draw'
import { LITE } from '../core/lite'
import { TITLE } from './preloader-title'
import { SoundGate, SOUND_GATE } from './sound-gate'

export class Preloader {
  private root = document.createElement('div')
  private cv = document.createElement('canvas')
  private titleCv = document.createElement('canvas')
  private worker: Worker | null = null
  private drawer: GlobeDrawer | null = null
  private raf = 0
  /** the loading globe stirred by a click while it loads (a secret: E01) */
  stirred = false
  /** (only a click on the glass itself, and only the first: one burst, one secret) */
  private stir = (e: PointerEvent) => {
    if (this.stirred) return
    const W = innerWidth, H = innerHeight, R = Math.min(W, H) * 0.085, cx = W / 2, cy = H / 2 - R * 0.35 - (this.root.classList.contains('is-lift') ? SOUND_GATE.lift : 0) // (as preloader-draw.ts places it; lifted once loaded)
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > R) return
    this.stirred = true; removeEventListener('pointerdown', this.stir)
    this.worker?.postMessage({ stir: true }); this.drawer?.stir()
  }

  constructor() {
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    this.root.className = 'preloader'
    this.titleCv.className = 'preloader__title'
    this.root.append(this.cv, this.titleCv)
    document.body.append(this.root)
    addEventListener('pointerdown', this.stir) // (a click while it loads stirs its snow)
    const W = innerWidth, H = innerHeight
    // (a phone: the globe drawn sharp — 2 pixels a point)
    const scale = LITE ? Math.min(2, devicePixelRatio || 1) : 1
    try {
      if (!('transferControlToOffscreen' in this.cv)) throw 0
      const off = this.cv.transferControlToOffscreen(), offT = this.titleCv.transferControlToOffscreen()
      this.worker = new Worker(new URL('./preloader-worker.ts', import.meta.url), { type: 'module' })
      this.worker.postMessage({ canvas: off, titleCanvas: offT, W, H, scale }, [off, offT])
      this.worker.addEventListener('message', (e) => { const P = (window as any).__prof; if (P && e.data?.gap) P.gaps.push([e.data.at - P.t0, e.data.gap]) }) // __PROF
      addEventListener('resize', this.resize)
    } catch {
      this.worker = null
      this.drawer = new GlobeDrawer(this.cv.getContext('2d')!)
      this.drawer.scale = scale
      const tick = (now: number) => { this.drawer!.W = innerWidth; this.drawer!.H = innerHeight; this.drawer!.frame(now); this.raf = requestAnimationFrame(tick) }
      this.raf = requestAnimationFrame(tick)
    }
  }

  private resize = () => this.worker?.postMessage({ size: true, W: innerWidth, H: innerHeight })

  /** how far loading has got (0 … 1) */
  set(k: number, _what = '') {
    this.worker?.postMessage({ k })
    this.drawer?.set(k)
  }

  /** all in: a gentle shake, the snow lifting and swirling — then the screen fades away */
  async done(pickSound?: (on: boolean) => void) {
    this.set(1)
    await new Promise((r) => setTimeout(r, 400))
    this.worker?.postMessage({ shake: true })
    this.drawer?.shake()
    await new Promise((r) => setTimeout(r, 1300))
    // the choice of sound, under the globe (a click is needed before any sound may play: asked, then, not assumed)
    if (pickSound && !LITE && SOUND_GATE.on) {
      // the globe rises a little (the choice's own easing), then the choice comes in under it: the whole block centred
      this.root.style.setProperty('--lift', `${-SOUND_GATE.lift}px`); this.root.classList.add('is-lift')
      this.worker?.postMessage({ ribbon: true }); this.drawer?.ribbon() // (and the game's white ribbons whip round it as it rises)
      await new Promise((r) => setTimeout(r, 450))
    }
    if (pickSound && !LITE && SOUND_GATE.on) await new SoundGate().ask(this.root, (on) => { if (on) { this.worker?.postMessage({ gold: true }); this.drawer?.gold() } pickSound(on) }) // (with sound: gold bursts in the globe)
    removeEventListener('pointerdown', this.stir) // (till now, a click on the glass still stirs it: the first secret)
    // the opening title (drawn in the worker; a click or a key cuts it short)
    if (this.worker && TITLE.on) {
      const w = this.worker
      this.root.classList.add('is-title')
      const skip = () => w.postMessage({ skip: true })
      addEventListener('pointerdown', skip); addEventListener('keydown', skip)
      await new Promise<void>((r) => {
        const end = setTimeout(r, (TITLE.long + 2) * 1000) // (in case the worker never answers)
        w.addEventListener('message', (e) => { if (e.data?.introDone) { clearTimeout(end); r() } })
        w.postMessage({ intro: true, W: innerWidth, H: innerHeight })
      })
      removeEventListener('pointerdown', skip); removeEventListener('keydown', skip)
    }
    this.root.classList.add('is-done')
    await new Promise((r) => setTimeout(r, 900))
    this.worker?.postMessage({ stop: true })
    this.worker?.terminate()
    cancelAnimationFrame(this.raf)
    removeEventListener('resize', this.resize)
    this.root.remove()
  }
}

const CSS = `
.preloader { position: fixed; inset: 0; z-index: 100; background: #0a0a0a; transition: opacity .9s ease; }
.preloader canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.preloader.is-done { opacity: 0; pointer-events: none; }
.preloader canvas { transition: opacity .6s ease, transform 1.1s cubic-bezier(.2,.8,.2,1); }
.preloader.is-lift canvas:not(.preloader__title) { transform: translateY(var(--lift, 0px)); }
.preloader__title { opacity: 0; }
.preloader.is-title canvas { opacity: 0; }
.preloader.is-title .preloader__title { opacity: 1; transition: none; }
`
