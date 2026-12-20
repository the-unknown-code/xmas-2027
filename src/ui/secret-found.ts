import { EGG_ICONS, drawIcon } from './egg-icons'
import { CLOCK_LEGEND, legendBusy } from './clock-legend'
import { HOUR_MENU } from './hour-menu'
import { HOP_RIBBON } from './hint-ribbon'
import { foundCounter } from './found-counter'

/** A secret found: its name in gold in the middle of the globe — in the riddles' letters — with its icon above it, the
 *  glass darkening a little behind them; a ribbon rings the name, then carries on down to the secrets' counter (bottom left), which counts it
 *  as the ribbon lands. One at a time: found while another is up, or while something else is at the foot, it waits.
 *  on · iconSize (px) · iconGap (px between icon and name) · stay (s the name is up) · ribbonAt (s after it comes, the
 *  ribbon sets off) · chime (volume, 0 = silent) · wait (s a secret may wait for its turn before it is let go unseen) */
export const SECRET_FOUND = { on: true, iconSize: 83, iconGap: 12, stay: 2.1, ribbonAt: 0.45, chime: 0.8, ringSize: 0.26, wait: 25, dark: 0.8, darkIn: 2.5, down: 0, black: 4, shake: 0.03, shakeTime: 0.32, shakeHz: 60, split: 0.03, splitOver: 0.4 }
/** (black: how black the smoke is (× — higher, darker) · shake: the globe's quick jolt as it comes (globe units), shakeTime (s), shakeHz (how fast) · split: the colour split with it, splitOver (s)) */
/** (dark: how dark the glass goes behind it, 0 … 1 · darkIn: how fast it darkens and clears · down: the name's place below the globe's middle, × its radius) */

/** what is written for each secret when it is found (what you did, never how; no film named) */
export const SECRET_NAMES: Record<string, string> = {
  E01: 'Too eager to wait', E02: 'The whole world trembles', E03: 'You caught the moon', E04: 'Ornaments set free',
  E05: 'The glass gave in', E06: 'Melted away', E07: 'A frog over the rainbow', E08: 'Pirates at the lighthouse',
  E09: 'Someone is watching', E10: 'She danced for you', E11: 'Back in time', E12: 'The snowman wakes',
  E13: 'Sweet dreams, snowman', E14: 'Mrs Claus, found', E15: 'You believe', E16: 'A nut well cracked',
  E17: 'All aboard', E18: 'Paint from above', E19: 'A sweet storm', E20: 'The secret combination',
  E21: 'The books came down', E22: 'Time ran out', E23: 'The web is torn', E24: 'Eight legs, many friends',
  E25: 'He flew away', E26: 'Lights out', E27: 'You wrote to the globe', E28: 'A new dimension',
  E29: 'Bless you, Santa', E30: "The power's out", E31: 'Money on your mind', E32: "Third knock's the charm",
  E33: 'The paper frog sings', E34: 'The ornaments float', E35: 'Painted by hand',
}

export class SecretFound {
  private el = document.createElement('div')
  private box = document.createElement('span')
  private icon = document.createElement('canvas')
  private label = document.createElement('span')
  private queue: { id: string; at: number }[] = []
  private t = -1
  private rung = false
  private elapsed = 0
  /** the ribbon: round each spot in turn (px), leaping from one to the next, ending on the last */
  hop: ((pts: { x: number; y: number; r: number }[]) => boolean) | null = null
  /** its sound (volume) */
  /** the moment it comes: the globe's jolt and the colour split */
  onShow: (() => void) | null = null
  chime: ((level: number) => void) | null = null

