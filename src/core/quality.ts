import { LITE } from './lite'
/**
 * One place that decides how heavy the rendering is. Phones and tablets get the "low" tier;
 * add ?quality=low or ?quality=high to the address to force one (handy for testing on a desktop).
 */
export interface Quality {
  tier: 'low' | 'high'
  /** cap on the device pixel ratio */
  maxPixelRatio: number
  /** lower the resolution automatically when the frame rate drops */
  adaptive: boolean
  /** snow pieces inside the globe (WebGPU / WebGL2 fallback) */
  snowCount: [gpu: number, gl: number]
  /** physics steps per frame for the snow */
  snowSubsteps: number
  /** pieces drifting outside the globe */
  outsideCount: number
  /** fog veil in front of the globe */
  frontVeil: boolean
  /** the backdrop is drawn once into a texture of this size and reused */
  backdropSize: [w: number, h: number]
  /** repaint the backdrop every Nth frame (it barely moves) */
  backdropEvery: number
  /** smooth edges by multisampling the scene: keeps the small snow pieces separate and crisp */
  antialias: boolean
  /**
   * smooth edges with one screen pass (FXAA) instead. Cheaper, but it treats every small snow piece
   * as a jagged edge and smears neighbours into one another, so it is off by default.
   */
  fxaa: boolean
  /** lowest the resolution may be scaled to when the frame rate drops (fraction of maxPixelRatio) */
  minScale: number
  /** most megapixels drawn per frame: a bigger window (4K, ultrawide) is drawn smaller and stretched to fit */
  maxMegapixels: number
}

const LOW: Quality = {
  tier: 'low', maxPixelRatio: 1, maxMegapixels: 4, adaptive: true, snowCount: [24_000, 14_000], snowSubsteps: 1, outsideCount: 700,
  frontVeil: false, backdropSize: [640, 640], backdropEvery: 3, antialias: false, fxaa: false, minScale: 0.6,
}
const HIGH: Quality = {
  tier: 'high', maxPixelRatio: 1, maxMegapixels: 4, adaptive: true, snowCount: [90_000, 36_000], snowSubsteps: 2, outsideCount: 2400,
  frontVeil: true, backdropSize: [960, 600], backdropEvery: 3, antialias: true, fxaa: false, minScale: 0.7,
}

/** a smartphone (lite: the globe and the backdrop only) — the high tier's look, a little lighter where it does not show:
 *  16k flakes inside, moved once a frame, fewer flakes outside, the resolution let drop a little less far, the backdrop painted
 *  smaller and only every 9th frame (it barely moves), no multisampling, no fog veil in front, half the snow outside */
const PHONE: Quality = { ...HIGH, snowCount: [10_000, 10_000], snowSubsteps: 1, minScale: 0.6, backdropSize: [480, 300], backdropEvery: 9, antialias: false, frontVeil: false, outsideCount: 500 } // (lighter still: a phone lagged)

function detect(): Quality {
  const forced = new URLSearchParams(location.search).get('quality')
  if (forced === 'low') return LOW
  if (forced === 'high') return HIGH
  try { localStorage.removeItem('snowreel-quality') } catch { /* */ } // (a choice remembered by an earlier version: no longer kept)
  // (this very load comes from the slow-machine check — core/perf-probe.ts — finding the last one too slow: low, this
  // once; the mark is used up, so the next load is timed again)
  try { if (sessionStorage.getItem('snowreel-quality-once') === 'low') { sessionStorage.removeItem('snowreel-quality-once'); return LOW } } catch { /* */ }
  if (LITE) return PHONE // (a smartphone: not the low look — see PHONE)
  const coarse = matchMedia('(pointer: coarse)').matches
  const memory = (navigator as { deviceMemory?: number }).deviceMemory
  return coarse || (memory !== undefined && memory <= 4) ? LOW : HIGH
}

export const QUALITY = detect()
// (testing: any number in it can be set from the address, e.g. ?backdropEvery=2&maxPixelRatio=1&outsideCount=800)
{
  const q = new URLSearchParams(location.search), Q = QUALITY as unknown as Record<string, unknown>
  for (const [k, v] of q) if (typeof Q[k] === 'number' && !isNaN(+v)) Q[k] = +v
  for (const [k, v] of q) if (Array.isArray(Q[k])) Q[k] = v.split(/[x,]/).map(Number) // (?backdropSize=960x600)
  if (q.has('nobackdrop')) Q.backdropEvery = 1e9 // (?nobackdrop: drawn once, never again — core/test-switches.ts)
}
