/**
 * The Christmas card of the ending: a holographic card of pure gold, as the Polar Express's golden ticket — the globe as it is
 * now, "Merry Christmas!", the rank and the finds, all under a foil that catches the light as the card is tilted:
 * bands of pale and deep gold sliding across, a fine grating, a glare that follows the light, glints. It tilts with the
 * pointer (and sways a little on its own). Saved as an image (PNG), at the tilt it has.
 * holo: the gold bands' strength · grating: the fine lines' · glare · glints: how many · tilt: how far it tilts (°) ·
 * title · brand
 */
export const HOLO_CARD = { holo: 0.42, grating: 0.1, glare: 0.4, glints: 60, tilt: 14, title: 'Merry Christmas!', brand: 'Snowreel — An Unknown Christmas Experiment' }

export type HoloStats = { rank: string; films: number; filmsOf: number; secrets: number; secretsOf: number; points: number }

import { CARD_H, CARD_R, CARD_W, drawFoil, drawPicture } from './holo-draw'
const CW = CARD_W, CH = CARD_H
const SERIF = "Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif"
const mono = () => getComputedStyle(document.documentElement).getPropertyValue('--sf-font-mono').trim() || 'ui-monospace, Menlo, monospace'

export class HoloCard {
  private el: HTMLDivElement | null = null
  private base = document.createElement('canvas')
  /** its paper at the card's own measure, for the page (the twice-as-fine one is for the saved image): kept in step */
  private base1 = document.createElement('canvas')
  private syncBase() { const b = this.base1; if (b.width !== CW) { b.width = CW; b.height = CH } const g = b.getContext('2d')!; g.clearRect(0, 0, CW, CH); g.drawImage(this.base, 0, 0, CW, CH) }
  private cv!: HTMLCanvasElement
  private raf = 0
  private tx = 0; private ty = 0; private wantX = 0; private wantY = 0; private hover = false
  private glints: { x: number; y: number; ph: number; s: number }[] = []
  constructor(private onClose: () => void) {
    if (!document.getElementById('holo-card-css')) { const s = document.createElement('style'); s.id = 'holo-card-css'; s.textContent = CSS; document.head.append(s) }
  }
  get isOpen() { return !!this.el }