  constructor() {
    this.el.className = 'clock-legend clock-legend--serif secret-found'
    this.el.setAttribute('aria-live', 'polite')
    this.icon.className = 'sf-icon'
    this.box.append(this.icon, this.label)
    this.el.append(this.box)
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s)
    document.body.append(this.el)
  }

  get showing() { return this.t >= 0 }

  /** a secret has just been found (only the first time): it waits for its turn; the counter holds its count till then */
  add(id: string) {
    if (!SECRET_FOUND.on || !SECRET_NAMES[id]) return
    this.queue.push({ id, at: this.elapsed })
    if (foundCounter) foundCounter.hold = 1e12
  }

  /** `free`: the page is under way, with nothing over the globe (no menu, no collection, no page) · `globe`: where it is on screen (px) */
  update(dt: number, free: boolean, globe: { x: number; y: number; r: number } | null) {
    this.elapsed += dt
    if (globe) { this.el.style.setProperty('--sf-x', `${globe.x.toFixed(1)}px`); this.el.style.setProperty('--sf-y', `${(globe.y + globe.r * SECRET_FOUND.down).toFixed(1)}px`) }
    // (waited too long — a page stayed up: let it go unseen, the counter counts it now)
    while (this.queue.length && this.elapsed - this.queue[0].at > SECRET_FOUND.wait && this.t < 0) this.queue.shift()
    if (this.t >= 0) {
      this.t += dt
      const S = SECRET_FOUND
      if (!this.rung && this.t >= S.ribbonAt) { this.rung = true; this.fly() }
      if (this.t > S.stay || !free) this.hide()
    } else if (this.queue.length && free && !legendBusy()) this.show(this.queue.shift()!.id)
    else if (!this.queue.length && foundCounter && foundCounter.hold > 1e11) foundCounter.hold = 0
  }

  private show(id: string) {
    const def = EGG_ICONS.find((e) => e.id === id), S = SECRET_FOUND, L = CLOCK_LEGEND
    const gold = '#' + HOUR_MENU.gold.value.getHexString()
    // the icon, drawn in gold above the name
    const dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(S.iconSize * dpr)
    this.icon.width = this.icon.height = px; this.icon.style.width = this.icon.style.height = `${S.iconSize}px`
    this.icon.style.bottom = `calc(100% + ${S.iconGap}px)`
    const g = this.icon.getContext('2d')!
    g.clearRect(0, 0, px, px); g.fillStyle = g.strokeStyle = gold
    if (def) drawIcon(g, def, px / 2, px / 2, px * 0.9)
    this.icon.hidden = !def
    this.label.textContent = SECRET_NAMES[id]
    this.el.style.color = gold
    this.el.style.setProperty('--f', `${L.fade}s`); this.el.style.setProperty('--o', String(L.opacity))
    this.el.style.setProperty('--cl-size', `${L.size}px`); this.el.style.setProperty('--cl-lh', String(L.lineH)); this.el.style.setProperty('--cl-up', `${L.up}px`)
    document.body.dataset.secret = '1' // (the riddles keep away while it is up)
    void this.el.offsetWidth
    this.el.classList.add('is-on')
    this.t = 0; this.rung = false
    this.chime?.(S.chime)
    this.onShow?.()
  }

  /** the ribbon: round the name, then down to the counter, which counts it as the ribbon lands */
  private fly() {
    const r = this.label.getBoundingClientRect(), c = document.querySelectorAll<HTMLElement>('.found .fc')[1]?.querySelector('svg')?.getBoundingClientRect()
    const went = !!c && !!this.hop?.([{ x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width * SECRET_FOUND.ringSize }, { x: c.left + c.width / 2, y: c.top + c.height / 2, r: Math.max(8, c.width * 0.5) }])
    // (the next one in the queue keeps the hold; the last lets the counter count, as this one lands)
    setTimeout(() => { if (foundCounter && !this.queue.length) foundCounter.hold = 0 }, went ? HOP_RIBBON.duration * 1000 : 0)
  }

  private hide() {
    this.t = -1
    this.el.classList.remove('is-on')
    delete document.body.dataset.secret
  }
}

const CSS = `
.clock-legend.secret-found { left: var(--sf-x, 50%); top: var(--sf-y, 50%); bottom: auto; transform: translate(-50%, calc(-50% + 4px)); white-space: normal; }
.clock-legend.secret-found.is-on { transform: translate(-50%, -50%); }
.clock-legend.secret-found > span { position: relative; }
.secret-found .sf-icon { display: block; position: absolute; left: 50%; transform: translateX(-50%); } /* (above the name, out of its box: the name itself sits on the globe's middle) */
body[data-secret] .clock-legend:not(.secret-found) { opacity: 0 !important; }
`
