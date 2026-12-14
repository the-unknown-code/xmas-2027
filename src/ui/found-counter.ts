import { fitIcon, riseWhenShown } from './icon-fit'
/**
 * Bottom left: what has been found so far — a tiny film reel with the films found (of 7) and a snowflake with the
 * secrets found (of FOUND.secrets), in the icons' pale line and the title's Didot. A count that goes up pops a little.
 * Hidden with the page's chrome (the opening, the lesson). Secrets are counted by id: Experience.foundSecret('E09')…
 */
export const FOUND = { on: true, secrets: 35, sparks: 22, burst: 1 }

/** points (the score, shown later): a film; a secret, unless it has its own in `secrets` (by id) */
export const SCORE = { film: 10 } // (a secret's own points: EGG_ICONS[…].pts, ui/egg-icons.ts)

/** the films counted (the clock's seven big markers) */
export const FOUND_FILMS = ['emerald', 'polar', 'homealone', 'wonka', 'neverending', 'nightmare', 'rocket']

// (as in the sketch: a film can — a rounded box with its two spools — and a plain six-armed snowflake)
const REEL = `<rect x="58" y="66" width="84" height="56" rx="8" class="fc__line"/><circle cx="82" cy="94" r="11" class="fc__line fc__thin"/><circle cx="118" cy="94" r="11" class="fc__line fc__thin"/>`
const FLAKE = `<path class="fc__line" d="M100 48 V136 M62 70 L138 114 M138 70 L62 114"/>`

export class FoundCounter {
  private el = document.createElement('div')
  private films: HTMLElement
  private secrets: HTMLElement
  private last = [-1, -1]

  constructor(private read: () => { films: number; secrets: number }) {
    if (!document.getElementById('found-css')) { const s = document.createElement('style'); s.id = 'found-css'; s.textContent = CSS; document.head.append(s) }
    this.el.className = 'found'
    const item = (svg: string, label: string) => {
      const d = document.createElement('div'); d.className = 'fc'; d.setAttribute('aria-label', label)
      d.innerHTML = `<svg viewBox="48 40 104 104" aria-hidden="true">${svg}</svg><span></span>`
      this.el.append(d); return d
    }
    this.films = item(REEL, 'Films found'); this.secrets = item(FLAKE, 'Secrets found')
    document.body.append(this.el)
    riseWhenShown(this.el, 0)
    requestAnimationFrame(() => this.el.querySelectorAll('svg').forEach((v) => fitIcon(v as SVGSVGElement))) // (the same height as the icons on the right)
    setInterval(() => this.update(), 300)
    this.update()
  }

  /** found: a burst of snow sparks out of the icon — most upward and outward, a few falling back — fading as they go */
  private burst(box: HTMLElement) {
    const r = box.querySelector('svg')!.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
    for (let i = 0; i < FOUND.sparks; i++) {
      const p = document.createElement('i'); p.className = 'fc-spark'
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, d = 18 + Math.random() * 46 * FOUND.burst, sz = 1.6 + Math.random() * 3
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d
      p.style.cssText = `left:${cx}px;top:${cy}px;width:${sz}px;height:${sz}px;--x:${dx.toFixed(1)}px;--y:${dy.toFixed(1)}px;--f:${(10 + Math.random() * 22).toFixed(1)}px;--d:${(0.7 + Math.random() * 0.7).toFixed(2)}s`
      document.body.append(p); setTimeout(() => p.remove(), 1600)
    }
  }

  private update() {
    this.el.hidden = !FOUND.on
    const n = this.read(), now = [n.films, n.secrets]
    const set = (box: HTMLElement, v: number, of: number, k: number) => {
      box.querySelector('span')!.textContent = `${v}/${of}`
      if (this.last[k] >= 0 && v > this.last[k]) { box.classList.remove('is-up'); void box.offsetWidth; box.classList.add('is-up'); this.burst(box) } // (found one: it pops, and bursts)
      this.last[k] = v
    }
    set(this.films, now[0], FOUND_FILMS.length, 0)
    set(this.secrets, now[1], FOUND.secrets, 1)
  }
}

const CSS = `
.found { position: fixed; left: var(--ic-side, 18px); bottom: var(--ic-bottom, 14px); height: 34px; z-index: 70; display: flex; gap: var(--ic-gap, 12px); align-items: center; pointer-events: none; }
.found[hidden] { display: none; }
.fc { display: flex; align-items: center; gap: 7px; color: #ececec; font: 400 15px/1 Didot, 'Bodoni 72', 'Playfair Display', Georgia, serif; letter-spacing: .04em; opacity: .82; text-shadow: 0 1px 3px rgba(0,0,0,.6); }
.fc svg { overflow: visible; filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)); }
.fc__line { fill: none; stroke: #ececec; stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
.fc__thin { stroke-width: 6; }
.fc__fill { fill: #ececec; }
.fc-spark { position: fixed; z-index: 76; border-radius: 50%; background: #fff; pointer-events: none; box-shadow: 0 0 6px 1px rgba(255,255,255,.85); animation: fc-spark var(--d) cubic-bezier(.15,.7,.35,1) forwards; }
@keyframes fc-spark { 0% { opacity: 1; transform: translate(-50%, -50%) scale(1.2) } 60% { opacity: .9 } 100% { opacity: 0; transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + var(--f))) scale(.4) } }
.fc.is-up { animation: fc-up .9s cubic-bezier(.3,1.6,.5,1); }
.fc.is-up svg { animation: fc-spin .9s ease-out; }
@keyframes fc-up { 0% { transform: scale(1) } 30% { transform: scale(1.25); opacity: 1 } 100% { transform: scale(1) } }
@keyframes fc-spin { from { transform: rotate(-60deg) } to { transform: rotate(0) } }
`