  open(shot: HTMLCanvasElement | null, st: HoloStats) {
    if (this.el) return
    this.paintBase(shot, st); this.syncBase()
    this.glints = Array.from({ length: HOLO_CARD.glints }, () => ({ x: Math.random() * CW, y: Math.random() * CH, ph: Math.random() * 6.28, s: 0.6 + Math.random() * 1.6 }))
    const el = (this.el = document.createElement('div')); el.className = 'hc'
    el.innerHTML = `<div class="hc__back"></div><div class="hc__stage"><canvas class="hc__card" width="${CW}" height="${CH}"></canvas></div>
      <div class="hc__bar"><button type="button" class="hc__save"><span>Download</span></button><button type="button" class="hc__close">Close</button></div>`
    document.body.append(el)
    this.cv = el.querySelector('.hc__card')!
    const stage = el.querySelector<HTMLElement>('.hc__stage')!
    stage.addEventListener('pointermove', (e) => { const r = this.cv.getBoundingClientRect(); this.hover = true; this.wantX = ((e.clientX - r.left) / r.width - 0.5) * 2; this.wantY = ((e.clientY - r.top) / r.height - 0.5) * 2 })
    stage.addEventListener('pointerleave', () => { this.hover = false })
    el.querySelector('.hc__close')!.addEventListener('click', () => this.close())
    el.addEventListener('click', (e) => { const t = e.target as Element; if (!t.closest('.hc__card, .hc__bar button')) this.close() }) // (a click anywhere off the card closes it, as the postcard)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { removeEventListener('keydown', esc); this.close() } }; addEventListener('keydown', esc)
    el.querySelector('.hc__save')!.addEventListener('click', (e) => this.save(e.currentTarget as HTMLButtonElement))
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')))
    const t0 = performance.now()
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      const t = (now - t0) / 1000
      if (!this.hover) { this.wantX = Math.sin(t * 0.7) * 0.55; this.wantY = Math.sin(t * 0.53 + 1) * 0.35 } // (on its own: a slow sway)
      this.tx += (this.wantX - this.tx) * 0.12; this.ty += (this.wantY - this.ty) * 0.12
      this.cv.style.transform = `rotateY(${(this.tx * HOLO_CARD.tilt).toFixed(2)}deg) rotateX(${(-this.ty * HOLO_CARD.tilt).toFixed(2)}deg)`
      this.draw(this.cv.getContext('2d')!, this.tx, this.ty, t)
    }
    this.raf = requestAnimationFrame(tick)
  }

  /** the globe as it is now, live: its picture on the card redrawn (and sent on to the film, while it is made) */
  feed(img: HTMLCanvasElement) {
    if (!this.el) return
    const g = this.base.getContext('2d')!; g.setTransform(2, 0, 0, 2, 0, 0); drawPicture(g, img, img.width, img.height); this.syncBase()
  }

  close() {
    if (!this.el) return
    cancelAnimationFrame(this.raf)
    const el = this.el; this.el = null
    el.classList.remove('is-in'); setTimeout(() => el.remove(), 600)
    this.onClose()
  }

  /** what does not change: the paper, the picture, the words */
  private paintBase(shot: HTMLCanvasElement | null, st: HoloStats) {
    const b = this.base; b.width = CW * 2; b.height = CH * 2 // (twice the card's measure: the saved image sharp)
    const g = b.getContext('2d')!; g.setTransform(2, 0, 0, 2, 0, 0)
    // the card itself: gold foil, brushed — light and dark golds across it, a fine grain along it
    const bg = g.createLinearGradient(0, 0, CW, CH)
    ;[['#5e3f10', 0], ['#b8862c', 0.18], ['#f6dc93', 0.34], ['#c9973f', 0.5], ['#8a5e1c', 0.64], ['#e9c675', 0.8], ['#6e4a14', 1]].forEach(([c, o]) => bg.addColorStop(o as number, c as string))
    g.fillStyle = bg; g.fillRect(0, 0, CW, CH)
    g.globalAlpha = 0.07; g.strokeStyle = '#fff6d8'; g.lineWidth = 1
    for (let y = 0; y < CH; y += 2) { g.beginPath(); g.moveTo(0, y + Math.sin(y * 0.37) * 0.6); g.lineTo(CW, y + Math.sin(y * 0.21) * 0.6); g.stroke() }
    g.globalAlpha = 1
    // the gold frame: a line inside the edge, its corners cut
    g.strokeStyle = '#3d2908'; g.lineWidth = 2
    const m = 18, k = 14
    g.beginPath(); g.moveTo(m + k, m); g.lineTo(CW - m - k, m); g.lineTo(CW - m, m + k); g.lineTo(CW - m, CH - m - k); g.lineTo(CW - m - k, CH - m); g.lineTo(m + k, CH - m); g.lineTo(m, CH - m - k); g.lineTo(m, m + k); g.closePath(); g.stroke()
    g.lineWidth = 0.8; g.strokeRect(m + 8, m + 8, CW - 2 * m - 16, CH - 2 * m - 16)
    // the globe, as it is now (and, while the card is up, as it goes on: feed)
    drawPicture(g, shot, shot?.width ?? 0, shot?.height ?? 0)
    // the words
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    g.font = `italic 400 58px ${SERIF}`; g.fillStyle = 'rgba(255,246,214,.55)'; g.fillText(HOLO_CARD.title, CW / 2, 601.5); g.fillStyle = '#2b1c05'; g.fillText(HOLO_CARD.title, CW / 2, 600) // (pressed into the foil: a light edge under it)
    const M = mono()
    g.fillStyle = '#3a2706'; g.font = `600 15px ${M}`; ;(g as any).letterSpacing = '5px'; g.fillText(st.rank.toUpperCase(), CW / 2 + 2.5, 648)
    g.fillStyle = '#4a3410'; g.font = `500 12px ${M}`; ;(g as any).letterSpacing = '3px'
    g.fillText(`${st.films}/${st.filmsOf} FILMS  ·  ${st.secrets}/${st.secretsOf} SECRETS  ·  ${st.points} POINTS`, CW / 2 + 1.5, 684)
    g.fillStyle = '#5a4115'; g.font = `500 10px ${M}`; ;(g as any).letterSpacing = '3px'; g.fillText(HOLO_CARD.brand.toUpperCase(), CW / 2 + 1.5, CH - 52)
    ;(g as any).letterSpacing = '0px'
  }

  /** the card at a tilt: its paper, and the foil over it catching the light (holo-draw.ts) */
  private draw(g: CanvasRenderingContext2D, tx: number, ty: number, t: number) { drawFoil(g, this.base1, tx, ty, t, this.glints, HOLO_CARD) }

  /** the card as an image (PNG): flat, at the tilt it has now (its foil as it catches the light), its corners rounded */
  private save(btn: HTMLButtonElement) {
    const out = document.createElement('canvas'); out.width = CW * 2; out.height = CH * 2
    const g = out.getContext('2d')!; g.setTransform(2, 0, 0, 2, 0, 0)
    g.beginPath(); g.roundRect(0, 0, CW, CH, CARD_R); g.clip()
    drawFoil(g, this.base, this.tx, this.ty, performance.now() / 1000, this.glints, HOLO_CARD)
    btn.classList.add('is-busy')
    out.toBlob((blob) => {
      btn.classList.remove('is-busy'); if (!blob) return
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'snowreel-merry-christmas.png'
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      const l = btn.firstElementChild!; l.textContent = 'Saved'; setTimeout(() => { l.textContent = 'Download' }, 1600)
    }, 'image/png')
  }
}

