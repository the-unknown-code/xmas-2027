// (debug aid: the last errors and warnings, readable from the console as window.__logs)
{ const logs: string[] = ((window as any).__logs = []); for (const k of ['error', 'warn'] as const) { const f = console[k].bind(console); console[k] = (...a: unknown[]) => { logs.push(k + ': ' + a.map(String).join(' ').slice(0, 600)); if (logs.length > 40) logs.shift(); f(...a) } } }
import './styles/style.css'
import { passwordGate } from './ui/password-gate'
import { defaultConfig, readFromUrl } from './core/config'
import { Experience } from './core/experience'
import { UI } from './ui/ui'
import { Preloader } from './ui/preloader'
import { MouseTrail } from './ui/mouse-trail'
import { LivingFavicon } from './ui/living-favicon'

// production: nothing loads until the password is given (remembered in this browser afterwards)
if (import.meta.env.PROD) await passwordGate()

const canvas = document.querySelector<HTMLCanvasElement>('#webgl')!
// A visit always opens on the dark woods. Only a gift link (one carrying a message) opens its own globe.
const fromUrl = readFromUrl()
const isGift = !!fromUrl && !!(fromUrl.from || fromUrl.message)
const cfg = isGift ? fromUrl! : defaultConfig()
if (location.hash) history.replaceState(null, '', location.pathname + location.search) // (no id left in the address)

const preloader = new Preloader()
const trail = new MouseTrail()
const xp = new Experience(canvas, cfg)
trail.overGlobe = (x, y) => xp.overGlobe(x, y) // (drawing on the globe leaves a line on the glass)
trail.globeCircle = () => xp.globeCircle()
trail.onStroke = (s) => xp.drawnOnGlass(s) // (an ∞ drawn on the glass: The NeverEnding Story)
trail.onSmear = (v, pan) => xp.sound.smear(v, pan) // (and the finger squeaks on it)
new LivingFavicon().start() // (the Snowreel mark in the tab, its reel turning)
xp.onProgress = (k, what) => preloader.set(k, what)
try {
  await xp.init()
  preloader.set(0.6, 'Scenes')
  // (every scene built and compiled while the preloader holds the screen, and Santa's lines fetched — in production the
  // loader waits for all of it, so nothing compiles or loads mid-play; in dev it gives up after 5 s)
  await Promise.all([xp.warmAll(import.meta.env.PROD ? 90 : 5), xp.prefetchVoices()])
  await preloader.done()
  xp.filmTitle.warm() // (every film's title painted ahead, while idle: none stops the picture when it comes)
} catch (err) {
  console.error(err)
  ;(window as any).__initError = String((err as Error)?.stack || err) // (readable when debugging)
  void preloader.done()
  document.body.insertAdjacentHTML('beforeend',
    '<div class="fallback"><p>This experience needs WebGPU or WebGL2.<br/>Try a recent Chrome, Safari or Firefox.</p></div>')
  throw err
}
new UI(xp).start(isGift)

// The tuning panel opens with ?debug. Its defaults, and settings saved with its Save button in this browser,
// are applied on every visit, panel or not (the panel is then built hidden).
const wantPanel = !import.meta.env.PROD && new URLSearchParams(location.search).has('debug') // (never in production)
if (wantPanel) (window as any).xp = xp // (testing, from the console)
// (always: the defaults are the panel's exported values, so the panel is built — hidden without ?debug — to apply them)
import('./ui/debug').then((m) => m.initDebug(xp, wantPanel))

// handy for tweaking in the console
if (!import.meta.env.PROD) (window as unknown as { xp: Experience }).xp = xp
