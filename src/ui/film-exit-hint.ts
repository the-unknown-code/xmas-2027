/** Inside a film's scene, once its title has gone: a small line at the foot of the picture, centred, on the line of
 *  the bottom icons — how to get out again. It comes in a beat after the scene settles, stays a while, and goes;
 *  each time a film is come into, it is said again — until the visitor has shaken their way out of a film `times` times
 *  (then never again in this browser; with ?debug, for this visit only). */
import { DEBUG } from '../core/progress'

export const FILM_EXIT = { on: true, text: 'Shake the globe to leave the film', after: 0.8, stay: 3.5, fade: 0.8, opacity: 0.6, colour: '#ececec', times: 2 }
const KEY = 'snowreel-film-exits'

export class FilmExitHint {
  private el = document.createElement('div')
  private t = -1
  private scene = ''
  /** times a film has been left by a shake */
  private left = (() => { if (DEBUG) return 0; try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 } })()
  /** a film left by a shake: counted (after `times` of them the line is not shown again) */
  shookOut() { this.left++; this.t = -1; this.show(false); if (!DEBUG) try { localStorage.setItem(KEY, String(this.left)) } catch { /* */ } }

  constructor() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s)
    this.el.className = 'film-exit'
    this.el.setAttribute('aria-live', 'polite')
    document.body.append(this.el)
  }

  /** `film`: the film whose scene is up ('' when none); `settled`: its title gone, nothing else over it (the time
   *  only runs while settled) */
  update(dt: number, film: string, settled: boolean) {
    const F = FILM_EXIT
    if (film !== this.scene) { this.scene = film; this.t = film ? 0 : -1 } // (a film come into: said again)
    if (!F.on || !film || this.t < 0 || !settled || this.left >= F.times) return this.show(false)
    this.t += dt
    if (this.t > F.after + F.stay) { this.t = -1; return this.show(false) }
    this.show(this.t > F.after)
  }

  private show(on: boolean) {
    if (on === this.el.classList.contains('is-on')) return
    if (on) {
      this.el.textContent = FILM_EXIT.text
      this.el.style.setProperty('--f', `${FILM_EXIT.fade}s`); this.el.style.setProperty('--o', String(FILM_EXIT.opacity)); this.el.style.color = FILM_EXIT.colour
    }
    this.el.classList.toggle('is-on', on)
  }
}

const CSS = `
.film-exit { position: fixed; left: 50%; bottom: calc(var(--ic-bottom, 14px) + var(--hint-h, 0px)); /* (above the hint button, where the gold words go) */ height: 34px; display: flex; align-items: center; transform: translate(-50%, 4px); z-index: 70; pointer-events: none;
  white-space: nowrap; font: 400 var(--sf-text-xs, 11px)/1 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .18em; text-transform: uppercase;
  text-shadow: 0 1px 3px rgba(0,0,0,.6); opacity: 0; filter: blur(3px); transition: opacity var(--f, .8s) ease, filter var(--f, .8s) ease, transform var(--f, .8s) cubic-bezier(.16,1,.3,1); }
.film-exit.is-on { opacity: var(--o, .6); filter: blur(0); transform: translate(-50%, 0); }
@media (max-width: 560px) { .film-exit { bottom: calc(var(--ic-bottom, 14px) + var(--hint-h, 0px) + 40px); } }
`