const CSS = `
.hc { position: fixed; inset: 0; z-index: 100003; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px; }
/* (the room behind blurs in and darkens, and out again on closing: its own transition — no fade on the whole, under which a blur would not show until it ended) */
.hc__back { position: absolute; inset: 0; background: rgba(5,5,5,0); backdrop-filter: blur(0px); -webkit-backdrop-filter: blur(0px); transition: background .8s ease, backdrop-filter .9s ease, -webkit-backdrop-filter .9s ease; }
.hc.is-in .hc__back { background: rgba(5,5,5,.82); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.hc__stage, .hc__bar { opacity: 0; transition: opacity .6s ease; }
.hc.is-in .hc__stage, .hc.is-in .hc__bar { opacity: 1; }
.hc__stage { position: relative; perspective: 1100px; padding: 30px; }
.hc__card { display: block; width: min(400px, 78vw, calc((100vh - 170px) * 5 / 7)); height: auto; border-radius: 14px; box-shadow: 0 30px 80px rgba(0,0,0,.7), 0 0 60px rgba(227,176,75,.25), 0 0 0 1px rgba(255,226,150,.5); transform-style: preserve-3d; will-change: transform; transform: scale(.92); transition: box-shadow .4s ease; }
.hc.is-in .hc__card { animation: hc-in 1.1s cubic-bezier(.2,.9,.25,1.15) both; }
@keyframes hc-in { from { opacity: 0; translate: 0 40px; scale: .85; } to { opacity: 1; translate: 0 0; scale: 1; } }
.hc__bar { position: relative; display: flex; gap: 22px; align-items: center; }
.hc__save { all: unset; cursor: pointer; position: relative; overflow: hidden; padding: 12px 24px; border-radius: 999px; font: 500 11px/1 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .22em; text-transform: uppercase; color: #1a1305;
  background: linear-gradient(110deg, #b8862c, #f3d488 22%, #e3b04b 40%, #fff3c9 50%, #d7a23f 62%, #f1cf7e 80%, #a9772a); background-size: 220% 100%; animation: ending-foil 3.5s ease-in-out infinite; }
.hc__save.is-busy { cursor: progress; opacity: .8; }
.hc__close { all: unset; cursor: pointer; font: 400 10px/1 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .22em; text-transform: uppercase; color: #8a857e; padding: 8px; }
.hc__close:hover { color: #ececec; }
`
