import { LITE } from './lite'
// Single source of truth: drives the scene, the share URL and the UI.

/** the scenes: the first four come by shaking the globe; the rest only by their own triggers (SECRET_SCENES) */
export const SCENES = ['crooked', 'plasma', 'woods', 'cabin', 'snowman', 'rocket', 'musicbox', 'lighthouse', 'clocktower', 'igloo', 'modelhouse', 'emerald', 'scrooge', 'polar', 'homealone', 'wonka', 'neverending', 'nightmare'] as const
/** scenes found only by their own secret (never in the random rotation) */
export const SECRET_SCENES: readonly string[] = ['emerald', 'scrooge', 'polar', 'homealone', 'wonka', 'neverending', 'nightmare']
/** one kind of snow: white paper scraps */
export const SNOWS = ['paper'] as const
export const SKIES = ['limbo', 'crimson', 'midnight', 'gilded', 'aurora'] as const
export const BASES = ['lacquer', 'gold', 'wood', 'onyx'] as const
export const GLASSES = ['clear', 'frosted', 'tinted'] as const
export const LIQUIDS = ['light', 'classic', 'thick'] as const

export type SceneId = (typeof SCENES)[number]
export type SnowId = (typeof SNOWS)[number]
export type SkyId = (typeof SKIES)[number]
export type BaseId = (typeof BASES)[number]
export type GlassId = (typeof GLASSES)[number]
export type LiquidId = (typeof LIQUIDS)[number]

export interface GlobeConfig {
  scene: SceneId
  seed: number
  snow: SnowId
  density: number // 0.1 – 1
  sky: SkyId
  base: BaseId
  glass: GlassId
  engraving: string
  to: string
  from: string
  message: string
  liquid: LiquidId
}

export const LIMITS = { engraving: 24, to: 32, from: 32, message: 140 }

export const defaultConfig = (): GlobeConfig => ({
  scene: 'woods',
  seed: 0x8f2a,
  snow: 'paper',
  density: 0.1,
  sky: 'limbo',
  base: 'onyx',
  glass: 'clear',
  engraving: 'SNOWREEL',
  to: '',
  from: '',
  message: '',
  liquid: 'classic',
})

// ---------- seeded RNG ----------
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T>(arr: readonly T[], r: () => number) => arr[Math.floor(r() * arr.length)]

/** Shake result: new world (scene, sky, snow, seed); personal fields are kept. */
/** the ordinary scenes still to come, in a shuffled order: every one is shown once before any comes again (a new
 *  shuffle when it runs out — the first visit's own scene counted as seen, and never the same one twice running) */
let bag: SceneId[] = []
/** the moon has been pulled down at least once: only then does the rocket come in the shaking round */
let moonPulled = false
export function markMoonPulled() { moonPulled = true }
function nextFromBag(current: SceneId, r: () => number): SceneId {
  const regular = SCENES.filter((s) => !SECRET_SCENES.includes(s) && (s !== 'rocket' || (moonPulled && !LITE))) as SceneId[] // (shaking: the ordinary scenes only — the rocket once the moon has been pulled; the secret ones come by their own triggers)
  if (!moonPulled) bag = bag.filter((s) => s !== 'rocket')
  if (!bag.length) {
    bag = [...regular] // (every round holds every scene there is — the one you started in too; only never twice in a row)
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] }
    if (bag.length > 1 && bag[bag.length - 1] === current) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]] // (not the one just seen first)
  }
  let next = bag.pop()!
  if (next === current && bag.length) { const other = bag.pop()!; bag.unshift(next); next = other } // (came back to it some other way: keep it for later)
  return next
}

/** the next shake's scene and seed, decided ahead (from the scene it was decided for), so it can be built and compiled
 *  out of sight before the shake comes — a scene built at the shake stops the picture while its shaders compile */
let ahead: { from: SceneId; cfg: GlobeConfig } | null = null
export function peekRandom(cfg: GlobeConfig): GlobeConfig {
  if (!ahead || ahead.from !== cfg.scene) ahead = { from: cfg.scene, cfg: roll(cfg) }
  return ahead.cfg
}
export function randomize(cfg: GlobeConfig): GlobeConfig {
  if (ahead && ahead.from === cfg.scene && (ahead.cfg.scene !== 'rocket' || moonPulled)) { const n = { ...cfg, scene: ahead.cfg.scene, seed: ahead.cfg.seed, snow: ahead.cfg.snow }; ahead = null; return n }
  ahead = null
  return roll(cfg)
}
function roll(cfg: GlobeConfig): GlobeConfig {
  const r = rng((Math.random() * 2 ** 32) >>> 0)
  const scene: SceneId = nextFromBag(cfg.scene, r)
  return {
    ...cfg,
    scene,
    seed: Math.floor(r() * 0xffff),
    snow: pick(SNOWS, r),
  }
}

export const seedLabel = (seed: number) => seed.toString(16).toUpperCase().padStart(4, '0')

// ---------- URL encoding (link-only sharing, no backend) ----------
const KEYS: (keyof GlobeConfig)[] = [
  'scene', 'seed', 'snow', 'density', 'sky', 'base', 'glass', 'engraving', 'to', 'from', 'message', 'liquid',
]

export function encode(cfg: GlobeConfig): string {
  const arr = KEYS.map((k) => {
    const v = cfg[k]
    if (k === 'density') return Math.round((v as number) * 100)
    return v
  })
  const bytes = new TextEncoder().encode(JSON.stringify(arr))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const oneOf = <T extends string>(list: readonly T[], v: unknown, fb: T): T =>
  list.includes(v as T) ? (v as T) : fb
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

export function decode(code: string): GlobeConfig | null {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const arr = JSON.parse(new TextDecoder().decode(bytes))
    if (!Array.isArray(arr)) return null
    const raw = Object.fromEntries(KEYS.map((k, i) => [k, arr[i]]))
    const d = defaultConfig()
    return {
      scene: oneOf(SCENES, raw.scene, d.scene),
      seed: Number.isFinite(raw.seed) ? (raw.seed as number) & 0xffff : d.seed,
      snow: oneOf(SNOWS, raw.snow, d.snow),
      density: Number.isFinite(raw.density) ? Math.min(1, Math.max(0.1, (raw.density as number) / 100)) : d.density,
      sky: oneOf(SKIES, raw.sky, d.sky),
      base: oneOf(BASES, raw.base, d.base),
      glass: oneOf(GLASSES, raw.glass, d.glass),
      engraving: str(raw.engraving, LIMITS.engraving),
      to: str(raw.to, LIMITS.to),
      from: str(raw.from, LIMITS.from),
      message: str(raw.message, LIMITS.message),
      liquid: oneOf(LIQUIDS, raw.liquid, d.liquid),
    }
  } catch {
    return null
  }
}

export function readFromUrl(): GlobeConfig | null {
  const m = location.hash.match(/g=([A-Za-z0-9_-]+)/)
  return m ? decode(m[1]) : null
}

