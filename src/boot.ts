/**
 * The page's first step: a smartphone gets the experience in its lite mode (src/core/lite.ts: the globe and the
 * backdrop, shaken with the phone, and a word that Snowreel is made for a computer); everything else gets it whole.
 * (If the phone can draw neither WebGPU nor WebGL2, src/mobile/mobile-globe.ts — a plain 2D globe — instead.) `?mobile` gives the lite mode anywhere; `?desktop` the whole experience anywhere.
 */
const q = new URLSearchParams(location.search)
// (smartphones only: an iPad or an Android tablet gets the whole experience)
const ua = navigator.userAgent
const tablet = /iPad|Tablet/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)) // (an iPad says Macintosh)
const phoneUA = !tablet && /iPhone|iPod|Mobile/i.test(ua) // (Android phones say Mobile; Android tablets do not)
const smallTouch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches && Math.min(screen.width, screen.height) < 700 // (a phone that says otherwise: touch only, and small)
const mobile = q.has('mobile') || (!q.has('desktop') && (phoneUA || smallTouch))
if (mobile) (window as unknown as { __snowreelLite: boolean }).__snowreelLite = true // (the same experience, lite: the globe and the backdrop only — src/core/lite.ts)
{
  // (the texture decoder, asked for with the page, as it was)
  for (const f of ['basis_transcoder.wasm', 'basis_transcoder.js']) { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'fetch'; l.crossOrigin = 'anonymous'; l.href = `${import.meta.env.BASE_URL}basis/${f}`; document.head.append(l) }
  void import('./main')
}
