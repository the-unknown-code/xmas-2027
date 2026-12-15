/** Brave hides where the window is on the screen (its fingerprinting protection), so shaking the window can never be
 *  seen there. In its place: grab the empty dark around the globe and drag it quickly side to side (or up and down) —
 *  the page jolts with it, as a shaken frame would, and it counts as the window shaken.
 *  on: tried at all · onlyBrave: only in Brave (off: in every browser, to try it) · gain: how far a drag counts (× the
 *  pointer's px) · jolt: how much the page itself jumps with each swing (× the drag, px) · joltMax (px) · back: how fast
 *  it springs back (a second). Add ?brave to the address to try it in any browser. */
export const FRAME_SHAKE = { on: true, onlyBrave: true, gain: 1, jolt: 0.12, joltMax: 14, back: 14 }

export const isBrave = !!(navigator as { brave?: unknown }).brave || new URLSearchParams(location.search).has('brave')

/** the frame's own offset (px), dragged about: added to the window's place by WindowShake, so its swings count */
export const frameOffset = { x: 0, y: 0 }

export class FrameShake {
  private down = false
  private jx = 0
  private jy = 0
  private raf = 0
  /** `onGlobe`: whether this point of the screen is on the globe (a drag there is the globe's own) · `el`: what jolts */
  constructor(private onGlobe: (x: number, y: number) => boolean, private el: HTMLElement) {}

  static get live() { return FRAME_SHAKE.on && (isBrave || !FRAME_SHAKE.onlyBrave) }

  start() {
    addEventListener('pointerdown', (e) => { this.down = FrameShake.live && e.button === 0 && !this.onGlobe(e.clientX, e.clientY) && (e.target as Element)?.tagName === 'CANVAS' })
    addEventListener('pointerup', () => (this.down = false))
    addEventListener('pointercancel', () => (this.down = false))
    addEventListener('pointermove', (e) => {
      if (!this.down || !e.buttons) return
      const F = FRAME_SHAKE
      frameOffset.x += e.movementX * F.gain
      frameOffset.y += e.movementY * F.gain
      const m = F.joltMax
      this.jx = Math.max(-m, Math.min(m, this.jx + e.movementX * F.jolt))
      this.jy = Math.max(-m, Math.min(m, this.jy + e.movementY * F.jolt))
      if (!this.raf) this.raf = requestAnimationFrame(this.settle)
    })
    return this
  }

  /** the page springing back into place */
  private last = 0
  private settle = (now: number) => {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016
    this.last = now
    const k = Math.exp(-dt * FRAME_SHAKE.back)
    this.jx *= k; this.jy *= k
    if (Math.abs(this.jx) < 0.2 && Math.abs(this.jy) < 0.2) { this.jx = this.jy = 0; this.el.style.transform = ''; this.raf = 0; this.last = 0; return }
    this.el.style.transform = `translate(${this.jx.toFixed(1)}px, ${this.jy.toFixed(1)}px)`
    this.raf = requestAnimationFrame(this.settle)
  }
}
