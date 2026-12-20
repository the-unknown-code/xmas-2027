import { withTip } from './icon-bar'
import { fitIcon, riseWhenShown } from './icon-fit'
import { RANKS } from './share-card'
/** the colour the counter turns once you reach the top rank (Santa Claus): the star fills */
export const SANTA_GOLD = { colour: '#e2b75a' }
/**
 * Bottom left: what has been found so far — a tiny film reel with the films found (of 7) and a snowflake with the
 * secrets found (of FOUND.secrets), in the icons' pale line and the title's Didot. A count that goes up pops a little.
 * Hidden with the page's chrome (the opening, the lesson). Secrets are counted by id: Experience.foundSecret('E09')…
 */
export const FOUND = { on: true, secrets: 35, sparks: 22, burst: 1, ribbon: true }
/** the ribbon round the corner when something is found: size, how many curls, how many strands, the delay between
 *  them (s), how long it runs (s), how much of each strand is lit at once (of its length), its thickness (px), the glow */
export const FOUND_RIBBON = { size: 1, loops: 1.2, strands: 2, delay: 0.12, duration: 1.6, length: 0.42, thick: 1.6, glow: 1 }
/** the counter on the page (for the debug panel's play button) */
export let foundCounter: FoundCounter | null = null

/** points (the score, shown later): a film; a secret, unless it has its own in `secrets` (by id) */
export const SCORE = { film: 10, bonus: { rocket: 5, neverending: 5 } as Record<string, number> } // (a secret's own points: EGG_ICONS[…].pts, ui/egg-icons.ts; `bonus`: a film's extra, the harder ones to find)
/** the points for the films found: SCORE.film each, and its bonus */
export const filmPoints = (found: Set<string>) => FOUND_FILMS.filter((f) => found.has(f)).reduce((n, f) => n + SCORE.film + (SCORE.bonus[f] ?? 0), 0)

/** the films counted (the clock's seven big markers) */
export const FOUND_FILMS = ['emerald', 'polar', 'homealone', 'wonka', 'neverending', 'nightmare', 'rocket']

// (as in the sketch: a film can — a rounded box with its two spools — and a plain six-armed snowflake)
const REEL = `<rect x="58" y="66" width="84" height="56" rx="8" class="fc__line"/><circle cx="82" cy="94" r="11" class="fc__line fc__thin"/><circle cx="118" cy="94" r="11" class="fc__line fc__thin"/>`
const STAR = `<path class="fc__line" d="M100 46 L112 80 L148 82 L120 104 L130 138 L100 118 L70 138 L80 104 L52 82 L88 80 Z"/>`
const FLAKE = `<path class="fc__line" d="M100 48 V136 M62 70 L138 114 M138 70 L62 114"/>`

export class FoundCounter {
  private el = document.createElement('div')
  private films: HTMLElement
  private secrets: HTMLElement
  private points: HTMLElement
  private last = [-1, -1]
  /** (performance.now ms) until then the count is held: a secret's ribbon is on its way to it */
  hold = 0

  constructor(private read: () => { films: number; secrets: number; points: number }) {
    if (!document.getElementById('found-css')) { const s = document.createElement('style'); s.id = 'found-css'; s.textContent = CSS; document.head.append(s) }
    this.el.className = 'found'
    const item = (svg: string, label: string) => {
      const d = document.createElement('div'); d.className = 'fc'; d.setAttribute('aria-label', label)
      d.innerHTML = `<svg viewBox="48 40 104 104" aria-hidden="true">${svg}</svg><span></span>`
      this.el.append(d); return d
    }
    this.films = item(REEL, 'Films found'); this.secrets = item(FLAKE, 'Secrets found'); this.points = item(STAR, 'Points')
    withTip(this.films, 'Films'); withTip(this.secrets, 'Secrets'); withTip(this.points, 'Points')
    this.points.hidden = true // (only once there are some)
    document.body.append(this.el)
    foundCounter = this
    riseWhenShown(this.el, 0)
    requestAnimationFrame(() => this.el.querySelectorAll('svg').forEach((v) => fitIcon(v as SVGSVGElement))) // (the same height as the icons on the right)
    setInterval(() => this.update(), 300)
    this.update()
  }

