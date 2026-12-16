/** a phone or tablet: the same globe and backdrop, nothing else — no films, menu, hints, tutorial, chrome or voices
 *  (set by src/boot.ts before the experience loads; `?mobile` forces it, `?desktop` turns it off) */
export const LITE = typeof window !== 'undefined' && !!(window as unknown as { __snowreelLite?: boolean }).__snowreelLite

/** a phone's view: how much farther back the camera stands than on a computer (1 = the same) */
export const LITE_VIEW = { zoomOut: 1.1, up: 0.3, moonX: -0.07, moonY: 0.87, band: 0.24 }
/** (moonX, moonY: where the moon hangs on a phone held upright — across, in screen heights from the middle, and up, 0 … 1;
 *  on a computer it is far out to the left, off a phone's narrow picture) */
/** (up: how far the globe is raised in the picture on a phone held upright, toward the top — the words sit under it) */
/** (band: a phone held upright — the black band along the foot that holds the words, as a share of the screen's height; the
 *  picture is drawn only above it, a smaller canvas) */

/** the band, in pixels, for a screen this tall (none on a phone turned sideways) */
export function liteBand(fullH: number) { return LITE && innerWidth < fullH ? Math.round(fullH * LITE_VIEW.band) : 0 }
// (the band made real: on a phone the window is said to be only as tall as the picture above it — every sum the experience
//  makes from the window's height, where a touch lands, where a ribbon goes, then fits the smaller canvas, untouched)
if (LITE) {
  const d = Object.getOwnPropertyDescriptor(window, 'innerHeight') ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), 'innerHeight')
  if (d?.get) { const full = d.get; Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => { const h = full.call(window) as number; return h - liteBand(h) } }) }
}

/** a phone: now and then a gold ribbon shows what can be done — round the base (and the globe turns: spin it), then up round
 *  the glass (and it hops: lift it) — first after `first` s, then every `every` s, not while it is being handled (`calm` s) */
export const LITE_HINTS = { on: true, first: 6, every: 14, calm: 4 }
