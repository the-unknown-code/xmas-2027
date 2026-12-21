import * as THREE from 'three/webgpu'
import { ktx } from '../assets/ktx'
import { cameraPosition, dFdx, dFdy, exp, float, floor, fract, hash, max, mix, rtt, screenUV, sin, uv, smoothstep, step, texture, time, uniform, uniformArray, vec2, vec3, vec4, Fn, If } from 'three/tsl'
import type { SkyId } from '../core/config'
import { Beasts, BEAST_SEGS, RUNNER, OWL, NEAR, MID } from './beasts'
import { SPRITE_SETS, SPRITE_SLOTS, WONKA_SPRITES, layoutSprites, type SpriteSetName } from './sprites'

/** height the ornaments hang from (1 = top of the picture) */
const PIVOT = 1.05
/** how high a hidden ornament waits, out of the top of the picture */
const HIDE_Y = 1.16
/** how many ornaments can hang in the backdrop (three to this many are used) */
const BALLS = 5
/**
 * The top of the snow on the ground at x (screen heights from the middle): the lit banks' edge, the
 * ground the trunks stand in and the animals walk on. One formula, used by the painting and to set
 * the animals' feet on it, so they always tread on snow and never on the mist above it.
 */
const groundAt = (x: any): any => float(0.3).add(sin(x.mul(2.3).add(1.7)).mul(0.022)).add(sin(x.mul(5.9).add(0.4)).mul(0.012)).add(sin(x.mul(11.3).add(2.2)).mul(0.006)).sub(x.abs().mul(0.04))
/** the sequoias' depths, far to near: how many places for a trunk across the picture, half-width, tone (as a share of `landTone`), softness of the edge, chance a place is empty */
const DEPTHS: [number, number, number, number, number][] = [[4, 0.05, 2.55, 0.009, 0.35], [3, 0.085, 1.47, 0.005, 0.3], [2, 0.15, 1.0, 0.008, 0.25]]
/** each depth of trunks must stay paler than the row of pines painted in front of it and darker than the one behind (the rule: tone follows depth) */
const TRUNK_TONE: [number, number][] = [[0.7, 0.95], [0.38, 0.5], [0.19, 0.34]]
/** the nearest sequoias (the front layer, one always in sight): how dark, as a share of their usual tone (1 = as before) */
/** a backdrop pixel's alpha read back on the CPU, without the 8 that marks 'the moon seen here' (see treesOut): what is left is the trees' nearness, and 4 more where the owl is */
const noMoon = (a: number) => (a >= 7.5 ? a - 8 : a)
export const SEQUOIA_FRONT = { tone: uniform(0.55) }
const TRUNKS = DEPTHS.reduce((n, d) => n + d[0], 0)
const trunkIndex = (d: number, k: number) => DEPTHS.slice(0, d).reduce((n, x) => n + x[0], 0) + k
/** segments in each ornament's rope */
const ROPE = 8
/** height of the little cap on top of each ornament, where the rope is tied */
const CAP = 0.02
/** the ornament ropes are elastic: how far a pull stretches them, how springy and bouncy they are, how they go
 *  slack and curl when the ball bounces up past its place, how they thin when stretched, and the fling away */
export const ROPE_FX = { travel: 0.2, noteTravel: 0.05, noteStiff: 520, stiff: 170, damp: 3.2, buckle: 1, thin: 1, fling: 90, flyAccel: 3, flySize: 1.3 }
import { LIGHT } from '../render/materials'
import { SkyRider, SKY_RIDER } from '../scenes/films/sky-rider'
import { OzBalloons, OZ_BALLOONS } from '../scenes/films/oz-balloons'
import { softCutout } from '../render/soft-cutout'
import { time as rTime, sin as rSin, texture as rTex, vec2 as rVec2, step as rStep } from 'three/tsl'
import { texNoise, texNoiseXYZ, noiseAny } from '../render/noise'
import { QUALITY } from '../core/quality'
import { LITE } from '../core/lite'

/** a new backdrop spreading in like the ink the page opens with (on a shake's new scene): how long it takes (s) — its
 *  edge, fingers and wash are the opening's own */
export const BACKDROP_SWAP = { time: 3.2 }
/** the Polar Express's northern lights over the backdrop: how strong they always are in its scene, how much a whistle
 *  brightens them, and how long that takes to fade (s) */
export const POLAR_AURORA = { base: 0.35, flare: 1.4, fade: 2.5 }
/** where the Nightmare scene's spider hangs: its ornament moved to between `left` and `right` of the way across the picture (from the left), its ball `drop` of the height down from the top */
export const SPIDER_HANG = { left: 0.15, right: 0.35, drop: 0.2 }
/** the films' backdrop pieces (sprite atlas only: never the ornaments, trees or sequoias) softened by this many atlas pixels (0 = sharp) */
export const BACKDROP_SOFT = { amount: uniform(2) }

export interface Mood {
  top: string; horizon: string; glow: string; glowI: number; bokeh: string; bokehI: number; aurora: number
  key: string; shadow: string; ambTop: string; ambBottom: string; rim: string; snow: string; interior: string
  /** look: saturation, film grain, vignette, HDRI strength, interior backlight, flake colour */
  shafts?: number; contrast?: number; fog?: number; bank?: number; spot?: number; sat?: number; grain?: number; vig?: number; env?: number; haze?: number; flake?: string
}


const MOODS: Record<SkyId, Mood> = {
  // monochrome silhouettes against a backlit fog
  limbo: {
    top: '#030303', horizon: '#1a1a1a', glow: '#ffffff', glowI: 0.115, bokeh: '#ffffff', bokehI: 0, aurora: 0,
    key: '#000000', shadow: '#000000', ambTop: '#000000', ambBottom: '#000000', rim: '#000000', snow: '#000000',
    interior: '#ffffff', sat: 0, grain: 0.06, vig: 1, env: 0, haze: 0.1, shafts: 0.06, contrast: 1.23, fog: 0.3, bank: 0.5, spot: 0.25, flake: '#e9e9e9',
  },
  crimson: {
    top: '#4a070c', horizon: '#b0242a', glow: '#ff6b4f', glowI: 0.95, bokeh: '#ffb36b', bokehI: 0, aurora: 0,
    key: '#fff3e6', shadow: '#8c5876', ambTop: '#ffe9e4', ambBottom: '#b8434a', rim: '#ff8a6a', snow: '#fff8f6',
    interior: '#ff4a3c',
  },
  midnight: {
    top: '#02050f', horizon: '#182a52', glow: '#5578c4', glowI: 0.55, bokeh: '#ffbf66', bokehI: 1, aurora: 0,
    key: '#e2eaff', shadow: '#2c3a70', ambTop: '#a4b6ff', ambBottom: '#1b2242', rim: '#ffc27a', snow: '#eef3ff',
    interior: '#ffc27a',
  },
  gilded: {
    top: '#030302', horizon: '#1b130d', glow: '#c98f3a', glowI: 0.65, bokeh: '#ffcf7a', bokehI: 0.7, aurora: 0,
    key: '#ffe4b8', shadow: '#3c2b1f', ambTop: '#ffdba6', ambBottom: '#2a1a10', rim: '#ffc46a', snow: '#fff3df',
    interior: '#ffae45',
  },
  aurora: {
    top: '#01070c', horizon: '#0a2731', glow: '#2fe0a8', glowI: 0.45, bokeh: '#ffffff', bokehI: 0, aurora: 1,
    key: '#dcfff4', shadow: '#1f3b4e', ambTop: '#cdebf0', ambBottom: '#0a2129', rim: '#7affd2', snow: '#f0fffb',
    interior: '#7dffd6',
  },
}

/** `node` where `cond` holds, otherwise `other` — and where it does not hold, `node` is not worked out at all (a real branch on the graphics card) */
const when = (cond: any, node: any, other = 0): any =>
  Fn(() => {
    const v = float(other).toVar()
    If(cond, () => {
      v.assign(node)
    })
    return v
  })()

/** the same for a colour: `node` where `cond` holds, otherwise `other` (worked out only where it holds) */
const whenC = (cond: any, node: any, other: any): any =>
  Fn(() => {
    const v = vec3(other).toVar()
    If(cond, () => {
      v.assign(node)
    })
    return v
  })()

/** the craters of the struck moon's picture, alone (white = crater), for the moon before it is struck */
const moonCraters = () => ktx('moon-craters')
/** the picture of the moon once it has been struck (grey + transparency) */
const struckMoon = () => ktx('moon-struck')
/** the night train of the Polar Express secret */
/** Polar Express: the train's lit windows as lamps — how bright they burn (over white: they glow), and how far their light spills round them */
export const TRAIN_WIN = { glow: uniform(3), spill: uniform(1.8) }
const polarTrain = () => ktx('polar-train')
/** the engine coming at us, for the backdrop of the Polar Express scene */

