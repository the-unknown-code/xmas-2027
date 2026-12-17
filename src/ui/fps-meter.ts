import { TEST_ON } from '../core/test-switches'

/**
 * ?fps: a small readout in the top left corner, for timing the page on a device (a phone) — frames a second, the worst
 * frame of the last few seconds, how many frames came late, how long the page's own work took each frame (js), how it is drawn (WebGPU or WebGL2) and with how much snow,
 * and which test switches are on (core/test-switches.ts). It times the browser's own frames, whatever draws them.
 */
export class FpsMeter {
  private el = document.createElement('div')
  private last = 0
  private times: number[] = [] // (frame lengths, ms, of the last few seconds)
  private shownAt = 0
  private long: string[] = [] // (the last few frames that froze the picture: how long, and when)

  private js: number[] = [] // (the page's own work each frame, ms)
  constructor(private describe: () => string, private work: () => number = () => 0) {
    const s = this.el.style
    Object.assign(s, { position: 'fixed', left: '8px', top: '8px', zIndex: '99999', font: '12px/1.4 monospace', color: '#fff', background: 'rgba(0,0,0,0.65)', padding: '6px 8px', borderRadius: '6px', pointerEvents: 'none', whiteSpace: 'pre' })
    document.body.appendChild(this.el)
    requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    if (this.last) { const d = now - this.last; this.times.push(d); this.js.push(this.work()); if (d > 100) { this.long.unshift(`${d.toFixed(0)} ms at ${(now / 1000).toFixed(1)} s`); this.long.length = Math.min(this.long.length, 4) } }
    this.last = now
    if (this.times.length > 240) { this.times.splice(0, this.times.length - 240); this.js.splice(0, this.js.length - 240) } // (about 4 s at 60)
    if (now - this.shownAt > 500 && this.times.length > 10) {
      this.shownAt = now
      const t = this.times, avg = t.reduce((a, b) => a + b, 0) / t.length, worst = Math.max(...t)
      const late = t.filter((x) => x > 20).length, dropped = t.filter((x) => x > 34).length // (a little late; a whole frame or more missed, at 60)
      const js = this.js, jsAvg = js.reduce((a, b) => a + b, 0) / js.length, jsLate = js.filter((x) => x > 12).length
      this.el.textContent = `${(1000 / avg).toFixed(0)} fps · worst ${worst.toFixed(0)} ms · late ${late} · dropped ${dropped} /${t.length}\njs ${jsAvg.toFixed(1)} ms · max ${Math.max(...js).toFixed(0)} · over 12 ms ${jsLate}\n${this.describe()}\noff: ${TEST_ON.length ? TEST_ON.join(' ') : 'nothing'}${this.long.length ? '\nfroze: ' + this.long.join(' · ') : ''}`
    }
    requestAnimationFrame(this.frame)
  }
}
