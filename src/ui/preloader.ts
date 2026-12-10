/**
 * The preloader: a dark screen with only a small count in an elegant serif, held until everything
 * the experience needs is in — every picture, the studio light, and the secret scenes (Oz, the Polar Express,
 * Willy Wonka) built and their shaders compiled — so nothing has to load or stop once it is open. Then it fades.
 */
export class Preloader {
  private root = document.createElement('div')
  private count = document.createElement('div')
  private shown = 0
  private target = 0
  private raf = 0

  constructor() {
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    this.root.className = 'preloader'
    this.count.className = 'preloader__count'
    this.count.textContent = '0'
    this.root.append(this.count)
    document.body.append(this.root)
    // (the count runs smoothly toward where loading has got to, never backwards)
    const t0 = performance.now()
    const tick = () => {
      // (it never stands still: while the files come in all at once — slowly, on a first visit — the count keeps
      // creeping on, toward 90 at most, so the page never looks stuck; real progress overtakes it)
      const creep = 0.9 * (1 - Math.exp(-(performance.now() - t0) / 14000))
      const goal = Math.max(this.target, creep)
      this.shown += (goal - this.shown) * 0.12
      if (goal - this.shown < 0.002) this.shown = goal
      this.count.textContent = String(Math.floor(this.shown * 100))
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  /** how far loading has got (0 … 1) (what it is doing is no longer shown) */
  set(k: number, _what = '') {
    this.target = Math.max(this.target, Math.min(1, k))
  }

  /** all in: the count reaches 100, and the screen fades away */
  async done() {
    this.set(1, '')
    await new Promise((r) => setTimeout(r, 450))
    this.root.classList.add('is-done')
    await new Promise((r) => setTimeout(r, 900))
    cancelAnimationFrame(this.raf)
    this.root.remove()
  }
}

const CSS = `
.preloader { position: fixed; inset: 0; z-index: 100; background: #0b0b0b; color: #ededed; display: flex;
  align-items: center; justify-content: center; transition: opacity .9s ease; }
.preloader.is-done { opacity: 0; pointer-events: none; }
.preloader__count { font: 400 22px/1 Didot, "Bodoni 72", "Bodoni Moda", "Playfair Display", Georgia, serif; font-variant-numeric: lining-nums tabular-nums; letter-spacing: .12em; opacity: .85; }
`