export class MoodController {
  readonly key = new THREE.DirectionalLight('#ffffff', 2)
  readonly hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 0.6)
  /** interior haze tint, used by the globe */
  readonly interior = uniform(new THREE.Color())

  private top = uniform(new THREE.Color())
  private horizon = uniform(new THREE.Color())
  private glow = uniform(new THREE.Color())
  private glowI = uniform(1)
  private shafts = uniform(0)
  private layers = uniform(0)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private baked: any = null
  /** repaint the backdrop every this many frames (1 = every frame): raised by the experience when the device struggles */
  backdropEvery = QUALITY.backdropEvery
  /** the backdrop as it was before a swap, and the swap's progress (0 … 1, done at 1: one uniform, as the backdrop's shaders are near their limit of them) */
  private prevRT: THREE.RenderTarget | null = null
  private swap = uniform(1)
  /** for the 3-D picture: the camera's position, its right-hand direction, and backdrop shift per unit of eye offset */
  readonly eyeMid = uniform(new THREE.Vector3())
  readonly eyeRight = uniform(new THREE.Vector3(1, 0, 0))
  readonly eyeShift = uniform(0)
  /** the backdrop swayed on its own (the pirates' swell): x, y shift (of the picture) and roll (radians) about its middle */
  readonly sway = uniform(new THREE.Vector3())
  /** the backdrop's trees bent over (+ the way the train runs: left to right), by how much at their tops */
  readonly treeBend = uniform(0)
  /** the hanging ornaments: x of the hanging point (in screen heights from the middle), height (0 bottom … 1 top), radius, how far away (0 close … 1 far) */
  private ballsAt = Array.from({ length: BALLS }, () => new THREE.Vector4())
  private balls = uniformArray(this.ballsAt, 'vec4')
  /** what each ornament is: always the full ball, and on some of them something more below it — 0 nothing, 1 drawn out to a point, 2 a spike, 3 a bead, 4 two beads */
  private ballKindAt = new Array<number>(BALLS).fill(0)
  private ballKind = uniformArray(this.ballKindAt, 'float')
  /** each ornament's surface (1 stripes, 2 a band of tiny dots, 3 frosted below, 4 mirror-bright, 5 glitter): all five
   *  different. (Sent to the shader packed into the shape's array, kind + 10 × surface: one more array would pass the GPU's
   *  limit of uniform buffers for the backdrop.) */
  private ballPatternAt = new Array<number>(BALLS).fill(0)
  /** the moon's ornament, made a little moon: how much paler than the others, how deep its craters */
  readonly moonOrnLight = uniform(0.6)
  /** the notes drawn on the three note ornaments (a clue to their order): how bright, how big (of the ball) */
  readonly noteInk = uniform(1.6)
  readonly noteSize = uniform(1)
  /** …the note ornaments' size (× the others; on the next hanging), the glow in the notes' lines, and a halo round the ball */
  noteOrnSize = 1.4
  readonly noteGlow = uniform(0.5)
  readonly noteHalo = uniform(0.9)
  /** the three note ornaments lit (0 … 1 each, low · middle · high): a right note in Wonka's tune keeps its ornament glowing */
  readonly noteLit = uniform(new THREE.Vector3())
  readonly moonOrnCraters = uniform(2.6)
  /** …how much bigger than the others (on the next hanging), and its moonlight while the moon is still up in it: how much brighter, how wide its halo */
  moonOrnSize = 1.45
  /** …but never bigger than this (its radius, of the screen's height) */
  moonOrnMax = 0.04
  readonly moonOrnGlow = uniform(0)
  readonly moonOrnBright = uniform(0.5)
  readonly moonOrnHalo = uniform(1)
  /** the rocket in the moon's eye (Méliès' picture): the moon's ornament turns into a painter's palette (0 moon … 1 palette: secret E35) */
  readonly paletteOrn = uniform(0)
  /** (eased toward 1 while the moon is not out, 0 once it is: the light has gone into the sky) */
  private moonOrnLit = 1
  /** how many of the ornaments are something other than a plain ball: 0 none … 1 all */
  ballVariety = 0.75
  private ballsKey = ''
  /** the ornaments that chime (the notes) are not hung (Wonka's: his tune has been played) */
  noChimes = false
  /** the animals */
  readonly beasts = new Beasts()
  /** how big the animals are (smaller = further off), and how soft their edges */
  readonly beastSize = uniform(0.82)
  readonly beastSoft = uniform(0.005)
  // The sequoias behind the globe (see the backdrop, 1½):
  /** how dark the nearest trunks are, as a share of the fog's tone (lower = darker) */
  readonly landTone = uniform(0.3)
  /** the light in the mist behind them */
  readonly landGlow = uniform(0.55)
  /** how thick the trunks are */
  readonly landSize = uniform(1)
  private secret = 0
  /** which note each ornament chimes when pulled (0 low, 1 middle, 2 high), or −1 */
  private chimes = new Array<number>(BALLS).fill(-1)
  /** which ornament brings the moon down when pulled (it must be pulled a long way) */
  private moonCord = -1
  /** the ornaments fade out toward the middle of the picture between these distances from it (in screen heights) */
  private ballFade = uniform(new THREE.Vector2(0.3, 0.45))

  /** Hang the ornaments for the current backdrop seed. Done here, not in the shader, so a click can find them. */
  // The sequoias, set out once per backdrop (see the backdrop, 1½): for each, where it stands, how
  // thick it is at its foot, is it there, the phase of its waver · how it leans, which side its
  // broken limb is on, how high, has it one
  private trunkAt = Array.from({ length: TRUNKS * 2 }, () => new THREE.Vector4())
  private trunkAAt = this.trunkAt.filter((_, i) => i % 2 === 0)
  private trunkBAt = this.trunkAt.filter((_, i) => i % 2 === 1)
  private trunks = uniformArray(this.trunkAt, 'vec4')
  private trunksKey = ''
  /** the Emerald City far off behind the globe (in Oz): 0 … 1 */
  readonly ozCity = uniform(0)
  /** Willy Wonka's scene: the trees give way to his candy land, drawn from the sprite sheet (0 … 1) */
  readonly wonkaLand = uniform(0)
  /** 1: no owl on its limb (in the House) */
  readonly noOwl = uniform(0)
  /** how far the candy land's feet sink into the snow line */
  private spriteSink = uniform(WONKA_SPRITES.sink)
  /** the pieces of Willy Wonka's backdrop: (x, foot up the sprite, height, signed width), the atlas rect, the tone */
  private spriteAt = Array.from({ length: SPRITE_SLOTS }, () => uniform(new THREE.Vector4(99, 0, 0.1, 0.1)))
  private spriteUV = Array.from({ length: SPRITE_SLOTS }, () => uniform(new THREE.Vector4()))
  private spriteTone = Array.from({ length: SPRITE_SLOTS }, () => uniform(0.5))
  /** the sprite sheet the films' backdrops are drawn from: one texture node, its picture swapped for the film's set */
  private spriteTex: any = null
  /** the NeverEnding rider on its sky dragon, far off: (centre x, centre up, height, signed width), on (0 … 1), tone, blur, ripple */
  private riderAt = uniform(new THREE.Vector4(99, 0.6, 0.1, 0.1))
  private riderOn = uniform(0)
  private riderTone = uniform(SKY_RIDER.tone)
  private riderBlur = uniform(SKY_RIDER.blur)
  private riderWave = uniform(SKY_RIDER.wave)
  private riderClock = 0
  /** the Oz balloons far off: each (centre x, centre up, height, width), on (0 … 1), tone */
  private balloonAt = Array.from({ length: OzBalloons.MAX }, () => uniform(new THREE.Vector4(99, 0.6, 0.1, 0)))
  private balloonOn = uniform(0)
  private balloonTone = uniform(OZ_BALLOONS.tone)
  private balloonClock = 0
  /** how soft the film backdrop pieces are drawn (mip levels of blur added) */
  readonly spriteBlur = uniform(1.5)
  /** 1: the backdrop set's own tones, not held paler than the farthest sequoias (the Old West) */
  readonly spriteOwnTone = uniform(0)
  /** a new backdrop for a film, drawn at random from its sprite set (each time its scene appears) */
  spriteShuffle(name: SpriteSetName) {
    const set = SPRITE_SETS[name]
    this.spriteSet = name
    if (this.spriteTex) this.spriteTex.value = ktx(set.texture)
    this.spriteSink.value = WONKA_SPRITES.sink
    const placed = layoutSprites(set, this.aspect.value)
    this.spriteOwnTone.value = set.tone !== undefined ? 1 : 0
    for (let k = 0; k < SPRITE_SLOTS; k++) {
      const pl = placed[k]
      if (!pl) { this.spriteAt[k].value.set(99, 0, 0.1, 0.1); continue }
      const [, u, v, w, h] = set.sprites[pl.i]
      this.spriteAt[k].value.set(pl.x, pl.foot, pl.h, pl.w)
      this.spriteUV[k].value.set(u, v, w, h)
      this.spriteTone[k].value = pl.tone
    }
  }
  spriteSet: SpriteSetName = 'wonka'
  /** the night train far off (the Polar Express secret): where its nose is (backdrop units, −1.6 … 1.6), whether it is out (0 … 1), how hard its headlight blazes (0 … 1+) */
  readonly trainX = uniform(-2)
  readonly trainOn = uniform(0)
  readonly trainGlow = uniform(0)
  /** the height of its rails in the backdrop (0 bottom … 1 top): a far embankment */
  readonly trainY = uniform(0.33)
  /** the Polar Express scene's backdrop: the engine coming at us (0 … 1 as it appears), its size (height), and where (its middle, across) */
  /** its height in the backdrop (0 … 1 of the picture's height) */
  readonly trainSize = uniform(0.44)
  /** its tone: it is the farthest thing there, so a little paler than the farthest trees (0.68); lower = darker */
  readonly trainTone = uniform(0.8)
  /** its height on screen, and how bright the picture is */
  private placeTrunks() {
    const key = `${this.seed.value}|${this.aspect.value.toFixed(2)}`
    if (key === this.trunksKey) return
    this.trunksKey = key
    const h = (i: number, n: number) => { const x = Math.sin(this.seed.value * 17.31 + i * 91.7 + n * 12.9898) * 43758.5453; return x - Math.floor(x) }
    DEPTHS.forEach(([places, wide, , , empty], d) => {
      for (let k = 0; k < places; k++) {
        const i = trunkIndex(d, k)
        this.trunkAAt[i].set(((h(i, 1) + k) / places - 0.5) * 2.5, (h(i, 3) * 0.7 + 0.65) * wide, h(i, 7) > empty ? 1 : 0, h(i, 8) * 6.28)
        this.trunkBAt[i].set((h(i, 2) - 0.5) * 0.05, h(i, 4) > 0.5 ? 1 : -1, h(i, 5) * 0.4 + 0.45, h(i, 6) > 0.45 ? 1 : 0)
      }
    })
    // At least one sequoia is always to be seen, in every backdrop: standing, in the picture, and clear of the
    // globe. If chance has left none so, one of the middle depth is moved out into view, on a random side.
    const half = this.aspect.value / 2, inner = 0.42
    const seen = (i: number) => this.trunkAAt[i].z > 0 && Math.abs(this.trunkAAt[i].x) > inner && Math.abs(this.trunkAAt[i].x) < half - 0.06
    let any = false
    DEPTHS.forEach(([places], d) => { for (let k = 0; k < places; k++) if (seen(trunkIndex(d, k))) any = true })
    if (!any && half - 0.06 > inner) {
      const i = trunkIndex(1, Math.floor(h(99, 1) * DEPTHS[1][0]))
      const side = h(99, 2) > 0.5 ? 1 : -1
      this.trunkAAt[i].x = side * (inner + h(99, 3) * (half - 0.06 - inner))
      this.trunkAAt[i].z = 1
    }
    // …and always at least one of the nearest (the front layer, drawn darkest) in sight, clear of the globe: if chance
    // has left none so, one is stood out to a side
    const front = DEPTHS.length - 1
    let anyFront = false
    for (let k = 0; k < DEPTHS[front][0]; k++) if (seen(trunkIndex(front, k))) anyFront = true
    if (!anyFront && half - 0.06 > inner) {
      const i = trunkIndex(front, Math.floor(h(97, 1) * DEPTHS[front][0]))
      const side = h(97, 2) > 0.5 ? 1 : -1
      this.trunkAAt[i].x = side * (inner + 0.04 + h(97, 3) * Math.max(0, half - 0.1 - inner))
      this.trunkAAt[i].z = 1
    }
    // …and one stands between 45% and 75% of the way across the picture from the left (a far or middle one moved
    // there if none does); and never more than three are seen in all — the side one and that one kept first
    const A = this.aspect.value, inBand = (i: number) => { const f = 0.5 + this.trunkAAt[i].x / A; return this.trunkAAt[i].z > 0 && f >= 0.45 && f <= 0.75 }
    const all = DEPTHS.flatMap(([places], d) => Array.from({ length: places }, (_, k) => trunkIndex(d, k)))
    let band = all.find(inBand)
    if (band === undefined) {
      const sideOne = all.find(seen)
      band = all.filter((i) => i !== sideOne && i < trunkIndex(2, 0))[Math.floor(h(98, 1) * 3) % 5] ?? all.find((i) => i !== sideOne)!
      this.trunkAAt[band].x = (0.45 + h(98, 2) * 0.3 - 0.5) * A
      this.trunkAAt[band].z = 1
    }
    const visible = (i: number) => this.trunkAAt[i].z > 0 && Math.abs(this.trunkAAt[i].x) < half - 0.02
    const frontOne = all.find((i) => i >= trunkIndex(front, 0) && seen(i))
    const keep = [band, frontOne, all.find((i) => i !== band && i !== frontOne && seen(i))].filter((i, j, a): i is number => i !== undefined && a.indexOf(i) === j)
    let n = keep.length
    for (const i of all) if (!keep.includes(i) && visible(i)) { if (n < 3) n++; else this.trunkAAt[i].z = 0 }
  }
  private placeBalls() {
    const key = `${this.seed.value}|${this.aspect.value.toFixed(2)}|${this.ballVariety}|${this.noChimes}`
    if (this.ballsKey === key) return
    this.ballsKey = key
    let s = Math.floor(this.seed.value * 9973) + 17
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const half = this.aspect.value / 2 // half the picture's width, in screen heights
    const wide = half >= 0.62 // room to hang them either side of the globe
    // always five: one rains the Christmas balls down, three chime (Willy Wonka's), one brings the moon down
    const n = BALLS
    this.ballFade.value.set(wide ? 0.3 : -2, wide ? 0.45 : -1)
    if (LITE) this.ballFade.value.set(98, 99) // (lite, on a phone: no ornaments hang at all)
    // which one is the pull-cord that works: the others only swing and stretch
    this.secret = Math.floor(r() * n)
    // …and three of the others are chimes, each its own note (low, middle, high), in no order along the row
    // (its own dice, so the hanging places stay as they were)
    const others = Array.from({ length: n }, (_, i) => i).filter((i) => i !== this.secret)
    let cs = Math.floor(this.seed.value * 7919) + 3
    const cr = () => ((cs = (cs * 48271) % 2147483647) / 2147483647)
    for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(cr() * (i + 1)); [others[i], others[j]] = [others[j], others[i]] }
    this.chimes.fill(-1)
    others.slice(0, 3).forEach((i, k) => (this.chimes[i] = k))
    this.moonCord = others[3]
    { // each its own surface, all five different, in an order of its own (its own dice)
      const pats = [1, 2, 3, 4, 5]
      let ps = Math.floor(this.seed.value * 6151) + 11
      const pr = () => ((ps = (ps * 16807) % 2147483647) / 2147483647)
      for (let k = pats.length - 1; k > 0; k--) { const j = Math.floor(pr() * (k + 1)); [pats[k], pats[j]] = [pats[j], pats[k]] }
      for (let k = 0; k < BALLS; k++) this.ballPatternAt[k] = pats[k % pats.length]
      // the three notes carry a note drawn on them, as a clue to the order they are played in: the first one note
      // (one stem), the second two beamed together, the third three (patterns 7, 8, 9)
      for (let k = 0; k < BALLS; k++) if (this.chimes[k] >= 0) this.ballPatternAt[k] = 7 + this.chimes[k]
    }
    const left = wide ? Math.max(1, Math.min(n - 1, Math.round(n / 2 + (r() - 0.5)))) : 0
    this.ballsAt.forEach((b, i) => {
      for (let k = 0; k <= ROPE; k++) this.ropeAt[i * (ROPE + 1) + k] = this.ropeVel[i * (ROPE + 1) + k] = 0
      {
        // (its own dice, so the hanging places stay as they were)
        const h = (m: number) => { const x = Math.sin(this.seed.value * 91.7 + i * 12.9898 + m) * 43758.5453; return x - Math.floor(x) }
        this.ballKindAt[i] = (h(1) < this.ballVariety ? 1 + Math.floor(h(2) * 4) : 0) + 10 * this.ballPatternAt[i]
        if (i === this.moonCord) this.ballKindAt[i] = 60 // (the moon's: a plain ball, made a little moon — pale, cratered)
        if (this.chimes[i] >= 0) this.ballKindAt[i] = 10 * this.ballPatternAt[i] // (a note's: a plain round ball, so its notes have room)
      }
      this.ballDrop[i] = this.ballVel[i] = 0
      if (i >= n) {
        b.set(99, 0.9, 0.01, 0) // not used on this backdrop: parked far off the picture
        this.ballRest[i] = b.y
        return
      }
      const far = r() < 0.5 ? 0 : 0.7 // two depths, at random: near (dark, larger) or farther back (paler, smaller, a thinner thread)
      const size = (0.02 + r() * 0.028) * (1 - 0.45 * far)
      let x: number
      let y: number
      if (wide) {
        const onLeft = i < left
        const j = onLeft ? i : i - left
        const count = onLeft ? left : n - left
        const from = 0.5
        const to = Math.max(from + 0.05, half - 0.08)
        x = (from + ((j + 0.25 + r() * 0.5) / count) * (to - from)) * (onLeft ? -1 : 1)
        // long and short ropes: every one ends no lower than 60% down the picture (its ball's foot included)
        // (its own dice for the height — the shared ones come out too alike in a row)
        const hy = Math.sin(this.seed.value * 37.7 + i * 71.3) * 43758.5453
        y = 0.45 + (hy - Math.floor(hy)) * 0.22
      } else {
        x = (-half + 0.08) + ((i + 0.25 + r() * 0.5) / n) * (2 * half - 0.16)
        y = 0.83 + r() * 0.09 // short ropes, clear of the globe below
      }
      { const s = (wide ? size : size * 0.7) * (i === this.moonCord ? this.moonOrnSize : this.chimes[i] >= 0 ? this.noteOrnSize : 1); b.set(x, y, i === this.moonCord ? Math.min(s, this.moonOrnMax) : s, far) }
      this.ballRest[i] = b.y
      // (the balls' ornament, once it has done its work, is gone for good — wherever the ornaments are hung again)
      if (i === this.secret && this.secretGone) { b.set(99, 0.9, 0.01, 0); this.ballRest[i] = b.y }
      if (this.noChimes && this.chimes[i] >= 0) { b.set(99, 0.9, 0.01, 0); this.ballRest[i] = b.y } // (not hung: Wonka's)
    })
    // until the window has been shaken up and down: the moon's ornament and one note (at random) hang hidden above the picture
    // (hung again — a new backdrop, a resize — every loop is cleared first: only the two hidden now show one)
    for (const l of this.loopAt) l.w = 0
    this.hiddenOrn.fill(false)
    if (!this.ornRevealed) {
      // the hidden note is chosen once a visit (by its note: low, middle or high), wherever it hangs this time
      const k = this.chimes.findIndex((c) => c === this.hiddenNote)
      const hide = [this.moonCord, k]
      for (const i of hide) if (i >= 0 && this.ballsAt[i].x < 50) {
        this.hiddenOrn[i] = true
        this.ballDrop[i] = -(HIDE_Y - this.ballRest[i])
        this.ballsAt[i].y = HIDE_Y
        const hh = Math.sin(this.seed.value * 13.1 + i * 7.7) * 43758.5453
        this.loopAt[i].set(this.ballsAt[i].x, 0.09 + (hh - Math.floor(hh)) * 0.07, 0.028 + (hh * 7 - Math.floor(hh * 7)) * 0.02, 1)
        this.loopBase[i] = this.loopAt[i].y; this.loopPull[i] = this.loopVel[i] = 0
      }
    }
  }

  /**
   * The balls' ornament has done its work: when it is let go it springs back hard, bounces up past its place
   * and is drawn up its thread, faster and faster, out of the top of the picture — and does not come back.
   */
  isRetiring(i: number) { return i >= 0 && this.retiring[i] >= 0 }
  retire(i: number) {
    if (i < 0 || this.retiring[i] >= 0) return
    this.retiring[i] = 0
    if (i === this.secret) this.secretGone = true
  }
  /** the balls' ornament hung again (its balls all carried off — by a tornado — before the sea could take them: E34
   *  would be out of reach for good); it shows from the next hanging */
  unretire() { if (this.secret >= 0) this.retiring[this.secret] = -1; this.secretGone = false }
  /** for each ornament: −1, or how long it has been drawn up and away (s) */
  private retiring = new Array<number>(BALLS).fill(-1)
  private retireR = new Array<number>(BALLS).fill(0)
  private retireV = new Array<number>(BALLS).fill(0)
  private secretGone = false

  /** is ornament i the one whose pull works? */
  /** the note ornament i chimes when pulled (0 … 2), or −1 */
  chimeOf(i: number) {
    return i >= 0 ? this.chimes[i] : -1
  }
  /** where ornament i hangs across the picture (−1 left … 1 right), for its sound */
  panOf(i: number) {
    return this.ballsAt[i].x / Math.max(0.5, this.aspect.value / 2)
  }

  /** the moon's cord ornament on screen (px): where its thread ties to the ball, the ball's middle and size, and whether
   *  the ball hangs in sight yet — for the hint ribbon; null if there is none */
  moonCordOnScreen() {
    const i = this.moonCord
    if (i < 0 || !this.ballsAt[i]) return null
    const o = this.ornamentOnScreen(i)
    return { tieX: o.x, tieY: o.y, ballX: o.x, ballY: o.y + o.r, r: o.r, down: o.y + o.r * 2 > 0 && o.y < innerHeight }
  }
  /** is ornament i the one that brings the moon down? */
  isMoonCord(i: number) {
    return i === this.moonCord
  }
  /** how far the moon's cord must be pulled (screen heights) */
  moonPull = 0.3

  isSecret(i: number) {
    return i === this.secret
  }

  /** the ornament whose ball is taken away, a spider hung on its thread instead (the Nightmare scene), or −1 */
  readonly hideBall = uniform(-1)
  get spiderOrn() { return this.hideBall.value }
  /** hang the spider on one of the ornaments (a plain one if there is one in sight, else a note) — or give it back */
  spiderOrnament(on: boolean) {
    if (!on) {
      // (its ornament goes back to where it hung)
      const h = this.hideBall.value
      if (h >= 0 && this.spiderWas) { this.ballsAt[h].x = this.spiderWas[0]; this.ballsAt[h].y = this.ballRest[h] = this.spiderWas[1] }
      this.spiderWas = null
      this.hideBall.value = -1; return
    }
    const h = this.hideBall.value
    if (h >= 0 && this.ballsAt[h].x < 50 && this.ballsAt[h].y < 1 && h !== this.secret && h !== this.moonCord) return // (kept, while it still hangs in sight and is still a plain one)
    const info = this.ornamentInfo()
    const inSight = (o: (typeof info)[number]) => o.shown && o.y > 0 && o.y < innerHeight // (not one still hidden up above the picture)
    let i = info.findIndex((o) => inSight(o) && o.role === 'none')
    if (i < 0) i = info.findIndex((o) => inSight(o) && o.role === 'chime')
    this.hideBall.value = i
    // it hangs where SPIDER_HANG says: between `left` and `right` of the way across (from the left), its thread `drop` of
    // the picture's height down from the top
    if (i >= 0) {
      const b = this.ballsAt[i]
      this.spiderWas = [b.x, this.ballRest[i]]
      b.x = (SPIDER_HANG.left + Math.random() * (SPIDER_HANG.right - SPIDER_HANG.left) - 0.5) * this.aspect.value
      b.y = this.ballRest[i] = 1 - SPIDER_HANG.drop
    }
  }
  private spiderWas: [number, number] | null = null
  /** ornament i on screen: where its ball hangs (pixels), its radius (pixels), and the way its thread leans (radians) */
  /** the note ornament that plays note `c` (0 low … 2 high), on screen (px), for a ribbon round it: its ball, or — while it
   *  still hangs hidden above the picture — the loop of its rope; null if it is not hung */
  noteCue(c: number) {
    const i = this.chimes.indexOf(c)
    if (i < 0 || this.ballsAt[i].x >= 50) return null
    if (this.hiddenOrn[i]) {
      const l = this.loopAt[i]
      const p = this.toScreen((l.x / this.aspect.value + 0.5) * innerWidth, (1 - (PIVOT - (l.y + this.loopPull[i]))) * innerHeight)
      return { x: p.x, y: p.y, r: Math.max(22, l.z * innerHeight * 1.3) }
    }
    const o = this.ornamentOnScreen(i)
    return { x: o.x, y: o.y + o.r, r: o.r * 1.3 }
  }
  ornamentOnScreen(i: number) {
    const b = this.ballsAt[i], o = i * (ROPE + 1)
    const [cx, cy] = this.ballCentre(i)
    const tie = b.y + b.z + CAP
    const m = (this.ropeAt[o + ROPE] - this.ropeAt[o + ROPE - 1]) / ((PIVOT - tie) / ROPE)
    const n = Math.hypot(m, 1), reach = b.z + CAP, kx = cx - (m / n) * reach, ky = cy + reach / n // (where the thread ties on)
    return this.swayed(kx / this.aspect.value + 0.5, 1 - ky, b.z * innerHeight, Math.atan2(m, 1))
  }
  /** a point of the backdrop (0 … 1 across and down) where it shows on screen (px), as the backdrop is swayed or tilted
   *  (the pirates' swell, the bell's tilt, a film camera's roll): the inverse of the turn the picture draws it with */
  private swayed(u: number, v: number, r: number, lean: number) {
    const p = this.toScreen(u * innerWidth, v * innerHeight)
    return { x: p.x, y: p.y, r, lean: lean - this.sway.value.z }
  }
  private scr = { x: 0, y: 0 }
  /** a point painted on the backdrop (px, as if not swayed) → where it shows on screen now (px) */
  toScreen(px: number, py: number) {
    const s = this.sway.value, A = this.aspect.value, o = this.scr
    if (s.x === 0 && s.y === 0 && s.z === 0) { o.x = px; o.y = py; return o }
    const bx = (px / innerWidth - 0.5 + s.x) * A, by = py / innerHeight - 0.5 + s.y, c = Math.cos(s.z), n = Math.sin(s.z)
    o.x = ((bx * c + by * n) / A + 0.5) * innerWidth; o.y = (-bx * n + by * c + 0.5) * innerHeight; return o
  }
  /** a point on screen (px) → the point of the backdrop under it (px, as if not swayed): for the pointer */
  fromScreen(px: number, py: number) {
    const s = this.sway.value, A = this.aspect.value, o = this.scr
    if (s.x === 0 && s.y === 0 && s.z === 0) { o.x = px; o.y = py; return o }
    const sx = (px / innerWidth - 0.5) * A, sy = py / innerHeight - 0.5, c = Math.cos(s.z), n = Math.sin(s.z)
    o.x = ((sx * c - sy * n) / A + 0.5 - s.x) * innerWidth; o.y = (sx * n + sy * c + 0.5 - s.y) * innerHeight; return o
  }

  /** debug: each hanging ornament — where it is on screen (pixels) and what it does */
  ornamentInfo() {
    return this.ballsAt.map((b, i) => {
      const [cx, cy] = this.ballCentre(i)
      const role = i === this.secret ? 'balls' : i === this.moonCord ? 'moon' : this.chimes[i] >= 0 ? 'chime' : 'none'
      const p = this.toScreen((cx / this.aspect.value + 0.5) * innerWidth, (1 - cy) * innerHeight)
      return { x: p.x, y: p.y, r: b.z * innerHeight, role, note: this.chimes[i], shown: b.x < 50 }
    })
  }

  /** which hanging ornament is at this point of the window (in pixels), or −1 */
  ballAt(clientX: number, clientY: number, slack = 0.012) {
    if (LITE) return -1 // (none to pull on a phone)
    const q = this.fromScreen(clientX, clientY)
    const x = (q.x / innerWidth - 0.5) * this.aspect.value
    const up = 1 - q.y / innerHeight
    return this.ballsAt.findIndex((b, i) => {
      const [cx, cy] = this.ballCentre(i)
      return b.x < 50 && Math.hypot(x - cx, up - cy) < b.z + slack
    })
  }

  // pulling an ornament down on its thread: how far each hangs below its place, and how fast it moves
  private ballRest = new Array<number>(BALLS).fill(0)
  private ballDrop = new Array<number>(BALLS).fill(0)
  /** a hanging ornament knocks as it springs back (for its sound): how hard, where across the picture (−1 … 1) */
  onClink?: (strength: number, pan: number, which: number) => void
  private ballVel = new Array<number>(BALLS).fill(0)
  private held = -1
  /** how hard a passing pointer knocks the ropes and ornaments: 0 = they ignore it, 1 = normal */
  ropeSwing = 1
  /** sideways position of every rope point: 4 ropes × (ROPE + 1) points, top first, ball last */
  private ropeAt = new Array<number>(BALLS * (ROPE + 1)).fill(0)
  private rope = uniformArray(this.ropeAt, 'float')
  /** how thick each rope is drawn: 1 at rest, thinner as it is stretched */
  private thinAt = new Array<number>(BALLS).fill(1)
  /** Two of the five ornaments start hidden up out of the picture — the moon's and one of the notes — their ropes
   *  showing only as a loop hanging down in a U from the top; shaking the browser window up and down lets them fall
   *  to their places. Once fallen, they stay (until the page is loaded again). */
  private hiddenOrn = new Array<boolean>(BALLS).fill(false)
  /** every ornament hanging in sight (none still hidden up out of the picture on its rope) */
  get allRevealed() { return !this.hiddenOrn.some(Boolean) }
  private fallingOrn = new Array<boolean>(BALLS).fill(false)
  private ornRevealed = false
  /** which note's ornament hides (0 low, 1 middle, 2 high), drawn once when the page loads */
  private hiddenNote = 2 // (always the third: the tune can be begun, and its last note is the one to find — the Wonka riddle's ribbon leaps to its rope)
  /** the three note ornaments, in the tune's order (low, middle, high), on screen (px): where each hangs — or, still
   *  hidden above the picture, the foot of its rope's loop — and whether it is hidden; null for one not hung */
  noteSpots() {
    const info = this.ornamentInfo()
    return [0, 1, 2].map((n) => {
      const i = this.chimes.findIndex((c) => c === n)
      if (i < 0) return null
      if (this.hiddenOrn[i]) { const l = this.loopAt[i], p = this.toScreen((l.x / this.aspect.value + 0.5) * innerWidth, (1 - (PIVOT - l.y - this.loopPull[i])) * innerHeight); return { x: p.x, y: Math.max(14, p.y), r: 10, hidden: true } }
      const o = info[i]
      return o.shown ? { x: o.x, y: o.y, r: o.r, hidden: false } : null
    })
  }
  /** each hidden ornament's rope loop: (x of its middle, how far it hangs down, half its width, how much it shows) */
  private loopAt = Array.from({ length: BALLS }, () => new THREE.Vector4(99, 0, 0.03, 0))
  private loops = uniformArray(this.loopAt, 'vec4')
  /** a hidden ornament's rope loop under this point of the window (pixels), or −1: it can be pulled, but it will not come down */
  loopHit(clientX: number, clientY: number, slack = 0.018) {
    const q = this.fromScreen(clientX, clientY)
    const x = (q.x / innerWidth - 0.5) * this.aspect.value, up = 1 - q.y / innerHeight
    return this.loopAt.findIndex((l, i) => {
      if (!this.hiddenOrn[i] || l.w < 0.5) return false
      const lx = (x - l.x) / l.z
      if (Math.abs(lx) > 1.15) return false
      const ly = PIVOT - (l.y + this.loopPull[i]) * (1 - Math.min(1, lx * lx))
      return Math.abs(up - ly) < slack + 0.01
    })
  }
  /** pulling a loop down by `pixels`: it stretches, harder and harder (it is tied up there); returns how far, 0 … 1 */
  pullLoop(i: number, pixels: number) {
    const max = 0.09, want = Math.max(0, pixels / innerHeight)
    this.loopPull[i] = max * (1 - Math.exp(-want / max))
    this.loopVel[i] = 0
    this.loopHeld = i
    return this.loopPull[i] / max
  }
  releaseLoop() { this.loopHeld = -1 }
  private loopPull = new Array<number>(BALLS).fill(0)
  private loopVel = new Array<number>(BALLS).fill(0)
  private loopBase = new Array<number>(BALLS).fill(0)
  private loopHeld = -1
  /** brought down on an earlier visit (its secret found): the two ornaments hang in their places from the start */
  setRevealed() { if (this.ornRevealed) return; this.ornRevealed = true; this.placeBalls() }
  /** the two hidden ornaments fall to their places (a shake of the window up and down); says whether any were hidden */
  dropHidden() {
    let any = false
    this.hiddenOrn.forEach((h, i) => { if (h) { this.hiddenOrn[i] = false; this.fallingOrn[i] = true; this.ballVel[i] = 0; any = true } })
    this.ornRevealed = true
    return any
  }
  private thinU = uniformArray(this.thinAt, 'float')
  private ropeVel = new Array<number>(BALLS * (ROPE + 1)).fill(0)
  /** where ornament i's ball is: it hangs below the end of its rope, in line with it */
  private ballCentre(i: number) {
    const b = this.ballsAt[i]
    const o = i * (ROPE + 1)
    const tie = b.y + b.z + CAP
    const m = (this.ropeAt[o + ROPE] - this.ropeAt[o + ROPE - 1]) / ((PIVOT - tie) / ROPE)
    const n = Math.hypot(m, 1)
    const reach = b.z + CAP
    return [b.x + this.ropeAt[o + ROPE] + (m / n) * reach, tie - reach / n] as const
  }

  /**
   * The pointer moved from one x to another (window pixels) at this height. Any thread or ornament
   * it passed through is knocked the way the pointer was going, and swings.
   */
  brushBalls(fromX: number, toX: number, clientY: number) {
    const a = this.aspect.value
    const q0 = this.fromScreen(fromX, clientY), x0 = (q0.x / innerWidth - 0.5) * a, y0 = q0.y
    const q1 = this.fromScreen(toX, clientY), x1 = (q1.x / innerWidth - 0.5) * a
    const up = 1 - (y0 + q1.y) / 2 / innerHeight
    this.ballsAt.forEach((b, i) => {
      if (i === this.held || b.x > 50) return
      const [cx, cy] = this.ballCentre(i)
      const tie = b.y + b.z + CAP
      if (up < cy - b.z) return
      const o = i * (ROPE + 1)
      const f = THREE.MathUtils.clamp(((PIVOT - up) / (PIVOT - tie)) * ROPE, 0, ROPE) // where along the rope
      const k = Math.min(ROPE - 1, Math.floor(f))
      const onBall = up < tie
      const at = onBall ? cx : b.x + this.ropeAt[o + k] + (this.ropeAt[o + k + 1] - this.ropeAt[o + k]) * (f - k) // the ball, or the rope at the pointer's height
      const reach = onBall ? b.z : 0.004 // the ball is wider than its thread
      if (Math.min(x0, x1) > at + reach || Math.max(x0, x1) < at - reach) return
      const push = THREE.MathUtils.clamp(x1 - x0, -0.045, 0.045) * this.ropeSwing
      if (onBall) {
        this.ropeVel[o + ROPE] += push * 20
        return
      }
      // the rope is light: it is flicked aside where it was touched, and the flick runs along it
      for (let n = 1; n < ROPE; n++) {
        const near = Math.max(0, 1 - Math.abs(n - f) / 1.6)
        this.ropeVel[o + n] += push * 30 * near
      }
      this.ropeVel[o + ROPE] += push * 7 * (f / ROPE) // and the ball feels a little of it
    })
  }

  /** hold ornament i, pulled down by `pixels`; returns how far it is pulled, 0…1 of the full travel */
  pullBall(i: number, pixels: number) {
    this.held = i
    const travel = i === this.moonCord ? this.moonPull : i === this.secret ? ROPE_FX.travel : ROPE_FX.noteTravel // (an elastic stretch; the moon's cord much further)
    const want = Math.max(0, pixels / innerHeight)
    // the thread gives easily at first and then resists
    this.ballDrop[i] = travel * (1 - Math.exp(-want / travel))
    this.ballVel[i] = 0
    return this.ballDrop[i] / travel
  }

  releaseBall() {
    this.held = -1
  }

  /**
   * The whole picture was jolted (the window was shaken): everything hanging is left behind for a
   * moment and swings — threads and ornaments sideways, and the ornaments bob on their threads.
   * `push` is the jolt in screen heights a second², x to the right and y up.
   */
  jolt(push: THREE.Vector2, dt: number) {
    const h = Math.min(dt, 1 / 30)
    for (let i = 0; i < BALLS; i++) {
      // each ornament feels the jolt a moment after the last and by its own amount, so they never swing as one:
      // a lag (how late it catches up with the push) and a gain, both fixed for each ornament
      const g = (i * 0.618034) % 1, lag = 0.02 + this.swingStagger * (0.25 + 0.75 * g)
      const gain = 1 + this.swingSpread * (((i * 0.3819 + 0.27) % 1) * 2 - 1)
      const lp = this.joltLP[i], k1 = 1 - Math.exp(-h / lag)
      lp.x += (push.x - lp.x) * k1; lp.y += (push.y - lp.y) * k1
      if (Math.abs(lp.x) < 1e-5 && Math.abs(lp.y) < 1e-5) continue
      const o = i * (ROPE + 1)
      for (let k = 1; k <= ROPE; k++) this.ropeVel[o + k] -= lp.x * gain * h * (k / ROPE) * 1.3 * this.ropeSwing
      if (i !== this.held) this.ballVel[i] += lp.y * gain * h * 1.5 * this.ropeSwing
    }
  }
  private joltLP = Array.from({ length: BALLS }, () => new THREE.Vector2())
  /** how far apart in time the ornaments react to a jolt (s): 0 = all at once */
  swingStagger = 0.3
  /** how differently hard each is swung by it (0 = all the same … 1 = from none to double) */
  swingSpread = 0.35
  /** how quickly a swinging ornament comes to rest (lower = it keeps swinging longer) */
  swingDamp = 0.035

  /** the squall's push this moment (set every frame: the snow's sideways wind beyond the steady one) */
  windPush = 0
  /** how much the hanging ornaments are blown about by it */
  windSway = 1
  private windClock = 0
  /** a slack rope curls sideways — a bow along its length, each ornament its own way */
  private buckle(i: number, slack: number, h: number) {
    const o = i * (ROPE + 1), sg = i % 2 ? 1 : -1
    for (let k = 1; k < ROPE; k++) this.ropeVel[o + k] += slack * 200 * ROPE_FX.buckle * Math.sin((Math.PI * k) / ROPE) * sg * h
  }
  private swingBalls(dt: number) {
    this.windClock += dt
    for (let i = 0; i < BALLS; i++) {
      if (i !== this.held && this.retiring[i] >= 0 && this.ballsAt[i].x < 50) {
        // flung away, in one shot: the stretched rope snaps back like an elastic, the ball shoots up past its
        // place, the rope goes slack and curls, and the ball keeps flying up out of the top of the picture
        const h = Math.min(dt, 1 / 30)
        const b = this.ballsAt[i]
        if (this.retiring[i] === 0) { this.retireR[i] = b.z; this.retireV[i] = 0 }
        this.retiring[i] += h
        if (this.retireV[i] === 0 && this.ballDrop[i] > 0) {
          this.ballVel[i] += -ROPE_FX.fling * this.ballDrop[i] * h // (the recoil: no damping, all of the stretch)
          this.ballDrop[i] += this.ballVel[i] * h
          b.z = this.retireR[i] * (1 - 0.2 * Math.min(1, this.ballDrop[i] / ROPE_FX.travel))
        } else {
          if (this.retireV[i] === 0) this.retireV[i] = Math.max(0.8, -this.ballVel[i])
          this.retireV[i] += ROPE_FX.flyAccel * h
          this.ballRest[i] += this.retireV[i] * h
          this.ballDrop[i] = 0
          b.z = this.retireR[i] * ROPE_FX.flySize // (stretched big by the speed)
          this.buckle(i, 0.08, h)
        }
        b.y = this.ballRest[i] - this.ballDrop[i]
        if (this.ballRest[i] - b.z > PIVOT + 0.02) { b.set(99, 0.9, 0.01, 0); this.ballRest[i] = 0.9; this.ballDrop[i] = this.ballVel[i] = 0 }
      } else
      if (this.hiddenOrn[i]) {
        // hidden up out of the picture, waiting: only its rope's loop shows — pulled down by hand it stretches, and
        // let go it springs back up, bouncing (it is tied up there: it will not come down that way)
        if (i !== this.loopHeld) {
          const h = Math.min(dt, 1 / 30)
          this.loopVel[i] += (-260 * this.loopPull[i] - 9 * this.loopVel[i]) * h
          this.loopPull[i] += this.loopVel[i] * h
        }
        this.loopAt[i].y = this.loopBase[i] + this.loopPull[i]
        this.ballVel[i] = 0
        this.ballsAt[i].y = HIDE_Y
        continue
      } else
      if (this.fallingOrn[i] && this.ballDrop[i] < 0) {
        // falling to its place: gravity, its rope's loop paying out as it comes; at its place the elastic takes it (a bounce)
        const h = Math.min(dt, 1 / 30)
        this.ballVel[i] += 9 * h
        this.ballDrop[i] = Math.min(0.02, this.ballDrop[i] + this.ballVel[i] * h)
        this.ballsAt[i].y = this.ballRest[i] - this.ballDrop[i]
        this.loopAt[i].w = Math.max(0, this.loopAt[i].w - h * 5)
        if (this.ballDrop[i] >= 0) { this.fallingOrn[i] = false; this.loopAt[i].w = 0; this.ballVel[i] *= 0.6 }
      } else
      if (i !== this.held) {
        // let go: it springs back up and bobs a couple of times
        const h = Math.min(dt, 1 / 30)
        const was = this.ballDrop[i]
        const stiff = i === this.moonCord || i === this.secret ? ROPE_FX.stiff : ROPE_FX.noteStiff // (the note ornaments' ropes are tight)
        this.ballVel[i] += (-stiff * this.ballDrop[i] - ROPE_FX.damp * this.ballVel[i]) * h
        this.ballDrop[i] += this.ballVel[i] * h
        if (this.ballDrop[i] < 0) this.buckle(i, -this.ballDrop[i], h) // (bounced up past its place: the rope goes slack and curls)
        // (as it springs back up past its place, its glass knocks: a sound, faint and far)
        if (was > 0 && this.ballDrop[i] <= 0 && this.ballVel[i] < -0.4) this.onClink?.(-this.ballVel[i] / 4, this.ballsAt[i].x / Math.max(0.5, this.aspect.value / 2), i)
      }
      this.ballsAt[i].y = this.ballRest[i] - this.ballDrop[i]
      // The rope. Each point is pulled toward the middle of its two neighbours (that is tension),
      // so a flick travels along it as a wave. The top is fixed. The ball is heavy: it hardly
      // notices the rope's wriggling but swings as a pendulum, slower on a longer rope.
      const b = this.ballsAt[i]
      const o = i * (ROPE + 1)
      const d = this.ropeAt
      { // (stretched thinner, like an elastic)
        const len0 = Math.max(0.05, PIVOT - this.ballRest[i] - b.z - CAP), len = Math.max(0.05, PIVOT - b.y - b.z - CAP)
        this.thinAt[i] = Math.pow(THREE.MathUtils.clamp(len0 / len, 0.3, 1), 0.5 * ROPE_FX.thin)
      }
      const v = this.ropeVel
      const w = 4.6 / Math.sqrt(Math.max(0.15, PIVOT - b.y) / 0.4)
      const steps = 4
      const h = Math.min(dt, 1 / 30) / steps
      for (let s = 0; s < steps; s++) {
        // the squall leans the rope over the way it blows, buffeting it (each ornament out of step with the others)
        const t = this.windClock
        const blow = this.windPush * this.windSway * 0.22 * (1 + 0.5 * Math.sin(t * 2.3 + i * 1.7) + 0.3 * Math.sin(t * 5.9 + i * 2.9))
        for (let k = 1; k < ROPE; k++) v[o + k] += (700 * (d[o + k - 1] - 2 * d[o + k] + d[o + k + 1]) - 3.2 * v[o + k] + blow) * h
        v[o + ROPE] += blow * 0.35 * h // (the ornament itself catches the wind too)
        v[o + ROPE] += (w * w * ROPE * (d[o + ROPE - 1] - d[o + ROPE]) - 2 * this.swingDamp * w * v[o + ROPE]) * h
        for (let k = 1; k <= ROPE; k++) d[o + k] = THREE.MathUtils.clamp(d[o + k] + v[o + k] * h, -0.3, 0.3)
      }
    }
  }
  private frame = 0
  /** screen width ÷ height (set on resize) */
  readonly aspect = uniform(1)
  private fog = uniform(0)
  /** arrangement of the backdrop shapes; any number gives a different landscape */
  readonly seed = uniform(Math.random() * 100)
  private bank = uniform(0)
  private spot = uniform(0)
  /** height of the light pool on screen (0 bottom … 1 top) */
  readonly spotY = uniform(0.295)
  private bokeh = uniform(new THREE.Color())
  private bokehI = uniform(0)
  private aurora = uniform(0)
  /** northern lights on top of the mood's own (the Polar Express: always a little, flaring when the whistle blows) */
  private auroraBoost = uniform(0)
  private auroraKick = 0
  /** a whistle blows: the northern lights flare up (level 0 … 1) */
  auroraFlare(level = 1) { this.auroraKick = Math.max(this.auroraKick, level) }
  /** each frame: `on` = the Polar Express scene (its own glow of northern lights) */
  auroraStep(dt: number, on: boolean) {
    this.auroraKick *= Math.exp(-dt / Math.max(0.1, POLAR_AURORA.fade))
    const base = on ? POLAR_AURORA.base : 0
    this.auroraBoost.value += (base + this.auroraKick * POLAR_AURORA.flare - this.auroraBoost.value) * Math.min(1, dt * 6)
  }
  /** look values the renderer reads every frame */
  readonly fx = { sat: 1.15, grain: 0.015, vig: 0.4, env: 1, haze: 0.32, ink: 1, contrast: 0 }
  /** the active mood preset (the ?debug panel edits it live) */
  target: Mood = MOODS.limbo
  private c = new THREE.Color()
  /** backdrop colour at a screen position (uv, y down) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  backdropAt!: (uv: any) => any
  /** how near a tree of the backdrop is at a screen position (uv, y down): 0 = no tree … 1 = the black pines in front */
  treeAt!: (uv: any) => any
  /** how much of the moon is seen at a screen position, nothing in front of it (0 … 1) */
  moonSeenAt!: (uv: any) => any
  private spots: { x: number; y: number; near: number }[] = []
  private spotsKey = ''
  /**
   * Places in the backdrop where there is a tree, read back from the painted picture: x across
   * (in screen heights from the middle), y up from the middle, and how near the tree is.
   */
  /** is the owl drawn at this point of the screen (px)? Read back from the painted picture, round the point and its
   *  mirror row (the picture may come back either way up) */
  async owlAt(renderer: THREE.WebGPURenderer, x: number, y: number) {
    const rt = this.baked?.renderTarget as THREE.RenderTarget | undefined
    if (!rt) return false
    const w = rt.width, h = rt.height, R = 3
    { const q = this.fromScreen(x, y); x = q.x; y = q.y } // (the backdrop may be tilted: the point of it under the pointer)
    const c = Math.round((x / innerWidth) * w), r = Math.round((y / innerHeight) * h)
    for (const row of [r, h - 1 - r]) {
      const c0 = Math.max(0, c - R), r0 = Math.max(0, row - R), cw = Math.min(w - c0, 2 * R + 1), rh = Math.min(h - r0, 2 * R + 1)
      if (cw <= 0 || rh <= 0) continue
      const px = (await renderer.readRenderTargetPixelsAsync(rt, c0, r0, cw, rh)) as unknown as ArrayLike<number>
      for (let i = 3; i < px.length; i += 4) {
        const a = px instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(px[i]) : px instanceof Uint8Array ? px[i] / 255 : px[i]
        if (noMoon(a) >= 3.5) return true
      }
    }
    return false
  }

  private owlKey = ''
  private owlHere = false
  /** where the owl sits on screen (px): its middle (both readings of the row order) and about how big */
  owlSpot: { x: number; y: number; r: number; yFlip: number } | null = null
  /** is the owl in the picture (on a limb of a near trunk)? Read back from the painted picture once a backdrop (its
   *  seed and shape), then remembered: `key` names the backdrop it is about */
  async owlShown(renderer: THREE.WebGPURenderer) {
    const key = `${this.seed.value}|${this.aspect.value.toFixed(3)}|${this.noOwl.value}`
    if (key === this.owlKey) return { key, shown: this.owlHere }
    const rt = this.baked?.renderTarget as THREE.RenderTarget | undefined
    if (!rt) return { key: '', shown: false }
    const px = (await renderer.readRenderTargetPixelsAsync(rt, 0, 0, rt.width, rt.height)) as unknown as ArrayLike<number>
    let shown = false, sx = 0, sy = 0, n = 0, x0 = 1e9, x1 = -1e9
    for (let i = 3; i < px.length; i += 8) {
      const v = px[i]
      const a = px instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(v) : px instanceof Uint8Array ? v / 255 : v
      if (noMoon(a) >= 3.5) { shown = true; const p = (i - 3) / 4, c = p % rt.width, r = Math.floor(p / rt.width); sx += c; sy += r; n++; x0 = Math.min(x0, c); x1 = Math.max(x1, c) }
    }
    // where it sits (screen px; the readback row order told apart by the click test's own way: the right one is where owlAt finds it)
    if (n) {
      const x = (sx / n / rt.width) * innerWidth, yA = (sy / n / rt.height) * innerHeight, rr = Math.max(14, ((x1 - x0) / rt.width) * innerWidth * 0.7)
      const topDown = (renderer as any).backend?.isWebGPUBackend !== false // (WebGPU reads rows from the top; WebGL from the bottom)
      this.owlSpot = { x, y: topDown ? yA : innerHeight - yA, r: rr, yFlip: topDown ? innerHeight - yA : yA }
    } else this.owlSpot = null
    this.owlKey = key; this.owlHere = shown
    return { key, shown }
  }

  async treeSpots(renderer: THREE.WebGPURenderer) {
    const key = `${this.seed.value}|${this.aspect.value.toFixed(3)}`
    if (key === this.spotsKey && this.spots.length) return this.spots
    const rt = this.baked?.renderTarget as THREE.RenderTarget | undefined
    if (!rt) return []
    const w = rt.width
    const h = rt.height
    const px = (await renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h)) as unknown as ArrayLike<number>
    const alpha = (c: number, r: number) => {
      const v = px[(r * w + c) * 4 + 3]
      const a = px instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(v) : px instanceof Uint8Array ? v / 255 : v
      const o = noMoon(a); return o >= 3.5 ? 1 : o // (the owl's mark: a tree there)
    }
    // which way up did the picture come back? Trees stand on the ground, so the band without any is the bottom.
    const band = (r0: number, r1: number) => {
      let sum = 0
      for (let r = r0; r < r1; r += 4) for (let c = 0; c < w; c += 16) sum += alpha(c, r)
      return sum
    }
    const firstIsBottom = band(0, Math.floor(h * 0.18)) < band(Math.floor(h * 0.82), h)
    const found: { x: number; y: number; near: number }[] = []
    for (let r = 0; r < h; r += 10) for (let c = 0; c < w; c += 10) {
      const near = alpha(c, r)
      if (near < 0.25) continue
      const up = firstIsBottom ? r / h : 1 - r / h
      found.push({ x: (c / w - 0.5) * this.aspect.value, y: up - 0.5, near })
    }
    this.spots = found
    this.spotsKey = key
    return found
  }

  constructor(scene: THREE.Scene) {
    this.placeBalls()
    this.placeTrunks()
    // The backdrop is a function of screen position, so the glass can also ask what lies along a
    // refracted ray (see Globe) instead of only what is straight behind it.
    this.backdropAt = (uv: any): any => {
      let owlMark: any = float(0) // (where the owl is drawn: marked in the painted picture, so a click can find it)
      const aspect = this.aspect
      const up = float(1).sub(uv.y)
      const p = vec2(uv.x.sub(0.5).mul(aspect), up.sub(0.56))

      // painterly gradient + brush streaks
      const grad = mix(this.horizon, this.top, smoothstep(0.3, 1.0, up))
      const brush = noiseAny(vec3(uv.x.mul(3).add(up.mul(1.5)), up.mul(5), 0.0)).mul(0.05)
        .add(noiseAny(vec3(uv.x.mul(14), up.mul(9), 3.0)).mul(0.015))
      let col: any = grad.mul(brush.add(1))

      // big soft glow behind the globe
      const d2 = p.dot(p)
      col = col.add(this.glow.mul(exp(d2.mul(-7)).mul(this.glowI)))

      // soft diagonal light shafts through fog, slowly drifting
      const sx = uv.x.mul(aspect).add(up.mul(0.45))
      const shaft = noiseAny(vec3(sx.mul(3.2), 0.5, time.mul(0.04)))
        .add(noiseAny(vec3(sx.mul(9), 2.5, time.mul(0.07))).mul(0.4))
      col = col.add(this.glow.mul(smoothstep(-0.1, 0.8, shaft).mul(smoothstep(0.15, 0.9, up)).mul(this.shafts)))

      // bokeh fairy lights
      const q = vec2(uv.x.mul(aspect), up).mul(6.5)
      const cell = floor(q)
      const hsh = hash(cell.x.add(cell.y.mul(57)))
      const f = fract(q).sub(0.5).sub(vec2(hash(cell.x.add(cell.y.mul(57)).add(3)), hash(cell.x.add(cell.y.mul(57)).add(9))).sub(0.5).mul(0.4))
      const r = mix(0.12, 0.3, hash(cell.x.mul(3).add(cell.y.mul(11))))
      const dist = f.length()
      const disk = smoothstep(r, r.sub(0.03), dist).mul(mix(float(0.55), float(1), smoothstep(r.mul(0.6), r, dist)))
      const bandMask = smoothstep(0.2, 0.42, up).mul(smoothstep(0.98, 0.65, up)).mul(smoothstep(0.12, 0.45, p.length()))
      const flicker = sin(time.mul(1.3).add(hsh.mul(40))).mul(0.15).add(0.85)
      col = col.add(this.bokeh.mul(disk.mul(step(0.55, hsh)).mul(bandMask).mul(flicker).mul(this.bokehI).mul(0.85)))

      // aurora ribbons
      const wave = sin(uv.x.mul(5).add(time.mul(0.15)).add(sin(uv.x.mul(11).sub(time.mul(0.2))).mul(0.6)))
      const band = smoothstep(0.14, 0.0, up.sub(float(0.8).add(wave.mul(0.06))).abs())
      const shimmer = sin(uv.x.mul(90).add(time.mul(1.5))).mul(0.25).add(0.75)
      const aurCol = mix(vec3(0.1, 1.0, 0.6), vec3(0.55, 0.3, 1.0), smoothstep(0.75, 0.95, up))
      col = col.add(aurCol.mul(band).mul(shimmer).mul(this.aurora.add(this.auroraBoost)).mul(0.8))

      // --- layered silhouette backdrop: winter shapes cut out of fog --------------------------------
      // Far layers are pale and soft, near layers dark; every layer is a flat shape with only its
      // tone and softness changing. The arrangement comes from `seed`, so each visit is different.
      const sd = this.seed
      const L = this.layers
      // fog: an even grey veil, a little brighter in the middle
      col = col.add(this.glow.mul(this.fog).mul(exp(d2.mul(-1.6)).mul(0.6).add(0.4)).mul(L))
      const fogTone = col
      const paint = (mask: any, tone: number, opacity: number) => {
        col = mix(col, fogTone.mul(tone), mask.mul(opacity).mul(L))
      }
      const rnd = (n: any, k: number) => hash(n.add(sd.mul(57.3)).add(k * 13.7))
      // Every row of trees is also noted down — where it is, and how near (0.3 the farthest giants …
      // 1 the black pines in front) — so that things which live in the trees (the eyes) can find them.
      let nearness: any = float(0)
      const tree = (mask: any, tone: number, opacity: number, near: number) => {
        paint(mask, tone, opacity)
        nearness = mix(nearness, float(near), smoothstep(0.35, 0.65, mask))
      }
      // Depth, the way a shadow-theatre shows it: every layer is a flat silhouette, and what tells
      // them apart is the air between. The farthest are pale and soft-edged, each nearer one a clear
      // step darker and sharper, and between any two hangs a veil of lit mist — thickest low down —
      // that washes out everything behind it a little more.
      const mist = (k: number) => {
        const drift = noiseAny(vec3(p.x.mul(1.3).add(k * 7.1), up.mul(2.6), time.mul(0.02).add(k * 3.3))).mul(0.5).add(0.5)
        const veil = drift.mul(0.6).add(0.4).mul(smoothstep(0.85, 0.2, up)).mul(0.2).mul(this.depthHaze)
        col = mix(col, fogTone.mul(1.06), veil.mul(L))
      }

      // Easter egg: the moon. Given the whole screen (full-screen), the picture has room for it. It
      // does not rise: it comes out of smoke. A bright cloud gathers in the haze, turns over, and
      // as it thins the disc is found behind it, piece by piece — pale and soft-edged. It is the farthest thing there is: the sleigh and the mountains pass
      // in front of it, and the forest stands back from it (see moonGlade below).
      const moonQ = vec2(p.x.sub(this.moonAt.x).sub(this.moonNudge.x), up.sub(this.moonAt.y).sub(this.moonNudge.y).sub(this.moonFall)).div(this.moonSquash)
      const moonD = moonQ.length()
      const moonR = this.moonAt.z
      {
        const out = this.moonOut
        const curl = noiseAny(vec3(moonQ.mul(5.5).add(vec2(time.mul(0.05), time.mul(-0.03))), time.mul(0.11))).mul(0.5).add(0.5)
        const fine = noiseAny(vec3(moonQ.mul(13), time.mul(0.07).add(4))).mul(0.5).add(0.5)
        const smoke = when(out.greaterThan(0.001).and(out.lessThan(0.999)), curl.mul(0.7).add(fine.mul(0.3)), 0.5) // (only worked out while the moon is coming)
        // the cloud: thick while the moon is coming (or going), gone once it is out
        const cloud = smoothstep(0.25, 0.75, smoke).mul(moonD.div(moonR.mul(3.2)).pow(2).negate().exp()).mul(out.mul(out.oneMinus()).mul(4))
        // the disc shows where the smoke has already thinned
        const found = smoothstep(0, 0.3, out.mul(1.5).sub(smoke))
        const disc = smoothstep(moonR, moonR.mul(0.9), moonD).mul(found)
        const halo = moonD.div(moonR.mul(2.2)).pow(2).negate().exp()
        col = mix(col, vec3(this.moonTone.mul(1.02)), halo.mul(0.12).mul(out).mul(L)) // (only a faint ring of haze: it must not wash the sky out)
        // Nothing is drawn on it: it is a plain pale ball, shaded a little toward its lower left so
        // that it is round, not flat…
        const n = moonQ.div(moonR)
        const limb = smoothstep(0.25, 1.15, n.sub(vec2(0.3, 0.25)).length()).mul(0.2)
        // Craters: the struck moon's own, taken out of its picture (moon-craters.png holds just
        // them, same size and place) — so that when that picture takes over nothing on the moon
        // moves or changes shape: the craters only deepen, and the face comes out between them.
        const craters = (texture as any)(moonCraters(), moonQ.div(moonR.mul(2.4)).add(0.5)).bias(this.struckSoft).r
        // (far off: its tones are drawn in toward the grey of the sky — see `moonFar`)
        // While aim is being taken at it (`moonLit`), the moon is lit from behind, the way that world
        // lights anything: nothing is drawn — the mist behind it fills with light, broad and uneven,
        // and against that the moon itself goes dark, a flat shape on a bright fog. It comes and
        // goes like a failing lamp.
        const backlit = when(this.moonLit.greaterThan(0.001), moonD.div(moonR.mul(3.6)).pow(2).negate().exp().mul(noiseAny(vec3(moonQ.div(moonR).mul(0.9).add(vec2(time.mul(0.05), 0)), time.mul(0.12))).mul(0.3).add(0.7)).mul(this.moonLit))
        col = mix(col, vec3(1.15), backlit.mul(0.62).mul(out).mul(L))
        // Under the pointer (`moonHover`, only while the rocket waits): a paler breath of that same
        // light, close round the moon, wavering slowly — the mist catching a little light, no more.
        const hover = when(this.moonHover.greaterThan(0.001), moonD.sub(moonR).max(0).div(moonR.mul(0.55)).pow(2).negate().exp().mul(noiseAny(vec3(moonQ.div(moonR).mul(1.4), time.mul(0.9))).mul(0.25).add(sin(time.mul(2.3)).mul(sin(time.mul(3.7).add(1))).mul(0.12)).add(0.75)).mul(this.moonHover).mul(this.moonHoverGlow))
        col = mix(col, vec3(1.0), hover.mul(out).mul(L))
        col = mix(col, mix(vec3(this.moonTone.sub(limb).sub(craters.mul(this.moonCraters).mul(0.42))), fogTone, this.moonFar.mul(0.55)).mul(this.moonLit.mul(0.72).oneMinus()), disc.mul(0.97).mul(L))
        col = col.add(disc.mul(L).mul(this.moonHover).mul(this.moonHoverGlow).mul(0.3)) // (and the moon itself a shade paler, so it still stands off its glow)
      // (All of this is painted here, with the moon — the farthest thing there is — so that the
      // mountains, the sequoias, every tree and ornament pass in front of it, struck or not.)
      // Easter egg: the shot at the moon. A black capsule crosses the sky and buries its nose in
      // the moon's eye. While it flies it is drawn here (a dark cylinder, its hollow tail end turned
      // toward us); the moment it is home, the whole moon becomes the moon of that first film —
      // face, craters, the capsule in its eye and the wax squeezed out round it — which is one
      // painted picture (moon-struck.png), laid exactly over the plain disc and the drawn capsule.
      {
        const q = vec2(p.x.sub(this.shotAt.x), up.sub(this.shotAt.y))
        const c = this.shotAt.z.cos(), sn = this.shotAt.z.sin()
        const a = q.x.mul(c).add(q.y.mul(sn)).div(this.shotSize) // along it: −0.5 tail … 0.5 nose
        const b = q.y.mul(c).sub(q.x.mul(sn)).div(this.shotSize) // across it (the lit side is +)
        const TAIL = 0.2 // half its width, as a part of its length
        const girth = float(TAIL).mul(float(1).sub(a.sub(0.2).max(0).div(0.3).min(1).pow(1.6)).max(0.04)) // straight, then the pointed nose
        const soft = float(0.02)
        const hull = smoothstep(girth, girth.sub(soft), b.abs()).mul(smoothstep(-0.5, float(-0.5).add(soft), a)).mul(smoothstep(0.5, float(0.5).sub(soft), a))
          .mul(smoothstep(float(0.5).sub(this.shotIn).add(0.01), float(0.5).sub(this.shotIn).sub(0.01), a)) // (what is inside the moon is not seen)
        // The blow travels. From the eye a ragged front runs out across the moon (and on past its
        // rim, to take in the capsule's tail): behind it the moon is already the struck moon —
        // craters deepened, the face come out — ahead of it still the plain one. The front itself is
        // a bright seam, as of plaster cracking, and at the point of impact a puff of pale dust
        // bursts, rolls outward and thins away. `moonStruck` is how far all this has gone.
        const nm = moonQ.div(moonR)
        const fromHit = nm.sub(vec2(-0.377, 0.067))
        const goingNow = this.moonStruck.greaterThan(0.0005).and(this.moonStruck.lessThan(0.9995))
        const ragged = when(goingNow, noiseAny(vec3(nm.mul(4.5), 3.1)).mul(0.16).add(noiseAny(vec3(nm.mul(13), 8.2)).mul(0.06))) // (the noise is only read during the second the blow is spreading)
        const reach = fromHit.length().add(ragged)
        const front = this.moonStruck.mul(2.5)
        const going = step(0.0005, this.moonStruck).mul(step(this.moonStruck, 0.9995))
        const revealed = smoothstep(front, front.sub(0.09), reach).mul(step(0.0005, this.moonStruck))
        const body = this.shotTone.mul(b.div(TAIL).clamp(-1, 1).mul(0.5).add(1))
        const drawn = this.shotOn.mul(revealed.oneMinus()) // (the drawn capsule gives way to the painted one as the front passes)
        col = mix(col, vec3(body), hull.mul(drawn).mul(L))
        const e = vec2(a.add(0.5).div(TAIL * 0.56), b.div(TAIL * 1.04)).length() // the tail end, seen at a slant
        const end = smoothstep(1, 0.92, e)
        const face = mix(this.shotTone.mul(0.45), this.shotTone.mul(2.6), smoothstep(0.56, 0.66, e)) // the dark bore, and the rim round it catching a little light
        col = mix(col, vec3(face), end.mul(drawn).mul(L))
        // the struck moon: the picture, which reaches 1.2 moon-radii each way from the moon's middle
        const at = moonQ.div(moonR.mul(2.4)).add(0.5)
        // It is not shown as it was painted — that is too round, too much a lit solid thing for this
        // world. It is read a little out of focus (`struckSoft`), and its many greys are gathered
        // toward two — a pale one for everything lit, a dark one for capsule, mouth, brows and the
        // insides of craters — with soft passages between (`struckFlat`): shapes, not modelling.
        // What those two greys are is set by `struckDark` and `struckLight`.
        const struck = (texture as any)(struckMoon(), at).bias(this.struckSoft)
        const grey = struck.r.div(0.6).clamp(0, 1) // 0 black … 1 the picture's own white
        const two = smoothstep(0.3, 0.5, grey)
        const flat = mix(grey, two, this.struckFlat)
        const shown = mix(this.struckDark, this.struckLight, flat)
        const inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1))
        col = mix(col, mix(vec3(shown), fogTone, this.moonFar.mul(0.55)), struck.a.mul(inside).mul(revealed).mul(L))
        // the seam of light on the front (only on the moon), and the dust
        const onMoon = smoothstep(moonR, moonR.mul(0.95), moonD)
        const seam = smoothstep(0.13, 0.0, reach.sub(front).abs()).mul(this.moonStruck.oneMinus().pow(1.3)).mul(going)
        col = mix(col, vec3(1.25), seam.mul(onMoon).mul(0.8).mul(L))
        const spread = this.moonStruck.mul(1.1).add(0.16)
        const billow = when(goingNow, smoothstep(0.3, 0.72, noiseAny(vec3(nm.mul(3.2).add(vec2(time.mul(0.3), 0)), time.mul(0.7))).mul(0.5).add(0.5).mul(0.7).add(noiseAny(vec3(nm.mul(8), time.mul(0.9))).mul(0.5).add(0.5).mul(0.3))))
        const dust = billow.mul(fromHit.length().div(spread).pow(2).negate().exp()).mul(this.moonStruck.oneMinus().pow(2)).mul(going)
        col = mix(col, vec3(this.moonTone.add(0.32)), dust.mul(0.85).mul(L))
      }
        // …and it is wreathed in mist: slow haze lies round its rim (heavier underneath) and eats
        // the edge away in places — the frame of cloud the moon of the first film to go there wore.
        const ringD = moonD.div(moonR)
        const wreath = when(out.greaterThan(0.001), smoothstep(0.3, 0.72, noiseAny(vec3(moonQ.mul(6.5).add(vec2(time.mul(0.02), 0)), time.mul(0.04).add(11))).mul(0.5).add(0.5).mul(0.7).add(noiseAny(vec3(moonQ.mul(15), time.mul(0.05))).mul(0.5).add(0.5).mul(0.3)))
          .mul(smoothstep(0.62, 1.0, ringD)).mul(smoothstep(2.0, 1.25, ringD)).mul(smoothstep(0.9, -0.5, n.y).mul(0.55).add(0.45)))
        col = mix(col, fogTone.mul(0.97), wreath.mul(0.85).mul(this.moonWreath).min(1).mul(out).mul(L))
        col = mix(col, vec3(this.moonTone.mul(1.1)), cloud.mul(0.8).mul(L))
      }
      // (the moon as it stands now, before anything in front of it is painted: kept, to find at the end where it is
      // still seen — for the hand-coloured print, E35, which washes only the moon yellow, not what passes before it)
      moonDisc = smoothstep(moonR, moonR.mul(0.9), moonD).mul(this.moonOut)
      moonCol = col
      // Distance. What is far is seen through a great deal of air: besides having its tones drawn
      // toward the sky's (above), the moon has mist lying in front of it — slow, uneven, and
      // thicker toward its lower half, where the air is deeper — so it sinks into the sky the way
      // the far ranks of trees do. (`moonFar`: 0 = as near as it was … 1 = very far.)
      {
        const q = vec2(p.x.sub(this.moonAt.x), up.sub(this.moonAt.y).sub(this.moonFall)).div(this.moonSquash).div(this.moonAt.z)
        const near = smoothstep(1.45, 0.9, q.length()).mul(this.moonOut)
        const drift = when(this.moonFar.mul(this.moonOut).greaterThan(0.001), noiseAny(vec3(q.x.mul(0.9).add(time.mul(0.03)), q.y.mul(1.9), time.mul(0.025).add(5))).mul(0.5).add(0.5))
        const veil = drift.mul(0.6).add(0.2).mul(smoothstep(0.9, -1.1, q.y).mul(0.75).add(0.25)).mul(this.moonFar).mul(0.75)
        col = mix(col, fogTone.mul(1.04), veil.mul(near).mul(L))
      }
      // (no tree may stand in front of it: the forest thins away around the moon as it comes out)
      const moonGlade = mix(float(1), smoothstep(moonR.mul(1.25), moonR.mul(2.6), moonD), this.moonOut)

      // Easter egg: a sleigh crossing the sky — behind everything: the mountains, every tree, the ornaments. It
      // comes out of the distance (small and pale), sweeps low and large past the globe, and climbs
      // away again.
      {
        const W = this.sleighSize
        const q = vec2(p.x.sub(this.sleighAt.x), up.sub(this.sleighAt.y))
        const c = this.sleighAt.z.cos()
        const sn = this.sleighAt.z.sin()
        const r = vec2(q.x.mul(c).add(q.y.mul(sn)), q.y.mul(c).sub(q.x.mul(sn))) // tipped along its path
        const su = vec2(r.x.div(W).add(0.5), r.y.div(W.mul(SLEIGH_SHAPE)).add(0.5))
        const inside = step(0, su.x).mul(step(su.x, 1)).mul(step(0, su.y)).mul(step(su.y, 1))
        const cell = vec2(su.x, float(1).sub(this.sleighFrame.add(1).sub(su.y).div(SLEIGH_FRAMES))) // which drawing of the gallop
        // Its smoke: puffs left along the path it has flown, swelling and thinning as they age. They
        // lie in three sheets at different distances — the far sheet pale, the middle one darker,
        // the near one darkest — each a flat soft shape with a ragged edge, like everything else here.
        const here = vec2(p.x, up)
        const ragged = noiseAny(vec3(p.x.mul(9), up.mul(9), time.mul(0.25))).mul(0.3)
          .add(noiseAny(vec3(p.x.mul(24), up.mul(24), time.mul(0.4).add(4))).mul(0.14))
        for (let sheet = 0; sheet < 3; sheet++) {
          for (let i = sheet; i < PUFFS; i += 3) {
            const puff = this.puffU.element(i) as any
            const d = here.sub(puff.xy).length().div(puff.z.max(0.0001)).add(ragged)
            col = mix(col, fogTone.mul(this.puffToneU.element(i) as any), smoothstep(1.0, 0.5, d).mul(puff.w).mul(this.sleighSmoke).mul(L))
          }
        }
        // It is the farthest thing in the picture, so it is the palest and softest: a grey shape in
        // the mist that darkens and sharpens as it comes close, and never turns black.
        const soft = mix(float(3.2), float(1.0), this.sleighNear)
        const shape = texture(sleighTexture(), cell, soft).r.mul(inside).mul(this.sleighOn)
        col = mix(col, fogTone.mul(mix(float(0.88), this.sleighDark, this.sleighNear)), shape.mul(0.95).mul(L))
      }

      // 1. distant mountains: two jagged ridges
      const ridge = (freq: number, base: number, amp: number, off: number) => {
        const x = p.x.mul(freq).add(sd.mul(3.1)).add(off)
        const r1 = float(1).sub(noiseAny(vec3(x, off, 0.5)).abs()).pow(2)
        const r2 = float(1).sub(noiseAny(vec3(x.mul(2.7), off, 3.5)).abs()).pow(2).mul(0.35)
        return float(base).add(r1.add(r2).mul(amp))
      }
      paint(smoothstep(0.06, -0.06, up.sub(ridge(1.1, 0.44, 0.3, 0))), 0.86, 0.9)
      paint(smoothstep(0.04, -0.04, up.sub(ridge(1.9, 0.36, 0.2, 9))), 0.74, 0.9)
      // 1½. Behind the globe, sequoias: only their trunks — bare, vast, flaring into their roots and
      // running up out of the picture. Never the same stand twice: every backdrop sets them out
      // afresh (where, how thick, how they lean, which are missing) in three depths — the farthest
      // slim, pale and soft with distance, the middle ones clearer, the nearest huge, dark and a
      // little out of focus. The mist behind them holds a light, and they stand dark against it.
      let seqClear: any = float(1)
      let lateBeasts = () => {}
      let paintTrunks: (d: number) => void = () => {}
      let pineX: any = p.x // where along the ground a row of pines reads its trees from, at this point of the picture
      let pineX12: any = p.x, pineX2: any = p.x, clear12: any = float(1), clear2: any = float(1)
      {
        col = mix(col, fogTone.mul(1.55), p.x.div(0.8).pow(2).add(up.sub(0.5).div(0.42).pow(2)).negate().exp().mul(this.landGlow).mul(0.6).mul(L))
        const h = up.sub(0.26)
        // what each depth's trunks cover (and the strip the pines step out of), kept apart: a row of pines gives way
        // only to the trunks in front of it — a far trunk is painted over by every row nearer than it
        const covD: any[] = DEPTHS.map(() => float(0))
        let px12: any = p.x, px2: any = p.x // (where the rows behind the middle trunks, and behind the nearest, read their pines from)
        /** where trunk k of depth d stands, how thick it is at its foot, and whether it is there at all */
        // (all of it set out once per backdrop, in placeTrunks: here it is only read)
        const seat = (d: number, k: number) => {
          const wide = DEPTHS[d][1]
          const a = this.trunks.element(trunkIndex(d, k) * 2) as any, b = this.trunks.element(trunkIndex(d, k) * 2 + 1) as any
          const x0 = a.x, base = a.y.mul(this.landSize)
          return { x0, base, wide, ph: a.w, lean: b.x, out: b.y, limbY: b.z, limb: b.w, stands: a.z.mul(step(this.moonAt.z.mul(1.2).add(wide * 1.5), x0.sub(this.moonAt.x).abs())) as any }
        }
        const GROUND = 0.3 // where an animal's feet are
        const atFoot = Math.exp(-7 * (GROUND - 0.26)) * 1.1 + 1 // how much wider a trunk is down there, in its roots
        // Animals that keep behind a trunk and show themselves from it. (They are painted later, with
        // the other animals, in front of the pines — but never on a trunk, `seqClear`: so the trunk
        // hides whatever of them has not come out.)
        /** of these trunks (depth, which, the side to come out on) the first that stands and whose side is in the picture and clear of the globe */
        const pick = (cands: [number, number, number][]) => {
          let x0: any = float(0), base: any = float(0), side: any = float(1), ok: any = float(0)
          for (const [d, k, sd] of [...cands].reverse()) {
            const st = seat(d, k)
            const edge = st.x0.add(st.base.mul(atFoot * sd))
            const v = st.stands.mul(step(edge.abs(), this.aspect.mul(0.5).sub(0.14))).mul(step(0.36, edge.abs()))
            x0 = mix(x0, st.x0, v)
            base = mix(base, st.base, v)
            side = mix(side, float(sd), v)
            ok = max(ok, v)
          }
          return { x0, base, side, ok }
        }
        // Where the trunks are is worked out here, all at once (the pines must know, to keep clear of
        // them) — but each depth is painted in its turn among the rows of pines, far to near, so that
        // each has just the mist in front of it that its distance gives it: the rule for everything in
        // this picture is that tone follows depth, the farther the paler.
        const ranks: any[] = DEPTHS.map(() => float(0))
        // The ground at the nearest trunks' depth: the snow the animals walk on and the trunks stand in,
        // the width of the picture, its top the same line as the lit banks' (`groundAt`).
        const groundTop = groundAt(p.x)
        const ground = smoothstep(groundTop.add(0.0025), groundTop.sub(0.0025), up)
        paintTrunks = (d: number) => {
          const trunks = ranks[d]
          const tone = this.landTone.mul(DEPTHS[d][2]).clamp(TRUNK_TONE[d][0], TRUNK_TONE[d][1])
          col = mix(col, fogTone.mul(d === DEPTHS.length - 1 ? tone.mul(SEQUOIA_FRONT.tone) : tone), (d === DEPTHS.length - 1 ? max(trunks, ground) : trunks).mul(L)) // (the nearest ones darker, by SEQUOIA_FRONT)
        }
        // (how a trunk widens toward its roots and narrows with height: the same for all of them)
        const taper = h.mul(-7).exp().mul(1.1).add(1).mul(h.mul(-0.16).add(1))
        DEPTHS.forEach(([places, wide, , soft], d) => {
          for (let k = 0; k < places; k++) {
            const st = seat(d, k), x0 = st.x0, ph = st.ph, stands = st.stands // (none stands where the moon is: it must be seen, and aimed at)
            // its slow waver up the trunk, and the knots in its width: a couple of sines with phases of its own
            const cx = x0.add(h.mul(st.lean)).add(sin(up.mul(3.1).add(ph)).mul(0.009).add(sin(up.mul(7.3).add(ph.mul(2.3))).mul(0.005)))
            const half = st.base.mul(taper).add(sin(up.mul(6.7).add(ph.mul(1.7))).mul(sin(up.mul(15.1).add(ph)).mul(0.4).add(0.6)).mul(wide * 0.07))
            const side = p.x.sub(cx)
            // a broken limb: a short thick stub part-way up, on one side or the other
            const along = side.mul(st.out).sub(half)
            const stub = smoothstep(soft, -soft, up.sub(st.limbY).sub(along.mul(0.35)).abs().sub(float(wide * 0.2).sub(along.mul(0.1)))).mul(step(-0.02, along)).mul(smoothstep(wide * 1.1, wide, along)).mul(st.limb)
            const trunk = max(smoothstep(soft, -soft, side.abs().sub(half)), stub).mul(stands)
            covD[d] = max(covD[d], trunk) // (exactly the trunk, no more: a margin round it shows as a halo)
            // …and the pines step aside for it: the ground either side of the trunk is drawn in a little
            // (what grew where the trunk stands now grows beside it), so no pine is lost behind one
            const clear = st.base.mul(1.05).add(0.006)
            const reach = clear.add(0.2)
            const shift = (px: any) => { const dd = px.sub(x0); return mix(px, x0.add(dd.sign().mul(dd.abs().sub(clear).max(0)).mul(reach.div(reach.sub(clear)))), step(dd.abs(), reach).mul(stands)) }
            // (inside that strip there is no ground left to read a pine from — one would be smeared across it, a flat-topped block — so nothing is drawn there)
            covD[d] = max(covD[d], smoothstep(clear, clear.sub(0.006), p.x.sub(x0).abs()).mul(stands))
            if (d >= 1) px12 = shift(px12)
            if (d === 2) px2 = shift(px2)
            ranks[d] = max(ranks[d], trunk)
          }
        })
        // The animals (beasts.ts): each a puppet of tapered limbs, set out afresh every frame. A point
        // is tested against an animal's limbs only inside the box the animal fits in.
        const puppet = (slot: number, origin: any, facing: any, on: any): any => Fn(() => {
          const scale = this.beastSize
          const m = float(0).toVar()
          const box = this.beasts.slot.element(slot * 2 + 1) as any
          const turn = step(0, facing).mul(2).sub(1) // (it turns round at once: a flat puppet squeezed through edge-on would show it is flat)
          const q = vec2(p.x.sub(origin.x).div(turn), up.sub(origin.y)).div(scale) as any
          If(on.greaterThan(0.5).and(q.x.greaterThan(box.x)).and(q.x.lessThan(box.z)).and(q.y.greaterThan(box.y)).and(q.y.lessThan(box.w)), () => {
            const K = 0.0035 // (limbs run into one another a little, as flesh does)
            const d = float(1).toVar()
            for (let i = 0; i < BEAST_SEGS; i++) {
              const a = this.beasts.seg.element((slot * BEAST_SEGS + i) * 2) as any, r = this.beasts.seg.element((slot * BEAST_SEGS + i) * 2 + 1) as any
              const pa = q.sub(a.xy), ba = a.zw.sub(a.xy)
              const t = pa.dot(ba).div(ba.dot(ba).max(1e-9)).clamp(0, 1)
              const dd = pa.sub(ba.mul(t)).length().sub(mix(r.x, r.y, t))
              const h = float(K).sub(d.sub(dd).abs()).max(0).div(K)
              d.assign(d.min(dd).sub(h.mul(h).mul(K * 0.25)))
            }
            m.assign(smoothstep(this.beastSoft, this.beastSoft.negate(), d.mul(scale))) // (a little out of focus, as everything at that distance is)
          })
          return m
        })()
        lateBeasts = () => {
          const noBeasts = this.wonkaLand.oneMinus() // (none in Willy Wonka's land)
          const O = (i: number) => this.beasts.slot.element(i * 2) as any
          // one crossing the ground, in front of the sequoias and the far pines
          // Every animal stands at the depth of the nearest sequoias — behind them when it hides, in front
          // of the far pines, behind the nearest — and so has exactly their tone: a thing's tone is its depth.
          const tone = fogTone.mul(this.landTone.min(0.95))
          const onSnow = (x: any, y: any) => vec2(x, groundAt(x).sub(0.003).add(y.sub(GROUND))) // (its feet on the snow wherever it is — a little sunk in — plus however high it has leapt)
          col = mix(col, tone, puppet(RUNNER, onSnow(O(RUNNER).x, O(RUNNER).y), O(RUNNER).z, O(RUNNER).w).mul(L).mul(noBeasts))
          // two that keep behind near trunks: never drawn on a trunk, so the trunk hides what has not come out
          for (const [slot, cands] of [[NEAR, [[2, 0, 1], [2, 1, -1], [2, 0, -1], [2, 1, 1]]], [MID, [[2, 1, 1], [2, 0, -1], [2, 1, -1], [2, 0, 1]]]] as [number, [number, number, number][]][]) {
            const st = pick(cands), o = O(slot)
            const at = onSnow(st.x0.add(st.side.mul(st.base.mul(atFoot).add(o.x))), o.y)
            col = mix(col, tone, puppet(slot, at, st.side.mul(o.z), o.w.mul(st.ok)).mul(seqClear).mul(L).mul(noBeasts))
          }
          // the owl: on a broken limb, if a near trunk in the picture has one
          {
            let perch: any = vec2(0, 0), has: any = float(0)
            for (const [d, k] of [[2, 0], [2, 1]]) {
              const st = seat(d, k)
              const limbY = st.limbY
              const out = st.out
              const hh = limbY.sub(0.26)
              const half = st.base.mul(hh.mul(-7).exp().mul(1.1).add(1)).mul(hh.mul(-0.16).add(1))
              const x = st.x0.add(hh.mul(st.lean)).add(out.mul(half.add(st.wide * 0.6)))
              const ok = st.stands.mul(st.limb).mul(step(x.abs(), this.aspect.mul(0.5).sub(0.08))).mul(step(0.36, x.abs()))
              perch = mix(perch, vec2(x, limbY.add(st.wide * 0.34)), ok)
              has = max(has, ok)
            }
            const o = O(OWL)
            const out = perch.x.sign() as any // (it flies outward, away from the globe)
            const m = puppet(OWL, perch.add(vec2(o.x.mul(out), o.y)), out, has.mul(this.noOwl.oneMinus()).mul(step(0.001, o.w))).mul(o.w)
            col = mix(col, tone, m.mul(L).mul(noBeasts))
            owlMark = m.mul(noBeasts)
          }
        }
        // ── layer 6: the films' animations — farthest of all, palest ──
        // The night train (the Polar Express secret): a 2-8-4 Berkshire after the real Pere Marquette
        // 1225, its tender, and five heavyweight coaches, running left to right farther off than anything
        // else — behind every tree and every trunk, paler than the farthest of them, the mist over it. Limbo: one flat shape with clean edges in the tone of its depth, the mist over it — its
        // only lights the headlight (and the long beam it cuts through the fog ahead), the lit windows,
        // and its smoke, pale against the dark. Drawn from polar-train.png (A = the train, G = window
        // light, R = the headlight; the engine and tender at 230 … 1312 px, one coach at 1330 … 2030 px,
        // repeated). `trainSize` is its height.
        const beforeTrain = col // (none of the train is worked out unless it is out)
        {
          const on = this.trainOn, fx = this.trainX, H = this.trainSize, G: any = this.trainY
          const k = H.reciprocal().mul(256) // texture pixels per backdrop unit
          const behind = fx.sub(p.x).mul(k) // pixels behind the nose
          const ypx = up.sub(G).mul(k).negate().add(236) // pixels down from the top (the rails at 236)
          const v = ypx.div(256).oneMinus()
          // the engine and tender, or one of the five coaches behind them
          const engPx = behind.negate().add(1312)
          const back = behind.sub(1312 - 230) // pixels behind the tender's end
          const C = 714, idx = back.div(C).floor(), local = back.sub(idx.mul(C))
          const coachPx = local.negate().add(2030)
          const isEng = step(0, behind).mul(step(engPx, 1312)).mul(step(230, engPx))
          const isCoach = step(0, back).mul(step(idx, 4.5)).mul(step(local, 700))
          const upx = mix(coachPx, engPx, isEng)
          const inV = step(0, v).mul(step(v, 1))
          // (sampled with the gradient of the unbroken position along the train: where one coach's
          // picture jumps to the next, the jump would otherwise pick the tiniest mip — a grey seam)
          const gu = vec2(behind.div(2048), v)
          const px = (texture as any)(polarTrain(), vec2(upx.div(2048), v)).grad(dFdx(gu), dFdy(gu))
          const there = isEng.add(isCoach).min(1).mul(inV).mul(on)
          // (its wheels fade into the snow and mist it runs through: it stands on the ground, it does not float)
          const a = px.a.mul(there).mul(smoothstep(G.add(H.mul(0.02)), G.add(H.mul(0.26)), up))
          // smoke: a column rising from the stack and streaming back over the train, puffed and torn
          const stackX = fx.sub(H.mul(104 / 256)), stackY = G.add(H.mul(188 / 256))
          const sh = up.sub(stackY).max(0), sb = stackX.sub(p.x)
          const sc = sh.mul(1.6).add(H.mul(0.02)) // (its centre drifts back as it rises)
          const sw = sh.mul(0.5).add(H.mul(0.05))
          const puffs = texNoise(vec3(p.x.mul(18).add(time.mul(0.8)), up.mul(14).sub(time.mul(1.1)), time.mul(0.25))).mul(0.5).add(0.5)
          const smoke = smoothstep(sw, sw.mul(0.2), sb.sub(sc).abs()).mul(smoothstep(0, H.mul(0.05), up.sub(stackY).add(H.mul(0.03))))
            .mul(smoothstep(H.mul(2.2), 0, sh)).mul(smoothstep(0.3, 0.7, puffs)).mul(on)
          col = mix(col, fogTone.mul(1.12), smoke.mul(0.7).mul(L))
          // the train itself, flat, in the tone of its depth
          col = mix(col, fogTone.mul(this.trainTone), a.mul(L))
          // the light of the mist behind catching its upper edges, its pipes and rails, its window frames
          col = col.add(fogTone.mul(px.b.mul(a).mul(0.2)).mul(L))
          // its window light: warm squares, softened by the mist between
          // its windows, every one lit, as the train in the film: bright squares, and their light spilling
        // out round them into the mist (a blurred read of the same windows, from a small mip level)
        const spill = (texture as any)(polarTrain(), vec2(upx.div(2048), v), 4).g.mul(there)
        col = col.add(fogTone.mul(spill.mul(0.9).mul(TRAIN_WIN.spill)).mul(L))
        col = mix(col, vec3(1), px.g.mul(there).mul(0.95).mul(L))
        col = col.add(vec3(px.g.mul(there).mul(TRAIN_WIN.glow.sub(1).max(0)))) // (burning brighter than white, whatever the light: lamps — they bloom)
          // the headlight, and the long beam it throws through the fog ahead
          const lampAt = vec2(fx.sub(H.mul(18 / 256)), G.add(H.mul(114 / 256)))
          const lq = vec2(p.x, up).sub(lampAt)
          col = col.add(fogTone.mul(px.r.mul(there).mul(2.5)).mul(L))
          const ahead = lq.x.max(0)
          const cone = smoothstep(ahead.mul(0.16).add(H.mul(0.03)), 0, lq.y.add(ahead.mul(0.03)).abs())
          const beam = cone.mul(step(0, lq.x)).mul(exp(ahead.div(H).mul(-0.45))).mul(0.55)
          const halo = exp(lq.dot(lq).div(H.mul(H)).mul(-60))
          col = col.add(fogTone.mul(beam.add(halo).mul(on).mul(this.trainGlow.mul(2).add(1))).mul(L))
          // as it swings toward us the whole picture floods with its light
          col = col.add(fogTone.mul(exp(lq.dot(lq).mul(-4)).mul(this.trainGlow.pow(2)).mul(1.5)).mul(L))
        }
        col = whenC(this.trainOn.greaterThan(0.0001), col, beforeTrain)
        // ── layer 5: the films' backdrops (in front of their animations, behind every trunk and tree) ──
        // The films' lands (Willy Wonka's candy land, Oz), behind every sequoia and every tree, and so paler than all of them: 8 to 12 pieces from the film's sprite sheet, far to near, each in the one tone
        // of its depth (the farther the paler), every one standing with its foot on the snow line
        const beforeSprites = col // (nor any of the films' lands outside their scenes)
        this.spriteTex = (texture as any)(ktx(SPRITE_SETS[this.spriteSet].texture))
        // (each piece in one flat tone of the mist at the horizon — not of the sky behind each pixel, which darkens upward
        // and would make the tall, far pieces darker than the small near ones)
        const spriteFog = (this.horizon as any).add(this.glow.mul(this.fog).mul(0.7).mul(L))
        const farTrunkTone = this.landTone.mul(DEPTHS[0][2]).clamp(TRUNK_TONE[0][0], TRUNK_TONE[0][1])
        const sOff = vec2(BACKDROP_SOFT.amount.mul(0.5 / 4096)) // (half the softness each side, in atlas units)
        for (let k = 0; k < SPRITE_SLOTS; k++) {
          const at = this.spriteAt[k], r = this.spriteUV[k]
          const foot = groundAt(at.x).sub(this.spriteSink)
          const su = p.x.sub(at.x).div(at.w).add(0.5), sv = up.sub(foot).div(at.z).add(at.y)
          const inside = step(0, su).mul(step(su, 1)).mul(step(0, sv)).mul(step(sv, 1))
          // (a little soft, never pixelated: a blurrier mip, and four taps round the point — each held inside this piece's
          // own rectangle, so a neighbour in the atlas never bleeds in as a line)
          const c0 = r.xy.add(vec2(su, sv).clamp(0, 1).mul(r.zw)), lo = r.xy.add(sOff), hi = r.xy.add(r.zw).sub(sOff)
          const tap = (dx: number, dy: number) => this.spriteTex.sample(c0.add(sOff.mul(vec2(dx, dy))).clamp(lo, hi)).bias(this.spriteBlur).r
          const a = tap(-1, -1).add(tap(1, -1)).add(tap(-1, 1)).add(tap(1, 1)).mul(0.25)
          // (never darker than the farthest sequoias, which stand in front of them all)
          // (…unless the set has tones of its own: the Old West's town has to read, whatever the sequoias are set to)
          col = mix(col, spriteFog.mul(mix(this.spriteTone[k].max(farTrunkTone.add(0.03)), this.spriteTone[k], this.spriteOwnTone).min(0.98)), a.mul(inside).mul(this.wonkaLand).mul(L))
        }
        { // the NeverEnding rider, high in the sky, in front of the film's lands, soft, in a pale tone of the mist
          const ra = this.riderAt
          const su = p.x.sub(ra.x).div(ra.w).add(0.5), sv0 = up.sub(ra.y).div(ra.z).add(0.5)
          // its long body ripples like a ribbon, the wave running from head to tail
          const sv = sv0.add(rSin(su.mul(9).sub(rTime.mul(3))).mul(this.riderWave))
          const inside = rStep(0, su).mul(rStep(su, 1)).mul(rStep(0, sv)).mul(rStep(sv, 1))
          // soft without blocks: five taps of the full picture spread over a small disc (a coarse mip would go blocky)
          const T = SkyRider.texture(), uv = rVec2(su, sv), o = this.riderBlur.mul(0.006)
          const tap = (dx: number, dy: number) => rTex(T, uv.add(rVec2(o.mul(dx), o.mul(dy))).clamp(0, 1)).a
          const a = tap(0, 0).mul(0.28).add(tap(1, 0.6).add(tap(-1, -0.6)).add(tap(-0.6, 1)).add(tap(0.6, -1)).mul(0.18))
          col = mix(col, spriteFog.mul(this.riderTone), a.mul(inside).mul(this.riderOn).mul(L))
        }
        { // the Oz balloons: soft and far, in a pale tone of the mist, behind the film's lands (one tap each: drawn soft already)
          const T = softCutout(OzBalloons.url)
          for (const ba of this.balloonAt) {
            const su = p.x.sub(ba.x).div(ba.w.max(1e-4)).add(0.5), sv = up.sub(ba.y).div(ba.z).add(0.5)
            const inside = rStep(0, su).mul(rStep(su, 1)).mul(rStep(0, sv)).mul(rStep(sv, 1))
            const a = rTex(T, rVec2(su, sv).clamp(0, 1)).a // (no mip bias: a coarse mip goes blocky as it moves; the softness is in the picture)
            col = mix(col, spriteFog.mul(this.balloonTone), a.mul(inside).mul(this.balloonOn).mul(L))
          }
        }
        col = whenC(this.wonkaLand.greaterThan(0.001), col, beforeSprites)
        paintTrunks(0) // ── layer 3 ── the farthest trunks: behind every pine
        // A row of pines never crosses a trunk in front of it (none is drawn there: they have stepped to its sides, `pineX`);
        // a trunk behind a row is simply painted over by it — so tone always follows depth.
        clear12 = max(covD[1], covD[2]).oneMinus()
        clear2 = covD[2].oneMinus()
        pineX12 = px12
        pineX2 = px2
        seqClear = clear2 // (the animals live at the nearest trunks' depth: those hide them)
      }
      mist(1)


      // 2. rows of pines: stacked flaring tiers, each tree with its own height, width and lean
      // `slim` narrows the trees (tall ones must be slender or they would be cut off by their neighbours' slots)
      // and `storeys` multiplies the number of tiers of branches
      const pines = (freq: number, baseY: number, hMin: number, hMax: number, blur: number, gapCentre: number, slim = 1, storeys = 1, clearOrnaments = false) => {
        const gx = pineX.mul(freq).add(sd.mul(11.7)).add(baseY * 31)
        const id = floor(gx)
        const lx = fract(gx).sub(0.5).sub(rnd(id, 1).sub(0.5).mul(0.2))
        const H = mix(float(hMin), float(hMax), rnd(id, 2))
        const t = float(1).sub(up.sub(baseY).div(H)) // 0 at the tip … 1 at the foot
        const tiers = floor(mix(float(4), float(8), rnd(id, 3))).mul(storeys)
        const lean = rnd(id, 4).sub(0.5).mul(0.08)
        const flare = fract(t.mul(tiers)).mul(0.5).add(0.5)
        // kept narrow enough that a tree never reaches the edge of its slot in the row
        const width = t.mul(flare).mul(mix(0.13, 0.22, rnd(id, 5))).mul(slim).add(0.006 * slim)
        // (the train's draught: each tree bent over the way it runs — its foot planted, its tip furthest, a tall one
        // further than a short one — gusting, each a little out of step with its neighbours)
        const up1 = float(1).sub(t).max(0)
        const gust = sin(time.mul(6.5).add(rnd(id, 8).mul(6.28))).mul(0.25).add(0.75)
        const bend = this.treeBend.mul(up1.mul(up1)).mul(gust).mul(-4)
        const dx = lx.add(lean.mul(up1).add(bend).mul(H)).abs().div(freq)
        const pine = smoothstep(blur, -blur, dx.sub(width.mul(H))).mul(smoothstep(-0.02, 0.02, t)).mul(smoothstep(1.06, 1.0, t))
        // (none in Willy Wonka's scene: its candy land is drawn from the sprite sheet instead)
        const body = pine.mul(this.wonkaLand.oneMinus())
        const exists = step(0.3, rnd(id, 6)) // gaps in the row
        // Whether a tree stands is decided for the whole tree, from where its foot is — never by
        // fading part of it: a tree is all there, in the one tone of its depth, or not there.
        const foot = id.add(0.5).add(rnd(id, 1).sub(0.5).mul(0.2)).sub(sd.mul(11.7)).sub(baseY * 31).div(freq)
        const side = step(rnd(id, 7), smoothstep(gapCentre, gapCentre + 0.25, foot.abs())) // fewer toward the middle
        let open: any = float(1)
        if (clearOrnaments) {
          // …and none stands behind or in front of a hanging ornament (a dark ball on a dark tree cannot be seen)
          for (let i = 0; i < BALLS; i++) {
            const b = this.balls.element(i) as any
            open = open.mul(step(b.z.add(0.1 + 0.3 / freq), foot.sub(b.x).abs()))
          }
        }
        return body.mul(exists).mul(side).mul(open)
      }
      // Tall forest. Behind everything stand two ranks of giants — pines as broad as they are tall
      // demands, fewer of them and further apart, that run up to and past the top of the picture, filling the sky on both sides of the globe. They are pale with
      // distance, so the dark ornaments hanging in front of them still read; only the nearer, dark
      // rows open into clearings under the ornaments.
      pineX = pineX12 // (the tall pale rows: behind the middle and nearest trunks)
      tree(pines(1.9, 0.3, 0.5, 0.68, 0.036, 0.22, 1, 1.6).mul(moonGlade).mul(clear12), 0.68, 1, 0.3)
      mist(2)
      tree(pines(1.25, 0.27, 0.56, 0.7, 0.024, 0.32, 1, 2).mul(moonGlade).mul(clear12), 0.52, 1, 0.42)
      mist(3)
      paintTrunks(1) // the middle trunks: between the tall pale pines and the small ones
      pineX = pineX2 // (the small pines: behind only the nearest trunks)
      tree(pines(5.5, 0.315, 0.2, 0.42, 0.014, -1, 1, 1, true).mul(moonGlade).mul(clear2), 0.36, 1, 0.58)
      mist(4)
      paintTrunks(2) // the nearest trunks: in front of all but the last, darkest row of pines
      lateBeasts() // …and the animals, which live at that depth, and so are painted with it and take its tone exactly
      pineX = p.x // (the last, darkest row: in front of every trunk)
      tree(pines(2.8, 0.285, 0.32, 0.62, 0.008, 0.28, 1, 1, true).mul(moonGlade), 0.17, 1, 0.78)
      mist(5)

      // 3. ornaments hanging on long threads from above, swaying a little
      for (let i = 0; i < BALLS; i++) {
        const ball = this.balls.element(i) as any // x, height, radius — placed in placeBalls()
        const hx = ball.x
        const hy = ball.y
        // The thread is a rope: a chain of points between the hanging point and the ball, each with
        // its own sideways position (worked out in swingBalls). Here it is drawn as the smooth curve
        // through those points, so it bends, whips and carries waves.
        const idle = sin(time.mul(0.5).add(i * 2.1)).mul(0.012) // slow sway of the whole thing
        const at = (k: any) => this.rope.element(k.clamp(0, ROPE).add(i * (ROPE + 1)).toInt()) as any
        const rr = ball.z
        const tie = hy.add(rr).add(CAP) // the rope is tied to the top of the ornament's cap
        const span = float(PIVOT).sub(tie)
        const seg = span.div(ROPE)
        const f = float(PIVOT).sub(up).div(span).clamp(0, 1).mul(ROPE) // 0 at the top … ROPE at the tie
        const k1 = f.floor().min(ROPE - 1)
        const u = f.sub(k1)
        const p0 = at(k1.sub(1))
        const p1 = at(k1)
        const p2 = at(k1.add(1))
        const p3 = at(k1.add(2))
        // Catmull–Rom: a curve that passes through the points without corners
        const bendX = p1.add(u.mul(p2.sub(p0)).mul(0.5))
          .add(u.mul(u).mul(p0.sub(p1.mul(2.5)).add(p2.mul(2)).sub(p3.mul(0.5))))
          .add(u.mul(u).mul(u).mul(p1.sub(p2).mul(1.5).add(p3.sub(p0).mul(0.5))))
        const tx = hx.add(bendX).add(idle.mul(float(PIVOT).sub(up))) // where the thread is at this height
        // keep the thread the same thickness where it runs at a slant
        const slant = mix(p2.sub(p0), p3.sub(p1), u).mul(0.5).div(seg)
        const far = ball.w // 0 close … 1 far: a thinner thread, a paler ornament
        const thin = this.thinU.element(i) as any
        const thread0 = smoothstep(thin.mul(0.004), thin.mul(0.0015), p.x.sub(tx).abs().div(slant.mul(slant).add(1).sqrt()).div(far.mul(-0.45).add(1))).mul(step(tie, up))
        // (a hidden ornament's rope: a loop hanging in a U from above the top of the picture — both its ends up there)
        const lp = this.loops.element(i) as any
        const lx = p.x.sub(lp.x).div(lp.z) // −1 … 1 across the loop
        const ly = float(PIVOT).sub(lp.y.mul(lx.mul(lx).oneMinus()))
        const lslope = lp.y.mul(2).mul(lx).div(lp.z)
        const loop = smoothstep(0.004, 0.0015, up.sub(ly).abs().div(lslope.mul(lslope).add(1).sqrt()).div(far.mul(-0.45).add(1))).mul(step(lx.abs(), 1)).mul(lp.w)
        const thread = max(thread0, loop)
        // The ornament hangs in line with the end of the rope: cap and ball continue the direction
        // the rope arrives in, so when the rope whips or leans, they turn with it.
        const endX = at(float(ROPE))
        const down = vec2(endX.sub(at(float(ROPE - 1))).div(seg), -1).normalize()
        const knot = vec2(hx.add(endX).add(idle.mul(span)), tie)
        const here = vec2(p.x, up)
        const centre = knot.add(down.mul(rr.add(CAP)))
        // Always a ball, full size — and some carry something more beneath it. Each is a turned shape — a width for every height along its own axis —
        // as glass ornaments are: v runs down the axis (−1 where it meets the cap, 0 at the middle
        // of the ball it would have been), `across` is the distance from the axis, both in radii.
        const dq = here.sub(centre).div(rr)
        // (held to ±3 radii: every shape lies within −1 … 2.1, and far out an exp() would overflow to
        // infinity — and infinity × 0 inside mix() is NaN, which the GPU draws as stray hairlines)
        const v = dq.dot(down).clamp(-3, 3)
        const across = dq.sub(down.mul(v)).length()
        const arc = (x: any) => x.max(0).sqrt().sub(step(x, 0)) // √x, and −1 (nothing) where x has run out
        const round = arc(v.mul(v).oneMinus())
        const below = step(0, v)
        const drop = mix(round, v.max(0).div(1.8).pow(1.6).oneMinus(), below)
        const finial = max(round, mix(float(-1), v.sub(0.7).mul(-3.2).exp().mul(0.42).add(0.06).mul(smoothstep(2.1, 1.5, v)), step(0.7, v).mul(step(v, 2.1))))
        const bead = (at: number, r: number) => { const q = v.sub(at).div(r); return arc(q.mul(q).oneMinus()).mul(r) } // (q·q, not pow(q, 2): pow of a negative is NaN on the GPU — it drew a hairline down from the bead)
        const beaded = max(round, bead(1.28, 0.32))
        const strung = max(beaded, bead(1.78, 0.2))
        const packed = this.ballKind.element(i) as any
        const kind = packed.mod(10) // (the shape; the tens are its surface)
        const pick = (w: any, k: number, was: any) => mix(was, w, step(k - 0.5, kind))
        const width = pick(strung, 4, pick(beaded, 3, pick(finial, 2, pick(drop, 1, round))))
        const soft = float(0.012).div(rr)
        // (the ornament the spider hangs on instead shows only its thread)
        const kept = float(1).sub(step(this.hideBall.sub(i).abs(), 0.25))
        const disc = smoothstep(soft, soft.negate(), across.sub(width)).mul(kept)
        const along = here.sub(knot).dot(down).clamp(0, CAP + 0.006)
        const cap = smoothstep(0.012, 0.004, here.sub(knot).sub(down.mul(along)).length()).mul(kept)
        // a faint breath of light behind each one, so it still reads where the backdrop is dark
        const shown = smoothstep(this.ballFade.x, this.ballFade.y, p.x.abs())
        paint(smoothstep(rr.mul(3.0), rr.mul(0.8), here.sub(centre).length()).mul(shown).mul(kept), 1.0, 0.2)
        // the moon's ornament, while the moon is still in it: a soft moonlit halo round it
        {
          const isMoon = step(packed.div(10).floor().sub(6).abs(), 0.5)
          paint(smoothstep(rr.mul(3.2), rr.mul(0.9), here.sub(centre).length()).pow(1.6).mul(shown).mul(kept).mul(isMoon).mul(this.moonOrnGlow).mul(this.moonOrnHalo), 1.0, 0.6)
          const isNoteOrn = step(6.5, packed.div(10).floor()) // (a note ornament: a soft halo round it too, so it reads)
          paint(smoothstep(rr.mul(2.8), rr.mul(0.9), here.sub(centre).length()).pow(1.6).mul(shown).mul(kept).mul(isNoteOrn).mul(this.noteHalo), 1.0, 0.6)
          // (and lit, once its note has been played in the right order: a wider, brighter glow, kept until the tune breaks)
          const nc = packed.div(10).floor().sub(7)
          const lit = this.noteLit.x.mul(step(nc.abs(), 0.5)).add(this.noteLit.y.mul(step(nc.sub(1).abs(), 0.5))).add(this.noteLit.z.mul(step(nc.sub(2).abs(), 0.5)))
          paint(smoothstep(rr.mul(4.2), rr.mul(0.7), here.sub(centre).length()).pow(1.3).mul(shown).mul(kept).mul(isNoteOrn).mul(lit), 1.0, 0.9)
        }
        // Its surface, in tones of its own grey: worked out on the ball as if round (u across it, −1 … 1, wrapping round
        // its curve; v down it), each ornament its own kind — stripes, a band of tiny dots, frosted below, mirror-bright
        // (a sharp light and the backdrop's horizon caught in it), or glitter that sparkles as it turns.
        const perp = vec2(down.y.negate(), down.x)
        const sxq = dq.dot(perp)
        const girth = v.mul(v).oneMinus().max(0.0025).sqrt()
        const uq = sxq.div(girth).clamp(-1, 1)
        const pat = packed.div(10).floor()
        const is = (k: number) => step(pat.sub(k).abs(), 0.5)
        const turnU = uq.add(sin(time.mul(0.6).add(i * 1.7)).mul(0.25)) // (turning a little on its thread)
        const stripes = smoothstep(-0.2, 0.2, sin(turnU.mul(9.4))).mul(0.16).sub(0.05)
        const cell = vec2(turnU.mul(6), v.mul(6))
        const dots = smoothstep(0.34, 0.2, fract(cell).sub(0.5).length()).mul(smoothstep(0.36, 0.24, v.abs())).mul(0.22).add(smoothstep(0.4, 0.3, v.abs()).mul(0.03))
        const frost = smoothstep(-0.05, 0.12, v).mul(hash(floor(dq.mul(70)).dot(vec2(1, 57.1))).mul(0.07).add(0.13))
        const mirror = smoothstep(0.3, 0.02, vec2(sxq.add(0.36), v.add(0.36)).length()).mul(0.55)
          .add(smoothstep(0.1, 0.0, v.add(0.12).sub(uq.mul(uq).mul(0.22)).abs()).mul(0.2)).sub(0.06)
        const g = hash(floor(sxq.mul(26)).add(floor(v.mul(26)).mul(57.1)).add(floor(time.mul(7)).mul(13.7)).add(i * 3.1))
        const glitter = step(0.93, g).mul(0.5).add(0.02)
        const sheen = smoothstep(1.0, 0.0, vec2(sxq.add(0.4), v.add(0.4)).length()).mul(0.05) // (every one a little round)
        // the moon's ornament: a little moon — pale, brighter toward its middle, pocked with craters (each a darker floor, its lit rim below-right)
        const mq = vec2(sxq, v)
        let craters: any = float(0)
        for (const [cx, cy, cr] of [[-0.34, -0.32, 0.24], [0.3, 0.08, 0.3], [-0.12, 0.46, 0.18], [0.46, -0.42, 0.15], [-0.52, 0.2, 0.13], [0.08, -0.62, 0.1]]) {
          const off = mq.sub(vec2(cx, cy)), d = off.length().div(cr)
          const lit = off.normalize().dot(vec2(0.6, 0.8)) // (below-right of its middle: the rim the light catches)
          craters = craters.add(smoothstep(1, 0.78, d).mul(-0.1)).add(smoothstep(0.7, 0.95, d).mul(smoothstep(1.2, 0.98, d)).mul(lit.max(0)).mul(0.09))
        }
        const moonFace = this.moonOrnLight.add(this.moonOrnGlow.mul(this.moonOrnBright)).add(mq.length().mul(mq.length()).oneMinus().max(0).mul(0.1)).add(craters.mul(this.moonOrnCraters))
        // …or, in Méliès' scene once the moon is down, a painter's palette: pale wood, a thumb hole, dabs of paint in
        // greys (the colour comes when it is pulled)
        let dabs: any = float(0)
        for (const [cx, cy, cr, g] of [[-0.42, 0.18, 0.2, -0.32], [-0.08, 0.48, 0.18, 0.28], [0.3, 0.36, 0.17, -0.18], [-0.36, -0.3, 0.16, 0.22], [0.1, -0.5, 0.14, -0.26]]) {
          dabs = dabs.add(smoothstep(cr, cr * 0.75, mq.sub(vec2(cx, cy)).length()).mul(g))
        }
        const hole = smoothstep(0.12, 0.09, mq.sub(vec2(0.38, -0.16)).length()).mul(-0.35)
        const paletteFace = float(0.62).add(this.moonOrnGlow.mul(this.moonOrnBright).mul(0.4)).add(dabs).add(hole).add(sheen)
        const moonOrPalette = mix(moonFace, paletteFace, this.paletteOrn)
        // a note ornament: notes drawn on it — one, two beamed or three beamed — by its place in the tune
        const noteN = pat.sub(6), isNote = step(6.5, pat), nq = vec2(sxq, v).mul(this.noteSize.reciprocal())
        let notes: any = float(0), noteSoft: any = float(0)
        for (let k = 0; k < 3; k++) {
          const on = step(k + 0.5, noteN), xi = noteN.sub(1).mul(-0.5).add(k).mul(0.34)
          const hq = nq.sub(vec2(xi, 0.3)), c = 0.94, sn = -0.34
          const hd = vec2(hq.x.mul(c).sub(hq.y.mul(sn)), hq.x.mul(sn).add(hq.y.mul(c))).div(vec2(0.125, 0.088)).length()
          const head = smoothstep(1.08, 0.86, hd)
          const stem = smoothstep(0.03, 0.015, nq.x.sub(xi.add(0.11)).abs()).mul(step(-0.38, nq.y)).mul(step(nq.y, 0.3))
          notes = max(notes, max(head, stem).mul(on))
          const soft = max(smoothstep(2.2, 0.5, hd), smoothstep(0.16, 0.0, nq.x.sub(xi.add(0.11)).abs()).mul(smoothstep(-0.55, -0.3, nq.y)).mul(smoothstep(0.5, 0.3, nq.y)))
          noteSoft = max(noteSoft, soft.mul(on))
        }
        const firstX = noteN.sub(1).mul(-0.5).mul(0.34).add(0.095), lastX = noteN.sub(1).mul(0.5).mul(0.34).add(0.125)
        const beam = smoothstep(0.055, 0.035, nq.y.add(0.36).add(nq.x.mul(0.12)).abs()).mul(step(firstX, nq.x)).mul(step(nq.x, lastX)).mul(step(1.5, noteN))
        const flag = smoothstep(0.035, 0.018, nq.y.add(0.36).sub(nq.x.sub(firstX).mul(1.4)).abs()).mul(step(firstX, nq.x)).mul(step(nq.x, firstX.add(0.14))).mul(step(noteN, 1.5)) // (a lone note: its little flag)
        const noteMark = max(notes, max(beam, flag)).mul(this.noteInk).add(noteSoft.mul(this.noteGlow).mul(0.5)).mul(isNote) // (the notes lit, glowing softly round their lines)
        const surface = noteMark.add(moonOrPalette.mul(is(6)).add(stripes.mul(is(1)).add(dots.mul(is(2))).add(frost.mul(is(3))).add(mirror.mul(is(4))).add(glitter.mul(is(5))).add(sheen)))
        // (a note ornament lit by its note played right: the whole ball glows from within, its notes brightest)
        const ncB = pat.sub(7)
        const litB = this.noteLit.x.mul(step(ncB.abs(), 0.5)).add(this.noteLit.y.mul(step(ncB.sub(1).abs(), 0.5))).add(this.noteLit.z.mul(step(ncB.sub(2).abs(), 0.5))).mul(isNote)
        const ornTone = mix(float(0.12), float(0.36), far).add(surface.mul(disc).mul(far.mul(-0.4).add(1))).add(litB.mul(disc).mul(max(notes, beam).mul(0.7).add(0.6)))
        paint(max(disc, max(cap, thread)).mul(smoothstep(this.ballFade.x, this.ballFade.y, p.x.abs())), ornTone as any, 1) // (solid: nothing shows through an ornament)
      }

      // 4. foreground: huge out-of-focus pines at the edges and a dark rise with grass
      const nearPines = pines(0.75, -0.05, 1.0, 1.5, 0.03, 0.62, 1, 1, true)
      tree(nearPines, 0.03, 1, 1.0) // (in front of everything)
      const hill = float(0.15).add(noiseAny(vec3(p.x.mul(1.1).add(sd), 2.0, 1.0)).mul(0.06))
        .add(noiseAny(vec3(p.x.mul(70), sd, 5.0)).abs().mul(0.022)) // grass tips
      paint(smoothstep(0.006, -0.006, up.sub(hill)), 0.0, 1)

      // smoke drifting through the light
      const smoke = noiseAny(vec3(p.x.mul(1.4).add(time.mul(0.03)), p.y.mul(2.2), time.mul(0.05))).mul(0.5).add(0.5)
      col = col.mul(mix(float(1), smoke.mul(0.35).add(0.75), L))
      // a tight pool of light directly behind the globe, low, where the tree stands: seen through the
      // glass it backlights the silhouettes, so the globe can stay see-through
      const sp = vec2(p.x, up.sub(this.spotY))
      const spot = exp(sp.x.mul(sp.x).mul(26).add(sp.y.mul(sp.y).mul(14)).negate())
        .add(exp(sp.dot(sp).mul(-5)).mul(0.12))
      col = col.add(this.glow.mul(spot).mul(this.spot))

      // lit snow banks low on both sides, dark under and in front of the globe (painted, with an uneven top)
      const bankTop = groundAt(p.x)
      const bank = smoothstep(bankTop.add(0.012), bankTop.sub(0.012), up)
        .mul(smoothstep(0.1, 0.2, up)) // black foreground
        .mul(smoothstep(0.22, 0.6, p.x.abs())) // shadow under the globe
        .mul(noiseAny(vec3(p.x.mul(5), up.mul(22), 9.0)).mul(0.25).add(0.75))
        .mul(float(1).sub(nearPines)) // the big foreground pines stand in front of the snow
      col = col.add(vec3(bank).mul(this.bank).mul(this.layers))
      // slow pulse of the light, like old film stock
      col = col.mul(sin(time.mul(1.3)).mul(0.03).mul(this.layers).add(1))
      const moonSeen = moonDisc.mul(smoothstep(0.3, 0.12, col.sub(moonCol).length())) // (where the picture is still the moon: nothing came in front)
      treesOut = nearness.add(step(0.5, owlMark).mul(4)).add(step(0.5, moonSeen).mul(8)) // (and the moon seen: 8 more, read back by moonSeenAt) // (the owl: 4 more, read back by owlAt; the trees' own reading is kept under 1)
      return col
    }
    // The backdrop is soft, so it is painted into a small texture (once per frame) and that texture is
    // what the screen and the glass refraction read. Far cheaper than re-computing every layer for
    // every pixel, three times over inside the globe.
    let treesOut: any = float(0)
    let moonDisc: any = float(0), moonCol: any = vec3(0)
    const paintBackdrop = this.backdropAt
    const [bw, bh] = QUALITY.backdropSize
    const painted = paintBackdrop(vec2(uv().x, uv().y.oneMinus()))
    const baked: any = rtt((vec4 as any)(painted, treesOut), bw, bh) // colour, and in the fourth channel how near a tree is there (0 = none)
    baked.autoUpdate = false // (repainted from update(): every frame, or every few on a device that is struggling)
    this.baked = baked
    // A new backdrop spreads in exactly as the page opens (render/post.ts, the ink): a pool opens behind the globe
    // with a hard edge that advances in fingers — long ones with finer ones on them — roughened by small blots; the new
    // picture inside, the old one (kept in a copy) outside, nothing shaded between. At rest it reads the same.
    const prevRT = new THREE.RenderTarget(bw, bh, { type: baked.renderTarget.texture.type })
    this.prevRT = prevRT
    const prevTex = texture(prevRT.texture)
    this.backdropAt = (at: any) => {
      const st = vec2(at.x, at.y.oneMinus())
      const now = baked.sample(st).rgb, was = prevTex.sample(st).rgb
      const q0 = vec2(at.x.sub(0.5).mul(this.aspect), at.y.sub(0.42))
      const rad = q0.length()
      const dir = q0.div(rad.max(0.0001))
      const n2 = texNoiseXYZ
      const fingers = n2(dir.x.mul(2.2), dir.y.mul(2.2), rad.mul(0.5).add(this.seed)).mul(0.5)
        .add(n2(dir.x.mul(6.5).add(4), dir.y.mul(6.5), rad.mul(1.2).add(2)).mul(0.3))
        .add(n2(dir.x.mul(19).add(9), dir.y.mul(19), rad.mul(2.6).add(5)).mul(0.2))
      const blots = n2(q0.x.mul(7), q0.y.mul(7), 3.0).mul(0.05).add(n2(q0.x.mul(21), q0.y.mul(21), 8.0).mul(0.025))
      const reach = rad.mul(fingers.mul(0.42).add(1)).add(blots).max(0)
      const eased = this.swap.oneMinus().pow(1.4).oneMinus()
      const far = vec2(this.aspect.mul(0.5), 0.58).length()
      const rim = eased.mul(far).mul(1.72)
      const open = smoothstep(rim, rim.sub(0.004), reach) // a clean, hard edge: no shading inside it, as in Limbo
      return mix(was, now, open)
    }
    const treeA = (at: any) => { const a = baked.sample(vec2(at.x, at.y.oneMinus())).a; return a.sub(step(7.5, a).mul(8)) } // (without the moon's 8)
    this.treeAt = (at: any) => { const a = treeA(at), owl = step(3.5, a); return a.sub(owl.mul(4)).max(owl).min(1) }
    this.moonSeenAt = (at: any) => smoothstep(6, 8, baked.sample(vec2(at.x, at.y.oneMinus())).a)
    // In red/cyan 3-D each eye must see the backdrop slightly shifted, or it would sit flat on the
    // screen in front of the globe instead of far behind it. The shift follows how far the eye that
    // is drawing stands from the middle (zero in the normal picture).
    const eye = cameraPosition.sub(this.eyeMid).dot(this.eyeRight)
    // (and swayed, when the picture rides a swell: turned about the middle, the turn kept round on a wide screen)
    const sp = screenUV.sub(0.5).mul(vec2(this.aspect, 1)), sc = this.sway.z.cos(), sn = this.sway.z.sin()
    const swayed = vec2(sp.x.mul(sc).sub(sp.y.mul(sn)), sp.x.mul(sn).add(sp.y.mul(sc))).div(vec2(this.aspect, 1)).add(0.5).sub(this.sway.xy)
    // (moved wherever a tree is, here or where it is bent from — so a tree is carried over, not just thinned — and only
    // there: the sky and hills keep still. Any tree, far in the mist or near.)
    // (alpha 0: where the picture is still only backdrop the glass can tell, from the copy of the picture it already
    //  makes — no second copy, of the depth, needed; the effects pass puts alpha back to 1)
    scene.backgroundNode = vec4(this.backdropAt(vec2(swayed.x.sub(eye.mul(this.eyeShift)), swayed.y)), 0)

    this.key.position.set(-3, 5, 4)
    scene.add(this.key, this.hemi)
    this.apply(1)
  }

  set(id: SkyId, instant = false) {
    this.target = MOODS[id] ?? MOODS.limbo
    if (instant) this.apply(1)
  }

  /** where the sleigh is (across, up, tilt) and whether it is there at all */
  private sleighAt = uniform(new THREE.Vector3(9, 0.7, 0))
  private sleighOn = uniform(0)
  // the shot at the moon: where the capsule is (x, height, angle), how long it is, whether it is
  // there at all, and how much of its nose is buried
  private shotAt = uniform(new THREE.Vector3(9, 9, 0))
  private shotSize = uniform(0.26)
  private shotOn = uniform(0)
  private shotIn = uniform(0)
  /** how light the capsule is (0 = black … 1 = white) */
  readonly shotTone = uniform(0.004)
  private moonNudge = uniform(new THREE.Vector2())
  /** the struck moon's picture laid over the plain one (0 = not … 1 = there) */
  private moonStruck = uniform(0)
  /** how long the blow takes to spread across the moon (seconds) */
  struckTime = 1.0
  /** how long the capsule takes to cross the sky to the moon (seconds) */
  shotTime = 0.85
  /** the capsule is on its way, or about to be */
  get shotPending() {
    return this.shotWait > 0 || (this.shotT >= 0 && this.struckFor < 0)
  }
  /** the struck moon's picture: how far its greys are gathered into two flat tones, how far out of focus it is, and what its darkest and lightest greys are */
  readonly struckFlat = uniform(0.88)
  readonly struckSoft = uniform(1.7)
  readonly struckDark = uniform(0.2)
  readonly struckLight = uniform(0.72)
  private shotT = -1
  private shotFrom = new THREE.Vector2()
  /** seconds since the capsule struck the moon (−1 = it has not) */
  struckFor = -1

  /** The capsule has left the globe: a moment later it comes into the sky from the left of the picture, bound for the moon. */
  shootMoon() {
    if (this.shotT >= 0 || this.struckFor >= 0) return
    this.shotT = -0.0001
    this.shotWait = 0.45
  }
  private shotWait = 0
  /** the shot at the moon undone: no capsule on its way, the moon whole again (on leaving Méliès' scene) */
  resetShot() {
    this.shotT = -1
    this.shotWait = 0
    this.struckFor = -1
    this.moonStruck.value = 0
    this.shotOn.value = 0
    this.shotIn.value = 0
    this.shotAt.value.x -= this.moonNudge.value.x
    this.shotAt.value.y -= this.moonNudge.value.y
    this.moonNudge.value.set(0, 0)
  }

  private flyShot(dt: number) {
    const moon = this.moonAt.value
    if (this.shotWait > 0) {
      this.shotWait -= dt
      if (this.shotWait <= 0) this.shotT = 0
      return
    }
    if (this.shotT >= 0 && this.struckFor < 0) {
      const FLIGHT = Math.max(0.1, this.shotTime)
      this.shotT += dt
      const k = Math.min(1, this.shotT / FLIGHT)
      const e = k ** 3 * 0.75 + k * 0.25 // already moving as it comes into the picture, then faster and faster: it hits at full speed
      // It ends exactly where the picture of the struck moon has it (measured off that picture, in
      // moon radii from the moon's middle): its tail end out to the upper left, its line falling
      // toward the eye, a little more than half its length showing.
      const R = moon.z
      const LENGTH = 1.25 * R
      const AIM = -0.482 // the angle of its line (radians): down to the right
      const dx = Math.cos(AIM), dy = Math.sin(AIM)
      const tailX = moon.x - 1.0 * R, tailY = moon.y + 0.393 * R // where its tail end comes to rest
      const entryX = moon.x - 0.377 * R, entryY = moon.y + 0.067 * R // where it goes into the moon
      const noseX = tailX + dx * LENGTH, noseY = tailY + dy * LENGTH // where its nose ends up, inside
      // in from beyond the left edge, turning onto that line
      const from = this.shotFrom.set(-0.5 * (innerWidth / innerHeight) - 0.25, Math.min(1.02, tailY + 0.16))
      const cx = noseX - dx * 0.55, cy = noseY - dy * 0.55
      const at = (u: number) => [(1 - u) ** 2 * from.x + 2 * u * (1 - u) * cx + u * u * noseX, (1 - u) ** 2 * from.y + 2 * u * (1 - u) * cy + u * u * noseY]
      const [x, y] = at(e)
      const [x1, y1] = at(Math.min(1, e + 0.02)), [x0, y0] = at(Math.max(0, e - 0.02))
      const angle = k >= 1 ? AIM : Math.atan2(y1 - y0, x1 - x0)
      // (the point given is where its nose is; the shape is drawn about its middle)
      this.shotAt.value.set(x - Math.cos(angle) * LENGTH * 0.5, y - Math.sin(angle) * LENGTH * 0.5, angle)
      this.shotSize.value = LENGTH
      this.shotOn.value = 1
      // as much of its nose as has passed the point of entry is inside the moon, and hidden
      this.shotIn.value = Math.max(0, ((x - entryX) * dx + (y - entryY) * dy) / LENGTH)
      if (k >= 1) this.struckFor = 0
    }
    if (this.struckFor >= 0) {
      this.struckFor += dt
      const t = this.struckFor
      // the blow spreads across the moon (see the shader) in `struckTime` seconds — fast at
      // first, slowing as it reaches the far rim — and the moon is knocked back along the line of
      // the shot and shudders to rest (the drawn capsule, while it is still seen, going with it)
      const k = Math.min(1, t / this.struckTime)
      this.moonStruck.value = 1 - (1 - k) ** 1.6
      this.shotOn.value = k < 1 ? 1 : 0
      const knock = 0.022 * Math.exp(-t * 3.2) * Math.cos(t * 19)
      const nx = Math.cos(-0.482) * knock, ny = Math.sin(-0.482) * knock
      this.shotAt.value.x += nx - this.moonNudge.value.x
      this.shotAt.value.y += ny - this.moonNudge.value.y
      this.moonNudge.value.set(nx, ny)
    }
  }
  /** the moon: wanted or not (it is, in full-screen), and how far it has risen (0 … 1) */
  moonWanted = false
  readonly moonOut = uniform(0)
  /** the moon dropping into the sky from above (seconds since it was let go, or −1): how far above its place it still is, and its squash and stretch (x, y) */
  private moonDropT = -1
  readonly moonFall = uniform(0)
  readonly moonSquash = uniform(new THREE.Vector2(1, 1))
  /** how long its fall takes (s) and how much it stretches falling and squashes stopping */
  moonFallTime = 0.6
  moonStretch = 0.35
  /**
   * The moon dropped in from above the top of the picture, as on a string let go: it falls, stretched
   * long by its speed, overshoots its place, squashes flat and springs back — a couple of times, less
   * each — and hangs there. Then it stays.
   */
  /**
   * The moon hauled back up, timed as a cartoon zip-out (anticipation → action, the action much the
   * shortest): it sinks against the pull, slowing into a squashed low pose (slow in); holds there a few
   * frames, trembling with the strain (a moving hold); then is gone — at full speed from the first frame,
   * out of the picture in a handful of frames, its stretch set by its speed (volume kept: tall is thin).
   * moonUpT: seconds since, or −1.
   */
  private moonUpT = -1
  moonAntic = { time: 0.42, depth: 0.07, squash: 0.25, hold: 0.12, zip: 0.18, stretch: 1.1 }
  private moonUpWas = 0
  private hoistMoon(dt: number) {
    const t = (this.moonUpT += dt), A = this.moonAntic
    const top = 1.25 - this.moonAt.value.y + this.moonAt.value.z
    const squash = (sy: number) => this.moonSquash.value.set(1 / Math.sqrt(Math.max(0.25, sy)), Math.max(0.25, sy))
    if (t < A.time) { // anticipation: down against the pull, wide, easing into the low pose
      const e = 1 - (1 - t / Math.max(0.01, A.time)) ** 3
      this.moonFall.value = -A.depth * e
      squash(1 - A.squash * e)
      this.moonUpWas = this.moonFall.value
      return
    }
    const u = t - A.time
    if (u < A.hold) { // the moving hold: the strain, a fine tremble, sinking a hair more
      const k = u / Math.max(0.01, A.hold)
      this.moonFall.value = -A.depth * (1 + 0.08 * k) + Math.sin(u * 95) * 0.004 * k
      squash(1 - A.squash * (1 + 0.1 * k))
      this.moonUpWas = this.moonFall.value
      return
    }
    // the zip: already fast on its first frame, faster still, stretched by its own speed
    const k = Math.min(1, (u - A.hold) / Math.max(0.03, A.zip)), from = -A.depth * 1.08
    this.moonFall.value = from + (top - from) * (0.3 * k + 0.7 * k * k)
    const speed = (this.moonFall.value - this.moonUpWas) / Math.max(1e-3, dt) // (picture heights a second)
    this.moonUpWas = this.moonFall.value
    squash(1 + Math.min(A.stretch, speed * 0.12 * A.stretch))
    if (k >= 1) { this.moonUpT = -1; this.moonDropT = -1; this.moonOut.value = 0; this.moonFall.value = 0; this.moonSquash.value.set(1, 1) }
  }
  private dropMoon(dt: number) {
    if (this.moonWanted && this.moonUpT >= 0) { this.moonUpT = -1; this.moonDropT = 0; this.moonOut.value = 1 } // (pulled again on its way up: it drops back)
    if (this.moonWanted && this.moonDropT < 0 && this.moonOut.value < 1) { this.moonDropT = 0; this.moonOut.value = 1 }
    if (!this.moonWanted && this.moonOut.value > 0 && this.moonUpT < 0) { this.moonUpT = 0; this.moonDropT = -1 } // (pulled again: it is hauled back up)
    if (this.moonUpT >= 0) { this.hoistMoon(dt); return }
    if (this.moonDropT < 0) return
    const t = (this.moonDropT += dt), T = Math.max(0.1, this.moonFallTime), S = this.moonStretch
    const start = 1.25 - this.moonAt.value.y + this.moonAt.value.z // (from just above the top of the picture)
    if (t < T) {
      const k = t / T
      this.moonFall.value = start * (1 - k * k)
      const sy = 1 + S * k
      this.moonSquash.value.set(1 / Math.sqrt(sy), sy)
    } else {
      const u = t - T, damp = Math.exp(-u * 4.2)
      this.moonFall.value = -0.06 * damp * Math.sin(u * 13)
      const sy = 1 - S * 0.85 * damp * Math.cos(u * 13)
      this.moonSquash.value.set(1 / Math.sqrt(Math.max(0.3, sy)), Math.max(0.3, sy))
      if (u > 2.5) { this.moonFall.value = 0; this.moonSquash.value.set(1, 1); this.moonDropT = -2 }
    }
  }
  /** where it stands: x (screen heights from the middle), height (0 bottom … 1 top), radius (screen heights) */
  /** how light it is (1.2 = white, lower = greyer with distance) */
  readonly moonTone = uniform(0.62)
  /** how dark its craters are before it is struck (0 = none … 1 = as dark as after) */
  readonly moonCraters = uniform(0.2)
  /** lit from behind, as when aim is taken at it (0 = not … 1 = fully: bright mist behind a dark moon) */
  readonly moonLit = uniform(0)
  /** 0 … 1: the pointer rests on the moon while the rocket waits */
  readonly moonHover = uniform(0)
  readonly moonHoverGlow = uniform(0.12)
  /** how far away it looks (0 = near, as painted … 1 = very far: pale, low in contrast, behind mist) */
  readonly moonFar = uniform(0.6)
  /** the mist wreathed round its rim (0 = none) */
  readonly moonWreath = uniform(1)
  readonly moonAt = uniform(new THREE.Vector3(-0.3, 0.85, 0.137))
  /** how dark the sleigh gets at its closest (1 = the sky's own tone, 0 = black) */
  readonly sleighDark = uniform(0.5)
  /** how much mist hangs between the layers of the backdrop */
  readonly depthHaze = uniform(1)
  private sleighFrame = uniform(0)
  private sleighSize = uniform(0.3)
  private sleighNear = uniform(0)
  /** how many strides a second the reindeer take */
  sleighGallop = 2.8
  private sleighT = -1
  private sleighPassed = new Set<number>()
  /** how long the sleigh takes to cross, in seconds */
  sleighTime = 6

  /** Easter egg: send the sleigh across the sky (once at a time). */
  rideSleigh() {
    if (this.sleighT >= 0) return
    this.sleighT = 0
    this.sleighPassed.clear()
  }

  /** smoke: x, y, radius, strength of every puff; its tone; and what it needs to grow old */
  private puffs = Array.from({ length: PUFFS }, () => new THREE.Vector4(9, 9, 0, 0))
  private puffU = uniformArray(this.puffs, 'vec4')
  private puffTone = new Array<number>(PUFFS).fill(1)
  private puffToneU = uniformArray(this.puffTone, 'float')
  private puffAge = new Array<number>(PUFFS).fill(99)
  private puffSize = new Array<number>(PUFFS).fill(0)
  private puffDrift = Array.from({ length: PUFFS }, () => [0, 0])
  private puffNext = 0
  private puffWait = 0
  /** how strong the smoke the sleigh leaves is (0 = none) */
  readonly sleighSmoke = uniform(1)
  /** how long a puff of it lasts, in seconds */
  smokeLife = 2.6

  private smoke(dt: number) {
    for (let i = 0; i < PUFFS; i++) {
      const age = (this.puffAge[i] += dt)
      const k = age / this.smokeLife
      const u = this.puffs[i]
      if (k >= 1) {
        u.w = 0
        continue
      }
      u.x += this.puffDrift[i][0] * dt
      u.y += this.puffDrift[i][1] * dt
      u.z = this.puffSize[i] * (0.35 + 1.5 * Math.sqrt(k)) // billows out quickly, then slowly
      u.w = Math.min(1, k * 10) * (1 - k) ** 1.5 * 0.85
    }
  }

  private flySleigh(dt: number) {
    this.smoke(dt)
    if (this.sleighT < 0) return
    this.sleighT += dt
    const k = this.sleighT / Math.max(1, this.sleighTime)
    if (k >= 1) {
      this.sleighT = -1
      this.sleighOn.value = 0
      return
    }
    // The flight: in from the far right, low and small; a long climb that carries it, large and
    // black, right over the top of the globe; then down and away to the left, shrinking again.
    const half = this.aspect.value / 2
    const near = (kk: number) => Math.sin(Math.min(1, Math.max(0, kk)) * Math.PI) ** 1.4 // 0 far … 1 at its closest
    const size = (kk: number) => SLEIGH_W * (0.28 + 0.72 * near(kk))
    const place = (kk: number) => {
      const e = kk * kk * (3 - 2 * kk)
      const go = kk * 0.5 + e * 0.5
      const reach = half + size(kk) * 0.6
      // a great arc: up from behind the trees, over the top of the globe at its closest, down again
      return [reach - go * reach * 2, 0.875 - 0.33 * (2 * kk - 1) ** 2 + 0.012 * Math.sin(kk * 9)] as const
    }
    const [x, y0] = place(k)
    const [xa, ya] = place(k - 0.008)
    const [xb, yb] = place(k + 0.008)
    const W = size(k)
    const bounce = 0.012 * W * Math.sin(this.sleighT * this.sleighGallop * Math.PI * 2)
    this.sleighAt.value.set(x, y0 + bounce, Math.atan2(ya - yb, xa - xb)) // nose down in the dive, up in the climb
    this.sleighSize.value = W
    this.sleighNear.value = near(k)
    this.sleighOn.value = Math.min(1, k * 12, (1 - k) * 12)
    this.sleighFrame.value = Math.floor(this.sleighT * this.sleighGallop * SLEIGH_FRAMES) % SLEIGH_FRAMES
    // a new puff of smoke off the back of the runners, several times a stride
    this.puffWait -= dt
    if (this.puffWait <= 0 && k > 0.02 && k < 0.98) {
      this.puffWait = this.smokeLife / PUFFS
      const i = this.puffNext
      this.puffNext = (i + 1) % PUFFS
      const tilt = this.sleighAt.value.z
      const sheet = i % 3 // 0 = far … 2 = near
      const back = W * (0.36 + Math.random() * 0.08)
      const down = W * (-0.07 + (sheet - 1) * 0.02 + (Math.random() - 0.5) * 0.03)
      this.puffs[i].set(x + Math.cos(tilt) * back - Math.sin(tilt) * down, y0 + Math.sin(tilt) * back + Math.cos(tilt) * down, 0, 0)
      this.puffAge[i] = 0
      this.puffSize[i] = W * (0.12 + Math.random() * 0.07) * (1 + sheet * 0.18)
      this.puffDrift[i] = [W * (0.05 + Math.random() * 0.05), W * (0.02 + Math.random() * 0.04)] // it hangs, drifting back and up
      // tone: the sky's own grey far away; darker the nearer the sheet and the closer the sleigh was
      const n = near(k)
      this.puffTone[i] = [0.93 - 0.2 * n, 0.86 - 0.34 * n, 0.8 - 0.46 * n][sheet]
    }
    // the ornaments feel it go by: each is dragged after it, the harder the closer it passes
    this.ballsAt.forEach((b, i) => {
      if (b.x > 50 || this.sleighPassed.has(i) || x > b.x + W * 0.3) return
      this.sleighPassed.add(i)
      const o = i * (ROPE + 1)
      const force = (0.5 + 1.4 * near(k)) * this.ropeSwing
      if (i !== this.held) this.ropeVel[o + ROPE] -= 0.6 * force
      for (let n = 2; n < ROPE; n++) this.ropeVel[o + n] -= 0.45 * force * (n / ROPE)
    })
  }

  /** a new backdrop, spreading in like the opening's ink (keeps a copy of the old one to spread over) */
  swapBackdrop(renderer: THREE.WebGPURenderer) {
    if (this.baked && this.prevRT) renderer.copyTextureToTexture(this.baked.renderTarget.texture, this.prevRT.texture)
    this.seed.value = Math.random() * 100
    if (this.baked) this.baked.textureNeedsUpdate = true
    this.swap.value = 0
  }

  update(dt: number) {
    if (this.swap.value < 1) this.swap.value = Math.min(1, this.swap.value + dt / Math.max(0.05, BACKDROP_SWAP.time))
    { // the Oz balloons drifting across the backdrop
      const on = this.spriteSet === 'oz' ? 1 : 0
      this.balloonOn.value = on * this.wonkaLand.value
      if (on) {
        this.balloonClock += dt
        this.balloonAt.forEach((u, i) => { const [x, y, h, w] = OzBalloons.at(i, this.balloonClock, this.aspect.value / 2); u.value.set(x, y, h, w) })
        this.balloonTone.value = OZ_BALLOONS.tone
      }
    }
    { // the NeverEnding rider's flight across the backdrop
      const on = 0 // (the rider flies inside the globe now, cut from paper: see PaperDragon — not in the backdrop)
      this.riderOn.value = on * this.wonkaLand.value
      if (on) {
        this.riderClock += dt
        const [x, y, h, w] = SkyRider.at(this.riderClock, this.aspect.value / 2)
        this.riderAt.value.set(x, y, h, w)
        this.riderTone.value = SKY_RIDER.tone
        this.riderBlur.value = SKY_RIDER.blur
        this.riderWave.value = SKY_RIDER.wave
      }
    }
    this.placeBalls()
    this.placeTrunks()
    this.flySleigh(dt)
    this.flyShot(dt)
    this.swingBalls(dt)
    this.beasts.update(dt, this.aspect.value)
    this.dropMoon(dt)
    this.moonOrnLit += ((this.moonOut.value > 0.5 ? 0 : 1) - this.moonOrnLit) * (1 - Math.exp(-dt * 3))
    this.moonOrnGlow.value = this.moonOrnLit
    this.apply(1 - Math.exp(-dt * 3))
    // the backdrop barely moves (its drift takes seconds): it is repainted every few frames only, whatever is in it —
    // the costliest thing drawn
    if (this.baked && (this.backdropEvery <= 1 || this.frame++ % this.backdropEvery === 0)) this.baked.textureNeedsUpdate = true
  }

  private lerpC(u: { value: THREE.Color }, hex: string, k: number) {
    u.value.lerp(this.c.set(hex), k)
  }

  private apply(k: number) {
    const t = this.target
    const fx = this.fx
    this.lerpC(this.top, t.top, k)
    this.lerpC(this.horizon, t.horizon, k)
    this.lerpC(this.glow, t.glow, k)
    this.lerpC(this.bokeh, t.bokeh, k)
    this.lerpC(this.interior, t.interior, k)
    this.glowI.value += (t.glowI - this.glowI.value) * k
    this.shafts.value += ((t.shafts ?? 0) - this.shafts.value) * k
    this.layers.value += (((t.sat ?? 1) === 0 ? 1 : 0) - this.layers.value) * k
    fx.contrast += ((t.contrast ?? 0) - fx.contrast) * k
    this.bank.value += ((t.bank ?? 0) - this.bank.value) * k
    this.fog.value += ((t.fog ?? 0) - this.fog.value) * k
    this.spot.value += ((t.spot ?? 0) - this.spot.value) * k
    this.bokehI.value += (t.bokehI - this.bokehI.value) * k
    this.aurora.value += (t.aurora - this.aurora.value) * k

    this.lerpC(LIGHT.key, t.key, k)
    this.lerpC(LIGHT.shadow, t.shadow, k)
    this.lerpC(LIGHT.ambTop, t.ambTop, k)
    this.lerpC(LIGHT.ambBottom, t.ambBottom, k)
    this.lerpC(LIGHT.rim, t.rim, k)
    this.lerpC(LIGHT.snow, t.snow, k)
    this.lerpC(LIGHT.flake, t.flake ?? '#ffffff', k)
    fx.sat += ((t.sat ?? 1.15) - fx.sat) * k
    fx.grain += ((t.grain ?? 0.015) - fx.grain) * k
    fx.vig += ((t.vig ?? 0.4) - fx.vig) * k
    fx.env += ((t.env ?? 1) - fx.env) * k
    fx.haze += ((t.haze ?? 0.32) - fx.haze) * k
    fx.ink += (((t.sat ?? 1) === 0 ? 0 : 1) - fx.ink) * k

    this.key.color.lerp(this.c.set(t.key), k)
    this.hemi.color.lerp(this.c.set(t.ambTop), k)
    this.hemi.groundColor.lerp(this.c.set(t.ambBottom), k)
  }
}

