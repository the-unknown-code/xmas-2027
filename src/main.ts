// (debug aid: the last errors and warnings, readable from the console as window.__logs)
{ const logs: string[] = ((window as any).__logs = []); for (const k of ['error', 'warn'] as const) { const f = console[k].bind(console); console[k] = (...a: unknown[]) => { logs.push(k + ': ' + a.map(String).join(' ').slice(0, 600)); if (logs.length > 40) logs.shift(); f(...a) } } }
import '@fontsource/bodoni-moda/latin-400.css' // (Bodoni Moda, OFL: the opening title's words where there is no Didot)
import '@fontsource/fragment-mono/latin-400.css' // (Fragment Mono, OFL: the small top-left line)
import { FilmFonts } from './ui/film-fonts'
import './styles/style.css'
// dev only (?report): every error, then what this browser can do and whether it got going, sent to the dev server
if (import.meta.hot && new URLSearchParams(location.search).has('report')) {
  const send = (kind: string, d: object) => import.meta.hot!.send('browser-report', { kind, ua: navigator.userAgent, ...d })
  addEventListener('error', (e) => send('error', { msg: String(e.message), at: `${e.filename}:${e.lineno}` }))
  addEventListener('unhandledrejection', (e) => send('rejection', { msg: String((e.reason as Error)?.stack || e.reason).slice(0, 800) }))
  // a profiler: every method of the experience and of the objects it holds is timed; calls over 8 ms are kept
  const slow: [string, number][] = []
  const wrapAll = (obj: any, label: string) => {
    if (!obj || typeof obj !== 'object') return
    let proto = Object.getPrototypeOf(obj)
    while (proto && proto !== Object.prototype) {
      for (const k of Object.getOwnPropertyNames(proto)) {
        const d = Object.getOwnPropertyDescriptor(proto, k)
        if (k === 'constructor' || !d || typeof d.value !== 'function' || Object.prototype.hasOwnProperty.call(obj, k)) continue
        const f = d.value
        obj[k] = function (this: unknown, ...args: unknown[]) {
          const t = performance.now(), r = f.apply(this, args), ms = performance.now() - t
          if (ms > 8) slow.push([`${label}.${k}`, Math.round(ms)])
          return r
        }
      }
      proto = Object.getPrototypeOf(proto)
    }
  }
  const profile = () => {
    const xp = (window as any).xp
    if (!xp || xp.__wrapped) return
    xp.__wrapped = true
    for (const [k, v] of Object.entries(xp)) if (v && typeof v === 'object' && !(v as any).isObject3D && !ArrayBuffer.isView(v) && !Array.isArray(v) && k !== 'renderer' && k !== 'scene') wrapAll(v, k)
    wrapAll(xp, 'xp')
    const r = xp.renderer
    for (const k of ['_pipelines', '_textures', '_bindings', '_nodes', '_geometries', '_attributes', 'backend']) wrapAll(r?.[k], 'three' + k)
  }
  // a command from the dev server: a tour of the scenes, each held `hold` s, its frames timed separately
  import.meta.hot.on('report-cmd', async (c: { tour?: string[]; hold?: number; id?: number }) => {
    const xp = (window as any).xp
    if (!xp || !c.tour) return
    // (first, every scene warmed — as production waits for before it opens)
    const w0 = performance.now()
    while ((xp.warm?.queue?.length || xp.warm?.cur) && performance.now() - w0 < 120000) await new Promise((r) => setTimeout(r, 250))
    send('tour-start', { id: c.id, scenes: c.tour, warmWaitMs: Math.round(performance.now() - w0), rehearsal: (window as any).__rehearsal ?? null, warmLeft: (xp.warm?.queue?.length ?? -1) })
    profile()
    for (const scene of c.tour) {
      const d: number[] = []; let l = performance.now(), on = true
      const f = (t: number) => { d.push(t - l); l = t; if (on) requestAnimationFrame(f) }
      const t0 = performance.now()
      slow.length = 0
      xp.set({ scene }); requestAnimationFrame(f)
      await new Promise((r) => setTimeout(r, (c.hold ?? 6) * 1000)); on = false
      const s = [...d].sort((a, b) => a - b), n = s.length
      const big = d.map((x, i) => [i, x]).filter(([, x]) => x > 50).map(([i, x]) => [Math.round(d.slice(0, i).reduce((a, b) => a + b, 0)), Math.round(x)])
      send('tour-scene', { id: c.id, scene, got: xp.cfg.scene, fps: Math.round(1000 * n / d.reduce((a, b) => a + b, 0)), p50: +s[n >> 1].toFixed(1), p95: +s[Math.floor(n * 0.95)].toFixed(1), stalls: big.slice(0, 8), stallMs: Math.round(d.filter((x) => x > 50).reduce((a, b) => a + b, 0)), ms: Math.round(performance.now() - t0), slowCalls: [...slow].sort((a, b) => b[1] - a[1]).slice(0, 10) })
    }
    send('tour-end', { id: c.id })
  })
  // every 5 s: how the frames went (and when the experience became ready)
  const dts: number[] = []; let last = performance.now(), readyAt = 0
  const tick = (t: number) => { dts.push(t - last); last = t; if (!readyAt && (window as any).xp?.phase === 'idle') { readyAt = t; send('ready', { ms: Math.round(t) }) } requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  setInterval(() => {
    if (!dts.length) return
    const d = dts.splice(0), s = [...d].sort((a, b) => a - b), n = s.length, sum = d.reduce((a, b) => a + b, 0)
    const xp = (window as any).xp
    send('frames', { scene: xp?.cfg?.scene, phase: xp?.phase, fps: Math.round(1000 * n / sum), p50: +s[n >> 1].toFixed(1), p95: +s[Math.floor(n * 0.95)].toFixed(1), worst: s.slice(-3).map((x) => Math.round(x)), over50: d.filter((x) => x > 50).length, canvas: [xp?.renderer?.domElement?.width, xp?.renderer?.domElement?.height], dpr: devicePixelRatio })
  }, 5000)
  setTimeout(async () => {
    const xp = (window as any).xp, a = await (navigator as any).gpu?.requestAdapter?.().catch(() => null)
    let fr = 0; const t0 = performance.now(); await new Promise<void>((r) => { const f = () => { fr++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r() }; requestAnimationFrame(f) })
    send('status', { webgpu: !!a, backend: xp?.renderer?.backend?.isWebGPUBackend ? 'webgpu' : xp?.renderer ? 'webgl2' : 'none', phase: xp?.phase, scene: xp?.cfg?.scene, fps: Math.round(fr / 2), logs: ((window as any).__logs || []).slice(-15), fallback: !!document.querySelector('.fallback'), initError: (window as any).__initError?.slice(0, 600) ?? null })
  }, 25000)
}
import { prefetchTextures } from './assets/ktx'
import { IS_SAFARI } from './core/util'
import { defaultConfig, readFromUrl } from './core/config'
import { Experience } from './core/experience'
import { PerfProbe, QUALITY_KEY } from './core/perf-probe'
import { QUALITY } from './core/quality'
import { UI } from './ui/ui'
import { Preloader } from './ui/preloader'
import { MouseTrail } from './ui/mouse-trail'
import { ClickSparks } from './ui/click-sparks'
import { consoleLogo } from './ui/console-logo'
import { LITE } from './core/lite'
import { FpsMeter } from './ui/fps-meter'

prefetchTextures() // (the pictures start downloading now, while the graphics engine starts)

const canvas = document.querySelector<HTMLCanvasElement>('#webgl')!
document.body.classList.add('pre-open', 'intro-hold') // (the picture kept hidden until the opening has made it black, and the page's chrome until the opening shot ends: style.css)
// A visit always opens on the dark woods. Only a gift link (one carrying a message) opens its own globe.
const fromUrl = readFromUrl()
const isGift = !!fromUrl && !!(fromUrl.from || fromUrl.message)
const cfg = isGift ? fromUrl! : defaultConfig()
if (location.hash) history.replaceState(null, '', location.pathname + location.search) // (no id left in the address)

// __PROF_START (temporary: ?prof — where the preloader stalls)
if (new URLSearchParams(location.search).has('prof')) { const P: any = ((window as any).__prof = { t0: Date.now(), lt: [], gaps: [], marks: [] }); try { new PerformanceObserver((l) => { for (const e of l.getEntries()) P.lt.push([Math.round(performance.timeOrigin + e.startTime - P.t0), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: true }) } catch {} }
// __PROF_END
const preloader = new Preloader()
consoleLogo() // (Santa's face in the console, for whoever looks there)
const trail = LITE ? null : new MouseTrail() // (a phone: no trail)
new ClickSparks() // (a burst of sparks wherever a click is let go)
const wantPanel = !import.meta.env.PROD && new URLSearchParams(location.search).has('debug') // (the tuning panel shown: never in production)
const xp = new Experience(canvas, cfg)
if (new URLSearchParams(location.search).has('fps')) {
  // (and how many shaders were made while drawing — each one a stall, the likely freezes — against those made ahead)
  const made = { during: 0, ahead: 0, last: 0 }
  let wrapped: unknown = null
  const watch = () => {
    const B = (xp as unknown as { renderer: { backend: Record<string, (...a: unknown[]) => unknown> } }).renderer.backend
    if (!B || wrapped === B) return
    wrapped = B
    for (const [k, at] of [['createRenderPipeline', 1], ['createComputePipeline', 2]] as const) {
      const f = B[k].bind(B)
      B[k] = (...a: unknown[]) => { const ahead = Array.isArray(a[at]); if (ahead) made.ahead++; else { made.during++; made.last = performance.now() / 1000 } return f(...a) }
    }
  }
  new FpsMeter(() => { watch(); return `${xp.isWebGPU ? 'WebGPU' : 'WebGL2'} · ${Math.round(xp.snowCount / 1000)}k snow · ${(xp as unknown as { cfg: { scene: string } }).cfg.scene}\nshaders made while drawing ${made.during}${made.during ? ` (last at ${made.last.toFixed(1)} s)` : ''} · ahead ${made.ahead}` }, () => xp.tickMs)
}
const audioReady = LITE ? Promise.resolve() : xp.prefetchAudio() // (voices and music too, behind the pictures)
if (trail) {
  trail.overGlobe = (x, y) => !xp.tutorial.active && xp.overGlobe(x, y) // (drawing on the globe leaves a line on the glass)
  trail.globeCircle = () => xp.globeCircle()
  trail.onStroke = (s) => xp.drawnOnGlass(s) // (an ∞ drawn on the glass: The NeverEnding Story)
  trail.onSmear = (v, pan) => xp.sound.smear(v, pan) // (and the finger squeaks on it)
}
xp.onProgress = (k, what) => { const P = (window as any).__prof; if (P) P.marks.push([Date.now() - P.t0, +k.toFixed(3), what]); preloader.set(k, what) } // __PROF
try {
  await xp.init()
  // the panel's values (the defaults exported from it, then anything saved in this browser) applied NOW — before any
  // scene is built — so the values read only when a thing is built (sizes, counts, the backdrop's seed…) are the
  // exported ones too, on every visit, with or without ?debug (the panel is built hidden without it)
  await import('./ui/debug').then((m) => m.initDebug(xp, wantPanel))
  preloader.set(0.6, 'Scenes')
  // (too slow a machine for the full picture: found out now, behind the preloader — it is put on the low setting and
  // the page loads again at once, before anything is seen; not remembered: every load is timed again)
  const probe = new PerfProbe()
  if (QUALITY.tier === 'high' && !LITE && !new URLSearchParams(location.search).has('quality')) probe.run(() => {
    try { sessionStorage.setItem(QUALITY_KEY, 'low') } catch { return } // (nowhere to mark it: no reload, or it would loop)
    location.reload()
  })
  // (every scene built and compiled while the preloader holds the screen, and Santa's lines fetched — in production the
  // loader waits for all of it, so nothing compiles or loads mid-play; in dev it gives up after 5 s)
  // (lite, on a phone: only the scene in view is built; the others come when shaken to)
  if (!LITE) await Promise.all([xp.warmAll(import.meta.env.PROD || (window as any).__prof ? 90 : 5) /* __PROF */, audioReady])
  if (IS_SAFARI && !LITE) void FilmFonts.load().then(() => xp.filmTitle.preload(xp.renderer)) // (once each film's font is in) // (Safari only: every film's title uploaded now, not when it comes)
  if (IS_SAFARI && !LITE) await xp.rehearse(['cabin', 'snowman', 'rocket', 'musicbox', 'lighthouse', 'clocktower', 'igloo', 'emerald', 'scrooge', 'polar', 'homealone', 'wonka', 'neverending', 'nightmare']) // (Safari only: see rehearse())
  if (!LITE) await xp.warmFirsts() // (the title's ink and the clock menu: compiled now, not when first seen)
  probe.stop() // (not finished by now — the tab hidden while it loaded, say: no reload once the experience is on screen)
  await preloader.done((on) => { xp.sound.setEnabled(on); if (on) xp.openingSound.welcome() }) // (with the choice of sound under the globe)
  if (preloader.stirred) xp.secretsFound.add('E01') // (a secret: the loading globe stirred before the world was built)
  if (!LITE) xp.filmTitle.warm() // (every film's title painted ahead, while idle: none stops the picture when it comes)
} catch (err) {
  console.error(err)
  ;(window as any).__initError = String((err as Error)?.stack || err) // (readable when debugging)
  void preloader.done()
  if (LITE) { void import('./mobile/mobile-globe').then((m) => m.startMobile()); throw err } // (a phone that can draw neither: the plain 2D globe)
  document.body.insertAdjacentHTML('beforeend',
    '<div class="fallback"><p>This experience needs WebGPU or WebGL2.<br/>Try a recent Chrome, Safari or Firefox.</p></div>')
  throw err
}
if (LITE) void import('./mobile/lite-overlay').then((m) => m.startLite(xp)) // (a phone: the globe and its words, no chrome)
else new UI(xp).start(isGift)

// The tuning panel opens with ?debug. Its defaults, and settings saved with its Save button in this browser,
// are applied on every visit, panel or not (the panel is then built hidden).
if (wantPanel) (window as any).xp = xp // (testing, from the console)

// handy for tweaking in the console
if (!import.meta.env.PROD) (window as unknown as { xp: Experience }).xp = xp
