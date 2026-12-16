import { LITE } from '../core/lite'
/** Under the loading globe, one short line at a time on how to handle it — in mono, in a loop, each fading in,
 *  held, fading out. A fresh random order every visit (and every time round), never the same line twice in a row. */
export const PRELOADER_TIPS = {
  on: true,
  /** the first line waits this long after the globe is drawn on screen (s) */
  delay: 0.8,
  /** seconds each line is up (fades included) */
  every: 1.8,
  /** fade in / out (s) */
  fade: 0.35,
  /** how far under the globe's middle (× the loading globe's radius) */
  below: 1.8,
  /** how bright (0 … 1) */
  opacity: 0.55,
  lines: [
    'Shake the globe to change the scene.',
    'Spin it, and see what happens.',
    'Hold it still: the clock tells its secrets.',
    'Lift it, and drop it three times in a row.',
    'Drag sideways to turn the world round.',
    'Pull the ornaments. Some give more than others.',
    'Every film hides a secret or two.',
    'Seven films. Thirty-five secrets.',
    'Scratch the glass… gently.',
    'Click what moves. Things answer back.',
    'Shake the window itself, too.',
    'Be still long enough, and it dreams.',
    'Look into the trees. Someone looks back.',
    'Pull the moon down by its cord.',
    'Sound on: Santa has things to say.',
    'Wrong world? Shake again.',
  ],
}

export class PreloaderTips {
  readonly el = document.createElement('div')
  private timer = 0
  private order: string[] = []
  private last = ''

  constructor(parent: HTMLElement) {
    if (!document.getElementById('preloader-tips-css')) {
      const s = document.createElement('style'); s.id = 'preloader-tips-css'; s.textContent = CSS; document.head.append(s)
    }
    this.el.className = 'preloader__tips'
    this.el.setAttribute('aria-live', 'polite')
    parent.append(this.el)
  }

  /** the globe is on screen: the first line after a beat */
  begin() {
    if (LITE || this.started || !PRELOADER_TIPS.on || !PRELOADER_TIPS.lines.length) return // (a phone: no tips while it loads)
    this.started = true
    this.timer = window.setTimeout(this.next, PRELOADER_TIPS.delay * 1000)
  }
  private started = false

  private next = () => {
    const T = PRELOADER_TIPS, el = this.el
    el.style.setProperty('--f', `${T.fade}s`)
    el.style.setProperty('--o', String(T.opacity))
    el.style.top = `calc(50% + ${(T.below * 0.085).toFixed(4)} * min(100vw, 100vh))` // (the loading globe's radius is 0.085 of the shorter side)
    if (!this.order.length) { // (shuffled anew each time round; the first of a round is never the last of the one before)
      const o = (this.order = [...T.lines]); for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [o[k], o[j]] = [o[j], o[k]] }
      if (this.order.length > 1 && this.order[0] === this.last) this.order.push(this.order.shift()!)
    }
    el.textContent = this.last = this.order.shift()!
    el.classList.remove('is-out'); el.classList.add('is-in')
    this.timer = window.setTimeout(() => {
      el.classList.remove('is-in'); el.classList.add('is-out')
      this.timer = window.setTimeout(this.next, T.fade * 1000)
    }, Math.max(0.2, T.every - T.fade) * 1000)
  }

  stop() { this.started = true; clearTimeout(this.timer); this.el.classList.remove('is-in'); this.el.classList.add('is-out') }
}

const CSS = `
.preloader__tips { position: absolute; left: 0; right: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 16px;
  font: 400 var(--sf-text-xs, 11px)/1 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .18em; text-transform: uppercase; color: #ececec;
  opacity: 0; filter: blur(3px); transform: translateY(3px); transition: opacity var(--f) ease, filter var(--f) ease, transform var(--f) ease; pointer-events: none; }
.preloader__tips.is-in { opacity: var(--o); filter: blur(0); transform: none; }
.preloader__tips.is-out { opacity: 0; filter: blur(3px); transform: translateY(-3px); }
.preloader.is-title .preloader__tips { opacity: 0; transition: opacity .4s ease; }
`