/** the sleigh's width in screen heights at its closest, and its picture's height as a share of its width */
const SLEIGH_W = 0.8
const SLEIGH_PX = [900, 200] as const
const SLEIGH_SHAPE = SLEIGH_PX[1] / SLEIGH_PX[0]
/** the gallop: this many drawings of the team, played in turn */
const SLEIGH_FRAMES = 12
/** how many puffs of smoke can hang behind it at once */
const PUFFS = 24
let sleighTex: THREE.CanvasTexture | null = null

/**
 * The sleigh, drawn once as a silhouette (white = it), travelling left: four reindeer at a full
 * gallop, one behind the other, the reins, and a sleigh with its driver and sack. The gallop is a
 * strip of drawings. In each, every animal is somewhere in its stride: the legs — jointed at knee
 * and hock — gather under the body and then fling out fore and aft, the body rocks and rises, the
 * head reaches and nods; the reins and the sleigh ride the pull.
 */
function sleighTexture() {
  if (sleighTex) return sleighTex
  const [PW, PH] = SLEIGH_PX
  const c = document.createElement('canvas')
  c.width = PW
  c.height = PH * SLEIGH_FRAMES
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = g.strokeStyle = '#fff'
  g.lineCap = g.lineJoin = 'round'
  const line = (w: number, pts: number[][]) => {
    g.lineWidth = w
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }
  const blob = (x: number, y: number, rx: number, ry: number, turn = 0) => {
    g.beginPath()
    g.ellipse(x, y, rx, ry, turn, 0, 7)
    g.fill()
  }
  // a leg from its joint at the body: two bones and a hoof; angles from straight down, forward (left) positive
  const leg = (hx: number, hy: number, upper: number, lower: number, w: number) => {
    const kx = hx - Math.sin(upper) * 19
    const ky = hy + Math.cos(upper) * 19
    const fx = kx - Math.sin(lower) * 21
    const fy = ky + Math.cos(lower) * 21
    line(w, [[hx, hy], [kx, ky]])
    line(w * 0.72, [[kx, ky], [fx, fy], [fx - Math.sin(lower + 0.5) * 5, fy + Math.cos(lower + 0.5) * 5]])
  }
  /** a reindeer at (x, y), `ph` 0…1 through its stride; returns where the harness sits on its back */
  const deer = (x: number, y: number, ph: number) => {
    const th = ph * Math.PI * 2
    const fling = Math.sin(th) // 1 = stretched right out, −1 = gathered under itself
    g.save()
    g.translate(x, y - 5 - fling * 5) // it rises as it stretches: the moment all four feet are off the ground
    g.rotate(-0.07 * Math.cos(th)) // and rocks: forehand up as it takes off, down as it lands
    // legs first, behind the body. Fore and hind work against each other: as the forelegs reach
    // forward the hind legs trail back, then all four fold in under the belly.
    for (const [late, w] of [[0.45, 3.4], [0, 4.2]] as const) { // the far pair, a beat behind and thinner; then the near pair
      const f = Math.sin(th - late)
      const lift = Math.max(0, Math.cos(th - late)) // a leg folds while it is being carried forward
      leg(-22 - late * 6, 6, 0.15 + 1.0 * f, 0.15 + 1.0 * f - 1.5 * lift, w)
      const h = -f
      const hLift = Math.max(0, -Math.cos(th - late))
      leg(24 - late * 6, 5, 0.3 + 0.85 * h, 0.3 + 0.85 * h - 0.95 - 0.7 * hLift + 0.5 * Math.max(0, -h), w)
    }
    blob(0, 0, 31, 11.5, -0.05) // barrel
    blob(25, -1, 13, 11) // haunch
    blob(-25, -1, 13, 11.5) // shoulder and chest
    // neck and head reach forward in the stretch and come up as it gathers
    const reach = fling * 0.5 + 0.5
    const hx = -46 - reach * 8
    const hy = -27 + reach * 9
    line(10, [[-28, -4], [hx + 6, hy + 5]])
    blob(hx - 5, hy, 11.5, 6.2, 0.32 - reach * 0.25)
    line(3, [[hx + 4, hy - 4], [hx + 9, hy - 9]]) // ear
    // antlers: a swept beam with tines, laid back by the speed
    const ax = hx + 2
    const ay = hy - 5
    line(2.5, [[ax, ay], [ax + 3, ay - 13], [ax + 12, ay - 22], [ax + 23, ay - 25]])
    line(2.1, [[ax + 2, ay - 10], [ax - 5, ay - 18]])
    line(2.1, [[ax + 8, ay - 19], [ax + 6, ay - 29]])
    line(2.1, [[ax + 16, ay - 23], [ax + 18, ay - 32]])
    line(3.2, [[37, -6], [45, -11 - fling * 3]]) // tail, flicking
    g.restore()
    return [x + 4, y - 17 - fling * 5]
  }
  for (let f = 0; f < SLEIGH_FRAMES; f++) {
    g.save()
    g.translate(0, f * PH)
    const t = f / SLEIGH_FRAMES
    const backs = [deer(92, 100, t), deer(232, 108, t + 0.3), deer(372, 101, t + 0.62), deer(512, 107, t + 0.88)]
    // the sleigh: it surges and pitches a little with each pull
    const surge = Math.sin(t * Math.PI * 2 + 1)
    g.save()
    g.translate(760 + surge * 3, 112 - Math.abs(surge) * 2)
    g.rotate(-0.03 * surge)
    g.beginPath() // body: low curled front, high back
    g.moveTo(-78, -6)
    g.quadraticCurveTo(-92, -30, -70, -40)
    g.quadraticCurveTo(-58, -14, -30, -10)
    g.lineTo(30, -10)
    g.quadraticCurveTo(52, -14, 62, -52)
    g.quadraticCurveTo(84, -30, 70, 12)
    g.lineTo(-60, 14)
    g.closePath()
    g.fill()
    g.lineWidth = 4 // runner with its curl, and the struts that carry the body
    g.beginPath()
    g.moveTo(84, 34)
    g.lineTo(-70, 34)
    g.quadraticCurveTo(-104, 32, -104, 6)
    g.quadraticCurveTo(-102, -6, -92, -2)
    g.stroke()
    line(3.5, [[-46, 12], [-50, 34]])
    line(3.5, [[44, 12], [48, 34]])
    // the sack: fat, tied at the neck, riding high behind him
    blob(40, -38 + surge, 27, 30, 0.2)
    blob(30, -70 + surge, 8, 6, -0.5)
    line(3, [[26, -74 + surge], [20, -82 + surge]])
    // the driver: a big round man leaning into the wind
    blob(-6, -30, 23, 25) // belly and coat
    blob(-12, -47, 16, 15, -0.2) // chest and shoulders
    blob(-56, -13, 11, 6, -0.15) // a boot braced on the footboard
    line(8, [[-18, -16], [-50, -14]]) // leg
    blob(-22, -68, 11.5, 11.5) // head
    blob(-33, -68, 3.4, 2.8) // nose
    g.beginPath() // beard: full, blown back against his chest
    g.moveTo(-33, -64)
    g.quadraticCurveTo(-40, -50, -30, -38)
    g.quadraticCurveTo(-18, -34, -8 + surge * 2, -40)
    g.quadraticCurveTo(-12, -56, -14, -64)
    g.closePath()
    g.fill()
    line(6.5, [[-34, -76], [-9, -79]]) // fur brim of the hat
    g.beginPath() // hat: its long tail whipping back
    g.moveTo(-32, -78)
    g.quadraticCurveTo(-22, -104, 2, -92)
    g.quadraticCurveTo(14, -88, 22 + surge * 4, -84 - surge * 5)
    g.quadraticCurveTo(6, -80, -9, -80)
    g.closePath()
    g.fill()
    blob(25 + surge * 4, -83 - surge * 5, 5.5, 5.5) // pom
    // arm thrown forward with the reins, and a mitten
    line(9, [[-14, -50], [-36, -40], [-56, -36 + surge * 2]])
    blob(-58, -36 + surge * 2, 6, 5)
    g.restore()
    // reins and traces: from the driver's hand and the nose of the sleigh along the backs, slack between
    const hand = [700 + surge * 3, 76 + surge * 2]
    const nose = [682 + surge * 3, 108]
    for (const [from, drop] of [[hand, 0], [nose, 14]] as const) {
      g.lineWidth = 1.7
      g.beginPath()
      g.moveTo(from[0], from[1])
      let px = from[0]
      let py = from[1]
      for (let i = backs.length - 1; i >= 0; i--) {
        const bx = backs[i][0]
        const by = backs[i][1] + drop
        const sag = 5 + 4 * Math.sin((t + i * 0.3) * Math.PI * 2) // the lines slacken and snap tight with the stride
        g.quadraticCurveTo((px + bx) / 2, (py + by) / 2 + sag, bx, by)
        px = bx
        py = by
      }
      g.stroke()
    }
    g.restore()
  }
  sleighTex = new THREE.CanvasTexture(c)
  sleighTex.colorSpace = THREE.NoColorSpace
  return sleighTex
}
