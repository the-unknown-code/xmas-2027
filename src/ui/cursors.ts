/**
 * The pointer, Limbo-style: hand-cut black silhouettes with a pale rim (public/cursors/*.svg). The experience says what
 * the hand is doing; the page's style sheet shows the matching cursor (see style.css, body[data-cursor]).
 *  arrow    — nothing under it
 *  grab     — over something that can be taken (the globe, an ornament, a ball on the floor)
 *  grabbing — holding it
 *  shake    — holding the globe and shaking it hard
 *  pull     — pulling an ornament down on its thread
 *  moon     — over the moon, or holding it (the rocket's aim)
 */
export type CursorState = 'arrow' | 'grab' | 'grabbing' | 'shake' | 'pull' | 'moon'

export class Cursors {
  state: CursorState = 'arrow'
  /** is a button or finger down (so a held globe is held by this hand, not set down by the experience itself) */
  down = false
  constructor() {
    addEventListener('pointerdown', () => { this.down = true }, { capture: true })
    addEventListener('pointerup', () => { this.down = false }, { capture: true })
    addEventListener('pointercancel', () => { this.down = false }, { capture: true })
    // (the pictures are fetched now, so the first change of cursor never shows a blank)
    for (const k of ['arrow', 'grab', 'grabbing', 'shake', 'pull', 'moon', 'close', 'point']) new Image().src = `${import.meta.env.BASE_URL}cursors/${k}.svg`
    document.body.dataset.cursor = 'arrow'
  }
  set(s: CursorState) {
    if (s === this.state) return
    this.state = s
    document.body.dataset.cursor = s
  }
}
