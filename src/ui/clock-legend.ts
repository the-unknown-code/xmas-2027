/** While the clock is open and some of its markers are gold: a small key at the foot of the picture, centred, on the line
 *  of the bottom icons — a gold marker and what gold means (the secrets and films still to be found from this scene). */
import { HOUR_MENU } from './hour-menu'

export const CLOCK_LEGEND = { on: true, text: 'Hidden in this scene', after: 0.6, fade: 0.6, opacity: 0.95 }

export class ClockLegend {
  private el = document.createElement('div')
  private label = document.createElement('span')
  private t = -1

  constructor() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s)
    this.el.className = 'clock-legend'
    this.el.setAttribute('aria-live', 'polite')
    const mark = document.createElement('i')
    this.el.append(mark, this.label)
    document.body.append(this.el)
  }

  /** `shown`: the clock open with something gold on it */
  update(dt: number, shown: boolean) {
    const L = CLOCK_LEGEND
    if (!L.on || !shown) { this.t = -1; return this.show(false) }
    if (this.t < 0) this.t = 0
    this.t += dt
    this.show(this.t > L.after)
  }

  private show(on: boolean) {
    if (on === this.el.classList.contains('is-on')) return
    if (on) {
      const L = CLOCK_LEGEND
      this.label.textContent = L.text
      this.el.style.setProperty('--f', `${L.fade}s`); this.el.style.setProperty('--o', String(L.opacity))
      this.el.style.color = '#' + HOUR_MENU.gold.value.getHexString()
    }
    this.el.classList.toggle('is-on', on)
  }
}

const CSS = `
.clock-legend { position: fixed; left: 50%; bottom: var(--ic-bottom, 14px); height: 34px; display: flex; align-items: center; gap: 10px; transform: translate(-50%, 4px); z-index: 9100; pointer-events: none;
  white-space: nowrap; font: 400 var(--sf-text-xs, 11px)/1 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .18em; text-transform: uppercase;
  text-shadow: 0 1px 3px rgba(0,0,0,.6); opacity: 0; filter: blur(3px); transition: opacity var(--f, .6s) ease, filter var(--f, .6s) ease, transform var(--f, .6s) cubic-bezier(.16,1,.3,1); }
.clock-legend i { display: block; width: 2px; height: 14px; background: currentColor; box-shadow: 0 0 6px currentColor; }
.clock-legend.is-on { opacity: var(--o, .95); filter: blur(0); transform: translate(-50%, 0); }
@media (max-width: 560px) { .clock-legend { bottom: calc(var(--ic-bottom, 14px) + 40px); } }
`
