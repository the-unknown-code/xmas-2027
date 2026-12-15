import { cursorUrl } from './cursor-urls'
/**
 * The pointer, Limbo-style: hand-cut black silhouettes with a pale rim (src/assets/cursors/*.svg). The experience says what
 * the hand is doing; the page's style sheet shows the matching cursor (see style.css, body[data-cursor]).
 *  arrow    — nothing under it
 *  grab     — over something that can be taken (the globe, an ornament, a ball on the floor)
 *  grabbing — holding it
 *  shake    — holding the globe and shaking it hard
 *  pull     — pulling an ornament down on its thread
 *  moon     — over the moon, or holding it (the rocket's aim)
 *  wait     — the scene is busy (changing, a tornado, a jump, a title…): nothing can be done; a small hourglass turning over
 *             follows the pointer in place of the cursor (a cursor picture cannot move by itself)
 */
export type CursorState = 'arrow' | 'grab' | 'grabbing' | 'shake' | 'pull' | 'moon' | 'point' | 'spin'

/** the busy cursor: its size (px) and how often it turns over (a second) */
export const WAIT_CURSOR = { size: 30, speed: 0.8 }

export class Cursors {
  state: CursorState = 'arrow'
  /** is a button or finger down (so a held globe is held by this hand, not set down by the experience itself) */
  down = false
  constructor() {
    addEventListener('pointermove', (e) => { this.at.x = e.clientX; this.at.y = e.clientY }, { capture: true, passive: true })
    addEventListener('pointerdown', () => { this.down = true }, { capture: true })
    addEventListener('pointerup', () => { this.down = false }, { capture: true })
    addEventListener('pointercancel', () => { this.down = false }, { capture: true })
    // (the pictures are fetched now, so the first change of cursor never shows a blank)
    for (const k of ['arrow', 'grab', 'grabbing', 'shake', 'pull', 'moon', 'close', 'point', 'spin']) new Image().src = cursorUrl(k)
    document.body.dataset.cursor = 'arrow'
  }
  set(s: CursorState) {
    if (s === this.state) return
    this.state = s
    if (!this.busy) document.body.dataset.cursor = s
  }
  /** the scene busy: the waiting cursor shown over everything else the hand would be doing, until it is free again */
  private busy = false
  private waitEl: HTMLDivElement | null = null
  private at = { x: -100, y: -100 }
  lock(on: boolean) {
    if (on === this.busy) return
    this.busy = on
    document.body.dataset.cursor = on ? 'wait' : this.state
    const el = this.waitElement()
    el.style.opacity = on ? '1' : '0'
  }
  private waitElement() {
    if (this.waitEl) return this.waitEl
    const d = document.createElement('div'); d.className = 'wait-cursor'
    // an hourglass, Limbo-style (black, a pale rim): it rests, then turns over
    d.innerHTML = `<svg viewBox="0 0 40 40" width="100%" height="100%"><g fill="#050505" stroke="#e8e8e8" stroke-width="1.6" stroke-linejoin="round"><rect x="10" y="5" width="20" height="3.2" rx="1.2"/><rect x="10" y="31.8" width="20" height="3.2" rx="1.2"/><path d="M12.5 8.2h15c0 6-4.6 8.6-5.8 11.8 1.2 3.2 5.8 5.8 5.8 11.8h-15c0-6 4.6-8.6 5.8-11.8-1.2-3.2-5.8-5.8-5.8-11.8z"/></g></svg>`
    d.style.cssText = `position:fixed;left:0;top:0;width:${WAIT_CURSOR.size}px;height:${WAIT_CURSOR.size}px;pointer-events:none;z-index:99998;opacity:0;transition:opacity .15s;will-change:transform`
    document.body.appendChild(d); this.waitEl = d
    const svg = d.firstElementChild as SVGElement
    let turn = 0, last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now
      if (this.busy) { turn += dt * WAIT_CURSOR.speed; const k = Math.min(1, Math.max(0, ((turn % 1) - 0.55) / 0.45)), e = k * k * (3 - 2 * k); svg.style.transform = `rotate(${(Math.floor(turn) + e) * 180}deg)` } // (a rest, then an eased half turn)
      d.style.width = d.style.height = `${WAIT_CURSOR.size}px`
      d.style.transform = `translate(${this.at.x - WAIT_CURSOR.size / 2}px, ${this.at.y - WAIT_CURSOR.size / 2}px)`
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    return d
  }
}