  /** found: a burst of snow sparks out of the icon — most upward and outward, a few falling back — fading as they go */
  /** something found: a ribbon of light sweeps round the bottom-left corner — strands rising out of the corner and
   *  curling round the counter (RIBBON.loops times), drawing themselves along — over a soft glow that swells and dies */
  private ribbon() {
    if (!FOUND.ribbon) return
    const R = FOUND_RIBBON, r = this.el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cyPage = r.top + r.height / 2, rad = Math.max(22, r.width * 0.32) * R.size
    const w = cx + rad * 1.6 + 20, h = innerHeight - cyPage + rad * 1.4 + 20, oy = innerHeight - h // (the box: from the corner up past the curls)
    const box = document.createElement('div'); box.className = 'fc-ribbon'; box.style.width = `${w}px`; box.style.height = `${h}px`
    const cy = cyPage - oy
    const strand = (k: number) => {
      // out of the corner, up and in, then round the counter `loops` times, the curl tightening
      const pts: string[] = [], N = 90 + Math.round(R.loops * 60), a0 = Math.PI * 0.85 + k * 0.5, phase = k * 0.35
      for (let i = 0; i <= N; i++) {
        const t = i / N, enter = Math.min(1, t / 0.25), e = enter * enter * (3 - 2 * enter)
        const ang = a0 - t * R.loops * Math.PI * 2 - phase
        const rr = rad * (1 - 0.35 * t) * (1 + k * 0.12), wob = Math.sin(t * 9 + k) * 3 * R.size
        const lx = cx + Math.cos(ang) * (rr * 1.5 + wob), ly = cy + Math.sin(ang) * (rr * 0.7 + wob)
        const x = -8 + (lx + 8) * e, y = (h + 8) + (ly - h - 8) * e // (from the corner, eased into the curl)
        pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
      }
      return `M ${pts.join(' L ')}`
    }
    const paths = Array.from({ length: R.strands }, (_, k) => `<path class="fc-strand" style="stroke-width:${(R.thick * (1 - k * 0.3)).toFixed(2)}px;opacity:${(1 - k * 0.25).toFixed(2)};animation-duration:${R.duration}s;animation-delay:${(k * R.delay).toFixed(2)}s" d="${strand(k)}"/>`).join('')
    box.innerHTML = `<div class="fc-glow" style="left:${cx}px;top:${cy}px;width:${rad * 4}px;height:${rad * 2}px;margin:${-rad}px 0 0 ${-rad * 2}px;opacity:0;--g:${R.glow}"></div><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${paths}</svg>`
    document.body.append(box)
    box.querySelectorAll<SVGPathElement>('.fc-strand').forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L * R.length} ${L * 2}`; p.style.setProperty('--len', `${L}`); p.style.setProperty('--seg', `${L * R.length}`) })
    setTimeout(() => box.remove(), (R.duration + R.delay * R.strands + 0.6) * 1000)
  }
  /** (debug) play the found effect now, on the secrets' icon */
  play() { this.burst(this.secrets); this.secrets.classList.remove('is-up'); void this.secrets.offsetWidth; this.secrets.classList.add('is-up') }
  private burst(box: HTMLElement) {
    this.ribbon()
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
    if (performance.now() < this.hold) return
    const n = this.read(), now = [n.films, n.secrets]
    const set = (box: HTMLElement, v: number, of: number, k: number) => {
      box.querySelector('span')!.textContent = `${v}/${of}`
      if (this.last[k] >= 0 && v > this.last[k]) { box.classList.remove('is-up'); void box.offsetWidth; box.classList.add('is-up'); this.burst(box) } // (found one: it pops, and bursts)
      this.last[k] = v
    }
    set(this.films, now[0], FOUND_FILMS.length, 0)
    set(this.secrets, now[1], FOUND.secrets, 1)
    // the points: shown only once there are any; the number rolls up to the new total
    const pts = n.points, el = this.points, show = pts > 0
    if (show && el.hidden) { el.hidden = false; requestAnimationFrame(() => fitIcon(el.querySelector('svg')!)); el.classList.remove('is-up'); void el.offsetWidth; el.classList.add('is-up') }
    if (!show) el.hidden = true
    // Santa Claus (the top rank): the counter turns gold and the star fills
    const gold = pts >= RANKS[RANKS.length - 1].from
    if (gold !== this.el.classList.contains('is-gold')) this.el.classList.toggle('is-gold', gold)
    this.el.style.setProperty('--gold', SANTA_GOLD.colour)
    const shownPts = Number(el.dataset.v ?? 0)
    if (pts !== shownPts) {
      el.dataset.v = String(pts)
      const from = shownPts, t0 = performance.now(), span = el.querySelector('span')!
      const roll = (now: number) => { const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); span.textContent = `${Math.round(from + (pts - from) * e)}`; if (k < 1) requestAnimationFrame(roll) }
      requestAnimationFrame(roll)
      if (pts > from && from > 0) { el.classList.remove('is-up'); void el.offsetWidth; el.classList.add('is-up') }
    }  }
}

const CSS = `
.found { position: fixed; left: var(--ic-side, 18px); bottom: var(--ic-bottom, 14px); height: 34px; z-index: 70; display: flex; gap: var(--ic-gap, 12px); align-items: center; pointer-events: none; }
.found[hidden] { display: none; }
.fc[hidden] { display: none; }
.fc { pointer-events: auto; cursor: default; display: flex; align-items: center; gap: 7px; color: #ececec; font: 400 12px/1 var(--sf-font-mono); letter-spacing: var(--sf-tracking); opacity: .82; text-shadow: 0 1px 3px rgba(0,0,0,.6); }
.fc svg { overflow: visible; filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)); }
.fc__line { fill: none; stroke: #ececec; stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
.fc__thin { stroke-width: 6; }
.fc__fill { fill: #ececec; }
.found.is-gold .fc { color: var(--gold); }
.found.is-gold .fc__line { stroke: var(--gold); transition: stroke .8s ease, fill .8s ease; }
.found.is-gold .fc[aria-label="Points"] .fc__line { fill: var(--gold); }
.found.is-gold .fc svg { filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)) drop-shadow(0 0 6px color-mix(in srgb, var(--gold) 45%, transparent)); }
.fc-spark { position: fixed; z-index: 76; border-radius: 50%; background: #fff; pointer-events: none; box-shadow: 0 0 6px 1px rgba(255,255,255,.85); animation: fc-spark var(--d) cubic-bezier(.15,.7,.35,1) forwards; }
@keyframes fc-spark { 0% { opacity: 1; transform: translate(-50%, -50%) scale(1.2) } 60% { opacity: .9 } 100% { opacity: 0; transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + var(--f))) scale(.4) } }
.fc-ribbon { position: fixed; left: 0; bottom: 0; z-index: 69; pointer-events: none; }
.fc-ribbon svg { position: absolute; left: 0; top: 0; overflow: visible; }
.fc-strand { fill: none; stroke: #fff; stroke-linecap: round; filter: drop-shadow(0 0 4px rgba(255,255,255,.7)); animation: fc-strand 1.6s cubic-bezier(.3,.6,.2,1) both; }
@keyframes fc-strand { 0% { stroke-dashoffset: calc(var(--seg) * 1px); opacity: 0 } 12% { opacity: 1 } 75% { opacity: .9 } 100% { stroke-dashoffset: calc(var(--len) * -1px); opacity: 0 } }
.fc-glow { position: absolute; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,255,255,calc(.22 * var(--g, 1))), transparent); animation: fc-glow 1.8s ease-out forwards; }
@keyframes fc-glow { 0% { opacity: 0; transform: scale(.6) } 25% { opacity: 1 } 100% { opacity: 0; transform: scale(1.3) } }
.fc.is-up { animation: fc-up .9s cubic-bezier(.3,1.6,.5,1), fc-blink 2.2s ease-in-out; }
.fc.is-up svg { animation: fc-spin .9s ease-out; }
.fc.is-up .fc__line { animation: fc-blink-line 2.2s ease-in-out; }
/* (something new found: the count blinks gold, twice, and settles back to its own colour) */
.fc { --fc-c: #ececec; } .found.is-gold .fc { --fc-c: var(--gold); } /* (its own colour: what the blink eases back to — a colour, not 'inherit', which cannot be eased and snapped) */
@keyframes fc-blink { 0% { color: var(--fc-c) } 14% { color: var(--gold) } 32% { color: var(--fc-c) } 50% { color: var(--gold) } 100% { color: var(--fc-c) } }
@keyframes fc-blink-line { 0% { stroke: var(--fc-c) } 14% { stroke: var(--gold) } 32% { stroke: var(--fc-c) } 50% { stroke: var(--gold) } 100% { stroke: var(--fc-c) } }
@keyframes fc-up { 0% { transform: scale(1) } 30% { transform: scale(1.25); opacity: 1 } 100% { transform: scale(1) } }
@keyframes fc-spin { from { transform: rotate(-60deg) } to { transform: rotate(0) } }
`
