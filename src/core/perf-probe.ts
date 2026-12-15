/**
 * Is this machine too slow for the full picture? Timed while the preloader holds the screen: the gaps between
 * frames (the whole scene is drawn behind it) are collected, the first second skipped (the page still settling),
 * and their median — not their average: one frame that waits on a shader would pull an average up — taken over
 * `frames` frames. Under `minFps` the machine is slow: the page loads again at once on the low setting — still in
 * the preloader, before anything is seen. Nothing is remembered: every load is timed afresh, dev or production,
 * with ?debug or without.
 */
export const PERF_PROBE = { on: true, minFps: 40, frames: 90, skip: 1 }

export const QUALITY_KEY = 'snowreel-quality-once'

export class PerfProbe {
  private gaps: number[] = []
  private last = 0
  private start = 0
  private raf = 0
  private done = false
  /** the median frame rate measured (0 until known) */
  fps = 0

  /** starts timing; `onSlow` is called once, if the machine turns out slow */
  run(onSlow: (fps: number) => void) {
    if (!PERF_PROBE.on) return
    this.start = this.last = performance.now()
    const step = (t: number) => {
      if (this.done) return
      const gap = t - this.last
      this.last = t
      // (the first second skipped; a gap over half a second is the tab hidden or a pause, not the machine)
      if (t - this.start > PERF_PROBE.skip * 1000 && gap < 500) this.gaps.push(gap)
      if (this.gaps.length >= PERF_PROBE.frames) {
        const s = [...this.gaps].sort((a, b) => a - b)
        this.fps = 1000 / s[s.length >> 1]
        this.stop()
        if (this.fps < PERF_PROBE.minFps) onSlow(this.fps)
        return
      }
      this.raf = requestAnimationFrame(step)
    }
    this.raf = requestAnimationFrame(step)
  }

  stop() { this.done = true; cancelAnimationFrame(this.raf) }
}
