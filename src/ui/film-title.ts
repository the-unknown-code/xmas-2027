import { TitleDust } from './title-dust'
import { FILM_FONT, FilmFonts } from './film-fonts'
import * as THREE from 'three/webgpu'
import { Fn, If, float, hash, length, log2, max, min, mix, screenSize, screenUV, smoothstep, step, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { texNoise } from '../render/noise'
import { CINEMA_TITLE, CinemaTitle } from './cinema-title'
import { GhostTitle } from './ghost-title'

/** the film's title shown the first time its scene is found: shown every time (testing), how much it shrinks from
 *  start to end (of its size: it keeps moving the whole time), how imperfect its letters are
 *  (0 clean … 1 as set … 3 very rough), letter spacing and line height (of the letters' size), how long it takes to strike in (s), how long it holds
 *  once lit (s), how long it takes to go (s), its size (of the screen's height), how high off the bottom it sits
 *  (of the screen's height), and how many sparks fly off its burning edge a second.
 *  style: 'cinema' (the title framed: black bars, a dimmed picture, a silent beat) or 'burn' (the title alone, as it was) */
/** the clock's own words (its key, its riddles): clean: how much of the rough, rusty edge and the uneven ink is taken off
 *  (1 = clean letters) · bright: how much brighter than a film title's (×) · soft: how soft the letters' edges are, so they
 *  draw smooth, not stepped (a film title's: 0.08) · still: 1 = they keep their size (no slow drawing back) */
export const HELD_TEXT = { clean: 1, bright: 1.6, soft: 0.16, still: true }
/** when the letters are drawn small (a low resolution, a small screen), their thin strokes fade below the cut and break
 *  up: the cut is lowered by this much for each halving of size, so the thin parts stay (0 = off) */
export const TEXT_THIN = { keep: 0.09 }
export const FILM_TITLE = { style: 'glass', always: false, drift: 0.22, rough: 1, spacing: 0.16, lineHeight: 0.95, strike: 1.8, hold: 2, out: 1.1, size: 0.11, up: 0.1, sparks: 120 }

/** style 'reveal' — the first time a film is found: all goes black; its title comes up big in the middle (the film
 *  icon over it, its year under it), settling from `from` × its size to 1 the whole time; and before it has gone the
 *  black is eaten away by ink, from the middle out, onto the scene already playing.
 *  size: the title block's height (of the screen's) · from: its scale at first · inkAt: when the ink starts (s after the
 *  title) · fadeIn: how long the old scene takes to fade to black (s; the new one is put in under it) · inkTime: how long it takes to clear the picture (s) · rag: how ragged the ink's edge · icon / year: their
 *  heights (of the block's) */
export const REVEAL = { titleOut: 0.6, flare: 1.4, flareSize: 1, flareAt: 1.1, flareFor: 1.8, iconGap: 0.1, yearGap: 0.025, flashOut: 0.35, goAt: 0, fadeIn: 0.5, size: 0.3, from: 1.2, inkAt: 2.9, inkTime: 1.7, rag: 1, icon: 0.2, year: 0.11 }

/** style 'glass' — the film comes straight in, no black: the glass mists over as if breathed on, and the title is
 *  written in the mist as with a fingertip (the letters clear, the scene seen through them), then the mist dries away
 *  from its edges inward and the title with it — all on the glass, round the ball. wide: the title's half-width (rad,
 *  round the ball) · up: its middle above the ball's (rad) · mistIn: the breath spreads over (s) · write: the letters
 *  written over (s) · hold: then held (s) · mistOut: the mist dries over (s) · mist: its opacity (0 … 1) · mistW /
 *  mistH: the misted patch (half-angles, × 1.5 rad) · clear: how clean the letters wipe it (0 … 1) · centre: how much
 *  thicker the middle is (0 even … 1) · patchy: how blotchy (0 even … 1) */
export const GLASS_TITLE = { wide: 0.8, up: 0.05, mistIn: 0.6, write: 1.6, hold: 2.6, mistOut: 2.6, mist: 0.85, mistW: 0.95, mistH: 0.75, clear: 0.9, ink: 0.7, centre: 0.7, patchy: 0.5, year: 1.7 }

/** the year each film came out (shown small, under its title, in style 'reveal') */
/** the flare's strength, as a uniform the shader reads */
const REVEAL_U = { flare: uniform(1), size: uniform(1) }

export const FILM_YEARS: Record<string, string> = {
  polar: '2004', wonka: '1971', neverending: '1984', rocket: '1902', emerald: '1939', homealone: '1990', nightmare: '1993',
}

/** the title of each film scene ('/' breaks it onto a second, smaller line) */
export const FILM_TITLES: Record<string, string> = {
  polar: 'The Polar Express',
  wonka: 'Willy Wonka/& The Chocolate Factory',
  neverending: 'The Neverending Story',
  rocket: 'Le Voyage/dans la Lune',
  emerald: 'The Wizard of Oz',
  homealone: 'Home Alone',
  nightmare: 'The Nightmare/Before Christmas',
}

/** the page frame round the picture, in page pixels (style.css: body::after): its width at rest, its width while a
 *  film's bands are in (it widens with them), and the rounding of its inner corners */
export const FRAME = { rest: 16, wide: 16, round: 12 }
const CW = 2048, CH = 512 // (the lettering's picture)

/**
 * The film's title, the first time its scene is found, laid over the finished picture by the post (WebGPU), lettered by hand as it
 * were (Didot, each letter set a little imperfectly, its edges wandering like ink): the letters come one after another
 * out from the middle of the words, each soaking in from its own middle with a ragged wet edge, bright as it comes and
 * cooling to its own white, sparks flying off the burning edge, while
 * the line settles in from a little too big; it flickers and weaves like a print. Always in capitals. Held, then it goes as it came —
 * the burn running back in to the middle. At the bottom centre of the screen.
 */
export class FilmTitle {
  /** where it is on the screen (centre x, centre y from the bottom, width, height: all of the screen), and whether it is up */
  private rect = uniform(new THREE.Vector4(0.5, 0.15, 0.5, 0.1))
  private on = uniform(0)
  /** the picture dimmed under the title (the cinematic frame) */
  private dim = uniform(0)
  /** the black bars of the cinematic frame: how far each has come in (of the screen's height) */
  /** the page's height in page pixels (to place the frame's 12 px in the drawn picture) */
  private viewH = uniform(innerHeight)
  /** the frame's width now (page pixels) */
  private frame = uniform(FRAME.rest)
  private frameWas = -1
  /** the lettering's colour: its warm white, or (a riddle of this scene's secrets, in the clock) the menu's gold */
  readonly inkTint = uniform(new THREE.Color(1, 0.975, 0.93))
  private nextGold: THREE.Color | null = null
  readonly bars = uniform(0) // (each cinema band, as a share of the screen height)
  /** style 'reveal': the black over everything (0 … 1), and how far the ink has eaten it away (0 … 1) */
  private black = uniform(0)
  private inkOpen = uniform(0)
  private inkRag = uniform(1)
  /** the change's flash, held over everything and fading to the black (its white now, 0 … 1) */
  private whiteK = uniform(0)
  /** the film icon's flare: where the icon is in the title's picture (centre x, y up; half width, half height), how bright
   *  the flare is now (0 … 1), and where the shine sweeping across the icon has got to (−1 … 1 of its width) */
  private iconRect = uniform(new THREE.Vector4(0.5, 0.8, 0, 0))
  private flareK = uniform(0)
  private sweepX = uniform(-2)
  private iconRects = new Map<string, THREE.Vector4>()
  /** style 'glass': where the globe is on the page (its middle and radius, page px), to write in it */
  globeAt?: () => { x: number; y: number; r: number } | null
  private glassT = -1
  /** style 'glass': seconds left before its mist has wholly dried away (Infinity when no such title is up) */
  get glassLeft() { const G = GLASS_TITLE; return this.glassT < 0 ? Infinity : G.mistIn + G.write + G.hold + G.mistOut - this.glassT }
  /** style 'glass': each frame, how far the breath has spread, dried and the title is written (0 … 1 each) — drawn on
   *  the globe's glass (glass-mist.ts), with the lettering's picture and its width / height */
  onGlass?: (form: number, dry: number, write: number, tex: THREE.Texture, aspect: number) => void
  /** painted in the plain face (Didot), not the film's own */
  private plain = false
  /** a film's title, as it comes in (style 'reveal'): the jingle */
  onJingle?: () => void
  private whiteFrom = 0
  private whiteT = -1
  /** the ink has begun to open onto the scene (the camera's arrival can start then) */
  onInk?: () => void
  private inked = false
  private revealing = false
  private rough = uniform(FILM_TITLE.rough)
  private even = uniform(0) // (1: the ink even, no blotches — the clock's words)
  private inkBright = uniform(1)
  private edgeSoft = uniform(0.08)
  private keepThin = uniform(TEXT_THIN.keep)
  private clockWords = false
  private canvas = document.createElement('canvas')
  private tex: THREE.CanvasTexture
  /** the shader's read of the lettering (its picture can be swapped for one uploaded ahead) */
  private inkNode: any = null
  /** Safari only: every title's own picture, uploaded to the graphics card while loading — Safari uploads (and
   *  mipmaps) a 2048×512 picture inside the frame, which held up the moment a film was found by 100–200 ms */
  private ready = new Map<string, THREE.CanvasTexture>()
  preload(renderer: THREE.WebGPURenderer) {
    for (const s of Object.keys(FILM_TITLES)) {
      const text = FILM_TITLES[s]
      this.extra = FILM_TITLE.style === 'reveal' ? { icon: true, year: FILM_YEARS[s] ?? '' } : null
      const k = this.key(text)
      if (this.ready.has(k)) { this.extra = null; continue }
      const t = new THREE.CanvasTexture(this.painted.get(k) ?? this.paint(text))
      this.extra = null
      t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4
      renderer.initTexture(t)
      this.ready.set(k, t)
    }
  }
  private reveal = uniform(0)
  private heatK = uniform(1)
  private aspect = CW / CH
  private t = -1
  /** the films found since the page was loaded (a reload starts again: each title shows once a visit) */
  readonly found = new Set<string>()
  /** a film found (kept for the next visit by the experience) */
  onFound?: (scene: string) => void
  private sparks: SparkLayer
  private dust = new TitleDust()
  /** the title again, huge and faint on the black, drifting left */
  readonly ghost = new GhostTitle()

  constructor() {
    this.canvas.width = CW; this.canvas.height = CH
    this.canvas.getContext('2d') // (a 2D context from the start: a canvas without one is not a picture the GPU can take, and WebGPU skips the upload with a warning)
    this.tex = new THREE.CanvasTexture(this.canvas)
    this.tex.colorSpace = THREE.NoColorSpace
    this.tex.anisotropy = 4
    this.sparks = new SparkLayer()
  }

  /**
   * The title laid over the finished picture, in the post's last step (so no ink lines are drawn round its letters,
   * and its shader is built with the post's, at load: nothing to compile when it first comes). Costs one check a
   * pixel while it is not up.
   */
  composite(input: any): any {
    return Fn(() => {
      // the bands: everything outside a rounded rectangle — in from the page's frame (12 px a side, its inner corners
      // rounded 12 px: see style.css) and down from the top and up from the bottom by the bands' height — so the
      // picture between them has the frame's same rounded corners, and the bands are the frame's same black
      const k = screenSize.y.div(this.viewH) // (drawn pixels to a page pixel)
      const half = screenSize.mul(0.5), r = k.mul(FRAME.round)
      const hs = vec2(half.x.sub(k.mul(this.frame)), half.y.sub(this.bars.mul(screenSize.y)))
      const q = screenUV.mul(screenSize).sub(half).abs().sub(hs.sub(r))
      const d = length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r)
      const inBar = smoothstep(-0.5, 0.5, d).mul(this.bars.greaterThan(0.0005).select(1, 0))
      const out = vec4(input.rgb.mul(this.dim.oneMinus()).mul(float(1).sub(inBar)), input.a).toVar()
      If(this.black.greaterThan(0.001), () => {
        // all black, eaten away by ink from the middle out: a ragged blot that spreads, its edge creeping in fingers
        const c = screenUV.sub(0.5).mul(vec2(screenSize.x.div(screenSize.y), 1))
        const n1 = texNoise(vec3(screenUV.x.mul(2.6), screenUV.y.mul(2.0), 11.0)).sub(0.5)
        const n2 = texNoise(vec3(screenUV.x.mul(11), screenUV.y.mul(9), 13.0)).sub(0.5)
        const n3 = texNoise(vec3(screenUV.x.mul(38), screenUV.y.mul(30), 17.0)).sub(0.5)
        const field = length(c).add(n1.mul(0.6).add(n2.mul(0.16)).add(n3.mul(0.05)).mul(this.inkRag))
        const front = mix(float(-0.7), float(1.5), this.inkOpen) // (closed: wholly black, ragged edge and all)
        const covered = smoothstep(front.sub(0.012), front.add(0.012), field)
        out.assign(vec4(mix(out.rgb, vec3(this.whiteK), this.black.mul(covered)), out.a))
        out.assign(vec4(mix(out.rgb, vec3(1), this.ghost.node().mul(this.black).mul(covered)), out.a)) // (the ghost title: on the black, eaten by the ink with it) // (over everything: the change's own flash too — its white held, fading to black)
      })
      If(this.on.greaterThan(0.5), () => {
        const R = this.rect
        const p = vec2(screenUV.x.sub(R.x).div(R.z).add(0.5), screenUV.y.oneMinus().sub(R.y).div(R.w).add(0.5)).toVar() // (y up)
        If(p.x.greaterThan(0).and(p.x.lessThan(1)).and(p.y.greaterThan(0)).and(p.y.lessThan(1)), () => {
          // The lettering's picture: r each letter's shape (soft edged), g when it comes (0 first … 1 last), b how far each
          // point is from the middle of its letter. Its edges are not clean: the ink's edge wanders (the picture read a
          // hair off, by noise), and the ink is uneven within.
          // (smooth as it shrinks: the picture is read at the detail its size on screen wants — a sample inside a branch gets
          // no mip level of its own, so it is given one — and the finest raggedness fades as the letters get small, or it
          // shimmers and crawls along the edges as the size changes)
          const lod = log2(max(float(CW).div(R.z.mul(screenSize.x)), 1))
          const fine = float(1).sub(lod.mul(0.35)).clamp(0.25, 1)
          const wob = vec2(texNoise(vec3(p.x.mul(90), p.y.mul(24), 1.0)), texNoise(vec3(p.x.mul(90), p.y.mul(24), 7.0))).sub(0.5).mul(this.rough.mul(0.0022).mul(fine))
          const ink = (this.inkNode = texture(this.tex, p.add(wob)).level(lod)) // (the canvas picture's rows run top down, as p does once flipped)
          const edgeNoise = texNoise(vec3(p.x.mul(260), p.y.mul(66), 3.0)).sub(0.5).mul(this.rough.mul(0.22).mul(fine))
          const cut = float(0.5).sub(lod.mul(this.keepThin)).max(0.2) // (small on screen: a lower cut, so thin strokes stay)
          const shape = smoothstep(cut.sub(this.edgeSoft), cut.add(this.edgeSoft), ink.r.add(edgeNoise))
          // each letter soaks in from its own middle, raggedly, in its turn; the whole takes `reveal` 0 → 1
          const SPREAD = 1.6
          const local = this.reveal.mul(SPREAD + 1).sub(ink.g.mul(SPREAD))
          const rag = texNoise(vec3(p.x.mul(140), p.y.mul(36), 5.0)).mul(0.28)
          const soak = local.mul(1.5).sub(ink.b.add(rag))
          const shown = smoothstep(0, 0.06, soak)
          // the wet front bright, all of it hot at first and cooling; the ink a little uneven; the print's flicker
          const heat = smoothstep(0.22, 0.0, soak).mul(2.6).add(this.heatK.pow(3).mul(1.6))
          const uneven = mix(texNoise(vec3(p.x.mul(40), p.y.mul(10), 9.0)).mul(0.18).add(0.86), float(1), this.even)
          const flick = hash(time.mul(16).floor().add(3.1)).sub(0.5).mul(0.08).add(1)
          const col = (this.inkTint as any).mul(uneven.mul(heat.add(1))).mul(flick).mul(this.inkBright).min(vec3(3))
          out.assign(vec4(mix(out.rgb, col, shape.mul(shown).clamp(0, 1)), out.a))
          // the film icon: a shine sweeping across its lines, and a flare blooming on it — a long low streak, a short
          // upright one, and a soft core (in the block's own proportions, so the streaks keep their shape)
          If(this.flareK.greaterThan(0.001).and(this.iconRect.z.greaterThan(0)), () => {
            const IR = this.iconRect, A = CW / CH
            const d = p.sub(IR.xy).mul(vec2(A, 1)), ax = d.x.abs(), ay = d.y.abs()
            const inIcon = step(ax, IR.z.mul(A).mul(1.1)).mul(step(ay, IR.w.mul(1.1)))
            const across = d.x.div(IR.z.mul(A))
            const band = smoothstep(0.35, 0, across.sub(this.sweepX).abs())
            const shine = shape.mul(shown).mul(inIcon).mul(band).mul(1.6)
            const sz = REVEAL_U.size.max(0.05)
            const streak = ay.mul(-110).div(sz).exp().mul(ax.mul(-1.4).div(sz).exp()).mul(0.75)
            const upright = ax.mul(-120).div(sz).exp().mul(ay.mul(-7).div(sz).exp()).mul(0.3)
            const core = d.length().mul(-16).div(sz).exp().mul(0.7)
            const glow = streak.add(upright).add(core).mul(this.flareK)
            out.assign(vec4(out.rgb.add(vec3(1, 0.97, 0.9).mul(glow.add(shine.mul(this.flareK.sqrt())).mul(REVEAL_U.flare))), out.a))
          })
        })
      })
      return out
    })()
  }

  /** the scene has been found: its title, if it has one and this is the first time */
  discover(scene: string) {
    if (!FILM_TITLES[scene] || (this.found.has(scene) && !FILM_TITLE.always)) return
    if (FILM_TITLE.always && this.found.has(scene) && this.t >= 0) return
    this.found.add(scene)
    this.onFound?.(scene)
    if (FILM_TITLE.style === 'reveal') { this.cover(); this.revealText(FILM_TITLES[scene], FILM_YEARS[scene] ?? ''); return }
    if (FILM_TITLE.style === 'glass') { this.glassText(FILM_TITLES[scene], FILM_YEARS[scene] ?? ''); return }
    this.show(FILM_TITLES[scene])
  }
  /** style 'glass': breathed on the glass and written in it */
  private glassText(text: string, year = '') {
    const c = this.globeAt?.()
    if (!c) { this.show(text); return }
    this.hide()
    this.onJingle?.()
    this.extra = { icon: true, year } // (the film icon over the title and its year under it, as in style 'reveal')
    this.plain = true; this.burn(text); this.plain = false
    this.extra = null
    this.framed = false
    this.at = { x: c.x, y: c.y, w: c.r }
    this.glassT = 0; this.reveal.value = 0; this.on.value = 0
  }
  /** style 'reveal': will this scene's film be found now (its title not yet seen)? */
  willReveal(scene: string) { return FILM_TITLE.style === 'reveal' && !!FILM_TITLES[scene] && (!this.found.has(scene) || FILM_TITLE.always) }
  /** play a film's reveal again (debug) */
  replay(scene: string) { if (!FILM_TITLES[scene]) return; if (FILM_TITLE.style === 'glass') { this.glassText(FILM_TITLES[scene], FILM_YEARS[scene] ?? ''); return } if (FILM_TITLE.style !== 'reveal') { this.show(FILM_TITLES[scene]); return } this.cover(); this.revealText(FILM_TITLES[scene], FILM_YEARS[scene] ?? '') }
  /** black over everything at once (the film's scene arriving, before its title) */
  /** style 'reveal': the black or the title is up (the film's own flash is not wanted under it) */
  get revealingNow() { return this.revealing || this.black.value > 0.001 }
  /** style 'reveal': the title is up and the ink has not yet begun to open (the film's scene waits, still, until then) */
  get beforeInk() { return this.revealing && this.t < REVEAL.inkAt } // (the scene comes alive as the ink opens on it)
  /** how far the ink has opened (0 … 1), and whether it is open enough for the picture to be seen whole */
  get inkOpened() { return !this.revealingNow || this.inkOpen.value >= 0.45 }
  /** how long after the cover the title starts: once a flash's white has gone to black (never over a flat grey), or
   *  once the old scene has mostly faded */
  get titleWait() { return this.whiteT >= 0 || this.whiteFrom > 0 ? REVEAL.flashOut * 0.9 : Math.max(0.15, REVEAL.fadeIn * 0.6) }
  /** seconds since the title began (−1: none) */
  get since() { return this.t }
  /** the black is all the way up */
  get blackFull() { return this.black.value >= 0.999 }
  /** `flash`: how white the picture is now (the change's flash): then the cover is that white at once, fading to black —
   *  the old scene never seen again; without one, the old scene fades to black */
  cover(flash = 0, quick = false) {
    if (this.blackIn >= 0 || (this.black.value >= 0.999 && this.inkOpen.value <= 0)) return
    // (the last film's reveal still opening — a new film comes on its heels: that one gives way at once)
    if (this.revealing || this.inkOpen.value > 0) { this.t = -1; this.reveal.value = 0; this.on.value = 0; this.revealing = false; this.flareK.value = 0 }
    if (flash > 0.25) { this.black.value = 1; this.whiteFrom = Math.min(1, flash); this.whiteK.value = this.whiteFrom; this.whiteT = 0; this.inkOpen.value = 0; this.inked = false; return }
    this.blackIn = quick ? REVEAL.fadeIn * 0.85 : 0; this.whiteFrom = 0 // (quick: only the last moment of the fade, so nothing of the new film is seen)
    this.inkOpen.value = 0; this.inked = false
  }
  /** seconds since the black began to come up (−1: not coming up) */
  private blackIn = -1
  private revealText(text: string, year: string) {
    this.extra = { icon: true, year }
    this.onJingle?.()
    this.ghost.start(text)
    this.burn(text)
    this.extra = null
    this.framed = false; this.revealing = true
  }
  /** what is painted with the title (style 'reveal'): the film icon over it and the year under it */
  private extra: { icon: boolean; year: string } | null = null

  /** the title (or its frame) is up */
  get showing() { return this.t >= 0 || (this.cinema?.busy ?? false) }
  /** the title has been struck and is only being held now (or none is showing): the film's scene is there to use */
  get settled() { if (this.revealing) return this.t >= REVEAL.inkAt; if (this.black.value > 0.001) return false; if (!this.showing) return true; const s = this.cinema?.busy ? this.cinema.since : this.t; return s >= FILM_TITLE.strike }
  /** take the title away at once (leaving its film) */
  hide() { if (this.glassT >= 0) this.onGlass?.(0, 1, 0, this.tex, this.aspect); this.glassT = -1; this.t = -1; this.reveal.value = 0; this.on.value = 0; this.cinema?.hide(); this.at = null; this.black.value = 0; this.blackIn = -1; this.whiteT = -1; this.whiteK.value = 0; this.whiteFrom = 0; this.flareK.value = 0; this.revealing = false }

  /** the same lettering, struck in the same way, but placed where it is wanted (centre and width, in page pixels) and
   *  held there — still slowly drawing back — until it is hidden: the menu's line in the glass */
  private at: { x: number; y: number; w: number } | null = null
  /** `px`: its letters at this one size (in the lettering's picture), so every riddle reads the same size — not
   *  each fitted to its own length (a text too long for it still shrinks to fit) */
  showHeld(text: string, at: { x: number; y: number; w: number }, px: number | null = null, gold: THREE.Color | null = null) { this.fixedPx = px; this.nextGold = gold; this.clockWords = true; this.burn(text); this.fixedPx = null; this.framed = false; this.at = at }
  private fixedPx: number | null = null
  /** move it with what it sits on */
  place(at: { x: number; y: number; w: number }) { if (this.at) this.at = at }
  get held() { return this.at !== null }

  /** forget which have been found (debug) */
  forget() { this.found.clear() }

  /** the lettering, drawn once, by hand as it were: Didot, each letter set a little imperfectly — leaning a touch,
   *  a hair high or low, a shade big or small — widely spaced, both lines the same size (fitted to the longer) */
  /** the cinematic way of showing it (FILM_TITLE.style 'cinema') */
  cinema: CinemaTitle | null = null
  show(text: string) {
    if (FILM_TITLE.style === 'cinema' && this.cinema) { const C = FILM_TITLE; this.cinema.frame(C.strike + C.hold + C.out, () => this.burn(text)); return }
    this.burn(text)
  }
  /** shown inside the frame: in the bottom bar, in the middle of it, top to bottom */
  private framed = false
  /** where the film icon is in this title's picture, for its flare (after it has been painted: never a stale one) */
  private placeIcon(text: string) {
    const ir = this.extra ? this.iconRects.get(this.key(text)) : undefined
    if (ir) this.iconRect.value.copy(ir); else this.iconRect.value.z = 0
  }
  private burn(text: string) {
    if (this.nextGold) this.inkTint.value.copy(this.nextGold); else this.inkTint.value.setRGB(1, 0.975, 0.93) // (gold only for the one riddle asked for)
    this.nextGold = null
    const held = this.clockWords; this.clockWords = false
    this.even.value = held ? HELD_TEXT.clean : 0; this.inkBright.value = held ? HELD_TEXT.bright : 1; this.edgeSoft.value = held ? HELD_TEXT.soft : 0.08; this.keepThin.value = TEXT_THIN.keep
    const rough = FILM_TITLE.rough * (held ? 1 - HELD_TEXT.clean : 1)
    this.framed = FILM_TITLE.style === 'cinema' && !!this.cinema
    // (painted ahead, while the browser was idle, if it could be: painting it here — every letter three times, soft
    // edged, on a big canvas — stopped the picture just as the film's scene came)
    const pre = this.ready.get(this.key(text))
    if (pre && this.inkNode) { this.placeIcon(text); this.inkNode.value = pre; this.t = 0; this.on.value = 1; this.rough.value = rough; return } // (Safari: already on the card)
    if (this.inkNode) this.inkNode.value = this.tex
    const ready = this.painted.get(this.key(text)) ?? this.paint(text)
    this.placeIcon(text)
    const m = this.canvas.getContext('2d')!
    m.setTransform(1, 0, 0, 1, 0, 0)
    m.globalCompositeOperation = 'copy'
    m.drawImage(ready, 0, 0)
    m.globalCompositeOperation = 'source-over'
    this.tex.needsUpdate = true
    this.t = 0
    this.on.value = 1
    this.rough.value = rough
  }

  /** titles painted ahead, by their text and the look they were painted with */
  private painted = new Map<string, HTMLCanvasElement>()
  private key(text: string) { return text + (this.plain ? '|plain' + GLASS_TITLE.year : '') + (this.fixedPx ?? '') + (this.extra ? '|' + this.extra.year + JSON.stringify(REVEAL) : '') + JSON.stringify(FILM_TITLE) + (FilmFonts.loaded && FILM_FONT.on ? '|F' + FILM_FONT.caps : '') }
  /** paint every film's title ahead, one at a time while the browser is idle, so none costs a frame when it comes */
  warm() {
    const todo = Object.keys(FILM_TITLES)
    const next = () => {
      const s = todo.shift()
      if (s === undefined) return
      const t = FILM_TITLES[s]
      if (FILM_TITLE.style === 'reveal') this.extra = { icon: true, year: FILM_YEARS[s] ?? '' }
      if (!this.painted.has(this.key(t))) this.paint(t)
      this.extra = null
      const idle = (window as any).requestIdleCallback as ((f: () => void, o?: object) => void) | undefined
      idle ? idle(next, { timeout: 2000 }) : setTimeout(next, 200)
    }
    void FilmFonts.load().then(next) // (each film's own face first: only its title's letters, a few KB each)
  }

  private paint(text: string) {
    const cv = document.createElement('canvas')
    cv.width = CW; cv.height = CH
    this.painted.set(this.key(text), cv)
    const face = this.plain ? '' : FilmFonts.face(Object.keys(FILM_TITLES).find((s) => FILM_TITLES[s] === text)) // (the film's own face, if it has come; style 'glass': the plain one)
    const lines = (face && !FILM_FONT.caps ? text : text.toUpperCase()).split(/[/|]/).map((l) => l.trim()) // ('/' or '|': a new line)
    const C = FILM_TITLE, W = CW, H = CH, SP = C.spacing, k = C.rough, r = Math.random
    const font = (px: number) => `${face ? 400 : 500} ${px}px ${face}Didot, "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif`
    const m = cv.getContext('2d')!
    // one size for every line: the largest at which the longest line fits and the lines fit the height
    let px = this.fixedPx ?? (lines.length > 1 ? 190 : 250)
    m.font = font(px)
    const widthOf = (s: string) => [...s].reduce((w, ch) => w + m.measureText(ch).width, 0) + Math.max(0, s.length - 1) * SP * px
    const widest = Math.max(...lines.map(widthOf))
    const fitW = 0.94
    if (widest > W * fitW && this.fixedPx === null) px *= (W * fitW) / widest // (a fixed size is kept: the lines are broken to fit it)
    const X = this.extra, iconH = X ? REVEAL.icon * H : 0, yearH = X && X.year ? REVEAL.year * H * (this.plain ? GLASS_TITLE.year : 1) : 0, gapI = X ? H * REVEAL.iconGap : 0, gapY = X ? H * REVEAL.yearGap : 0
    const tall = px * (1 + (lines.length - 1) * C.lineHeight) // (and the lines must fit the picture's height)
    const fitH = X ? 0.9 - (iconH + yearH + gapI + gapY) / H : 0.9
    if (tall > H * fitH && this.fixedPx === null) px *= (H * fitH) / tall
    m.font = font(px)
    const lineH = px * C.lineHeight
    const block = iconH + gapI + px * (1 + (lines.length - 1) * C.lineHeight) + (yearH ? gapY + yearH : 0)
    const top = X ? H / 2 - block / 2 + iconH + gapI + px / 2 : H / 2 - (lineH * (lines.length - 1)) / 2
    // every letter, where it stands and its own little imperfection
    type L = { ch: string; x: number; y: number; w: number; rot: number; s: number }
    const all: L[] = []
    lines.forEach((line, li) => {
      m.font = font(px)
      let x = W / 2 - widthOf(line) / 2
      for (const ch of line) {
        const w = m.measureText(ch).width
        if (ch !== ' ') all.push({ ch, x: x + w / 2, y: top + li * lineH + (r() - 0.5) * px * 0.04 * k, w, rot: (r() - 0.5) * 0.06 * k, s: 1 + (r() - 0.5) * 0.06 * k })
        x += w + SP * px
      }
    })
    // when each comes: out from the middle of the whole title, a little out of turn
    const far = Math.max(...all.map((l) => Math.hypot((l.x - W / 2) / W, (l.y - H / 2) / H * 0.25)), 1e-3)
    // one picture, its three channels added together (each letter printed three times, once into each): no reading
    // back of pixels, nothing done pixel by pixel in script — it is quick enough not to stall the frame
    m.setTransform(1, 0, 0, 1, 0, 0)
    m.globalCompositeOperation = 'source-over'
    m.fillStyle = '#000'; m.fillRect(0, 0, W, H)
    m.globalCompositeOperation = 'lighter'
    for (const l of all) {
      const when = Math.min(1, Math.hypot((l.x - W / 2) / W, (l.y - H / 2) / H * 0.25) / far * 0.85 + r() * 0.15)
      ;[0, 1, 2].forEach((k) => {
        const g = m
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.translate(l.x, l.y); g.rotate(l.rot); g.scale(l.s, l.s)
        g.font = font(px); g.textAlign = 'center'; g.textBaseline = 'middle'
        if (k === 0) { g.fillStyle = '#f00'; g.shadowColor = 'rgba(255,0,0,0.8)'; g.shadowBlur = px * 0.02 } // (a soft edge, for the ink's wander)
        else if (k === 1) { g.fillStyle = `rgb(0,${Math.round(when * 255)},0)` }
        else { const rad = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(l.w, px * 0.75) * 0.6); rad.addColorStop(0, '#000'); rad.addColorStop(1, '#00f'); g.fillStyle = rad }
        g.fillText(l.ch, 0, 0)
        g.restore()
      })
    }
    if (X) {
      // the film icon over the title (a camera's body and its two reels, as on the films' counter) — first to come;
      // and the year under it, small — the last
      const iy = H / 2 - block / 2, s = iconH / 56, ix = W / 2 - 42 * s
      this.iconRects.set(this.key(text), new THREE.Vector4(0.5, 1 - (iy + 28 * s) / H, (42 * s) / W, (28 * s) / H)) // (y up, as the shader reads it)
      const yy = top + (lines.length - 1) * lineH + px / 2 + gapY + yearH / 2
      ;[0, 1, 2].forEach((k) => {
        const g = m
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0)
        const ink = (when: number) => (k === 0 ? '#f00' : k === 1 ? `rgb(0,${Math.round(when * 255)},0)` : '#00f')
        g.strokeStyle = ink(0); g.lineWidth = 4.2 * s; g.lineJoin = 'round'
        if (k === 0) { g.shadowColor = 'rgba(255,0,0,0.8)'; g.shadowBlur = 3 * s }
        g.beginPath(); g.roundRect(ix, iy, 84 * s, 56 * s, 8 * s); g.stroke()
        g.lineWidth = 3 * s
        for (const cx of [24, 60]) { g.beginPath(); g.arc(ix + cx * s, iy + 28 * s, 11 * s, 0, Math.PI * 2); g.stroke() }
        if (yearH) {
          const yp = yearH * 0.9
          g.font = `500 ${yp}px ${'Didot, "Bodoni 72", "Playfair Display", Georgia, serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'
          if (k === 2) { const rad = g.createRadialGradient(W / 2, yy, 0, W / 2, yy, yp * 2.2); rad.addColorStop(0, '#000'); rad.addColorStop(1, '#00f'); g.fillStyle = rad } else g.fillStyle = ink(1)
          const txt = [...X.year].join(String.fromCharCode(8202)) // (a hair apart)
          g.fillText(txt, W / 2, yy)
        }
        g.restore()
      })
    }
    m.globalCompositeOperation = 'source-over'
    return cv
  }

  /** each frame: the strike, the hold and the going; the sheet kept at the bottom centre of the camera's view */
  update(dt: number) {
    this.viewH.value = innerHeight
    this.cinema?.update(dt)
    if (this.revealing) this.ghost.update(dt); else this.ghost.stop()
    this.dim.value = this.cinema?.dimNow ?? 0
    this.bars.value = this.cinema?.barsNow ?? 0
    // the page frame widens with the bands (12 → 24 px) and goes back as they leave
    const k = CINEMA_TITLE.bars > 0 ? Math.min(1, (this.cinema?.barsNow ?? 0) / CINEMA_TITLE.bars) : 0
    const fr = Math.round((FRAME.rest + (FRAME.wide - FRAME.rest) * k) * 4) / 4
    this.frame.value = fr
    if (fr !== this.frameWas) { this.frameWas = fr; document.documentElement.style.setProperty('--frame', `${fr}px`); document.documentElement.style.setProperty('--frame-round', `${FRAME.round}px`); document.documentElement.style.setProperty('--frame-rest', `${FRAME.rest}px`) }
    if (this.whiteT >= 0) { // (the flash's white, eased down to black)
      const k = Math.min(1, (this.whiteT += dt) / Math.max(0.01, REVEAL.flashOut))
      this.whiteK.value = this.whiteFrom * (1 - k * k * (3 - 2 * k))
      if (k >= 1) { this.whiteT = -1; this.whiteK.value = 0 }
    }
    if (this.blackIn >= 0) { // (the black comes up gently, eased at both ends, after the change's flash)
      const k = Math.min(1, (this.blackIn += dt) / Math.max(0.01, REVEAL.fadeIn))
      if (this.inkOpen.value <= 0) this.black.value = k * k * (3 - 2 * k)
      if (k >= 1) this.blackIn = -1
    }
    // (gold dust drifting in the black behind a film's title, gone as the ink opens onto the scene)
    this.dust.update(dt, this.revealing ? this.black.value * (1 - this.inkOpen.value) : 0)
    if (this.t < 0) { this.sparks.update(dt, null); return }
    const C = FILM_TITLE
    this.t += dt
    const t = this.t, S = C.strike, H = S + C.hold, E = H + C.out
    const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)
    if (this.at && this.glassT >= 0) {
      // style 'glass': the breath spreads over the glass, the title is written in it, held, and the mist dries away
      // from its edges inward, the title with it (all drawn on the glass: glass-mist.ts)
      const G = GLASS_TITLE, g = (this.glassT += dt)
      const dryAt = G.mistIn + G.write + G.hold, end = dryAt + G.mistOut
      const form = ease(g / Math.max(0.05, G.mistIn))
      const dx = Math.min(1, Math.max(0, (g - dryAt) / Math.max(0.05, G.mistOut))), dry = dx * dx * (3 - 2 * dx)
      const write = Math.min(1, Math.max(0, (g - G.mistIn * 0.7) / Math.max(0.05, G.write)))
      this.on.value = 0; this.reveal.value = 0
      this.onGlass?.(form, dry, write, (this.inkNode?.value as THREE.Texture) ?? this.tex, this.aspect)
      this.sparks.update(dt, null)
      if (g >= end) { this.hide(); this.at = null }
      return
    }
    if (this.at) {
      // held: struck in, then kept — drawing back slowly, ever more slowly, never still and never gone
      const r0 = ease(t / S)
      this.reveal.value = r0
      this.heatK.value = 1 - ease(t / (S * 1.3))
      const shrink = HELD_TEXT.still ? 1 : 1 + C.drift / 2 - C.drift * (1 - Math.exp(-t / (S + C.hold + C.out)))
      const w = (this.at.w * shrink) / innerWidth, hh = (w * innerWidth) / (this.aspect * innerHeight)
      this.rect.value.set(this.at.x / innerWidth, 1 - this.at.y / innerHeight, w, hh)
      const pxH = innerHeight * hh
      this.sparks.update(dt, t < S ? { cx: this.at.x, cy: this.at.y, rx: r0 * (pxH * this.aspect) * 0.5, ry: pxH * 0.35, rate: C.sparks } : null)
      return
    }
    if (this.revealing) {
      // style 'reveal': big in the middle, settling from too big the whole time; struck in, held; the ink opens the
      // black onto the scene before it has gone, and it goes as the picture comes
      const R = REVEAL, inkEnd = R.inkAt + R.inkTime, goFrom = R.inkAt + R.inkTime * R.goAt, END = Math.max(inkEnd, goFrom + R.titleOut)
      const rr = t < S ? ease(t / S) : t < goFrom ? 1 : 1 - ease((t - goFrom) / Math.max(0.05, R.titleOut))
      this.reveal.value = rr
      this.heatK.value = 1 - ease(t / (S * 1.3))
      if (t >= R.inkAt && !this.inked) { this.inked = true; this.onInk?.() }
      this.inkRag.value = R.rag
      { // the icon's flare: blooming and fading over flareFor, from flareAt; the shine crossing it in its first part
        const x = (t - R.flareAt) / Math.max(0.1, R.flareFor)
        this.flareK.value = x <= 0 || x >= 1 ? 0 : Math.pow(Math.sin(Math.PI * x), 1.5) * (0.92 + 0.08 * Math.sin(t * 23))
        this.sweepX.value = -1.4 + Math.min(1, Math.max(0, x / 0.45)) * 2.8
        REVEAL_U.flare.value = R.flare; REVEAL_U.size.value = R.flareSize
      }
      this.inkOpen.value = t < R.inkAt ? 0 : ease((t - R.inkAt) / R.inkTime) // (eased: quick to spread, slowing as it reaches the corners)
      const sc = R.from + (1 - R.from) * (1 - Math.pow(1 - Math.min(1, t / END), 2)) // (slowly, the whole time)
      const fitH = Math.min(R.size, (0.92 * innerWidth) / (this.aspect * innerHeight))
      const hh = fitH * sc
      this.rect.value.set(0.5, 0.5, (hh * this.aspect * innerHeight) / innerWidth, hh)
      const pxH = innerHeight * hh
      this.sparks.update(dt, t < S ? { cx: innerWidth / 2, cy: innerHeight / 2, rx: rr * (pxH * this.aspect) * 0.35, ry: pxH * 0.3, rate: C.sparks } : null)
      if (t > END && t > inkEnd) { this.t = -1; this.reveal.value = 0; this.on.value = 0; this.black.value = 0; this.revealing = false }
      return
    }
    const r = t < S ? ease(t / S) : t < H ? 1 : 1 - ease((t - H) / C.out)
    this.reveal.value = r
    this.heatK.value = t < H ? 1 - ease(t / (S * 1.3)) : 0
    // at the bottom centre of the screen, never still: from a little too big it keeps on drawing back, slowly and evenly,
    // all the while it comes, holds and goes
    const shrink = 1 + C.drift / 2 - C.drift * Math.min(1, t / E)
    const bar = CINEMA_TITLE.bars
    const hh = this.framed ? Math.min(C.size * 2, bar * 1.6) * shrink : C.size * 2 * shrink // (framed: fitted to the bar)
    const up = this.framed ? bar / 2 - hh / 2 : C.up // (framed: centred in the bottom bar)
    this.rect.value.set(0.5, up + hh / 2, (hh * this.aspect * innerHeight) / innerWidth, hh)
    // the sparks fly from the burning edge, on screen
    const pxH = innerHeight * hh, cy = innerHeight * (1 - up) - pxH / 2
    this.sparks.update(dt, t < S ? { cx: innerWidth / 2, cy, rx: r * (pxH * this.aspect) * 0.5, ry: pxH * 0.35, rate: C.sparks } : null)
    if (t > E) { this.t = -1; this.reveal.value = 0; this.on.value = 0 }
  }
}

/** sparks thrown off the title's burning edge: soft dots of warm light on a 2D layer over the picture */
class SparkLayer {
  private canvas = document.createElement('canvas')
  private g = this.canvas.getContext('2d')!
  private sprite = document.createElement('canvas')
  private motes: { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; tw: number }[] = []
  private emit = 0
  private live = false

  constructor() {
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '47' })
    document.body.appendChild(this.canvas)
    this.sprite.width = this.sprite.height = 32
    const sg = this.sprite.getContext('2d')!, grd = sg.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, 'rgba(255,250,235,1)'); grd.addColorStop(0.3, 'rgba(255,238,205,0.4)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    sg.fillStyle = grd; sg.fillRect(0, 0, 32, 32)
  }

  update(dt: number, edge: { cx: number; cy: number; rx: number; ry: number; rate: number } | null) {
    if (!edge && !this.motes.length) { if (this.live) { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.live = false } return }
    this.live = true
    const dpr = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(innerWidth * dpr), Hh = Math.round(innerHeight * dpr)
    if (this.canvas.width !== W || this.canvas.height !== Hh) { this.canvas.width = W; this.canvas.height = Hh }
    if (edge) {
      this.emit += edge.rate * dt
      while (this.emit >= 1) {
        this.emit--
        const s = Math.random() < 0.5 ? -1 : 1, a = Math.random() * Math.PI * 2, sp = 25 + Math.random() * 90
        this.motes.push({ x: edge.cx + s * edge.rx * (0.9 + Math.random() * 0.15), y: edge.cy + (Math.random() - 0.5) * edge.ry * 2, vx: Math.cos(a) * sp + s * 30, vy: Math.sin(a) * sp * 0.6 - 30, age: 0, life: 0.5 + Math.random() * 0.9, r: 0.3 + Math.random() * 0.7, tw: Math.random() * 6 })
      }
    }
    const c = this.g
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, Hh)
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.globalCompositeOperation = 'lighter'
    this.motes = this.motes.filter((m) => {
      m.age += dt
      const k = m.age / m.life
      if (k >= 1) return false
      m.vx *= 1 - dt * 1.8; m.vy = m.vy * (1 - dt * 1.4) - dt * 25
      m.x += m.vx * dt; m.y += m.vy * dt
      c.globalAlpha = (1 - k) * (0.6 + 0.4 * Math.sin(m.age * 16 + m.tw))
      const d = m.r * (2 - k) * 6
      c.drawImage(this.sprite, m.x - d / 2, m.y - d / 2, d, d)
      return true
    })
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
}
