import { NEVER_COLOUR } from '../scenes/films/hourglass'
import { ClockLegend, CLOCK_LEGEND, type Riddle } from '../ui/clock-legend'
import { WONKA_COLOUR } from '../scenes/films/wonka'
import { NIGHT_COLOUR } from '../scenes/films/coffin-gift'
import { MotionRibbons } from '../ui/motion-ribbons'
import { HintRibbon, HINT_RIBBON, type RibbonTarget, RIBBON_MOVE, SWEEP_RIBBON, ribbonContact, ribbonHopAt } from '../ui/hint-ribbon'
import { SavedSet, savedFlag } from './progress'
import { EGG_ICONS } from '../ui/egg-icons'
import { EggShot } from '../ui/egg-shot'
import { MidnightBats } from '../scenes/films/midnight-bats'
import { StripeSnakes } from '../scenes/films/stripe-snakes'
import { RainRipples } from '../scenes/films/rain-ripples'
import { SwirlIn } from '../render/swirl-in'
import { Shockwave } from '../render/shockwave'
import { NearMiss, NEAR_MISS } from './near-miss'
import { FilmCamera } from '../render/film-camera'
import { LENS_BREATH, Startle, MELIES_FILM, BEAT_CUT } from './feel'
import { IDLE_BUSINESS } from '../scenes/idle-business'
import { TrainDust } from '../scenes/films/train-dust'
import { PoolDust } from '../backdrop/pool-dust'
import { TwistCam } from '../render/twist-cam'
import { DEBUG } from './progress'
import { SPRITE_SETS, type SpriteSetName } from '../backdrop/sprites'
import { FilmExitHint } from '../ui/film-exit-hint'
import { FOUND_FILMS, filmPoints } from '../ui/found-counter'
import type { MusicTrack } from '../audio/sound'
import { FallingSword, SWORD } from '../scenes/films/falling-sword'
import { StoneSpires } from '../scenes/films/stone-spires'
import { Library, LIBRARY } from '../scenes/films/library'
import { OrigamiFrog } from '../scenes/films/origami-frog'
import { FLOOR } from '../physics/baubles'
import { DREAM_EDGE, RACK } from '../render/post'
import { IGLOO_EYES } from '../scenes/igloo-eyes'
import { RABBIT, TREES_DRAUGHT, HOUSE_COLOUR } from '../scenes/classic'
import { NIGHTMARE } from '../scenes/films/nightmare'
import { DeadTree } from '../scenes/films/dead-tree'
import { Lamplighter } from '../scenes/films/lamplighter'
import { OpeningSound } from '../audio/opening-sound'
import { openingLength, openingFrame, openingWhip, openingZoom, OPENING } from '../ui/opening-title'
import { Tutorial, TUTORIAL, TUTORIAL_RIBBON, TUTORIAL_PLACE } from '../ui/tutorial'
import { OutsidePumpkin } from '../scenes/films/nightmare'
import { HockeyStick } from '../scenes/films/hockey-stick'
import { FilmReel, REEL_FILMS } from '../ui/film-reel'
import { HourMenu, HOUR_MENU, HOUR_HINTS, BETWEEN } from '../ui/hour-menu'
import { GlassBreak } from '../render/glass-break'
import { WitchMelt } from '../scenes/films/witch-melt'
import { CROOKED } from '../scenes/crooked-clock'
import { FeatherFan, FEATHERS } from '../scenes/films/feather-fan'
import { PaintCans, PAINT_CANS } from '../scenes/films/paint-cans'
import { PearlCirclet } from '../scenes/films/pearl-circlet'
import { BrickRoad } from '../scenes/films/brick-road'
import { Nutcracker } from '../scenes/films/nutcracker'
import { HANGING_SPIDER, HangingSpider } from '../scenes/films/hanging-spider'
import { HalloweenGate } from '../scenes/films/halloween-gate'
import { TICKET, TICKET_GOLD } from '../scenes/films/polar'
import { GiftDrop } from '../scenes/films/gift-drop'
import { WonkaSafe, SAFE } from '../scenes/films/wonka-safe'
import { Lollipops, LOLLIPOPS } from '../scenes/films/lollipops'
import { EmeraldDrop, GEM_GREEN } from '../scenes/films/emerald-drop'
import { FilmTitle, FILM_TITLE, FILM_TITLES, GLASS_TITLE, REVEAL } from '../ui/film-title'
import { CinemaTitle } from '../ui/cinema-title'
import { Sound } from '../audio/sound'
import { WonkaCue, WONKA_CUE, voiceUrl } from '../ui/wonka-cue'
import { InfinityGesture, FogSymbol } from '../ui/infinity'
import * as THREE from 'three/webgpu'
import { ktx, preloadTextures } from '../assets/ktx'
import { Fn, If, float, floor, hash, mix, positionWorld, smoothstep, step, uniform, uv, vec2, vec3 } from 'three/tsl'
import { texNoise } from '../render/noise'
import { Post, frameTexture } from '../render/post'
import { Baubles } from '../physics/baubles'
import { Spectre } from '../render/spectre'
import { SECRET_SCENES, markMoonPulled, peekRandom, randomize, type GlobeConfig, type SceneId } from './config'
/** scenes built ahead and kept (not thrown away when left): the films, and the House — heavy enough to build that
 *  building it at the change stopped the picture for a second; none of them changes with the seed */
const KEPT: readonly string[] = [...SECRET_SCENES, 'cabin', 'musicbox', 'lighthouse', 'clocktower', 'igloo', ...(IS_SAFARI ? ['nightmare'] : [])] // (Safari: Nightmare kept too — building it at each visit held its first frame ~56 ms)
import { Bubbles } from '../render/bubbles'
import { StuckBubbles } from '../render/stuck-bubbles'
import { GLOBE } from './dims'
import { Cursors } from '../ui/cursors'
import { Hint } from '../ui/hint'
import { SparkleCaption } from '../ui/sparkle-caption'
import { SecretFound, SECRET_FOUND } from '../ui/secret-found'
import { MUSIC_BOX, type MusicBoxControl } from '../scenes/music-box'
import { Ribbon } from '../render/ribbon'
import { SpeedReadout } from '../render/speed-readout'
import { Electricity } from '../render/electricity'
import type { LighthouseBeam } from '../scenes/lighthouse'

/** each hint's recorded line, if one has been put in assets/audio/hints/ — named by its key: rope, knock, light, notes,
 *  spin, house (any of .m4a, .mp3, .wav) */
const HINT_VOICES: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/audio/hints/*.{m4a,mp3,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    // (in the build each path is only its name, encoded — '#' and base64 — so no file's name shows in the code)
    .map(([path, url]) => [path.startsWith('#') ? atob(path.slice(1)) : path.split('/').pop()!.replace(/\.[^.]+$/, ''), url]),
)
/** the menu's riddles, each spoken by Santa from its recording: hints/riddle-<key> */
const RIDDLE_KEYS = ['oz', 'polar', 'homealone', 'wonka', 'neverending', 'nightmare', 'moon']
import { ABOUT_SIGN } from '../ui/about-sign'
import { aboutIcons } from '../ui/about-links'
import { Chroma } from '../render/chroma'
import { QUALITY } from './quality'
import { Globe } from '../render/globe'
import { MoonSpears } from '../render/moon-spears'
import { MoonCrags } from '../render/moon-crags'
import { GlassAlbum, ALBUM } from '../render/glass-album'
import { ROCKET, buildScene, disposeScene, bellScene, setReflections, titleCardScene, witchHat, conductorCap, wonkaHat, OOMPA_TWIST, WONKA_BAR, WONKA_BAR_HOLD, type SceneFrame } from '../scenes/scenes'
import { GlobePhysics, LIQUID_GLYCERIN } from '../physics/physics'
import { ShakeInput } from '../physics/shake'
import { LIGHT } from '../render/materials'
import { MoodController } from '../backdrop/mood'
import { World } from '../render/world'
import { Snow } from '../render/snow'
import { ease } from './util'
import { IS_SAFARI } from './util'
import { LITE, LITE_VIEW } from './lite'
import { TEST } from './test-switches'
import { GlassLesson, GLASS_LESSON } from '../ui/glass-lesson'
import { HoloCard } from '../ui/holo-card'
import { RANKS, rankOf, postcardOpen } from '../ui/share-card'
/** Safari: the scenes rehearsed with a real scene change while loading (their first coming still held the picture up) */
const REHEARSE_REAL: SceneId[] = ['cabin', 'polar', 'nightmare']

type Phase = 'idle' | 'rising' | 'settling'
const WORLD_KEYS: (keyof GlobeConfig)[] = ['scene', 'seed']

const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2


// WebGPU wherever the browser has it — iPhones and iPads too, from iOS 26: there it keeps a much steadier frame than
// WebGL2 (timed on an iPhone 14: 12 late frames in 240 against 83). Without it (older iOS) the renderer falls back to
// WebGL2 by itself. ?webgl forces the fallback anywhere, to compare.
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches
const QUERY = new URLSearchParams(location.search)
const GPU_TIME = !import.meta.env.PROD && QUERY.has('gputime')
const PIVOT = new THREE.Vector3(0, -1.12, 0) // the globe turns about the foot of its base
const TURNED = new THREE.Vector3()
const FORCE_WEBGL = QUERY.has('webgl')

/** the idle scene: seconds for the smoke to fill the glass, and for it to clear */
const SEANCE = { rise: 5, clear: 2.6 }
/** the white smoke that fills the globe while the NeverEnding ∞ is written: how full (0 none … 1 as the idle smoke) */
export const NES_SMOKE = { fill: 1 }

/** a phone or tablet (its own motion can shake the globe); a computer's window being moved is not that */
const TOUCH = matchMedia('(pointer: coarse)').matches

/** the bottom of the globe's base, below its middle (the squash is taken from there) */
const BASE_BOTTOM = -1.12
/** how tall the base is (its top, where the glass sits, is this far above its bottom) */
const BASE_HEIGHT = 0.4

/** Oz: the paper frog that came with the NeverEnding Story's tornado — hops exactly as it did there (its size, place and
 *  hops from the NeverEnding Story's frog settings); only lit a little more, Oz's floor in front being darker */
export const OZ_FROG = { glow: uniform(0.35) }

const NO_TARGETS: RibbonTarget[] = []
export class Experience {
  readonly renderer: THREE.WebGPURenderer
  readonly shake: ShakeInput
  readonly physics = new GlobePhysics()
  /** the opening title card and the lesson (after the preloader) */
  readonly glassLesson = new GlassLesson()
  /** the final secret, once everything is found: the last words on the glass (ui/final-scene.ts) */
  /** the holographic gold card, the share once everything is found (ui/holo-card.ts) */
  openHoloCard() {
    const shot = this.globeShot(1.3, 470 / 508, this.album.isOpen ? -ALBUM.rise : 0) // (the card's picture: 508 × 470; the collection's pieces stand lifted clear of the base)
    this.holoCard.open(shot?.img ?? null, { rank: RANKS[rankOf(this.score)].name, films: FOUND_FILMS.filter((f) => this.filmsFound.has(f)).length, filmsOf: FOUND_FILMS.length, secrets: this.secretsFound.size, secretsOf: EGG_ICONS.length, points: this.score }) }
  readonly holoCard = new HoloCard(() => {})
  readonly tutorial = new Tutorial({
    glass: (text) => { if (text) this.glassLesson.show(text); else this.glassLesson.out() },
    glassWipe: () => this.glassLesson.wipe(),
    glassAway: (on) => this.glassLesson.away(on),
    ribbon: (what) => {
      // (the turning step: round the base, left to right — as Oz's — and the globe turns once round with it, only drawn)
      // (the last step, lift and drop: round the globe from its foot to its top, and it hops as the ribbon gets there)
      // (the ribbon step: round one of this scene's secrets in sight — or, if none, round the globe)
      // (the hint step: from the lesson's strip, down to the hint button at the foot, and round it)
      if (what === 'ribbon') {
        // (the ribbon step: one round the globe, and one round each hanging ornament in sight, a beat after each other)
        this.hintRibbon.ringTarget({ key: 'tut-ribbon', get: () => { const g = this.globe.group; return { at: this.ribbonAt[0].copy(g.position), size: GLOBE.radius * g.scale.x * 0.75 } } }, this.camera)
        this.sky.ornamentInfo().forEach((o, i) => { if (!o.shown) return
          setTimeout(() => this.hintRibbon.ringTarget({ key: `tut-orn-${i}`, get: () => { const p = this.sky.ornamentInfo()[i]; return p?.shown ? { screen: { x: p.x, y: p.y, r: p.r * 1.2 } } : null } }, this.camera), (i + 1) * TUTORIAL_RIBBON.stagger * 1000) })
        return
      }
      if (what === 'knock') { const t = this.filmTarget('polar'); if (t && this.hintRibbon.ringTarget({ ...t, key: 'tut-knock' }, this.camera) && RIBBON_MOVE.on) this.ribbonHopT = -ribbonHopAt(); return }
      if (what === 'spin') { const t = this.filmTarget('emerald'); if (t && this.hintRibbon.ringTarget({ ...t, key: 'tut-spin' }, this.camera) && RIBBON_MOVE.on) this.ribbonSpinT = -ribbonContact() }
      else this.hintRibbon.ringTarget({ key: 'tut-hint', flow: 'down', from: (() => { const st = document.querySelector('.tu-strip')?.getBoundingClientRect(); return st && st.width ? { x: st.left + st.width / 2, y: st.top + st.height / 2 } : undefined })(), get: () => { const b = document.querySelector('.hint-dock')?.getBoundingClientRect(); return b ? { screen: { x: b.left + b.width / 2, y: b.top + b.height / 2, r: Math.max(b.width, b.height) * 0.9 } } : null } }, this.camera)
    },
    hints: () => this.hintsAsked,
    // a real shake (swung back and forth — as the scene change counts it), not the snow stirred by turning the globe
    knocks: () => this.polarTimes.length,
    train: () => this.polarT >= 0,
    shook: () => performance.now() / 1000 - this.shake.shookAt < 0.3 || (this.shake.motionEnabled && TOUCH && this.physics.turbulence > this.swapThreshold),
    spinRate: () => this.physics.spinRate,
    menuOpen: () => !!this._menu?.isOpen,
    say: (k) => { const u = HINT_VOICES[k]; if (u) { this.hint.hide(); void this.sound.hintSay(u, true) } },
    reveal: () => this.playIntro(),
    title: (on) => { this.post.titleShow(on); if (on) this.openingSound.play(Math.max(TUTORIAL.ink, openingLength())); else this.openingSound.stop() },
    black: () => { this.inkIn = 0; this.post.reveal.value = 0; this.post.setInk(true); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('pre-open'))) }, // (shown again two frames later: black by then)
    titleTime: () => this.post.titleT.value,
    ink: () => ({ k: this.post.reveal.value, spots: [this.post.inkAt.value, this.post.inkAt2.value, this.post.inkAt3.value], far: this.post.inkFar.value }),
    // (emptied again while its blizzard is up — skipped mid-shake: the woods still come in with the snow, not before)
    empty: (on) => { this.sound.lessonMusic(on); if (on || this.phase === 'idle') { this.emptyGlobe = on; this.heroShown(!on) } },
    shake: () => { this.shakeNow(1.4); if (this.emptyGlobe && this.phase === 'idle') { this.pending = { ...this.cfg }; this.phase = 'rising' } },
    spun: (dir, loud) => this.sound.sceneSwish(dir, 0, loud),
    fill: () => { if (!this.emptyGlobe || this.phase !== 'idle') { this.tutorialFill(); return } this.pending = { ...this.cfg }; this.phase = 'rising' },
  })
  /** the NeverEnding sword, falling beside the globe */
  sword!: FallingSword
  /** the NeverEnding stone spires either side of the globe, and the light falling on it from above */
  spires!: StoneSpires
  /** the NeverEnding Story's room: bookcases and a reading candle round the globe */
  library!: Library
  /** Home Alone: the desk fan beside the globe and the feathers that come down */
  feathers!: FeatherFan
  /** Home Alone: the fan clicked while the feathers are still in the air — they tickle Santa's nose: he sneezes
   *  (hints/sneeze.mp3, when it is there), `sneezeAfter` s later, at most once every `sneezeRest` s */
  sneezeAfter = 0.5
  sneezeRest = 8
  private sneezedAt = -1e9
  private fanSneeze() {
    if (this.tutorial.active || !this.feathers.airborne) return
    this.foundSecret('E29') // (a secret: the feathers and the fan — Santa sneezes)
    if (!HINT_VOICES.sneeze) return
    const now = performance.now() / 1000
    if (now - this.sneezedAt < this.sneezeRest) return
    this.sneezedAt = now
    setTimeout(() => { if (this.cfg.scene === 'homealone') { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.sneeze) } }, this.sneezeAfter * 1000)
  }
  /** Home Alone: the two paint cans on ropes, let go by shaking the window */
  cans!: PaintCans
  private airPush = { x: 0, z: 0 }
  private cansWarm = false
  /** the pearl circlet the globe wears in the NeverEnding scene */
  circlet!: PearlCirclet
  /** the Tin Man's floor of real bricks */
  bricks!: BrickRoad
  /** the Polar Express scene's nutcracker and falling gifts, on the floor beside the globe */
  nutcracker!: Nutcracker
  /** the Nightmare scene's spider, hanging on its thread from the top of the picture */
  hangSpider!: HangingSpider
  /** the Nightmare scene's gate behind the globe, and its crosses */
  gate!: HalloweenGate
  /** the Nightmare scene's dead tree, hung with heads and eyeballs */
  deadTree!: DeadTree
  /** Nightmare: the lamplighter who now and then walks past behind the railings */
  lamplighter!: Lamplighter
  /** Nightmare: the carved pumpkin, sitting outside by the dead tree */
  outsidePumpkin!: OutsidePumpkin
  /** the snowman scene's hockey stick, dropped after the rabbit's secret */
  hockey!: HockeyStick
  /** the reel of found films: hold the globe still to see it */
  private _reel: FilmReel | null = null
  /** (built the first time it is needed: while it is switched off it costs nothing) */
  /** the menu: hold the globe still and hour markers draw round it (films and easter eggs) */
  private _menu: HourMenu | null = null
  private introAt = -1
  /** the menu may be called up only in a scene at rest: not while one film or scene gives way to another — the blizzard,
   *  a tornado, a flash, a film's title card — until the new one is fully there */
  get menuAllowed() {
    return !LITE && this.phase === 'idle' && !this.changing && !this.titleMode && !this.logoMode && this.filmTitle.settled && !this.filmOwed // (`changing` covers every crossing between scenes — a scene's own life after it has come, its train going by, say, does not hold the menu back)
  }
  get menu() {
    if (!this._menu) { this._menu = new HourMenu(() => this.globeCircle()); this._menu.secrets = this.secretsFound; this._menu.onText = (text, kind, px, gold) => { const c = this.globeCircle(); if (c) { this.filmTitle.hide(); this.filmTitle.showHeld(text, { x: c.x, y: c.y, w: c.r * 2 * HOUR_MENU.introWide }, kind === 'title' ? null : px, gold ? HOUR_MENU.gold.value : null) } }; this._menu.onOpen = () => { this.sound.menuSound('open'); this.introAt = HOUR_MENU.intro ? performance.now() + HOUR_MENU.introAfter * 1000 : -1 }; this._menu.onPlay = (scene) => { if (this.cfg.scene === scene || this.changing) return; this.filmTitle.found.add(scene) /* (played from the clock: straight in, no title sequence) */; this.prepare(scene as SceneId); this.flashToT = 0; this.flashTo = scene as SceneId }; this._menu.onGather = () => { this.sound.warmTick(); this.sound.menuHold = HOUR_MENU.hold; this.sound.menuSound('hold') }; this._menu.onLetGo = () => this.sound.menuSoundStop(); this._menu.onTick = (big, step, pan) => { if (big || this.sound.mix.tickSmall > 0) this.sound.menuTick(big, step, pan) }; /* (the tick: the films' big markers; the small ones only if given a volume) */ this._menu.onEgg = (id) => (id ? this.eggShot.show(id) : this.eggShot.hide()); this._menu.onClose = () => { this.eggShot.hide(); this.introAt = -1; if (this.filmTitle.held) this.filmTitle.hide();  this.shake.frozen = false; this.sound.stopHintVoice() }; this._menu.onPick = (i, _film, known) => { this.introAt = -1; if (this.filmTitle.held) this.filmTitle.hide(); const key = i % (BETWEEN + 1) || known ? null : `riddle-${RIDDLE_KEYS[i / (BETWEEN + 1)]}`; const url = key ? HINT_VOICES[key] : undefined; if (url) void this.sound.hintSay(url, false, true); else this.sound.stopHintVoice() }; this.scene.add(this._menu.group) } // (Santa says the riddle, if its recording is in assets/audio/hints)
    return this._menu
  }
  get reel() {
    if (!this._reel) {
      this._reel = new FilmReel()
      this.scene.add(this._reel.group)
      this._reel.onPick = (scene) => { this.shake.frozen = false; this.set({ scene: scene as SceneId }) }
    }
    return this._reel
  }
  private holdAt = -1
  private holdFrom = { x: 0, y: 0 }
  /** how long before the end of Santa's line about the rabbit the stick drops (s) */
  hockeyBefore = 1
  gifts!: GiftDrop
  /** the Tin Man (Oz) scene's emeralds, raining down round the globe */
  emeralds!: EmeraldDrop
  /** the film's title, struck in the first time its scene is found */
  readonly filmTitle = (() => { const f = new FilmTitle(), c = new CinemaTitle(); c.hush = (s) => this.sound.hushMusic(s); f.cinema = c; f.onFound = (s) => this.filmsFound.add(s); f.globeAt = () => this.globeCircle(); f.onGlass = (form, dry, write, tex, aspect) => { const m = this.globe.mist, G = GLASS_TITLE; m.form.value = form; m.dry.value = dry; m.write.value = write; m.setText(tex, aspect); m.opacity.value = G.mist; m.clear.value = G.clear; m.ink.value = G.ink * form * Math.max(0, 1 - dry * 2.5); /* (the darkened letters go with the mist as it dries: none left behind) */ m.inkCol.value.setRGB(0.02, 0.02, 0.02); m.centre.value = G.centre; m.patchy.value = G.patchy; m.size.value.set(G.mistW * 1.5, G.mistH * 1.5); m.text.value.x = G.wide; m.text.value.y = G.up }; f.onJingle = () => { this.sound.hushMusic(this.jingleHush); this.sound.filmJingle() }; f.onInk = () => { if (!this.titleMode && !this.logoMode) { this.filmInT = 0; if (RACK.on) this.rackT = 0 } }; return f })()
  private foundWait = 0
  private filmOwed: string | null = null
  private filmSceneWas = ''
  /** a rehearsal under the loading screen: scenes shown for a few frames, not found, nothing started */
  private rehearsing = false
  private glassRay = new THREE.Raycaster()
  private glassNdc = new THREE.Vector2()
  private glassSphere = new THREE.Sphere()
  private glassHit = new THREE.Vector3()
  /** the point of the glass under the pointer, in the globe's own coordinates (null: the pointer is off it) */
  private glassPointAt(x: number, y: number) {
    const g = this.globe.group
    g.updateWorldMatrix(true, false)
    this.glassRay.setFromCamera(this.glassNdc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera)
    this.glassSphere.set(g.getWorldPosition(this.glassHit), GLOBE.radius * g.getWorldScale(this.tmpV).x)
    const hit = this.glassRay.ray.intersectSphere(this.glassSphere, this.glassHit)
    return hit ? g.worldToLocal(hit) : null
  }
  /** Safari only: each scene put in the globe for a few frames while the loader still covers the screen, so every
   *  pipeline of its full picture (film backdrop, bands, titles) is made then — Safari makes them on the spot, holding
   *  up the first frame of a film by 100–200 ms; the warm-up alone draws each scene small, without those */
  /** while the loader still covers the screen: the inked picture (the title sequence's) drawn, and the clock menu built,
   *  opened and closed out of sight — so neither compiles its shaders the first time it is really seen (a ~1 s stop) */
  async warmFirsts() {
    const frames = (n: number) => new Promise<void>((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) })
    // (the loading bar goes on filling meanwhile, 0.88 → 1: no full bar standing still)
    const sets = Object.keys(SPRITE_SETS).length, steps = sets + 5; let step = 0
    const tick = () => this.onProgress?.(0.88 + 0.12 * Math.min(1, ++step / steps), '')
    const post = this.post as unknown as { inkOn: boolean }, inkWas = post.inkOn
    this.post.setInk(true); await frames(3); tick()
    this.post.setInk(false); await frames(2); tick() // (both pictures, with the ink and without, built now: a film's title switches between them)
    this.post.setInk(inkWas); await frames(2)
    // the background drawn once with each film's backdrop set: its shader is keyed by the set's texture, and building
    // it the first time a film's scene comes costs a visible hitch on slower machines
    const setWas = this.sky.spriteSet
    for (const name of Object.keys(SPRITE_SETS) as SpriteSetName[]) { this.sky.spriteShuffle(name); await frames(2); tick() }
    this.sky.spriteShuffle(setWas); await frames(1)
    this.album.peek(true); await frames(2); this.album.peek(false); tick() // (the collection's pieces: drawn, too small to see, so their shader is made as it is drawn — gold and all)
    if (!HOUR_MENU.enabled) { this.onProgress?.(1, ''); return }
    const m = this.menu, onOpen = m.onOpen, onClose = m.onClose
    m.onOpen = m.onClose = undefined as never // (no sound, no hints)
    m.open(this.secretsFound); await frames(20); tick() // (its shaders made in the first frames it is drawn: a third of a second is plenty)
    m.close(); for (let t0 = performance.now(); m.group.visible && performance.now() - t0 < 4000;) await frames(5)
    this.onProgress?.(1, '')
    m.onOpen = onOpen; m.onClose = onClose
  }
  async rehearse(ids: SceneId[]) {
    const r0 = performance.now()
    const was = this.cfg.scene
    this.rehearsing = true
    const frames = (n: number) => new Promise<void>((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) })
    // (after the warm-up has finished: the kept scenes are then the very ones rehearsed, and stay ready)
    for (let t0 = performance.now(); (this.warm.queue.length || this.warm.cur) && performance.now() - t0 < 90000;) await frames(10)
    for (const id of ids) if (id !== was) { this.swapNow(id); await frames(4) }
    this.swapNow(was); await frames(2)
    // …and the scenes whose first coming still held Safari up are brought in the real way, through the storm that
    // changes scenes (its frames draw them through passes a plain swap does not)
    const settle = async () => { for (let t0 = performance.now(); (this.phase !== 'idle' || this.changing) && performance.now() - t0 < 8000;) await frames(5); await frames(4) }
    for (const id of REHEARSE_REAL) if (id !== was) { this.set({ scene: id }); await frames(30); await settle() }
    this.set({ scene: was }); await frames(30); await settle()
    this.filmSceneWas = was
    ;(window as any).__rehearsal = { ms: Math.round(performance.now() - r0), warmLeft: this.warm.queue.length + (this.warm.cur ? 1 : 0), kept: [...this.warmed.keys()] }
    this.rehearsing = false
  }
  private rocketStruckWas = false
  /** show this scene's film title now (debug), found before or not */
  filmTitleNow() { this.filmTitle.replay(this.cfg.scene) }
  isWebGPU = false
  snowCount = 0

  /** Fired when config changes (shake, panel) and when a swap completes. */
  onChange: (cfg: GlobeConfig) => void = () => {}
  onSettled: () => void = () => {}

  readonly scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  post!: Post
  globe!: Globe
  world!: World
  snow!: Snow
  readonly bubbles = new Bubbles()
  /** air clinging inside the glass, a set of its own for every scene (render/stuck-bubbles.ts) */
  readonly stuckBubbles = new StuckBubbles()
  sky!: MoodController
  private current: THREE.Group | null = null
  /** Safari: the standing lamp (see the constructor) */
  private lamp: THREE.PointLight | null = null
  /** What the clock picks out in gold: what can still be found from the scene in the globe now — its own secrets, those of
   *  the hanging ornaments (in every scene), and the films that can be come to from here — none already found. */
  /** the riddles of what can still be found from this scene (a secret's or a film's), for the gold words at the foot */
  private sceneRiddles(): Riddle[] {
    const g = this.menuGold()
    return [...[...g.eggs].map((id) => ({ text: EGG_ICONS.find((e) => e.id === id)?.hint ?? '', egg: id })), ...[...g.films].map((f) => ({ text: HOUR_HINTS[REEL_FILMS.findIndex((r) => r.scene === f)] ?? '', film: f }))].filter((r) => !!r.text)
  }

  /** times the hint button has given a riddle (the lesson's step IV waits for one) */
  private hintsAsked = 0
  /** the hint button: a riddle of something still hidden here, now (or that nothing is left) — not with the clock open */
  askHint() {
    if (this.allFound) return
    if (this.tutorial.active) {
      // (the lesson's hint step: the riddle of the film the lesson is about to open — the Polar Express — its ribbon
      //  rising round the globe from below; then the lesson's last step)
      if (!this.tutorial.hintOk) return
      const polar = HOUR_HINTS[REEL_FILMS.findIndex((r) => r.scene === 'polar')]
      if (polar) this.clockLegend.ask([{ text: polar, film: 'polar' }], true, TUTORIAL_RIBBON.hintRead) // (up just as long as the lesson waits on it)
      this.hintsAsked++
      return
    }
    if (this._menu?.isOpen) return
    this.legendRiddles = this.sceneRiddles(); this.legendCheck = 1
    if (this.clockLegend.ask(this.legendRiddles)) this.hintsAsked++
  }

  private menuGold() {
    const s = this.cfg.scene
    const own: Partial<Record<SceneId, string[]>> = {
      polar: ['E15', 'E16', 'E17'], lighthouse: ['E08', 'E34'], rocket: ['E35'], musicbox: ['E10'], snowman: ['E12', 'E13'],
      modelhouse: ['E32'], nightmare: ['E23', 'E24', 'E25', 'E26'], wonka: ['E19', 'E20'], neverending: ['E21', 'E22', 'E33', 'E07'],
      emerald: ['E06', 'E31'], igloo: ['E14'], plasma: ['E30'], homealone: ['E18', 'E29'], clocktower: ['E11'],
    }
    // (the ornaments hang in every backdrop — when the window is wide enough to show them: shaking it lets the hidden ones
    //  down (while some are still up there), the moon's cord, the secret bauble)
    const orn = this.sky.aspect.value >= 1.24
    const ornEggs = orn ? [...(this.sky.allRevealed ? [] : ['E02']), 'E03', 'E04'] : []
    // (and those that wait on another: the baubles float only once they lie on the floor; the print is coloured only once
    //  the rocket has struck the moon)
    const waits: Record<string, boolean> = { E34: this.ballsFell, E35: this.meliesStruck }
    const eggs = new Set([...(own[s] ?? []), ...ornEggs].filter((e) => !this.secretsFound.has(e) && (waits[e] ?? true)))
    // (the films: the Polar Express knocked up from anywhere, Oz by the tornado, Wonka by the ornaments' tune, the NeverEnding
    //  Story by falling asleep under the smoke in an ordinary scene; Home Alone only from the House, the Nightmare from the
    //  crooked clock at midnight, Méliès' from the rocket)
    // (what blocks one here: in the Model House knocks call Beetlejuice until he has come; in the music box, the town square's
    //  clock and the crooked clock spinning the globe does their own thing, never the tornado; the tune needs every note
    //  ornament hanging in sight — none still hidden up, none taken by the Nightmare's spider)
    const spiderNote = s === 'nightmare' && this.sky.spiderOrn >= 0 && this.sky.chimeOf(this.sky.spiderOrn) >= 0
    const can: Record<string, boolean> = {
      polar: s !== 'polar' && (s !== 'modelhouse' || this.beetleDone),
      emerald: s !== 'emerald' && s !== 'musicbox' && s !== 'clocktower' && s !== 'crooked',
      wonka: s !== 'wonka' && orn && !spiderNote, // (its third note may still hang hidden: the riddle's ribbon leads to its rope)
      neverending: !SECRET_SCENES.includes(s),
      homealone: s === 'cabin', nightmare: s === 'crooked', rocket: s === 'rocket',
    }
    const films = new Set(Object.keys(can).filter((f) => can[f] && !this.filmsFound.has(f)))
    return { eggs, films }
  }
  /** the clock's gold (this scene's secrets) kept through the grey grade: 0 … 1 */
  private menuGoldK = 0
  private clockLegend = (() => {
    const l = new ClockLegend()
    // (a riddle up at the foot: its ting, and the ribbon flies to the thing it is about, if it has one in sight)
    l.onRiddle = (r) => {
      if (this.quietPage) return // (not while a page is over the globe, the lesson runs or it is still loading)
      this.sound.goldSparkle(CLOCK_LEGEND.sparkle)
      // (the riddles that ask for the window to be shaken: the ribbon runs round the window's own edges — the moon's only
      //  while its ornaments are still hidden above; the paint's only in Home Alone)
      if (r.egg === 'E02' || r.egg === 'E28' || (r.egg === 'E03' && !this.sky.allRevealed) || (r.egg === 'E18' && this.cfg.scene === 'homealone')) { this.hintRibbon.shakeEl = this.renderer.domElement; this.hintRibbon.frame(); return }
      // (the riddles that ask for the glass to be broken — scratched, in any scene; the witch's in Oz; the lightning's in
      //  the plasma globe): a zig-zag of scratches all over the globe
      if (r.egg === 'E05' || (r.egg === 'E06' && this.cfg.scene === 'emerald') || (r.egg === 'E30' && this.cfg.scene === 'plasma')) { const c = this.globeCircle(); if (c) { this.hintRibbon.zigzag(c); return } }
      // (the lighthouse pirates — the moon down and the lamp lit: a ribbon round the moon's ornament, pulled or not, and
      //  at once one straight across the globe, left to right, that jolts it as it passes — a shake lights the lamp)
      if (r.egg === 'E08' && this.cfg.scene === 'lighthouse') {
        this.hintRibbon.ringTarget({ key: 'pirates-moon', get: () => { const m = this.sky.moonCordOnScreen(); if (!m) return null; return m.down ? { screen: { x: m.ballX, y: m.ballY, r: m.r * 1.1 } } : { screen: { x: m.tieX, y: Math.max(40, m.tieY * 0.5), r: 26 } } } }, this.camera)
        const c = this.globeCircle(); if (c) { const at = this.hintRibbon.sweep(c); if (at >= 0 && RIBBON_MOVE.on) this.ribbonShakeT = -at }
        return
      }
      // (Wonka's melody: the ribbon leaps from note to note in the tune's order — the third, still hidden up above, to the
      //  foot of its rope)
      if (r.film === 'wonka') { const n = this.sky.noteSpots(); if (n.every(Boolean)) { this.hintRibbon.hop(n as { x: number; y: number; r: number }[], true); return } }
      // (counting to ten in green: the ribbon hops from emerald to emerald, three of them lying in sight, left to right)
      if (r.egg === 'E25' || r.egg === 'E07') { const t = this.filmTarget('emerald'); if (t && this.hintRibbon.ringTarget({ ...t, key: 'hint-wind' }, this.camera)) { if (RIBBON_MOVE.on) this.ribbonSpinT = -ribbonContact(); return } } // (spin up a wind / the paper frog's wind to Oz: round the base, and the globe spun)
      if (r.egg === 'E31' && this.cfg.scene === 'emerald') { const st = this.emeralds.onScreen(this.camera).sort((a, b) => a.x - b.x); if (st.length >= 3) { this.hintRibbon.hop([0.2, 0.5, 0.8].map((q) => st[Math.round(q * (st.length - 1))])); return } }
      const t = r.egg ? this.ribbonTargets().find((x) => x.egg === r.egg) : r.film ? this.filmTarget(r.film) : undefined
      if (t && this.hintRibbon.ringTarget(t, this.camera) && RIBBON_MOVE.on) { if (t.flow === 'up' && t.key !== 'film-nightmare') this.ribbonHopT = -ribbonHopAt(); else if (t.flow === 'lr') this.ribbonSpinT = -ribbonContact() } // (and the globe answers it: a hop, or a turn)
    }
    return l
  })()
  private legendCheck = 0
  /** every film and every secret found: the hints are done with */
  /** every film and every secret found */
  allFound = false
  private albumOpenedForAll = false
  private albumHeld = false
  private legendRiddles: Riddle[] = []

  private cfg: GlobeConfig
  private pending: GlobeConfig | null = null
  private phase: Phase = 'idle'
  private storm = 0
  private hold = 0
  private cooldown = 0
  /** A hard shake swaps the scene. Off by default; turn on in ?debug or with ?swap. */
  swapOnShake = new URLSearchParams(location.search).has('swap')
  swapThreshold = 1.3
  /** how bright the quick flash round the glass's edge as a shake changes the scene (0 = none: the snow storm alone) */
  swapWhite = 1.3
  /** how long the change-of-scene flash takes to fade (s) */
  swapFlashOut = 0.45
  private swapFlash = 0
  /** how bright the rim glows as the shake builds, before the change (share of the flash) */
  swapBuild = 0.7
  private swapBuildK = 0
  private intro = 0
  private swayQ = new THREE.Quaternion()
  private spinQ = new THREE.Quaternion()
  /** the globe answering a ribbon (RIBBON_MOVE): time into its hop / its turn (s; < 0 waiting; NaN none) — seen only */
  private ribbonHopT = NaN
  private ribbonSpinT = NaN
  /** the globe jolted side to side by a ribbon sweeping across it (s; < 0 waiting; NaN none) — seen only */
  private ribbonShakeT = NaN
  /** a secret found: the globe's quick jolt (s since; NaN none) — seen only */
  private secretShakeT = NaN
  private spinTo = 0
  /** the scene the globe was last turned to face front for */
  private spinScene = ''
  private spinNow = 0
  /** how far the globe turns per pixel of sideways scroll, in radians */
  spinPerPixel = 0.0026
  /** how quickly it eases round to where the scroll left it (higher = snappier) */
  spinEase = 1.8
  private yAxis = new THREE.Vector3(0, 1, 0)
  private shadow!: THREE.Mesh
  private shadowAmt = uniform(1)
  private thud = 0
  /** all the sound (sound.ts) */
  readonly sound = new Sound()
  /** the opening title's score and sounds */
  readonly openingSound = new OpeningSound(this.sound)
  // Easter egg: spin the globe sideways long enough and a tornado rises in it, and carries the
  // globe to the Emerald City (and, the next time, back again). Oz is the only place in colour.
  /** how long the globe must keep turning fast (s), and how fast is fast (turns a second): the tornado comes from the
   *  globe's own turning, however it was turned — not from counting scroll events, which come at every rate */
  twistAfter = 2
  twistSpeed = 0.6
  /** how long it has been turning fast without a break (s), and how long it has been slow (a moment's grace, s) */
  private spinFastFor = 0
  /** spins let go just short of the tornado, this visit (the first is shown only; Santa speaks from the second) */
  private spinNearMisses = 0
  private spinSlowFor = 0
  private spinDir = 0
  /** how fast the globe turns now (turns a second), for the debug readout */
  get spinTurns() { return this.physics.spinRate / (Math.PI * 2) }
  get spinFastSecs() { return this.spinFastFor }
  /** the globe carried up before the scene changes: how high (on top of its lift), and from when (s into the tornado) */
  twistRise = 0.8
  /** spinning fast toward the tornado: the globe rises off the floor as the wind gathers, trembling (anticipation):
   *  how high at the tornado's edge (globe units), and how much it trembles */
  spinLift = 0.18
  /** a film's scene comes in: how much closer the picture starts (0.15 = 15%) and over how long it eases back (s) */
  filmInZoom = 0.15
  filmInOver = 2.5
  private filmInT = -1
  /** inside a film, once its title has gone: how to get out (a line at the foot of the picture) */
  readonly filmExit = new FilmExitHint()
  /** the tornado sets the globe down: how hard the picture shakes (px), and for how long (s) */
  landShake = 9
  beetleHop = 3.2 // (m/s: how hard the balls on the floor leap when the third knock is answered)
  /** the balls on the floor trembling while the snakes are out (0 = still): how hard, as the train's rumble */
  snakeRumble = 0.45
  faceFrontBelow = 1.2 // (rad/s: the tornado's spin below which the globe turns on round to face the front)
  landShakeFor = 0.9
  private landShakeT = -1
  private landShakeK = 0
  spinTremble = 0.012
  private gather = 0
  private preLift = 0
  private liftV = 0
  private liftCarry = 0
  twistRiseFrom = 2.4
  twistSettle = 2.6 // (s the tornado takes to die down after the scene change)
  private scrollHand = 0
  private scrollSign = 0
  private scrollLast = 0
  private scrollFalling = 0
  private lastWheel = 0
  private twistT = -1
  /** the tornado's camera: push in, shake, motion blur */
  readonly twistCam = new TwistCam()
  /** a ribbon of light round what can be touched in a scene, now and then (ui/hint-ribbon.ts) */
  readonly hintRibbon = new HintRibbon()
  /** a secret found: its name and icon at the foot, a ribbon round it and on down to the counter (ui/secret-found.ts) */
  readonly secretFound = (() => {
    const s = new SecretFound()
    s.onShow = () => { this.secretShakeT = 0; this.chroma.pulse(SECRET_FOUND.split, SECRET_FOUND.splitOver) }
    s.hop = (pts) => this.hintRibbon.hop(pts, true, true) // (as for the tune's notes: round the name, a leap down to the counter, and it stays there)
    s.chime = (level) => { if (level <= 0) return; this.sound.goldSparkle(CLOCK_LEGEND.sparkle); [1, 2, 0].forEach((n, i) => setTimeout(() => this.sound.chime(n, (i - 1) * 0.4, level, true), i * 130)) } // (three bells, rising)
    return s
  })()
  /** ribbons going with the globe's moves: round its base as it spins, up the glass as it rises, trailing a shake (ui/motion-ribbons.ts) */
  readonly motionRibbons = new MotionRibbons()
  private chroma = new Chroma()
  private ribbonAt = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  private ribbonSize = new THREE.Vector3()
  private ribbonBox = new THREE.Box3()
  /** each scene's things to touch, for the hint ribbon */
  /** the owl, out on its limb in this backdrop (not flown off): rung wherever it shows, until it has been found */
  private owlTarget: RibbonTarget = { key: 'owl', egg: 'E09', get: () => {
    const o = this.sky.owlSpot
    if (!o || this.owlSeen.at < 0 || this.sky.beasts.owlFlying || this.owlGoneIn === this.cfg.scene) return null
    const p = this.sky.toScreen(o.x, o.y) // (painted on the backdrop: where it shows as the backdrop is tilted)
    return { screen: { x: p.x, y: p.y, r: o.r } }
  } }
  /** where a film's riddle points the ribbon, if anywhere: Oz's ("some houses travel… a push") — the globe's base, left to right, the way it is spun */
  private filmTarget(film: string): RibbonTarget | undefined {
    // (the Nightmare, from the crooked clock: up round the clock face itself, from below to above — wind it on)
    if (film === 'nightmare' && this.cfg.scene === 'crooked') return { key: 'film-nightmare', flow: 'up', get: () => { const clk = this.current?.userData.clock as { faceAt?: (v: THREE.Vector3) => number } | undefined; if (!clk?.faceAt) return null; const r = clk.faceAt(this.ribbonAt[0]); return { at: this.ribbonAt[0], size: r * 1.3 } } }
    // (Méliès: the moon's ornament — pulled down or not yet: it is the moon the rocket is sent into)
    if (film === 'rocket') return { key: 'film-rocket', flow: 'down', get: () => {
      // (the moon already pulled down and out: the ribbon goes round the moon itself — hold it to launch — not its ornament)
      if (this.sky.moonOut.value >= 0.7) { const mo = this.sky.moonAt.value; return { screen: { x: (0.5 + mo.x / (innerWidth / innerHeight)) * innerWidth, y: (1 - mo.y) * innerHeight, r: mo.z * innerHeight * 1.15 } } }
      const m = this.sky.moonCordOnScreen(); if (!m) return null; return m.down ? { screen: { x: m.ballX, y: m.ballY, r: m.r * 1.1 } } : { screen: { x: m.tieX, y: Math.max(40, m.tieY * 0.5), r: 26 } } } }
    if (film === 'polar') return { key: 'film-polar', flow: 'up', get: () => { const g = this.globe.group; return { at: this.ribbonAt[0].copy(g.position), size: GLOBE.radius * g.scale.x * 0.75 } } } // (lift it, drop it: in from below, round the globe, away upward)
    if (film === 'emerald') return { key: 'film-oz', flow: 'lr', get: () => { const g = this.globe.group, s = g.scale.x; return { at: this.ribbonAt[0].set(g.position.x, g.position.y + (BASE_BOTTOM + BASE_HEIGHT * 0.5) * s, g.position.z), size: GLOBE.radius * s * 0.45 } } }
    return undefined
  }
  private ribbonTargets(): RibbonTarget[] {
    const own = this.sceneTargets()
    // (and in every scene, the hanging ornaments' own: the moon's cord and the secret bauble — unless the scene has its own for them)
    const orn: RibbonTarget[] = [
      { key: 'orn-moon', egg: 'E03', flow: 'down' as const, get: () => { if (this.sky.moonWanted) return null; const m = this.sky.moonCordOnScreen(); if (!m) return null; return m.down ? { screen: { x: m.ballX, y: m.ballY, r: m.r * 1.1 } } : { screen: { x: m.tieX, y: Math.max(40, m.tieY * 0.5), r: 26 } } } },
      { key: 'orn-balls', egg: 'E04', flow: 'down' as const, get: () => { const o = this.sky.ornamentInfo().find((x) => x.role === 'balls' && x.shown && x.y > 0 && x.y < innerHeight); return o ? { screen: { x: o.x, y: o.y, r: o.r * 1.2 } } : null } },
    ].filter((t) => !own.some((x) => x.egg === t.egg))
    return [...own, ...orn, this.owlTarget].filter((t) => !t.egg || !this.secretsFound.has(t.egg))
  } // (a secret found: its thing is never rung again)
  private sceneTargets(): RibbonTarget[] {
    if (this.cfg.scene === 'polar') return [
      // the walnut, in the nutcracker's mouth
      { key: 'walnut', egg: 'E16', get: () => { const p = this.nutcracker.mouthAt(this.ribbonAt[0]); return p ? { at: p, size: this.nutcracker.walnuts.worldRadius * 1.25 } : null } }, // (sized by the walnut itself)
      // the conductor's cap on the glass
      { key: 'cap', egg: 'E17', get: () => {
        const h = this.capHat
        if (!h || !h.visible || this.capK < 1 || this.capJumpT >= 0) return null
        return { at: this.ribbonBox.setFromObject(h).getCenter(this.ribbonAt[1]), size: 0.16 * h.scale.x } // (round its middle — its origin sits at the brim; its size by its own scale: its bounds take in more than the cap)
      } },
    ]
    if (this.cfg.scene === 'lighthouse') {
      const moonPulled = this.sky.moonOut.value > 0.5 || this.sky.moonWanted
      return [
        // the moon's cord: its thread while the ball has not come down into sight; the ball once it has
        { key: 'moon', egg: 'E03', get: () => { if (moonPulled) return null; const m = this.sky.moonCordOnScreen(); if (!m) return null; return m.down ? { screen: { x: m.ballX, y: m.ballY, r: m.r * 1.1 } } : { screen: { x: m.tieX, y: Math.max(40, m.tieY * 0.5), r: 26 } } } },
        // the moon is up: the globe, left to right (shaken, the lamp lights; moon and lamp together bring the pirates)
        { key: 'globe', egg: 'E08', flow: 'lr', get: () => moonPulled && !this.piratesHere ? { at: this.ribbonAt[1].copy(this.globe.group.position), size: GLOBE.radius * this.globe.group.scale.x * 0.75 } : null },
      ]
    }
    if (this.cfg.scene === 'rocket') {
      const moonOut = this.sky.moonOut.value > 0.5 || this.sky.moonWanted
      return [
        // the moon's cord, while the moon is not down yet (as in the lighthouse)
        { key: 'cord', egg: 'E03', get: () => { if (moonOut) return null; const m = this.sky.moonCordOnScreen(); if (!m) return null; return m.down ? { screen: { x: m.ballX, y: m.ballY, r: m.r * 1.1 } } : { screen: { x: m.tieX, y: Math.max(40, m.tieY * 0.5), r: 26 } } } },
        // the moon, once out: hold it to launch (gone for good once the film is found)
        { key: 'moon', get: () => {
          if (!moonOut || this.filmsFound.has('rocket') || this.launchT >= 0 || this.aiming || this.sky.moonOut.value < 0.7) return null
          const m = this.sky.moonAt.value
          return { screen: { x: (0.5 + m.x / (innerWidth / innerHeight)) * innerWidth, y: (1 - m.y) * innerHeight, r: m.z * innerHeight * 1.15 } }
        } },
        // the rocket in the moon's eye (Méliès' picture), the moon's ornament is a painter's palette: pulled, the print is coloured by hand (E35)
        { key: 'palette', egg: 'E35', get: () => { if (!this.meliesStruck || this.sky.paletteOrn.value < 0.9 || this.post.handColour.playing) return null; const m = this.sky.moonCordOnScreen(); return m && m.down ? { screen: { x: m.ballX, y: m.ballY, r: m.r * 1.2 } } : null } },
      ]
    }
    if (this.cfg.scene === 'musicbox') return [
      // the globe's base (turned steadily, the tune plays and she dances)
      { key: 'base', egg: 'E10', flow: 'lr', get: () => { const g = this.globe.group, s = g.scale.x; return { at: this.ribbonAt[0].set(g.position.x, g.position.y + (BASE_BOTTOM + BASE_HEIGHT * 0.5) * s, g.position.z), size: GLOBE.radius * s * 0.45 } } },
    ]
    if (this.cfg.scene === 'snowman') return [
      // his hat (shaken off hard enough, there is a rabbit under it)
      { key: 'hat', egg: 'E12', get: () => { const h = this.current?.userData.hat as THREE.Object3D | undefined; if (!h || !h.visible) return null; this.ribbonBox.setFromObject(h); return { at: this.ribbonBox.getCenter(this.ribbonAt[0]), size: this.ribbonBox.getSize(this.ribbonSize).length() * 0.28 } } },
    ]
    if (this.cfg.scene === 'modelhouse') return [
      // the globe (lifted and knocked down three times, something answers): in from below, round it, away up
      { key: 'globe', egg: 'E32', flow: 'up', get: () => { const g = this.globe.group, s = g.scale.x; return this.beetleDone ? null : { at: this.ribbonAt[0].copy(g.position), size: GLOBE.radius * s * 0.75 } } },
    ]
    if (this.cfg.scene === 'nightmare') return [
      // the spider on its ornament, hanging from the top of the picture
      { key: 'spider', egg: 'E24', get: () => { const s = this.hangSpider; return s.body.visible && !s.swarming ? { at: this.ribbonBox.setFromObject(s.body).getCenter(this.ribbonAt[0]), size: s.body.getWorldScale(this.ribbonSize).x * 0.06 + 0.05 } : null } },
      // the web in the dead tree's fork
      { key: 'web', egg: 'E23', get: () => this.deadTree.webAt(this.ribbonAt[1]) },
      // the lamplighter's lantern, while he has stopped with it up
      { key: 'lantern', egg: 'E26', get: () => { const p = this.lamplighter.lanternAt(this.ribbonAt[2]); return p ? { at: p, size: 0.12 * GLOBE.radius * this.globe.group.scale.x } : null } },
    ]
    if (this.cfg.scene === 'wonka') return [
      // the safe-door's dial
      { key: 'safe', egg: 'E20', get: () => this.safe.dialSpot(this.ribbonAt[0]) },
      // the globe's base (turned fast, it brings the Oompa tornado)
      { key: 'base', egg: 'E19', get: () => { const g = this.globe.group, s = g.scale.x; return this.twistT < 0 ? { at: this.ribbonAt[1].set(g.position.x, g.position.y + (BASE_BOTTOM + BASE_HEIGHT * 0.5) * s, g.position.z), size: GLOBE.radius * s * 0.45 } : null } },
    ]
    if (this.cfg.scene === 'neverending' && this.library) {
      const HG_MID = 0.5, HG_SIZE = 0.3 // (the hourglass: its middle, up from its foot, and how big round — × its size)
      return [
        // the paper frog, hopping in front (clicked, it croaks)
        { key: 'frog', egg: 'E33', get: () => { const fr = this.library!.frog; if (!fr.group.visible) return null; this.ribbonBox.setFromObject(fr.frog); return { at: this.ribbonBox.getCenter(this.ribbonAt[0]), size: this.ribbonBox.getSize(this.ribbonSize).length() * 0.3 } } }, // (its folded paper's own bounds: centred on it as it hops)
        // the globe's base (lifted high and brought down hard, the books fall)
        { key: 'globe', egg: 'E21', flow: 'up', get: () => { const g = this.globe.group, s = g.scale.x; return { at: this.ribbonAt[1].copy(g.position), size: GLOBE.radius * s * 0.75 } } }, // (in from below, round the globe, away up: lift it)
        // the hourglass on the floor (its sand run to the last grain)
        { key: 'hourglass', egg: 'E22', get: () => { const h = this.library!.hourglass.group; if (!h.visible) return null; const s = h.getWorldScale(this.ribbonSize).x; return { at: h.getWorldPosition(this.ribbonAt[2]).add(this.ribbonSize.set(0, s * HG_MID, 0)), size: s * HG_SIZE } } },
      ]
    }
    return []
  }
  private twistSwapped = false
  private twistDir = 1
  /** the way the globe itself turns in the tornado: the way it was being spun — and the tornado with it (`twistDir`),
   *  and the wind after it. One sign for all of them: +1 is the front of the globe, and of the tornado, going right
   *  (a positive spin; the tornado's snow with twistDir +1 — render/world.ts; the wind with windSign +1) */
  private twistGlobeDir = 1
  /** how fast the tornado turns the globe at its height (turns a second) */
  twistGlobeTurns = 0.9
  /** how fast it was being spun as the tornado broke (rad/s): carried on, easing into the tornado's own turn — no pause */
  private twistStartSpin = 0
  private twistNow = 0
  private twistHush = 0
  private twistWheel = 0
  /** the globe's own fall once the tornado lets it go: height and speed, tilt and its swing, spin left in it */
  private gFall = { on: false, h: 0, v: 0, tilt: 0, tv: 0, spin: 0 }
  twistGravity = 7 // (how hard the globe and balls come down)
  twistBounce = 0.3 // (how much of its speed the globe keeps when it hits the floor)
  private twistQuiet = false
  private twistPush = new THREE.Vector2()
  private twistTilt = new THREE.Quaternion()
  private twistAxis = new THREE.Vector3()
  private beforeOz: SceneId = 'woods'
  /** the next scene, built (and its shaders compiled) while the tornado whirls — so the swap costs nothing */
  private prepared: { id: SceneId; seed: number; group: THREE.Group } | null = null
  private preparedReady: Promise<unknown> = Promise.resolve()
  private hatReady: Promise<unknown> = Promise.resolve()
  private prepare(id: SceneId) {
    // (its music, if it has a piece of its own, starts loading now: ready the moment the scene shows)
    const piece = ({ emerald: this.sound.ozTrack, wonka: 'golden', neverending: 'fantasia', polar: 'polar', rocket: 'voyage', nightmare: 'nightmare' } as Record<string, MusicTrack>)[id]
    if (piece) this.sound.preloadMusic(piece)
    // (the films' scenes do not change with the seed: one made before a shake is as good after it — so a warmed one
    // is always taken, never built again at the trigger, which would stop everything for a moment)
    const seedless = KEPT.includes(id)
    if (this.prepared?.id === id && (seedless || this.prepared.seed === this.cfg.seed)) { this.prepared.seed = this.cfg.seed; return }
    if (this.prepared) disposeScene(this.prepared.group)
    // a scene warmed up ahead (built, compiled and drawn once, out of sight): taken as it is, so nothing stops now
    const warm = this.warmed.get(id)
    if (warm && (seedless || warm.seed === this.cfg.seed)) {
      this.warmed.delete(id)
      this.prepared = { id, seed: this.cfg.seed, group: warm.group }
      this.preparedReady = Promise.resolve()
      // (when the scene is left, it goes back on the shelf as it is: see applyAll)
      return
    }
    const group = buildScene(id, this.cfg.seed)
    this.prepared = { id, seed: this.cfg.seed, group }
    this.preparedReady = this.compileAll(group)
  }
  /** the witch's hat on top of the globe while in Oz: made (and compiled) with the scene; how far it has dropped on (0 … 1) */
  private ozHat: THREE.Group | null = null
  /** the conductor's cap on top of the globe in the Polar Express scene, and how far it has dropped on */
  private capHat: THREE.Group | null = null
  private topHat: THREE.Group | null = null
  private topK = 0
  /** Willy Wonka's top hat: how big, on the globe */
  wonkaHatSize = 1
  /** where Willy Wonka's top hat sits: how far round from the top of the glass toward the side (degrees, + right),
   *  how much more it tips over (degrees), how it is turned (degrees), and tipped back (degrees) */
  wonkaHatSide = 14
  wonkaHatTilt = 6
  wonkaHatTurn = 20
  wonkaHatBack = 4
  private capK = 0
  /** the conductor's cap: how big, on the globe */
  hatSize = 1.3
  /** the witch's hat: how big, on the globe */
  witchSize = 1.105
  /** where the witch's hat sits: round from the top of the glass toward the side (degrees, + right), tipped over more,
   *  turned, tipped back (degrees) */
  witchHatSide = -12
  witchHatTilt = 6
  witchHatTurn = 34
  witchHatBack = 4.6
  private hatK = 0
  private prepareOz() {
    if (!this.ozHat) {
      this.ozHat = witchHat()
      this.ozHat.visible = false
      this.globe.group.add(this.ozHat)
      this.capHat = conductorCap()
      this.capHat.visible = false
      this.globe.group.add(this.capHat)
      this.topHat = wonkaHat()
      this.topHat.visible = false
      this.globe.group.add(this.topHat)
      void this.renderer.compileAsync(this.topHat, this.camera, this.scene).catch(() => {})
      void this.renderer.compileAsync(this.capHat, this.camera, this.scene).catch(() => {})
      this.hatReady = this.renderer.compileAsync(this.ozHat, this.camera, this.scene).catch(() => {})
    }
  }
  /**
   * Warming up. A shader is built the first time something is drawn, and building it stops the
   * frame (for a moment on a good GPU, much longer on a slow one). So a few seconds after the page
   * opens — still part of loading — Oz (the Tin Man, the hat) and the blizzard that carries the
   * globe there are each drawn for a couple of frames, too small or too faint to see. When the
   * tornado comes, everything it needs is ready, and nothing stops.
   */
  // (in steps, so no single frame carries it all: build the scene when the browser is idle, let the shaders
  // compile off the frame, and only then draw it tiny for the last pipeline bits)
  /** loading progress (0 … 1, and what is loading), for the preloader */
  onProgress?: (k: number, what: string) => void
  /** while the preloader is up: the scenes are warmed at once, one after another, without waiting for the browser to be idle */
  private preloading = false
  /** warm every secret scene now (the preloader holds the screen meanwhile); resolves when all are ready */
  /** warm the secret scenes while the preloader holds the screen — but never hold it more than `maxWait` seconds: on a
   *  first visit (or a private window) no shader is cached yet and warming every scene can take long; what is not
   *  warmed by then goes on warming in the background, while the experience is already open */
  warmAll(maxWait = 5) {
    this.preloading = true
    const until = performance.now() + maxWait * 1000
    this.warm.waitUntil = 0
    const total = this.warm.queue.length + (this.warm.cur ? 1 : 0) + this.warmed.size
    const names: Record<string, string> = { emerald: 'Oz', polar: 'The Polar Express', wonka: 'Willy Wonka' }
    return new Promise<void>((resolve) => {
      const check = () => {
        const left = this.warm.queue.length + (this.warm.cur ? 1 : 0)
        const now = this.warm.cur?.id ?? this.warm.queue[0]
        this.onProgress?.(0.6 + 0.28 * (1 - left / Math.max(1, total)), now ? names[now] ?? '' : '') // (to 0.88: the rest of the bar is warmFirsts')
        if (!left || performance.now() > until) { this.preloading = false; resolve() } else setTimeout(check, 100)
      }
      check()
    })
  }
  // The secret scenes (Oz, the Polar Express, Willy Wonka) are warmed one after another: each built when the
  // browser is idle, its shaders compiled off the frame, then drawn tiny for a few frames, and kept — ready — until
  // its trigger takes it. Oz's hat and the blizzard's white-out are warmed with the first.
  private warm = { queue: ['cabin', 'emerald', 'polar', 'wonka', 'neverending', 'homealone', 'snowman', 'musicbox', 'lighthouse', 'clocktower', 'igloo', 'nightmare', 'crooked', 'scrooge', 'rocket'] as SceneId[], cur: null as null | { id: SceneId; seed: number; group: THREE.Group; ready: boolean; frames: number; hidden: THREE.Object3D[] }, holder: new THREE.Group(), hats: false, waitUntil: 3.5 }
  private warmed = new Map<SceneId, { seed: number; group: THREE.Group }>()
  private extrasWarm = false
  private ribbonPrime = 0
  private ribbonScene = ''
  /** is what is in the globe the scene itself (not the studio's mark or a film's title card)? */
  private currentIsScene = false
  private warmUp(dt: number) {
    const w = this.warm
    void dt
    // (the effects that live outside any scene — the time jump's electricity, the ribbon, the 88 readout — compiled
    // once, early, while nothing is happening, so none stops the picture the first time it is seen)
    if (!this.extrasWarm && this.elapsed > w.waitUntil && this.phase === 'idle' && this.electricAdded && this.ribbonAdded && this.speedAdded) {
      this.extrasWarm = true
      const objs = [this.electric.object, this.ribbon.object, this.speed.object]
      const was = objs.map((o) => o.visible)
      objs.forEach((o) => { o.visible = true; o.traverse((c) => (c.visible = true)) })
      // (each compiled on its own, in the scene: compiling the whole scene this way tripped over the glass's copy of the picture)
      void Promise.all(objs.map((o) => this.renderer.compileAsync(o, this.camera, this.scene).catch(() => {}))).finally(() => objs.forEach((o, i) => (o.visible = was[i])))
      this.ribbonPrime = 4 // (…and the ribbon drawn for a few frames, wound to nothing: a two-sided see-through thing is only
      // fully made ready by really drawing it)
    }
    // (and again each time the music box comes, as it is where the ribbon is seen: drawn there for a few frames, wound
    // to nothing — made ready in another scene, its first real showing here still stopped the picture)
    if (this.cfg.scene !== this.ribbonScene) { this.ribbonScene = this.cfg.scene; if (this.cfg.scene === 'musicbox') this.ribbonPrime = 4 }
    if (this.ribbonPrime > 0 && !this.ribbon.busy) { this.ribbon.object.visible = --this.ribbonPrime > 0 }
    if (!w.cur) {
      if (!w.queue.length || (!this.preloading && (this.elapsed < w.waitUntil || this.phase !== 'idle')) || this.twistT >= 0 || this.polarBusy || this.wonkaT >= 0) return
      const id = w.queue.shift()!
      if (this.warmed.has(id) || this.cfg.scene === id) { w.waitUntil = this.elapsed + 1; return }
      const cur = { id, seed: this.cfg.seed, group: new THREE.Group(), ready: false, frames: -1, hidden: [] as THREE.Object3D[] }
      w.cur = cur
      const go = () => {
        if (!w.hats) this.prepareOz()
        setTimeout(() => {
          cur.group = buildScene(id, cur.seed)
          // (what a scene hides at first — a ticket that comes later, say — is shown for the warming too, or its
          // shader would only be built when it first appears)
          cur.group.traverse((o) => { if (!o.visible) { o.visible = true; cur.hidden.push(o) } })
          Promise.all([this.compileAll(cur.group), this.hatReady]).then(() => { cur.ready = true })
        }, 0)
      }
      const idle = (window as any).requestIdleCallback as ((f: () => void, o?: object) => void) | undefined
      idle && !this.preloading ? idle(go, { timeout: 1500 }) : setTimeout(go, 0)
      return
    }
    const cur = w.cur
    if (!cur.ready) return
    if (cur.frames < 0) {
      w.holder.scale.setScalar(1e-4)
      w.holder.add(cur.group)
      this.globe.contents.add(w.holder)
      if (!w.hats) { for (const h of [this.ozHat, this.capHat, this.topHat]) if (h) { h.visible = true; h.scale.setScalar(1e-4) } }
      cur.frames = 0
    }
    cur.frames++
    this.baubles.peek(true) // (the balls, gobstoppers and their shadows too, in the frame as it is drawn now)
    if (!w.hats) { this.globe.setStorm(0.002); this.snow.storm.value = 0.002 } // (the blizzard's white-out too: at a strength no one can see)
    if (cur.frames >= 3) {
      this.globe.contents.remove(w.holder)
      w.holder.remove(cur.group)
      for (const o of cur.hidden) o.visible = false
      this.baubles.peek(false)
      if (!w.hats) {
        for (const h of [this.ozHat, this.capHat, this.topHat]) if (h) { h.visible = false; h.scale.setScalar(1) }
        this.globe.setStorm(0)
        this.snow.storm.value = 0
        w.hats = true
      }
      // (kept for its trigger; if the seed has changed since, it is no use)
      if (cur.seed === this.cfg.seed || KEPT.includes(cur.id)) this.warmed.set(cur.id, { seed: cur.seed, group: cur.group })
      else disposeScene(cur.group)
      w.cur = null
      w.waitUntil = this.elapsed + 2 // (the next one a little later: no two in a row)
    }
  }
  /** where the tornado goes: Oz, or back from it */
  private get twistTarget(): SceneId { return this.cfg.scene !== 'emerald' || this.logoMode ? 'emerald' : this.beforeOz } // (from the bell: always to Oz)
  private startTwist(dir: number, globeDir = dir) {
    this.flashFree = true; this.noFlashFor = 0; this.twistT = 0
    if (this.cfg.scene === 'wonka') this.foundSecret('E19') // (a secret: the Oompa-Loompas taken by the wind)
    this.twistSwapped = false
    this.twistDir = dir
    this.twistGlobeDir = globeDir
    this.twistStartSpin = Math.abs(this.physics.spinRate)
    // Santa, as the Oompa-Loompas are swept up in Wonka's world (hints/wonka-tornado), a moment after it starts
    if (this.cfg.scene === 'wonka' && HINT_VOICES['wonka-tornado']) setTimeout(() => { if (this.twistT >= 0) { this.hint.hide(); void this.sound.hintSay(HINT_VOICES['wonka-tornado']) } }, this.wonkaTornadoSayAfter * 1000)
    this.prepare(this.twistTarget)
    this.prepareOz()
  }
  /** debug: raise the tornado now */
  tornadoNow() { if (this.tutorial.active) return; if (!this.changing) this.startTwist(1) }
  private twistStep(dt: number) {
    if (this.twistT >= 0) this.sound.whirl(0) // (the tornado has its own roar: the gathering whirl gives way to it)
    // (in the music box turning the globe winds the box, in the town square it is the race to 88: no tornado, no Oz hint, no whirl)
    const noTwist = this.cfg.scene === 'musicbox' || this.cfg.scene === 'clocktower' || this.cfg.scene === 'crooked' // (spinning turns the crooked clock's hands, not a tornado)
    if (this.twistT < 0 && noTwist) { this.spinFastFor = 0; this.spinSlowFor = 0; this.sound.whirl(0) } // (and nothing more of the tornado below: but the rest of this — the hats, the films' backdrops — still runs)
    if (this.twistT < 0 && !noTwist) {
      // only the globe turning fast — `twistSpeed` turns a second or more — for `twistAfter` seconds on end raises it
      // (a fifth of a second slower in between is forgiven; any longer and it starts over)
      const rate = this.physics.spinRate / (Math.PI * 2) // (turns a second, either way)
      if (Math.abs(rate) >= this.twistSpeed) { this.spinFastFor += dt; this.spinSlowFor = 0; this.spinDir = Math.sign(rate) }
      else if ((this.spinSlowFor += dt) > 0.2) {
        // spun fast a good while, but let go before the tornado came: a hint, until Oz has been found
        if (this.spinFastFor > this.spinHintAfter && this.cfg.scene !== 'emerald' && !this.tutorial.active) {
          // (so close: a gust of the tornado, dying away — the first time on its own; Santa's hint only from the second
          //  near miss on, while Oz is still to be found)
          this.twistDir = this.spinDir || 1 // (its gust whirls the way it was spun too)
          this.nearMiss.spinShort(this.spinFastFor / Math.max(0.1, this.twistAfter))
          if (!this.ozFound && (this.spinNearMisses++ > 0 || !NEAR_MISS.on) && this.spinHintIn !== this.cfg.scene) { this.spinHintIn = this.cfg.scene; this.hint.show(this.spinHintText, true, 'spin') } // (the yellow brick road: once a visit to a scene)
        }
        this.spinFastFor = 0
      }
      // after a second of it, the wind is heard starting to whirl, building until the tornado breaks
      // the wind whirls whenever the globe is turned: louder and higher the faster it goes, and (outside Oz) building
      // further the longer it is kept spinning fast, toward the tornado
      const bySpeed = Math.min(1, Math.abs(rate) / Math.max(0.05, this.twistSpeed * 1.6))
      const gathering = this.cfg.scene !== 'emerald' || this.logoMode ? Math.max(0, (this.spinFastFor - this.whirlFrom) / Math.max(0.1, this.twistAfter - this.whirlFrom)) : 0
      this.whirlK += (Math.max(bySpeed * this.whirlBySpeed, gathering) - this.whirlK) * (1 - Math.exp(-dt * 6))
      this.gather = this.tutorial.active ? 0 : Math.min(1, gathering) // (the globe starts to rise with it: see the anticipation below)
      this.sound.whirl(this.whirlK)
      if (this.spinFastFor >= this.twistAfter && !this.tutorial.active && this.phase === 'idle' && (this.cfg.scene !== 'emerald' || this.logoMode) && !this.changing) { // (from the bell too: the tornado takes it to Oz)
        this.ozFound = true
        this.liftCarry = this.preLift; this.preLift = 0; this.liftV = 0 // (the tornado takes the globe up from where the spin had raised it)
        this.startTwist(this.spinDir || 1, this.spinDir || 1) // (the tornado, the globe and the wind after: all the way it was spun)
        this.spinFastFor = 0
      }
    }
    let tw = 0
    if (this.twistT >= 0) {
      // the snow outside rises into a tornado round the globe for two seconds; then everything goes
      // white — and out of the white: the Tin Man in the globe, the Emerald City far behind, and the
      // witch's hat dropping onto the glass (or, from Oz, back to where it all began)
      const t = (this.twistT += dt)
      // The wind that is blowing bends into a turn and keeps on bending — slow at first, then faster
      // and faster, never a pause: the snow is carried round from wherever it is, the dashes drawn
      // out longer as it speeds, the picture shaking harder and going pale; at its height, white.
      // (it gathers for two seconds, then blows at its height for two more before the white)
      // It keeps blowing through the white into the new scene for half a second; then it lets go —
      // nothing stops: the balls fly on with the speed they had, the snow keeps wheeling round as it
      // dies, the globe still turning — and everything comes down, fast.
      const END = 4.6, falling = t >= END // (it lets go while the picture is still white: things are already coming down as it clears)
      tw = Math.pow(Math.min(1, t / 2), 1.7) * (falling ? 1 - ease((t - END) / this.twistSettle) : 1)
      this.world.twistHold = 0
      // (once it lets go the storm comes down — fast at first, easing into the ordinary fall — and its extra snow thins slowly)
      this.world.twistDrop = falling ? 3.5 * (1 - ease((t - END) / this.twistSettle)) : 0
      this.world.twistUp.value = falling ? -1 : 1
      this.world.twistLinger = falling ? 1 - ease((t - END) / (this.twistSettle * 1.6)) : 0
      this.world.twistMix.value = falling ? 1 - ease((t - END) / this.twistSettle) : 1
      // The let-go, as an animator would time it: as the white clears, the globe and the balls are still up
      // there, drifting a touch higher as the wind under them dies (the hang); then gravity takes them —
      // the globe drops, hits the floor, bounces once, rocks on its base and settles; the balls rain down.
      const DROP = END + 0.6, dropping = t >= DROP
      this.baubles.hang = false
      this.baubles.heavy = dropping ? this.twistGravity / 2.5 : 1
      this.twistHush = 0
      const gf = this.gFall
      if (!dropping) {
        const k0 = Math.pow(Math.min(1, t / 2), 1.7), k = k0 * k0 * (3 - 2 * k0)
        const hang = falling ? ease((t - END) / 0.6) : 0
        // (and before the scene changes it is carried up — faster and faster, into the white; reset under it: the new scene lands as ever)
        const up = t < 4.25 ? Math.pow(ease((t - this.twistRiseFrom) / Math.max(0.1, 4.25 - this.twistRiseFrom)), 2) * this.twistRise : 0
        gf.on = true; gf.h = 0.35 * k + 0.06 * hang + up + this.liftCarry * (1 - k); gf.v = 0; gf.tilt = 0.22 * k; gf.tv = 0; gf.spin = Math.max(Math.PI * 2 * this.twistGlobeTurns * k, this.twistStartSpin * Math.exp(-t * 0.6)) * (1 - 0.4 * hang)
      } else {
        gf.v -= this.twistGravity * dt
        gf.h += gf.v * dt
        if (gf.h <= 0 && gf.v < 0) {
          const hit = -gf.v
          gf.h = 0
          gf.v = hit > 0.35 ? hit * this.twistBounce : 0
          if (hit > 0.35) {
            this.thud = Math.max(this.thud, Math.min(1, hit * 0.45))
            if (this.landShakeT < 0 || this.landShakeK < hit) { this.landShakeT = 0; this.landShakeK = Math.min(1.5, hit / 2.5) } // (the tornado set it down: the picture shakes)
            this.sound.knock(Math.min(1, hit * 0.4))
            gf.tv += hit * 0.9 // (the knock sets it rocking)
          }
        }
        // the tilt swings back through upright and rocks out on a damped spring; the spin bleeds away
        gf.tv += (-70 * gf.tilt - 3.2 * gf.tv) * dt
        gf.tilt += gf.tv * dt
        gf.spin *= Math.exp(-dt * 1.4)
      }
      this.twistQuiet = dropping // (the balls are let go: no more pull, only what they carry and the fall)
      this.post.blind.value = Math.max(0.3 * ease((t - 3.3) / 0.7), ease((t - 4) / 0.2)) * (1 - ease((t - 4.45) / 0.6))
      const quake = Math.pow(Math.min(1, Math.max(0, (t - 1) / 2.5)), 2) * (1 - ease((t - 4.2) / 0.3)) * 7
      this.canvas.style.transform = quake > 0.05 ? `translate(${(Math.random() - 0.5) * quake}px, ${(Math.random() - 0.5) * quake}px)` : ''
      if (!this.twistSwapped && t > 4.25) {
        this.twistSwapped = true
        const to = this.twistTarget
        if (to === 'emerald' && this.cfg.scene !== 'emerald') this.beforeOz = this.cfg.scene
        // (the bell gives way to it: a new scene clears it; Oz again from a bell over Oz, built anew)
        const next = { ...this.cfg, scene: to, seed: this.logoMode && to === this.cfg.scene ? this.cfg.seed + 1 : this.cfg.seed }
        this.applyAll(next)
        this.cfg = next
        this.onChange(this.config)
        this.sky.ozCity.value = to === 'emerald' ? 1 : 0
        this.world.windSign.value = this.twistDir < 0 ? -1 : 1 // (from here on the snow blows the way the tornado turned)
      }
      if (t > Math.max(7, END + this.twistSettle * 1.6 + 0.2)) { this.world.twistMix.value = 1; this.world.twistUp.value = 1; this.world.twistLinger = 0; this.world.resetTwist(); this.twistT = -1; this.post.blind.value = 0; this.world.twistHold = this.world.twistDrop = 0; this.world.still.value = 0; this.baubles.heavy = 1; this.twistQuiet = false; this.gFall.on = false }
    }
    if (this.anaglyphOffAt > 0 && performance.now() / 1000 >= this.anaglyphOffAt) { this.anaglyphOffAt = -1; if (this.anaglyph) this.toggleAnaglyph() } // (the shaken-in 3-D, back to normal)
    this.album.update(dt)
    this.nearMiss.update(dt)
    if (this.nearMiss.tip !== this.tipWas) { this.tipWas = this.nearMiss.tip; document.body.style.setProperty('--frame-tip', `${this.tipWas.toFixed(3)}deg`) } // (the frame almost tipping over)
    { // the note ornaments: lit as their notes are played right (quickly on, out at once if broken), all out a moment
      //  after the tune is played through
      const T = this.noteLitT, N = this.noteLitNow, k = 1 - Math.exp(-dt * 8)
      if (T.z >= 1 && N.z > 0.95) T.set(0, 0, 0) // (played through: the three glow together a moment, then go out)
      N.x += (T.x - N.x) * k; N.y += (T.y - N.y) * k; N.z += (T.z - N.z) * k
      if (this.sky) this.sky.noteLit.value.copy(N).multiplyScalar(NEAR_MISS.on ? NEAR_MISS.chimeGlow : 0)
    }
    const twg = this.twistT >= 0 ? tw : Math.max(tw, this.nearMiss.gust) // (and a near-tornado's gust, when a spin was let go just short)
    this.world.twister.value = twg
    this.baubles.twister = this.twistQuiet ? 0 : twg
    this.gifts.twister = this.emeralds.twister = this.feathers.twister = this.baubles.twister
    this.nutcracker.twister = this.baubles.twister; this.nutcracker.twistDir = this.twistDir // (its pieces too, once it has burst)
    this.feathers.twistDir = this.twistDir
    this.gifts.heavy = this.emeralds.heavy = this.baubles.heavy
    // the hanging ornaments in the backdrop shake on their ropes as it blows
    if (twg > 0.01) this.sky.jolt(this.twistPush.set(Math.sin(this.elapsed * 13) * 9 * twg, Math.sin(this.elapsed * 17 + 1) * 7 * twg), dt)
    this.baubles.twistDir = this.twistDir
    this.gifts.twistDir = this.emeralds.twistDir = this.twistDir
    this.world.twistDir.value = this.twistDir
    this.snow.twistDir.value = -this.twistDir // (the snow in the globe, whirled by a near miss: its sign runs the other way — render/snow.ts)
    this.snow.twister.value = this.twistT >= 0 ? 0 : this.nearMiss.gust * NEAR_MISS.inside // (the tornado leaves the snow inside as it is; a near miss whirls it a moment)
    this.twistNow = tw
    // in Wonka's scene the Oompa-Loompas are whirled round the globe by it too
    OOMPA_TWIST.k += ((this.cfg.scene === 'wonka' ? Math.min(1, tw * 1.5) : 0) - OOMPA_TWIST.k) * Math.min(1, dt * 4)
    OOMPA_TWIST.dir = this.twistDir < 0 ? -1 : 1
    // the witch's hat: once Oz appears out of the snow it drops onto the top of the globe, bounces
    // and settles, tipped a little; leaving Oz, it is whisked up and away
    if (this.ozHat) {
      const want = this.cfg.scene === 'emerald' && !this.logoMode && !this.titleMode && (this.twistT < 0 || this.twistT > 6.4) // (once the globe has landed and stopped bouncing)
      this.hatK = Math.min(1, Math.max(0, this.hatK + (want ? dt / 1.1 : -dt / 0.5)))
      const h = this.ozHat, k = this.hatK
      h.visible = k > 0 && !this.witchMelt.active // (melting on the floor: its copy is the one there)
      // falling, then two small bounces (an ease-out bounce)
      const b = (x: number) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375 }
      const land = want ? b(k) : k
      // (sat a little round toward one side of the glass, on its curve, and leaning with it)
      const d = Math.PI / 180, side = this.witchHatSide * d, R = GLOBE.radius - 0.03
      h.position.set(Math.sin(side) * R, Math.cos(side) * R + (1 - land) * 1.8, -0.02)
      const squash = want ? 1 - 0.12 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (k - 0.36) / 0.2)) * Math.PI)) : 1
      h.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6).multiplyScalar(this.witchSize)
      h.rotation.set(-this.witchHatBack * d, this.witchHatTurn * d, -side - this.witchHatTilt * d + (1 - land) * 0.6)
    }
    // the conductor's cap: dropped on the same way once the Polar Express has arrived (after the white)
    if (this.capHat) {
      const want = this.cfg.scene === 'polar' && !this.logoMode && !this.titleMode && (this.polarT < 0 || this.polarT > this.polarEnd)
      this.capK = Math.min(1, Math.max(0, this.capK + (want ? dt / 1.1 : -dt / 0.5)))
      const h = this.capHat, k = this.capK
      h.visible = k > 0
      const b = (x: number) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375 }
      const land = want ? b(k) : k
      // (sat on the glass, never sunk into it: its foot's rim rests on the curve, lifted by how far its tilt dips one side —
      // sunk in, its dark inside showed through the top of the glass)
      const footR = 0.27 * this.hatSize, rest = Math.sqrt(GLOBE.radius ** 2 - footR ** 2) + footR * Math.sin(0.15)
      h.position.set(0, rest + (1 - land) * 1.8, 0)
      const squash = want ? 1 - 0.12 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (k - 0.36) / 0.2)) * Math.PI)) : 1
      h.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6).multiplyScalar(this.hatSize)
      h.rotation.set(-0.12, 0.28, -0.08 + (1 - land) * 0.5) // (worn a touch back and to one side)
      // clicked: it crouches, jumps off the glass, turns a full somersault in the air, lands with a squash — and the
      // conductor's whistle blows
      if (this.capJumpT >= 0) {
        const J = this.capJump, t = (this.capJumpT += dt)
        const crouch = Math.min(1, t / J.crouch), air = Math.max(0, Math.min(1, (t - J.crouch) / J.air)), after = t - J.crouch - J.air
        if (t < J.crouch) { const c = Math.sin(crouch * Math.PI * 0.5) * 0.18; h.scale.x *= 1 + c * 0.5; h.scale.z *= 1 + c * 0.5; h.scale.y *= 1 - c }
        else if (after < 0) {
          h.position.y += 4 * J.height * this.capSpin.h * air * (1 - air)
          const e = air < 0.5 ? 2 * air * air : 1 - Math.pow(-2 * air + 2, 2) / 2
          const S = this.capSpin, T = Math.PI * 2 * J.turns // (each jump its own: flips, spins and rolls, easing in and out)
          h.rotation.x += e * T * S.x; h.rotation.y += e * T * S.y; h.rotation.z += e * T * S.z
          const st = Math.min(1, air * 4) * Math.min(1, (1 - air) * 4) * 0.12 // (stretched long as it flies)
          h.scale.y *= 1 + st; h.scale.x *= 1 - st * 0.4; h.scale.z *= 1 - st * 0.4
        } else {
          if (!this.capWhistled) { this.capWhistled = true; this.sound.conductorWhistle(1); this.sound.knock(0.25); this.foundSecret('E17') } // (a secret: the conductor's whistle)
          const s = Math.exp(-after * 9) * Math.sin(after * 30) * 0.16 // (lands: a squash that wobbles out)
          h.scale.y *= 1 - s; h.scale.x *= 1 + s * 0.5; h.scale.z *= 1 + s * 0.5
          if (after > 0.6) this.capJumpT = -1
        }
      }
    }
    // Willy Wonka's top hat: dropped on the same way once his scene is there (after the white)
    if (this.topHat) {
      const want = this.cfg.scene === 'wonka' && !this.logoMode && !this.titleMode && this.wonkaT < 0
      this.topK = Math.min(1, Math.max(0, this.topK + (want ? dt / 1.1 : -dt / 0.5)))
      const h = this.topHat, k = this.topK
      h.visible = k > 0
      const b = (x: number) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375 }
      const land = want ? b(k) : k
      // (sat a little round toward one side of the glass, on its curve, and leaning with it)
      const d = Math.PI / 180, side = this.wonkaHatSide * d, R = GLOBE.radius - 0.05
      h.position.set(Math.sin(side) * R, Math.cos(side) * R + (1 - land) * 1.8, 0)
      const squash = want ? 1 - 0.12 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (k - 0.36) / 0.2)) * Math.PI)) : 1
      h.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6).multiplyScalar(this.wonkaHatSize)
      h.rotation.set(-this.wonkaHatBack * d, this.wonkaHatTurn * d, -side - this.wonkaHatTilt * d + (1 - land) * 0.5) // (worn at a jaunty tilt)
    }
    if (this.twistT < 0) this.sky.ozCity.value = this.cfg.scene === 'emerald' ? 1 : 0
    // Wonka's land: lollipops for trees, and his factory far off (it changes under the white, at once)
    {
      // the films drawn from sprite sheets (Willy Wonka, Oz, the Polar Express): a new backdrop each time one appears, or the set changes
      const set = this.cfg.scene === 'wonka' ? 'wonka' : this.cfg.scene === 'emerald' ? 'oz' : this.cfg.scene === 'polar' ? 'polar' : this.cfg.scene === 'rocket' && this.sky.struckFor >= 0.3 ? 'melies' : this.cfg.scene === 'neverending' ? 'neverending' : this.cfg.scene === 'clocktower' && this.jumped ? 'western' : this.cfg.scene === 'nightmare' ? 'nightmare' : null
      const want = set && !this.logoMode ? 1 : 0
      if (set && want && (!this.sky.wonkaLand.value || this.sky.spriteSet !== set)) this.sky.spriteShuffle(set)
      this.sky.wonkaLand.value = want
    }
  }
  readonly baubles!: Baubles
  /** the smoke that comes when the globe is left alone */
  readonly spectre!: Spectre
  /** seconds without any input before it comes (it then stays until something is pressed) */
  /** (debug) keep the moon out whatever the window is doing */
  moonAlways = LITE // (a phone: the moon is down from the start — there is no ornament there to pull it)
  /** taking aim at the moon: the pointer is held on it; how far the hold has gone (0 … 1); and how long a full hold is (seconds) */
  private aiming = false
  private aim = 0
  private blink = 0
  aimTime = 2.6
  private rocketAt = new THREE.Vector3()
  private trembling = false
  private burn = 0
  /** the launch: seconds since it left its ramp (−1 = it has not), and whether the rocket has gone through the glass */
  private launchT = -1
  /** the blizzard outside while the moon is held and the rocket shakes: it eases to these, and back if the hold is let go */
  readonly moonStorm = { wind: 2.5, gust: 0, fall: 1.35, swirl: 1.33, streak: 1.09, veils: 0.49 }
  private calm: Record<string, number> | null = null
  stormCurve = 4
  /** the hold on the moon: how strongly the mist behind it lights (and the moon darkens), and how much the whole picture's light surges with it */
  holdGlow = 0.5
  holdSurge = 0.6
  private lit = 0
  private gone = false
  private pierced = false
  private rumble = 0
  private glint!: THREE.Mesh
  private glintGlow = uniform(0)
  private glintT = -1
  private joltV = new THREE.Vector2()
  /** the about sign: black smoke in the globe with the words written in it */
  private infoOpen = false
  private infoK = 0
  /** the lesson's smoke in the glass (0 … TUTORIAL_PLACE.smoke), and whether its card is placed in the globe */
  private lessonSmokeK = 0
  private secretSmokeK = 0
  private lessonInGlobe = false
  /** the lesson's smoke thinning away (0 … 1; −1 not), and the smoke's own coverage to give back after */
  private lessonClear = -1
  private lessonAmount = 0.75
  /** how dark the room round the globe goes while the about sign is open (0 = not at all … 1 = as dark as when the eyes are caught) */
  infoDark = 1
  /** open or close the about sign; returns whether it is open */
  toggleInfo(open = !this.infoOpen) {
    if (open === this.infoOpen) return open
    if (open && this.tutorial.active) return this.infoOpen // (the lesson: nothing but it)
    this.infoOpen = open
    // (written in breath on the glass, as the lesson's words are; dried away again when it closes)
    if (open) this.glassLesson.show(ABOUT_SIGN.lines.join('|'), ABOUT_SIGN.size, aboutIcons()); else this.glassLesson.out(true) // (its words fade back into the breath, then it dries)
    return open
  }
  get infoShown() { return this.infoOpen }
  /** the evening going on: over `minutes` the light round the globe slowly dims by `dim` and its pool wanders a little
   *  (`wander`, in globe radii, on a slow drift); `on` off = the light stays as it is */
  readonly evening = { on: true, minutes: 8, dim: 0.35, wander: 0.35 }
  /** the conductor's cap, clicked: `crouch`/`air` = seconds of the crouch and of the jump, `height` = how high (globe
   *  radii), `turns` = somersaults */
  readonly capJump = { crouch: 0.16, air: 1.1, height: 1.05, turns: 1 }
  /** this jump's own turns (over, round, sideways: whole turns, so it always lands as it was worn) and height */
  private capSpin = { x: 1, y: 0, z: 0, h: 1 }
  private capLastSpin = ''
  /** a jump unlike the last: which ways it turns over (forward or back), spins round and rolls, and how high */
  private pickCapSpin() {
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
    const ways = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, -1], [0, 1, 1], [1, -1, 0], [0, 2, 0], [0, -2, 0]]
    let w = pick(ways)
    for (let i = 0; i < 6 && w.join() === this.capLastSpin; i++) w = pick(ways)
    this.capLastSpin = w.join()
    return { x: w[0], y: w[1], z: w[2], h: 0.8 + Math.random() * 0.45 }
  }
  private capJumpT = -1
  private capWhistled = false
  private capRay = new THREE.Raycaster()
  private capNdc = new THREE.Vector2()
  /** the pointer on the conductor's cap (while it sits on the glass)? */
  private onCap(x: number, y: number) {
    const h = this.capHat
    if (!h || !h.visible || this.capK < 1 || this.capJumpT >= 0) return false
    this.capRay.setFromCamera(this.capNdc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera)
    return this.capRay.intersectObject(h, true).length > 0
  }
  /** a line of text at the foot of the picture */
  readonly hint = (() => {
    const h = new Hint()
    // each hint speaks its own recorded line, if there is one (assets/audio/hints/<key>.m4a, .mp3 or .wav)
    const once = new Set(['notes']), said = new Set<string>() // (these are spoken the first time only; the caption still shows)
    h.speak = (t, key) => { if (key && once.has(key)) { if (said.has(key)) return; said.add(key) } const url = key ? HINT_VOICES[key] : undefined; if (url) void this.sound.hintSay(url); void t }
    // a recorded line is let finish even when its caption is taken away (the second bell ring hides the caption at
    // once, which used to cut the voice off before it was heard); a new hint still cuts it off
    h.stopSpeaking = () => {}
    return h
  })()
  /** said when a hidden ornament's rope is pulled and will not come down */
  loopHintText = 'Some things only fall when the whole world trembles…'
  /** said when the globe is knocked on the floor and rings, until the Polar Express has been found */
  knockHintText = 'Three rings of a bell, they say, and the night train comes…'
  /** said when the moon's cord is let go before it has been pulled far enough, until the moon has come down */
  moonHintText = 'The light comes down only for those who pull with all their heart…'
  /** said when the first chime of the three is rung, until Willy Wonka's world has been found */
  notesHintText = 'Low, then higher, then higher still… somewhere a world of “pure imagination” is listening.'
  /** said when the globe has been spun fast for a while but let go before the tornado, until Oz has been found */
  spinHintText = 'The yellow brick road begins where the storm ends…'
  /** how long it must have been spun fast (s) before letting go brings that hint */
  spinHintAfter = 0.8
  /** after how long spinning fast (s) the wind is heard starting to whirl (0 = at once) */
  whirlFrom = 0
  /** how loud the whirl is from the speed of the turn alone (0 … 1, at full speed) */
  whirlBySpeed = 0.7
  private whirlK = 0
  private ozFound = false
  /** said in the House, once a visit after `houseHintAfter` s there, until Home Alone has been found */
  houseHintText = 'Some houses only come alive when nobody is looking…'
  houseHintAfter = 2
  /** Santa, when the owl is in the picture: his line, this long after it is first seen (once a backdrop) */
  owlSayAfter = 2
  /** Santa, when Willy Wonka's world is revealed: his line about the Oompa-Loompas, this long after (s) */
  oompaSayAfter = 1
  private boxSpinWas = NaN
  /** the town hall while the globe spins: how far it may follow (degrees), how much per unit of spin, how quickly it eases */
  readonly towerFollow = { max: 8, gain: 0.06, ease: 4 }
  private towerYaw = 0
  /** the speed readout that comes up on the glass as the globe is spun */
  readonly speed = new SpeedReadout()
  private speedAdded = false
  /** held on 88: the time-travel secret (its effect to come) */
  eightyEight() {
    if (this.tutorial.active) return // (the lesson: nothing but it)
    this.spinFastFor = 0 // (and not the tornado)
    if (this.jumpT >= 0 || this.jumped) return
    this.jumpT = 0
    this.foundSecret('E11') // (a secret: 88, and back to the future)
    this.speed.hideNow()
    this.hint.hide()
    this.sound.electricCrackle(this.timeJump.charge + 0.2)
    window.dispatchEvent(new CustomEvent('sf-88'))
  }
  /** the time jump: electricity crawling over the glass for `charge` s, then a white flash (up in `flash` s, down
   *  over `fade` s) under which the town hall is gone and fire trails burn across the square; Santa speaks `sayAfter`
   *  s after the flash */
  readonly timeJump = { charge: 1.4, flash: 0.08, fade: 0.9, sayAfter: 0.6 }
  private jumpT = -1
  private jumped = false
  private readonly electric = new Electricity()
  private electricAdded = false
  private jumpStep(dt: number) {
    if (!this.electricAdded) { this.electricAdded = true; this.scene.add(this.electric.object) }
    if (this.cfg.scene !== 'clocktower' || !this.currentIsScene) { this.jumped = false; if (this.jumpT >= 0) { this.jumpT = -1; this.post.blind.value = 0 } }
    const J = this.timeJump, t = this.jumpT >= 0 ? (this.jumpT += dt) : -1
    let charge = t >= 0 && t < J.charge ? Math.min(1, 0.25 + (t / J.charge) ** 1.5) : t >= J.charge && t < J.charge + 0.25 ? 1 - (t - J.charge) / 0.25 : 0
    // (spun close to 88, but not there yet: sparks crackle over the glass now and then — more, and more often, the closer)
    if (t < 0 && !this.jumped && NEAR_MISS.on && this.cfg.scene === 'clocktower' && this.currentIsScene) {
      const near = Math.max(0, Math.min(1, (this.speed.value - NEAR_MISS.sparksFrom) / Math.max(1, 88 - NEAR_MISS.sparksFrom)))
      if (near > 0 && Math.random() < (0.06 + 0.3 * near) * NEAR_MISS.sparks) charge = (0.12 + 0.3 * near) * NEAR_MISS.sparks
    }
    // the last moment before the flash: the great bolt from the sky onto the globe
    const strike = t >= J.charge - 0.18 && t < J.charge + 0.12 ? 1 : 0
    this.electric.update(dt, charge, this.globe.group.position, GLOBE.radius * this.globe.group.scale.x, this.camera, strike)
    // (and as it charges, the whole picture flickers with it, more and more)
    if (t >= 0 && t < J.charge) this.post.blind.value = Math.random() < 0.06 + 0.2 * (t / J.charge) ? 0.12 + Math.random() * 0.28 * (t / J.charge) : 0
    if (t < 0) return
    const F = J.charge
    if (t >= F && t - dt < F) { // the flash: the hall gone, the trails lit, the boom
      this.sound.timeBoom()
      ;(this.current?.userData.timeJump as { vanish(): void } | undefined)?.vanish()
      this.jumped = true
    }
    if (t >= F) this.post.blind.value = t < F + J.flash ? 1 : Math.max(0, 1 - (t - F - J.flash) / J.fade)
    if (t >= F + J.sayAfter && t - dt < F + J.sayAfter && HINT_VOICES.greatscott) void this.sound.hintSay(HINT_VOICES.greatscott)
    if (t > F + Math.max(J.flash + J.fade, J.sayAfter) + 0.1) { this.jumpT = -1; this.post.blind.value = 0 }
  }
  /** the ribbon round the globe when the music box has been played well */
  readonly ribbon = new Ribbon()
  private ribbonAdded = false
  private invM = new THREE.Matrix4()
  private pirateK = 0
  /** with the pirates about, the camera on the swell: how far it rises and falls (units), how far it rolls (rad), how fast */
  readonly pirateSway = { rise: 0.05, roll: 0.035, speed: 1 }
  /** with the pirates about, seasick: how far the picture drifts out of focus, now and then (0 … 1) */
  seasick = 0.45
  /** …and the backdrop sways the other way to the camera, this much of it */
  backdropSway = 0.35
  private seasickOn = false
  private piratesHere = false
  /** Santa's line as the pirate ship comes into sight: this long after it starts in (s) */
  piratesSayAfter = 1.5
  /** with the pirates about, how far the backdrop sinks into the dark (0 … 1) */
  pirateDark = 0.7
  /** with the pirates: how far the snow outside turns to rain (0 … 1), and how much rain on the lens */
  pirateRain = 1
  /** with the pirates: how long the snow takes to turn to rain (s), and how long the lens takes to fill with drops (s) */
  pirateRainIn = 0.8
  pirateLensFill = 12
  private lensFill = 0
  pirateLens = 1
  private sceneDarkK = 0
  private spiderPtr = new THREE.Vector3()
  private spiderTop = new THREE.Vector3()
  /** the hanging ornament being pulled (−1: none) */
  /** Santa's line for the eyes in the igloo: said once a visit */
  private iglooSaid = false
  private heldOrnament = -1
  /** how far the held ornament is pulled (0 … 1) */
  private heldPull = 0
  /** the music box played well: forwards, between `from` and `to` beats a second, for `for` seconds on end */
  readonly musicGood = { from: 1.35, to: 4.4, for: 5 }
  private boxPace = 0
  private boxGoodFor = 0
  private boxPraised = false
  private boxTurnedAt = -99
  private boxFresh = false
  /** the shower of balls has been let go: Santa speaks as the first lands */
  private ballsVoiceDue = false
  /** Santa, when Home Alone is revealed: his line, this long after (s) */
  homeSayAfter = 1
  /** Santa's line as the Nightmare scene is revealed: this many seconds after */
  nightmareSayAfter = 1
  /** Santa's line when the rabbit appears from under the snowman's hat: this many seconds after */
  rabbitSayAfter = 0.9
  /** Santa's line after the nutcracker bursts: this many seconds after */
  nutcrackerSayAfter = 0.8
  /** Santa, when the Tin Man's Oz is revealed: his line, this long after (s) */
  ozSayAfter = 2
  private oompaSaid = false
  /** Santa, when the moon comes down: his line, this long after the cord is pulled (s) */
  moonSayAfter = 0.8
  private owlPoll = 0
  private owlBusy = false
  private owlSeen = { key: '', at: -1, said: '' }
  /** every half second: is the owl there (read back once a backdrop)? Two seconds after it first is, Santa says so */
  private owlStep(dt: number) {
    if ((this.owlPoll -= dt) > 0 || this.owlBusy || !HINT_VOICES.owl) return
    this.owlPoll = 0.5
    if (this.changing || this.phase !== 'idle' || this.cfg.scene === 'wonka' || this.cfg.scene === 'cabin' || this.cfg.scene === 'lighthouse') { this.owlSeen.at = -1; return }
    this.owlBusy = true
    void this.sky.owlShown(this.renderer).then(({ key, shown }) => {
      this.owlBusy = false
      const S = this.owlSeen, now = this.elapsed
      if (!shown || !key) { S.at = -1; return }
      if (S.key !== key || S.at < 0) { S.key = key; S.at = now }
      if (S.said !== key && now - S.at >= this.owlSayAfter) { S.said = key; void this.sound.hintSay(HINT_VOICES.owl) }
    }).catch(() => { this.owlBusy = false })
  }
  private homeFound = false
  private houseFor = 0
  private houseHinted = false
  private wonkaFound = false
  private polarFound = false
  /** the opening shot: `close` = how near it starts (× the usual distance), `time` = seconds to pull back, `soft` = how out of focus at first */
  readonly opening = { close: 1, time: 4, soft: 0.9 }
  private openT = -1
  private openSoft = 0
  /** each film's light on arrival (see lightCue) */
  readonly cueTime = 4
  private cueKind: string | null = null
  private cueT = -1
  private cueScene = ''
  /** the scene change's blizzard wipes across from the side the globe was shaken toward */
  private wipe = 0
  private eveningAt = new THREE.Vector2()
  /** a shake out of a film waits for the music's next beat (s left; at most `beatWait`) */
  private exitHold = 0
  beatWait = 0.7
  /** the pointer's look: what the hand is doing */
  readonly cursors = new Cursors()
  /** the scene's breathing: `amount` = how much it swells (0.01 = 1%) */
  readonly breathe = { on: true, amount: 0.01 }
  /** the landing squash: `amount` = how much a hard landing squashes it, `spring` = how quick (rad/s), `damp` = how soon
   * it settles (0 rings … 1 none), `base` = how much more the base flexes than the glass (×) */
  readonly landSquash = { amount: 0.12, spring: 38, damp: 0.32, base: 2.5 }
  private squash = 0
  private squashV = 0
  /** how much shaking the globe by hand swings the hanging ornaments (0 = not at all) */
  handJolt = 0.05
  /** how fast the rocket's engine blows (globe radii a second) */
  enginePower = 9
  /** the engine catching while the moon is held: first puffs at `from` of the hold, coughing until `steady`, full at `full`; `coughRate` = puffs a second */
  readonly ignition = { from: 0.08, steady: 0.55, full: 0.9, coughRate: 2.2 }
  idleWait = 30
  /** while it is idle, the whole picture goes misty, as in a dream: how much */
  dreamFog = 0.75
  private yawned = false
  /** the idle smoke may come over a film too (off: it waits for an ordinary scene) */
  idleInFilms = false
  private idle = 0
  /** the idle smoke: seconds it must have stood full in the glass before a stir takes us into the NeverEnding Story (fell asleep) */
  asleepAfter = 1
  /** −1 = not happening; otherwise seconds into it */
  private seanceT = -1
  private seanceOut = -1 // seconds into its leaving, once it has been told to go
  private seanceFrom = 1 // (how full it was when told to go)
  /** debug: keep the smoke on screen whatever is pressed */
  seanceLock = false
  private stir = (ev: Event) => {
    this.idle = 0
    if (this.seanceLock || (ev.target as HTMLElement | null)?.closest?.('.lil-gui')) return // (working the debug panel does not send it away)
    // anything at all — even the pointer moving, even while it is still rising — sends it away, from wherever it has got to
    if (this.seanceT >= 0 && this.seanceOut < 0) {
      // fell asleep: the smoke filled the glass and was left there a while — stirring now doesn't wake us, it carries us
      // into the dream (the NeverEnding Story), with the white flash; the smoke clears behind it
      const asleep = this.seanceT >= SEANCE.rise + this.asleepAfter && !SECRET_SCENES.includes(this.cfg.scene) && !this.changing && this.phase === 'idle' && !this.logoMode
      if (asleep) { this.prepare('neverending'); this.flashFree = true; this.noFlashFor = 0; this.flashToT = 0; this.flashTo = 'neverending' }
      this.seanceOut = 0
      this.seanceFrom = 1 - (1 - Math.min(1, this.seanceT / SEANCE.rise)) ** 1.35
      // Santa, woken from a deep sleep (the first time only, and only once it had really come)
      if (!asleep && this.seanceT > SEANCE.rise && !this.yawned && HINT_VOICES.yawn) { this.yawned = true; this.hint.hide(); void this.sound.hintSay(HINT_VOICES.yawn) }
    }
  }
  /** start it now (the debug button) */
  playSeance() {
    if (this.tutorial.active) return // (the lesson: nothing but it)
    if (this.seanceT >= 0) return
    if (!SECRET_SCENES.includes(this.cfg.scene)) this.seanceVisits++ // (Scrooge: the third visit brings the ghosts — counted only in an ordinary scene: a secret one is not left by it)
    this.seanceT = 0
    this.seanceOut = -1
    this.toggleInfo(false) // (the about sign gives way: it fades out as the smoke comes; its icon follows on its own)
  }

  // ---- eyes in the fog ----
  /** seconds between one pair of eyes and the next: at least, and at most */
  eyesEvery: [number, number] = [10, 20]
  /** how long the many eyes stay once the pair has been caught */
  eyesStay = 9
  private eyeWait = 8
  private eyeT = -1 // seconds the pair has been open, or −1
  private caughtT = -1 // seconds since it was caught, or −1
  /** open a pair of eyes now, in one of the backdrop's trees (also the debug button) */
  async showEyes() {
    if (this.tutorial.active) return // (the lesson: nothing but it)
    // a tree to one side of the globe, above the ground, on the screen
    const half = innerWidth / innerHeight / 2
    const spots = (await this.sky.treeSpots(this.renderer)).filter((s) => Math.abs(s.x) > 0.5 && Math.abs(s.x) < half - 0.04 && s.y > -0.05 && s.y < 0.4)
    if (!spots.length) return
    // any row of trees, far or near, is as likely as another (not: whichever row covers most of the picture)
    const rows = [...new Set(spots.map((s) => Math.round(s.near * 20)))]
    const row = rows[Math.floor(Math.random() * rows.length)]
    const inRow = spots.filter((s) => Math.round(s.near * 20) === row)
    const pick = inRow[Math.floor(Math.random() * inRow.length)]
    this.post.eyeAt.value.set(pick.x, pick.y, 0)
    this.post.eyeNear.value = pick.near
    this.eyeT = 0
  }
  /** a click on the owl, when it is out on its limb: the eyes in the dark, all at once */
  /** Nightmare: the lamplighter stopped with his lantern up — a click on it puts it out, and he runs */
  lanternSay = 'Boo! Got you scared?'
  private pressLantern = (e: PointerEvent) => {
    if (this.tutorial.active) return // (the lesson: nothing else meanwhile)
    if (this.cfg.scene !== 'nightmare' || this._menu?.isOpen || this._reel?.isOpen || !this.lamplighter.canBlow) return
    this.glassRay.setFromCamera(this.glassNdc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), this.camera)
    const g = this.globe.group
    if (!this.lamplighter.blowOut(this.glassRay.ray, GLOBE.radius * g.scale.x)) return
    this.foundSecret('E26')
    e.stopImmediatePropagation()
    // Santa can't help it (assets/audio/hints/lantern.mp3, when there)
    if (HINT_VOICES.lantern) { this.hint.show(this.lanternSay, true, 'lantern'); void this.sound.hintSay(HINT_VOICES.lantern) }
  }
  /** what Santa says when the owl is clicked away (empty = nothing), and how long after the click (s) */
  owlClickText = 'Hoo-hoo… off you go, old watcher. Somebody has to keep an eye on the night.'
  owlClickAfter = 0.6
  private pressOwl = (e: PointerEvent) => {
    if (this.tutorial.active) return // (the lesson: nothing else meanwhile)
    if (this.caughtT >= 0 || this.overGlobe(e.clientX, e.clientY)) return
    void this.sky.owlAt(this.renderer, e.clientX, e.clientY).then((hit) => {
      if (!hit || this.caughtT >= 0 || this.sky.beasts.owlFlying) return
      this.foundSecret('E09'); this.sky.beasts.owlFly() // (off it flies, fading; back on its limb in the next scene)
      setTimeout(() => { if (this.owlClickText) this.hint.show(this.owlClickText, true, 'owl-click'); if (HINT_VOICES['owl-found']) void this.sound.hintSay(HINT_VOICES['owl-found']) }, this.owlClickAfter * 1000) // (Santa's line as it goes, and hints/owl-found as the eyes come)
      this.owlGoneIn = this.cfg.scene
      this.catchEyes()
    })
  }
  /** the scene whose owl was clicked away ('' = none) */
  private owlGoneIn = ''
  /** the pair has been caught (or: debug) */
  catchEyes() {
    this.eyeT = -1
    this.post.eyeAt.value.z = 0
    this.caughtT = 0
    this.seanceT = this.seanceOut = -1 // (the idle smoke, if it is up, gives way at once: the black smoke takes the globe)
    this.post.dream.value = 0
    this.idle = 0
  }
  /** a press on the moon (while the rocket stands ready) takes aim; it lasts until the pointer is let go */
  private onMoon(x: number, y: number, mouse: boolean) {
    const moon = this.sky.moonAt.value
    const mx = (0.5 + moon.x / (innerWidth / innerHeight)) * innerWidth, my = (1 - moon.y) * innerHeight
    return Math.hypot(x - mx, y - my) <= moon.z * innerHeight * (mouse ? 1.1 : 1.35) && !this.overGlobe(x, y)
  }
  /** where the mouse last was (hover on the moon) */
  private mouseAt = { x: -1, y: -1 }
  /** the pointer (any kind), and when it last moved — for a figure that looks at it */
  private pointerAt = { x: -1, y: -1, t: 0 }
  private lookRay = new THREE.Raycaster()
  private lookAt = new THREE.Vector3()
  private lookNdc = new THREE.Vector2()
  private moonHovered = false
  private pressMoon = (ev: PointerEvent) => {
    if (this.tutorial.active) return // (the lesson: nothing else meanwhile)
    if (!this.rocketReady || this.launchT >= 0) return
    if (!this.onMoon(ev.clientX, ev.clientY, ev.pointerType === 'mouse')) return
    if (this.sky.isMoonCord(this.sky.ballAt(ev.clientX, ev.clientY, 0.02))) return // (its cord's ornament, hanging over it: that is a pull, not the launch)
    this.aiming = true
  }
  /** the rocket itself stands in the globe (not the title card, not the studio's mark, not mid-change) and the moon is out: only then can aim be taken */
  private get rocketReady() {
    return this.config.scene === 'rocket' && !this.titleMode && !this.logoMode && this.phase === 'idle' && this.sky.moonOut.value > 0.7
  }
  private releaseMoon = () => {
    this.aiming = false
  }
  private pressEyes = (ev: PointerEvent) => {
    if (this.tutorial.active) return // (the lesson: nothing else meanwhile)
    if (this.eyeT < 0 || this.post.eyeAt.value.z < 0.15) return
    const x = (ev.clientX / innerWidth - 0.5) * (innerWidth / innerHeight)
    const y = 0.5 - ev.clientY / innerHeight
    const reach = ev.pointerType === 'mouse' ? 0.035 : 0.06 // a finger is allowed to be less exact
    if (Math.hypot(x - this.post.eyeAt.value.x, y - this.post.eyeAt.value.y) < reach) this.catchEyes()
  }
  private eyes(dt: number) {
    const at = this.post.eyeAt.value
    if (this.eyeT >= 0) {
      // one second: open quickly, stare, close
      this.eyeT += dt
      at.z = Math.min(1, this.eyeT / 0.12) * Math.min(1, Math.max(0, (1 - this.eyeT) / 0.15))
      if (this.eyeT >= 1) {
        this.eyeT = -1
        at.z = 0
      }
    } else if (this.caughtT < 0) {
      if (!this._menu?.isOpen) this.eyeWait -= dt
      if (this.eyeWait <= 0) {
        this.eyeWait = this.eyesEvery[0] + Math.random() * (this.eyesEvery[1] - this.eyesEvery[0])
        void this.showEyes()
      }
    }
    let dark = 0
    if (this.caughtT >= 0) {
      this.caughtT += dt
      const t = this.caughtT
      dark = Math.min(1, t / 0.5) * Math.min(1, Math.max(0, (this.eyesStay - t) / 1.5))
      if (t >= this.eyesStay) {
        this.caughtT = -1
      }
    }
    // (the about sign: the room round the globe goes dark too, as when the eyes are caught)
    // (its words are written in breath on the glass, as the lesson's: the room only as dark as the lesson's, or they could not be read)
    const sm = (k: number) => k * k * (3 - 2 * k), ik = this.infoK, rk = this._reel?.k ?? 0
    const mk = this._menu?.k ?? 0
    const info = Math.max(sm(ik) * this.infoDark * TUTORIAL.dark * GLASS_LESSON.room, sm(rk) * this.infoDark, mk * mk * (3 - 2 * mk) * (SECRET_SCENES.includes(this.cfg.scene) ? HOUR_MENU.filmDark : HOUR_MENU.dark)) // (the menu: the room darker still)
    // (the plasma lamp gone out — its glass broken: it was what lit the room, and the room goes dark with it)
    { const ps = this.cfg.scene === 'plasma' ? this.current?.userData.sound as { on: number } | undefined : undefined
      const want = ps && this.glassBreak.level !== null ? (1 - Math.min(1, ps.on)) * this.plasmaOffDark : 0
      this.plasmaDarkK = ps ? this.plasmaDarkK + (want - this.plasmaDarkK) * (1 - Math.exp(-dt * 2)) : 0 } // (another scene: the room's light back at once)
    if (this.cfg.scene !== 'crooked') this.midnightDark = 0 /* (the Nightmare come: its light at once) */
    this.post.titleStep(dt)
    this.shake.windowOff = this.tutorial.active // (the lesson: the browser window's moves don't reach the globe)
    { const want = this.tutorial.active ? TUTORIAL.dark * (this.tutorial.inLesson && GLASS_LESSON.on ? GLASS_LESSON.room : 1) : 0; this.lessonDark += (want - this.lessonDark) * (1 - Math.exp(-dt * (want > this.lessonDark ? 2.5 : 3 / Math.max(0.1, TUTORIAL.lightsUp)))) } // (and after it, the light comes back slowly, like a theatre's)
    void 0 // (the title and lesson: the room already dark as the ink opens it, and behind the cards)
    this.post.dusk.value = Math.max(dark, info, this.plasmaDarkK, this.midnightDark, this.lessonDark, this.album.dark)
    this.album.boost.value = 1 / Math.max(0.02, 1 - this.post.dusk.value * (1 - Math.max(0.05, this.post.duskLeft.value))) // (the pieces kept clear of the room's dimming)
    if (this.emptyGlobe) this.heroShown(false) // (the lesson's first globe: no central tree, until the first shake)
    this.post.eyesMany.value = dark
  }

  /** while the ∞ is written on the glass, the globe fills with white smoke, as the idle smoke fills it: rising all the
   *  while it is drawn and held, full under the flash, clearing as the white fades in the new scene (NES_SMOKE.fill: how full) */
  private nesSmoke() {
    if (this.nesT < 0 || NES_SMOKE.fill <= 0) return 0
    const t = this.nesT, F = this.fogSign.length
    const up = 1 - (1 - Math.min(1, t / Math.max(0.1, F))) ** 1.35
    const away = t > F + 0.35 ? Math.min(1, (t - F - 0.35) / 1.1) : 0
    if (this.spectre) { this.spectre.lit.value = 1; this.spectre.burst = 0 }
    return up * (1 - away) * NES_SMOKE.fill
  }

  private seance(dt: number) {
    const sp = this.spectre
    if (this.seanceT < 0) {
      // (not over a film or its title card: someone sitting quietly watching one is not idle)
      const watching = !this.idleInFilms && (SECRET_SCENES.includes(this.cfg.scene) || this.titleMode)
      this.idle = watching || this._menu?.isOpen ? 0 : this.idle + dt // (the menu up: the scene is held, nothing comes)
      if (this.quietPage) this.idle = 0 // (no idle scene during the lesson, nor before the experience is under way: the preloader, the opening title)
      if (!LITE && this.idle > this.idleWait && this.dramaT < 0 && this.caughtT < 0 && !this.physics.holding) this.playSeance()
    } else {
      this.seanceT += dt
      // Scrooge: on its third visit, once the smoke has filled the glass, the scene behind it changes
      if (this.seanceVisits >= this.scroogeVisits && this.seanceT > SEANCE.rise && this.seanceOut < 0 && !SECRET_SCENES.includes(this.cfg.scene) && this.polarT < 0 && this.phase === 'idle' && this.twistT < 0) {
        this.seanceVisits = 0
        this.swapNow('scrooge')
      }
      let out = 0
      if (this.seanceOut >= 0) {
        this.seanceOut += dt
        out = ease(this.seanceOut / (SEANCE.clear * Math.max(0.3, this.seanceFrom)))
        if (out >= 1) {
          this.seanceT = this.seanceOut = -1
          this.idle = 0
          this.post.dream.value = 0
        }
      }
      const on = this.seanceT >= 0
      const burstOut = 1 - (1 - Math.min(1, this.seanceT / SEANCE.rise)) ** 1.35 // steady, easing a little as it reaches the glass
      sp.smoke.value = on ? (this.seanceOut >= 0 ? this.seanceFrom : burstOut) * (1 - out) : 0
      this.post.dream.value = sp.smoke.value * this.dreamFog
      // It is never dark: the light is there from the first instant — and brightest then, a flash
      // at the heart of the globe that settles as the smoke spreads.
      sp.lit.value = on ? 1 : 0
      sp.burst = on ? 1.1 * Math.exp(-this.seanceT / 1.4) : 0
    }
    // When the eyes in the fog have been caught, the globe has its own answer: black smoke swells
    // in it, with two white eyes.
    if (this.caughtT >= 0 && this.seanceT < 0) {
      const t = this.caughtT
      sp.smoke.value = Math.min(1, t / 2.2) ** 0.8 * Math.min(1, Math.max(0, (this.eyesStay - t) / 1.6))
      sp.lit.value = 1
      sp.burst = 0
      sp.night.value = 1
      sp.dim.value = 1 - this.post.dusk.value * (1 - Math.max(0.05, this.post.duskLeft.value)) // (the same floor as the dimming itself)
      // the owl's eyes follow the pointer (a little behind it, as eyes do)
      if (this.pointerAt.x >= 0) {
        const want = this.glassAt(this.pointerAt.x, this.pointerAt.y, this.owlLook)
        if (want.length() > 1) want.normalize()
        sp.look.value.lerp(want, 1 - Math.exp(-dt * 7))
      }
    } else {
      if (this.seanceT < 0) sp.smoke.value = this.nesSmoke()
      sp.night.value = 0
    }
    // the about sign: black smoke swells to fill the glass (no eyes in it), the words written in it; it clears when closed
    const infoWant = this.infoOpen ? 1 : 0
    this.infoK += (infoWant - this.infoK) * (1 - Math.exp(-dt * (infoWant ? 1.1 : 2.2)))
    { // the lesson: its card in the globe's lower part, black smoke in the glass behind it while the steps are up
      const on = this.tutorial.active && 'lesson' in document.body.dataset
      if (on) { this.lessonSmokeK += ((GLASS_LESSON.on ? GLASS_LESSON.smoke : TUTORIAL_PLACE.smoke) - this.lessonSmokeK) * (1 - Math.exp(-dt * 1.1)); this.lessonClear = -1 }
      else if (this.lessonSmokeK > 0.002) {
        // (the lesson over: the smoke does not shrink away — it thins, breaking into wisps with the scene showing
        //  between them, until none is left; then its coverage is given back)
        if (this.lessonClear < 0) { this.lessonClear = 0; this.lessonAmount = sp.amount.value }
        this.lessonClear = Math.min(1, this.lessonClear + dt / Math.max(0.2, TUTORIAL_PLACE.clear))
        sp.amount.value = this.lessonAmount * (1 - this.lessonClear) ** 1.4
        if (this.lessonClear >= 1) { this.lessonSmokeK = 0; sp.amount.value = this.lessonAmount; this.lessonClear = -1 }
      }
      if (this.tutorial.active) { const c = this.globeCircle(); if (c) { const r = document.documentElement.style; r.setProperty('--tu-bx', `${c.x.toFixed(1)}px`); r.setProperty('--tu-by', `${(c.y + c.r * TUTORIAL_PLACE.skipDown - TUTORIAL_PLACE.skipLift).toFixed(1)}px`) } } // (the skip button sits on the globe's base)
      const inGlobe = on && TUTORIAL_PLACE.inGlobe
      if (inGlobe !== this.lessonInGlobe) { this.lessonInGlobe = inGlobe; document.body.classList.toggle('tu-in-globe', inGlobe) }
      if (inGlobe) { const c = this.globeCircle(); if (c) { const r = document.documentElement.style; r.setProperty('--tu-x', `${c.x.toFixed(1)}px`); r.setProperty('--tu-y', `${(c.y + c.r * TUTORIAL_PLACE.down - TUTORIAL_PLACE.lift).toFixed(1)}px`); r.setProperty('--tu-w', `${(c.r * 1.5).toFixed(0)}px`) } }
    }
    { // (the menu: its smoke held back a moment, so the shockwave is seen first — then it fills in over `smokeIn` s)
      const open = !!this._menu?.isOpen, mk = this._menu?.k ?? 0
      const held = open && (performance.now() - this.menuOpenedAt) / 1000 < HOUR_MENU.smokeDelay
      const want = held ? 0 : mk
      this.menuSmokeK = want < this.menuSmokeK ? want : Math.min(want, this.menuSmokeK + dt / Math.max(0.05, HOUR_MENU.smokeIn))
    }
    { const want = this.secretFound.showing ? SECRET_FOUND.dark : 0; this.secretSmokeK += (want - this.secretSmokeK) * (1 - Math.exp(-dt * SECRET_FOUND.darkIn)) } // (a secret's name in the glass: it darkens a little behind it)
    const darkK = Math.max(this.lessonSmokeK, this._reel?.k ?? 0, this.menuSmokeK, this.secretSmokeK) // (the about sign, or the reel of films: the glass fills with black smoke)
    if (darkK > 0.002) {
      const e = darkK * darkK * (3 - 2 * darkK)
      sp.smoke.value = Math.max(sp.smoke.value, e)
      sp.lit.value = 1; sp.burst = 0; sp.night.value = 1; sp.eyes.value = 0
      sp.dim.value = Math.max(0.02, 1 - this.post.dusk.value * (1 - Math.max(0.05, this.post.duskLeft.value))) / Math.max(0.05, HOUR_MENU.smokeSeen) // (the smoke and its words kept clear of the dimming: divided by just what the picture is dimmed by — never under its floor, 0.02, or past full dark in a film's scene it came out white; × HOUR_MENU.smokeSeen)
      if (this.secretSmokeK >= darkK - 1e-6) sp.dim.value *= SECRET_FOUND.black // (a secret's name: blacker smoke behind it than the menu's)
    } else sp.eyes.value = 1
    // while the smoke fills the glass there is nothing else in it: the scene, the snow and the
    // bubbles are put away (the smoke hides the moment they go and the moment they come back)
    const clear = sp.smoke.value < 0.85 || sp.amount.value < 0.999 // (unless the smoke leaves gaps: then they are what shows through)
    this.globe.contents.visible = clear
    this.snow.object.visible = clear && !TEST.nosnow
    this.bubbles.object.visible = this.stuckBubbles.object.visible = clear
    sp.update(this.camera, dt, this.anaglyph)
  }
  /**
   * Random places on the screen for ink to start from: two or three, apart from each other and
   * away from the very edges. Always three entries (with two, one is repeated). Also says how far
   * the farthest bit of screen is from its nearest spot, in screen heights.
   */
  private inkSpots(): { spots: [number, number][]; far: number } {
    const asp = innerWidth / innerHeight
    const gap = (a: number[], b: number[]) => Math.hypot((a[0] - b[0]) * asp, a[1] - b[1])
    const n = Math.random() < 0.5 ? 2 : 3
    const spots: [number, number][] = []
    for (let tries = 0; spots.length < n && tries < 200; tries++) {
      const s: [number, number] = [0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.8]
      if (spots.every((o) => gap(o, s) > 0.45) || tries > 150) spots.push(s)
    }
    while (spots.length < 3) spots.push(spots[0])
    let far = 0
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) far = Math.max(far, Math.min(...spots.map((o) => gap(o, [i / 12, j / 12]))))
    return { spots, far }
  }
  private logoMode = false
  private titleMode = false
  /** the title card, made ahead of time (see prepareTitle) so that showing it costs nothing */
  private titleCard: THREE.Group | null = null
  private titleWarm = false
  private shaken = false
  /** Méliès' moon struck: the guards' polearms dropped round the globe */
  readonly moonSpears = new MoonSpears()
  /** …and crags of card either side of it, on the floor */
  readonly moonCrags = new MoonCrags()
  /** the collection (the share button): the globe in pieces, a film in each, the secrets as crumbs round them */
  readonly album = new GlassAlbum({
    camera: () => this.camera,
    globe: () => (this.globe ? { position: this.globe.group.position, scale: this.globe.group.scale.x * GLOBE.radius } : null),
    circle: () => this.globeCircle(),
    films: () => this.filmsFound,
    secrets: () => this.secretsFound,
    postcard: () => this.onPostcard?.(),
  })
  /** the postcard (the ui's share card), opened from the collection */
  onPostcard: (() => void) | null = null
  openAlbum() {
    if (this.phase !== 'idle' || this.changing || !this.filmTitle.settled || this.tutorial.active) return // (not in the middle of a scene coming, or a film's title)
    this.album.open()
  }
  /** how hard the picture is shaken when the capsule strikes (0 = not) */
  impactShake = 1
  private flashed = false
  /** the film dirt everywhere else (the debug panel sets these), and in Méliès' scene, where it runs as on a projected print */
  dirtBase = { dirt: 0.6, smudge: 0.35, size: 1 }
  dirtMelies = { dirt: 0.45, smudge: 0.45, size: 0.73 }
  private dirtK = 0
  /** the floor the globe stands on as the moon's, cratered (0 = snow … 1 = all craters): in Méliès' scene */
  readonly moonFloor = uniform(0)
  /** the craters on it: how many to a unit of floor (big, small), how deep the bowls, how pale the rims */
  /** the floor the globe stands on as a road of bricks (0 = snow … 1 = the road): in the Tin Man (Oz) scene */
  readonly brickFloor = uniform(0)
  readonly craters = { big: uniform(0.8), small: uniform(2.6), depth: uniform(0.6), rim: uniform(0.15), empty: uniform(0.35), glow: uniform(0.25), lift: uniform(0.12) }
  private buildTitleCard() {
    return (this.titleCard = titleCardScene(frameTexture(), { card: this.post.card, tone: this.post.cardTone, weave: this.post.cardWeave, stroke: this.post.cardStroke, strokeTone: this.post.cardStrokeTone, size: this.post.cardSize }))
  }
  /**
   * Called while the shot at the moon is on its way: the title card is built, its shaders are
   * compiled and its pictures sent to the graphics card now, in the background — so that the moment
   * the capsule strikes, nothing has to be made and the picture does not stall.
   */
  private prepareTitle() {
    if (!this.titleCard) {
      this.buildTitleCard()
      this.titleWarm = false
      this.compileAll(this.titleCard!).catch(() => {})
      this.compileAll(this.moonSpears.group).catch(() => {})
      this.compileAll(this.moonCrags.group).catch(() => {})
    }
    if (!this.titleWarm) {
      const pics = [frameTexture()]
      if (pics.every((t) => (t.image as HTMLImageElement | undefined)?.complete)) {
        for (const t of pics) this.renderer.initTexture(t)
        this.titleWarm = true
      }
    }
  }
  /** how long the film frame takes to be drawn in (seconds) */
  frameTime = 1.6
  private dramaT = -1
  /** a page is over the globe, or it is not under way yet: still loading (the preloader), the opening title, the lesson,
   *  the collection, a card — no idling, no ribbons, no glass sounds of its moves, no riddles until it is done */
  /** a page laid over the globe (the opening title, the collection, the gold card, a postcard): no key, no turn, no shake reaches the globe */
  get pageOpen() { return this.post.titleK.value > 0 || this.album.isOpen || !!this.holoCard?.isOpen || postcardOpen() }
  get quietPage() { return !this.live || this.post.titleK.value > 0 || this.tutorial.active || this.album.isOpen || !!this.holoCard?.isOpen || postcardOpen() }
  /** JINGLE BELLS typed: Santa's line ("late") this long after the bell comes in (s) */
  lateSayAt = 0.4
  /** camera lunge toward the globe, 1 → 0 */
  private rebuild = false
  private anaglyph = false
  /** strength of the 3-D effect (distance between the two eyes; 1 = normal) */
  depth3d = 1
  /** where the two views meet, in globe radii from the globe's centre: that depth sits on the screen (negative = nearer the viewer) */
  meet3d = 0
  /** how far back the backdrop sits: 0 = on the screen, 1 = as far as it can go */
  far3d = 0.9

  /** is the red/cyan 3-D picture on */
  get anaglyphOn() { return this.anaglyph }
  /** the secrets found this visit (by their id in ui/egg-icons.ts: 'E09'…) — counted bottom left */
  /** the secrets and films found, kept in this browser for the next visit (core/progress.ts) */
  readonly secretsFound = new SavedSet('secrets')
  /** the rack focus as a film's scene comes in: its clock (s; < 0 none) */
  private rackT = -1
  readonly filmsFound = new SavedSet('films')
  foundSecret(id: string) { if (!this.tutorial.active && !LITE) { if (!this.secretsFound.has(id)) this.secretFound.add(id); this.secretsFound.add(id); this.legendCheck = 0 } } // (and the riddles at the foot looked at again at once: one up for it goes)
  /** debug: every film and every secret found at once (the most points there are) — and, turned off, back to what was
   *  found before (on the ?debug page nothing of it is kept for the next visit) */
  get revealAll() { return !!this.revealWas }
  set revealAll(on: boolean) {
    if (!DEBUG) return // (a test switch of the ?debug panel only: never applied, nor kept, on a real visit)
    if (on && !this.revealWas) {
      this.revealWas = { films: [...this.filmsFound], secrets: [...this.secretsFound], titles: [...this.filmTitle.found] }
      for (const f of Object.keys(FILM_TITLES)) { this.filmsFound.add(f); this.filmTitle.found.add(f) } // (no film's title comes again)
      for (const e of EGG_ICONS) this.secretsFound.add(e.id)
    } else if (!on && this.revealWas) {
      const W = this.revealWas
      this.filmsFound.clear(); this.secretsFound.clear(); this.filmTitle.found.clear()
      W.films.forEach((f) => this.filmsFound.add(f)); W.secrets.forEach((s) => this.secretsFound.add(s)); W.titles.forEach((t) => this.filmTitle.found.add(t))
      this.revealWas = null
    }
  }
  private revealWas: { films: string[]; secrets: string[]; titles: string[] } | null = null

  /** the score so far (shown later; for now in the debug panel): SCORE.film for each film found, each secret its own points */
  get score() { return filmPoints(this.filmsFound) + [...this.secretsFound].reduce((n, id) => n + (EGG_ICONS.find((e) => e.id === id)?.pts ?? 0), 0) }
  /** the 3-D has been found (turned on once, in this browser): its icon shows from then on */
  deepFound = savedFlag.get('3d')
  /** red/cyan 3-D picture on or off; returns the new state */
  /** (Santa's line after the glass breaks, s) */
  glassSayAfter = 0.8
  private said3d = false
  /** 3-D turned on by shaking the window goes back to the normal picture after this long (s; 0 = it stays) */
  auto3dOff = 2
  private anaglyphOffAt = -1
  /** the window shake has just switched the 3-D: if on, it is undone after auto3dOff */
  armAuto3dOff() { this.anaglyphOffAt = this.anaglyph && this.auto3dOff > 0 ? performance.now() / 1000 + this.auto3dOff : -1 }
  toggleAnaglyph() {
    if (this.tutorial.active) return this.anaglyph // (the lesson: nothing but it)
    this.anaglyphOffAt = -1 // (switched by hand: it stays as it is put)
    this.anaglyph = !this.anaglyph
    if (this.anaglyph) this.foundSecret('E28')
    if (this.anaglyph && !this.deepFound) { this.deepFound = true; savedFlag.set('3d') }
    // Santa's first look at 3-D (only ever once)
    if (this.anaglyph && !this.said3d && HINT_VOICES['glass-3d']) { this.said3d = true; this.hint.hide(); void this.sound.hintSay(HINT_VOICES['glass-3d']) }
    this.post.setAnaglyph(this.anaglyph)
    // 3-D draws the scene twice and may have pushed the resolution down: start again from full
    this.scale = 1
    this.slowFor = this.fastFor = 0
    this.resize()
    if (!this.anaglyph) this.sky.eyeShift.value = 0
    return this.anaglyph
  }
  private tmpV = new THREE.Vector3()
  private tmpV2 = new THREE.Vector3()
  private tmpV3 = new THREE.Vector3()
  private clock = new THREE.Timer()
  private elapsed = 0
  paused = false

  constructor(private canvas: HTMLCanvasElement, cfg: GlobeConfig) {
    this.cfg = { ...cfg }
    this.renderer = new THREE.WebGPURenderer({
      canvas,
      antialias: QUALITY.antialias,
      trackTimestamp: GPU_TIME, // (testing: GPU time per frame)
      forceWebGL: FORCE_WEBGL,
    })
    this.renderer.setPixelRatio(this.basePixelRatio())
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 0.92
    this.shake = new ShakeInput(canvas, this.physics, () => this.unitsPerPixel())
  }

  // ---- the secret scenes (empty globes for now: only how they are found) ----
  /** Polar Express: the globe brought down onto the floor this many times, each within `polarWindow` s of the first */
  polarHits = 3
  polarWindow = 5
  /** how hard the ground shakes as the train passes (globe rattle, balls on the floor hop) */
  trainShake = 1
  private trainShakeK = 0
  /** the train going by: the picture trembles this much (px, at full shake), and the trees in the backdrop bend this far after it */
  trainTremor = 6
  trainBend = 0.12
  trainBendGlobe = 1
  private trainTrembling = false
  /** how straight down a knock must be: sideways speed at most this × the downward speed */
  polarStraight = 0.5
  /** how high (globe radii) it must have been lifted since the last knock */
  polarLift = 0.08
  private polarTimes: number[] = []
  /** the knock hint (Santa: the night train…): it waits until a second knock is too late — then it is said, once a visit to
   *  a scene */
  private knockHintAt = -1
  /** the scene the knock hint was last said in ('' once another scene comes: it may be said again there) */
  private knockHintIn = ''
  /** the scene the yellow brick road's hint was said in (said once a visit: not again until another scene has come) */
  private spinHintIn = ''
  private voiceScene = ''
  /** Home Alone: away from the tab at least this long (s), and on coming back the scene has changed */
  homeAway = 2
  private hiddenAt = -1
  private homePending = false
  /** Scrooge: the idle smoke's visit that brings him (the third) */
  scroogeVisits = 3
  private seanceVisits = 0
  /** when the window was last shaken up and down (s, performance clock): the globe it knocks about is not a bell */
  windowShookAt = -1e9
  /** the hidden ornaments let go by shaking the window: Santa, surprised (his recorded line, if there is one) */
  ropesFell() {
    this.foundSecret('E02')
    this.hint.hide()
    const url = HINT_VOICES.shake
    if (url) void this.sound.hintSay(url)
  }
  /** a landing on the floor; true when it was a clean knock (lifted and brought straight down — the glass rings) */
  /** BELIEVE being punched into the ticket: seconds since it began (−1: not) */
  private believeT = -1
  /** how long the word takes to be punched in (s) */
  believeTime = 2.4
  private believeStep(dt: number) {
    if (this.cfg.scene !== 'polar') { this.believeT = -1; TICKET.believe.value = 0; return } // (left: a clean ticket next time)
    if (this.believeT < 0) return
    const before = TICKET.believe.value
    this.believeT += dt
    const k = Math.min(1, Math.max(0, (this.believeT - 0.5) / this.believeTime)) // (after a beat: the bell has dropped)
    TICKET.believe.value = k
    if (Math.floor(k * 7) > Math.floor(before * 7)) this.sound.knock(0.22, false) // (a punch for each letter)
  }
  private polarHit(hit: number): boolean {
    const ph = this.physics, now = this.elapsed
    if (this.tutorial.active && !this.tutorial.knockOk) { this.polarTimes = []; ph.peakSinceLand = 0; return false } // (the lesson: no knocks count — but for its step IV, which teaches them)
    // (a knock that comes of the browser window being shaken about is not a ring of the bell: no hint, no count)
    const t = performance.now() / 1000
    if (t - this.shake.windowMovedAt < 1.5 || t - this.windowShookAt < 1.5) { this.polarTimes = []; ph.peakSinceLand = 0; return false }
    const lift = ph.peakSinceLand, side = ph.landedSide
    ph.peakSinceLand = 0
    if (hit < 0.12) return false // (a real knock on the floor, not a settle)
    // only a clean knock counts: brought straight down (little sideways speed) after being lifted
    // clearly off the floor, and not a bounce of the last one. Anything else — a shake — starts over.
    const last = this.polarTimes[this.polarTimes.length - 1] ?? -1e9
    if (side > hit * 1.2 * this.polarStraight || lift < this.polarLift) { this.polarTimes = []; return false }
    if (this.cfg.scene === 'modelhouse' && !this.beetleDone) return this.beetleKnock(now) // (the Model House: knocks call him, not the train — until he has come; then the train again)
    if (now - last < 0.25) return true
    this.polarTimes = this.polarTimes.filter((t) => now - t < this.polarWindow)
    this.polarTimes.push(now)
    if (this.phase === 'idle' && !this.logoMode && !LITE && !this.quietPage) this.motionRibbons.knock(this.polarTimes.length, this.polarHits) // (rings round the glass, one more for each knock in the run)
    // the glass rings as it is knocked down: the hint waits — said only if no second knock comes in time
    if (!this.polarFound && this.polarTimes.length === 1) this.knockHintAt = now + this.polarWindow
    else if (this.polarTimes.length >= 2) this.knockHintAt = -1
    { // a knock short of the train: the ground trembles, more for each; one short, its whistle far off (and the northern lights)
      const n = this.polarTimes.length
      if (NEAR_MISS.on && n < this.polarHits && this.cfg.scene !== 'polar' && this.phase === 'idle' && this.polarT < 0 && !this.tutorial.active) {
        const k = (n / this.polarHits) * NEAR_MISS.knockShake
        if (this.landShakeT < 0 || this.landShakeK < k) { this.landShakeT = 0; this.landShakeK = k }
        if (n === this.polarHits - 1 && NEAR_MISS.knockWhistle > 0) this.sound.farWhistle(NEAR_MISS.knockWhistle, 1.6)
      }
    }
    if (this.polarTimes.length >= this.polarHits && this.cfg.scene !== 'polar' && this.phase === 'idle' && this.twistT < 0 && this.polarT < 0 && this.wonkaT < 0) {
      this.polarTimes = []
      this.flashFree = true; this.noFlashFor = 0; this.polarT = 0
      if (LITE) this.prepare(peekRandom(this.cfg).scene) // (a phone: the train goes by, and the next ordinary scene comes in its white — built now)
      this.polarFound = true
      { this.hint.hide(); const url = HINT_VOICES.train; if (url) void this.sound.hintSay(url) } // (Santa: the train is coming!)
      if (!LITE) { this.prepare('polar'); this.prepareOz() } // (built and compiled while the fog rolls in, so the swap costs nothing; and the hats, the conductor's cap among them — a phone never goes there)
    }
    return true
  }
  /**
   * The Polar Express arriving: dry-ice fog rolls in over the floor from both sides; far off behind
   * the trees a night train runs across, windows lit, smoke streaming back; its headlight swings round
   * toward us and blazes — white — and out of the white, the engine itself stands in the globe. The
   * fog lingers, then thins away.
   */
  private polarT = -1
  // ---- the Model House: knocked down on the floor three times, his name said once a knock ----
  /** most seconds between one knock and the next for them to count as one calling */
  beetleWindow = 3
  /** how dark the room goes while the snakes are out (0 → 1), and how long it takes to fall and rise (s) */
  snakeDark = 0.8
  /** …and how hard the picture trembles while they are (px) */
  snakeShake = 4
  private screenShook = false
  snakeFade = 0.5
  private snakeK = 0
  private beetleTimes: number[] = []
  /** he has been called in this visit to the Model House: knocks go back to calling the train */
  private beetleDone = false
  /** a clean knock on the floor in the Model House: the next of the three voices, and on the third, he comes */
  private beetleKnock(now: number): boolean {
    const last = this.beetleTimes[this.beetleTimes.length - 1] ?? -1e9
    if (now - last < 0.25) return true // (a bounce of the last knock)
    if (now - last > this.beetleWindow) this.beetleTimes = []
    this.beetleTimes.push(now)
    const n = this.beetleTimes.length, url = (HINT_VOICES as Record<string, string | undefined>)['beetle' + n]
    if (url) { this.hint.hide(); void this.sound.hintSay(url) }
    this.hintRibbon.used('globe') // (begun: no more cue this visit)
    if (n === 2) (this.current?.userData.jump as (() => void) | undefined)?.() // (the house jumps)
    if (n >= 3) { this.beetleTimes = []; this.beetleSummon() }
    return true
  }
  /** the third knock: his sequence (to be built) */
  beetleSummon() {
    this.beetleDone = true
    this.foundSecret('E32') // (a secret: the three knocks answered)
    this.baubles.hop(this.beetleHop) // (and the balls on the floor jump with fright)
    ;(this.current?.userData.scare as (() => void) | undefined)?.() // (the house cowers: lights out, door open, band creeping)
    this.sound.snakeStart()
    this.stripeSnakes.onBreak = (_up, at) => this.sound.snakeBreak(_up, Math.max(-1, Math.min(1, (at.x - this.globe.group.position.x) * 1.2)))
    const g = this.globe.group, s = g.scale.x
    this.stripeSnakes.start(g.position, GLOBE.radius * s, g.position.y + BASE_BOTTOM * g.scale.y) // (striped snakes, out of the table and round the glass)
    window.dispatchEvent(new CustomEvent('sf-beetle'))
  }
  /** the Polar Express is arriving (up to just after the swap): no other trigger may start meanwhile */
  private get polarBusy() { return this.polarT >= 0 && this.polarT < this.polarEnd }
  /** debug: start it now */
  // ---- Willy Wonka: the three chiming ornaments, low, middle, high, played well three times over ----
  /** how many times the three notes must be played in order */
  wonkaRounds = 3
  /** each round of the three notes played right rings louder: this much more each time (0.6 = +60%) */
  wonkaLouder = 0.6
  /** how loud a note rings now: louder for every round already played right, when it is the right next note */
  private wonkaLoud(c: number) { return c === this.wonkaSeq && this.cfg.scene !== 'wonka' ? 1 + this.wonkaDone * this.wonkaLouder : 1 }
  private wonkaSeq = 0
  private wonkaDone = 0
  private wonkaCue: WonkaCue | null = null
  private wonkaT = -1
  private gobsOut = false
  /** Wonka: what Santa says as the figure steps into the doorway */
  safeGreetText = 'Hello, my friend… the snow tastes of sugar in here.'
  /** Wonka: the safe-door beside the globe (99, 44, 100), and the number shown over its dial while the pointer is on it */
  /** Santa's line as the tornado takes the Oompa-Loompas up: this long after it starts (s) */
  wonkaTornadoSayAfter = 1.2
  /** the melody played: how long it rains gobstoppers before the white and Wonka's world (s; 0 = straight in, raining after) */
  wonkaRain = 2.2
  /** the plasma globe broken and out: how dark the room goes (0 … 1) */
  plasmaOffDark = 0.85
  private plasmaDarkK = 0
  /** midnight in the crooked clock: how far the room has gone dark (0 … CROOKED.dark) */
  private midnightDark = 0
  private lessonDark = 0
  private handledAt = -1e9
  /** the lesson's first globe: empty until the first shake */
  private emptyGlobe = false
  private tutorialFill() { if (this.emptyGlobe) { this.emptyGlobe = false; this.heroShown(true) } }
  /** the woods' central tree (and its star): hidden for the lesson's first globe */
  private heroShown(on: boolean) { for (const o of ((this.current?.userData.hero as THREE.Object3D[] | undefined) ?? [])) o.visible = on }
  readonly safe = new WonkaSafe()
  /** Wonka: giant swirl lollipops planted round the globe */
  readonly lollipops = new Lollipops()
  /** Wonka's world coming in: the swirl */
  readonly swirlIn = new SwirlIn()
  /** the menu opening: a shockwave out from the globe (render/shockwave.ts) */
  readonly shockwave = new Shockwave()
  /** the scene inside jumps when the globe is set down hard (core/feel.ts) */
  readonly startle = new Startle()
  /** doing almost the right thing: the world shows it noticed (core/near-miss.ts) */
  readonly nearMiss = new NearMiss()
  /** the window shaken, but not quite enough (k: how close, 0 … 1): the picture jolts and the frame almost tips over */
  windowAlmost(k: number) {
    if (!NEAR_MISS.on || this.tutorial.active || this.phase !== 'idle' || LITE) return
    const j = k * NEAR_MISS.windowJolt
    if (this.landShakeT < 0 || this.landShakeK < j) { this.landShakeT = 0; this.landShakeK = j }
    this.nearMiss.frameKick(k)
  }
  private tipWas = 0
  /** the note ornaments' glow: wanted, and as it is now (low · middle · high) */
  private noteLitT = new THREE.Vector3()
  private noteLitNow = new THREE.Vector3()
  /** each film's own way of looking: Nightmare askew, Wonka floating, Polar pushing in… (render/film-camera.ts) */
  readonly filmCam = new FilmCamera()
  private startleY = 0
  private menuOpenedAt = -1e9
  private menuSmokeK = 0
  private swirlSceneWas = ''
  private saySceneWas = ''
  private moonHome: { x: number; y: number } | undefined
  /** the real time since the last frame drawn (s) */
  private lastRaw = 0
  /** the Nightmare's extras compiled ahead (once, from the crooked clock) */
  private nightmareWarm = false
  /** the NeverEnding Story: Santa's "is this a dream?" this long after the scene comes (s) */
  neverendingSayAfter = 1.5
  private safeDragY: number | null = null
  private safeStep() {
    const on = this.cfg.scene === 'wonka' && !this.logoMode && !this.titleMode && SAFE.on
    this.safe.group.visible = on
    if (on) { const g = this.globe.group; this.safe.place(g.position, GLOBE.radius * g.scale.x) }
  }
  /** Wonka: dragging up and down on the safe's dial turns it (taken before anything else sees the press: the globe is not grabbed) */
  private safeDrag() {
    const opts = { capture: true }
    addEventListener('pointerdown', (ev) => {
      if (this.tutorial.active || this.cfg.scene !== 'wonka' || !this.safe.over(ev.clientX, ev.clientY, this.camera)) return
      ev.stopImmediatePropagation(); ev.preventDefault()
      this.safeDragY = ev.clientY
    }, opts)
    addEventListener('pointermove', (ev) => {
      if (this.safeDragY === null) return
      ev.stopImmediatePropagation()
      this.safe.scroll(ev.clientY - this.safeDragY, SAFE.dragPerNumber); this.safeDragY = ev.clientY
    }, opts)
    const end = (ev: PointerEvent) => { if (this.safeDragY === null) return; ev.stopImmediatePropagation(); this.safeDragY = null }
    addEventListener('pointerup', end, opts); addEventListener('pointercancel', end, opts)
  }
  /** the about sign's links, breathed on the glass under its words: a press on one opens it (taken before anything
   *  else sees it, so the sign does not close and the globe is not grabbed); the pointer a hand over one */
  private aboutLinkPress() {
    const at = (e: PointerEvent) => this.infoOpen ? this.glassLesson.linkAt(e.clientX, e.clientY, this.globe.mist, this.camera, GLOBE.radius, this.renderer.domElement) : null
    addEventListener('pointerdown', (e) => {
      const href = at(e)
      if (!href) return
      e.stopImmediatePropagation(); e.preventDefault()
      window.open(href, '_blank', 'noopener')
    }, { capture: true })
    let hand = false
    addEventListener('pointermove', (e) => { const on = !!at(e); if (on !== hand) { hand = on; if (on) document.body.dataset.link = ''; else delete document.body.dataset.link } }, { passive: true })
  }
  /** the Christmas balls have rained down (it happens once) */
  private ballsFell = false
  /** the first note's hint: said only if no note follows within this long (s) */
  notesHintWait = 2
  private noteStamp = 0
  private wonkaNote(c: number) {
    if (this.tutorial.active) return // (the lesson: nothing but it)
    // (no hurry: only the order counts, however long between the notes)
    if (c === this.wonkaSeq) this.wonkaSeq++
    else { this.wonkaDone = 0; this.wonkaSeq = c === 0 ? 1 : 0; this.noteLitT.set(0, 0, 0); this.noteLitNow.set(0, 0, 0) } // (a wrong note: start again — from it, if it is the first; every glow out at once)
    // (each right note's ornament lit, and kept lit, until the tune breaks or is played through)
    // (only once all three note ornaments have come down: while one still hangs hidden up high, none of them lights)
    if (NEAR_MISS.on && this.sky.allRevealed) { const s = this.wonkaSeq; this.noteLitT.set(s >= 1 ? 1 : 0, s >= 2 ? 1 : 0, s >= 3 ? 1 : 0) }
    const stamp = ++this.noteStamp
    // the right note: a ribbon at once round the next one in the tune (its ball, or its rope while it still hangs hidden),
    // until Wonka has been found
    if (this.wonkaSeq >= 1 && this.wonkaSeq <= 2 && !this.filmsFound.has('wonka') && this.cfg.scene !== 'wonka' && !this.quietPage) {
      const next = this.wonkaSeq, at = this.sky.noteCue(next)
      if (at) this.hintRibbon.ring(at.x, at.y, at.r, () => { const p = this.sky.noteCue(next); return p ? { x: p.x, y: p.y } : null })
    }
    // the right first note, at the very start: a hint of what the right order opens, until Wonka has been found —
    // but only if no other note follows it within `notesHintWait` s (someone already playing on needs no hint)
    if (this.wonkaSeq === 1 && this.wonkaDone === 0 && !this.wonkaFound && this.cfg.scene !== 'wonka' && this.sky.allRevealed) // (not before the hidden ornaments have come down)
      setTimeout(() => { if (stamp === this.noteStamp && this.wonkaSeq === 1 && !this.wonkaFound && this.cfg.scene !== 'wonka') this.hint.show(this.notesHintText, true, 'notes') }, this.notesHintWait * 1000)
    if (this.wonkaSeq < 3) return
    this.wonkaSeq = 0
    // the first rounds, outside his scene: a line of the film comes up, in a burst of dust (and is spoken, if its clip is there)
    if (this.wonkaDone + 1 < this.wonkaRounds && this.cfg.scene !== 'wonka') {
      const line = WONKA_CUE.lines[this.wonkaDone]
      if (line) {
        ;(this.wonkaCue ??= new WonkaCue()).show(line, [this.wonkaDone + 1, this.wonkaRounds]) // (the rounds, over the line: one box filled, then two, of three)
        this.sound.wonkaChord()
        this.sound.voice(voiceUrl(this.wonkaDone + 1), 0.35)
      }
    }
    if (++this.wonkaDone >= this.wonkaRounds && this.wonkaT < 0 && this.cfg.scene !== 'wonka' && this.phase === 'idle' && !this.changing) {
      this.wonkaDone = 0
      this.flashFree = true; this.noFlashFor = 0; this.wonkaT = 0; this.oompaSaid = false
      this.wonkaFound = true
      this.wonkaSwapped = false
      this.prepare('wonka') // (built while the white comes up)
      this.prepareOz()
    }
  }
  /** debug: where the Willy Wonka sequence stands — the next chime wanted (0 … 2) and the rounds played */
  wonkaProgress() { return { next: this.wonkaSeq, done: this.wonkaDone, rounds: this.wonkaRounds } }
  /** debug: one of the trigger's captions */
  wonkaCuePreview(i: number) { (this.wonkaCue ??= new WonkaCue()).show(WONKA_CUE.lines[i]); this.sound.wonkaChord(); this.sound.voice(voiceUrl(i + 1), 0.35) }
  /** debug: Méliès' moon (the rocket scene) now */
  /** the rocket has struck the moon: Méliès' own picture, Le Voyage dans la Lune (the palette ornament, E35, only now) */
  get meliesStruck() { return this.cfg.scene === 'rocket' && this.sky.struckFor >= 0 }
  /** the Méliès title card in the globe is not the scene being busy: the hand is free */
  private get handFree() { return this.phase === 'idle' && !this.changing && this.filmTitle.settled && !this.filmOwed } // (the bell's scene — logoMode — is a scene like any other: no waiting cursor in it)
  /** Oz: the emeralds washed green (a colour the moon's cord gives once E35 is found), for as long as the scene is up */
  gemsGreen = false
  /** the Polar Express: the ticket washed gold (the same, once E35 is found), for as long as the scene is up */
  ticketGold = false
  /** the Nightmare: the coffin's ribbon red and the pumpkin orange (the same, once E35 is found) */
  nightColour = false
  /** Home Alone: the lights outside the house red, the windows yellow (the same, once E35 is found) */
  houseColour = false
  /** Willy Wonka: the bar, its chocolate and golden ticket in colour, the hat rust-red (the same, once E35 is found) */
  wonkaColour = false
  /** the NeverEnding Story: the hourglass and the candles in colour (the same, once E35 is found) */
  neverColour = false
  private goldBox = new THREE.Box3()
  private goldV = new THREE.Vector3()
  /** debug: the moon's cord gives its colours (the emeralds in Oz…) as if the Méliès print had been coloured (E35) */
  coloursAlways = false
  meliesNow() { if (this.cfg.scene !== 'rocket') { this.logoMode = this.titleMode = false; this.swapNow('rocket') } }
  /** debug: the Tin Man's scene (Oz) now, without the tornado */
  ozNow() {
    if (this.cfg.scene === 'emerald' || this.changing) return // (never over another scene's change: they would swap back and forth)
    this.ozFound = true
    this.prepareOz(); this.prepare('emerald')
    Promise.all([this.preparedReady, this.hatReady]).then(() => { if (this.changing) return; this.logoMode = this.titleMode = false; this.swapNow('emerald') })
  }
  /** debug: Wonka now */
  private wonkaSwapped = false
  /** some scene change under way (a flash, the tornado, the train): no other may start over it */
  /** leaving a film by shaking it: time since the flash began (−1 = not), how long the white takes to come up, and to clear (s) */
  private filmExitT = -1
  /** the window shaken side to side: in Home Alone the paint cans are let go (true if they were) */
  dropCans() { const ok = !this.tutorial.active && this.cans.group.visible && this.cans.drop(); if (ok) this.foundSecret('E18'); return ok } // (a secret: the paint cans let go)
  /** debug: Home Alone now (as if the tab had been left from the House) */
  homeAloneNow() { if (this.cfg.scene !== 'homealone' && !this.changing) { this.homePending = true; this.homeForced = true } }
  private homeForced = false
  /** a phone: a ribbon showing a gesture — 'spin' round the base (the globe turned as it touches), 'lift' up round the glass
   *  (the globe hopping) — only while the scene is at rest */
  liteRibbon(kind: 'spin' | 'lift') {
    if (this.phase !== 'idle' || this.changing || this.titleMode || this.logoMode || this.physics.holding) return false
    const t = this.filmTarget(kind === 'spin' ? 'emerald' : 'polar')
    if (!t || !this.hintRibbon.ringTarget({ ...t, key: 'lite-' + kind }, this.camera)) return false
    if (RIBBON_MOVE.on) { if (kind === 'spin') this.ribbonSpinT = -ribbonContact(); else this.ribbonHopT = -ribbonHopAt() }
    return true
  }
  /** debug: shake out of the film now */
  filmExitNow() {
    if (!(SECRET_SCENES.includes(this.cfg.scene) || this.titleMode) || this.filmExitT >= 0) return
    this.filmExitT = 0
    if (FOUND_FILMS.includes(this.cfg.scene)) this.filmExit.shookOut() // (counted: the 'how to leave' line stops after a couple)
    this.exitHold = Math.min(this.beatWait, Math.max(0, this.sound.untilBeat())) // (the cut lands on the music's beat)
    // (a film's sequence still running ends here, or it would pull its scene back: the Polar Express runs on for a while after its change)
    if (this.polarT >= 0) { this.polarT = -1; this.post.trainDim.value = 0; this.trainDustK = 0; this.world.steamT.value = -1; this.sky.trainOn.value = this.sky.trainGlow.value = 0; this.trainShakeK = 0 }
  }
  filmExitIn = 0.08
  filmExitOut = 0.7
  /** a scene brought in under a white flash (Home Alone): time since the flash began (−1 = not), and which */
  private flashToT = -1
  private flashTo: SceneId | null = null
  private flashToStep(dt: number) {
    if (this.flashToT < 0) return
    if (LITE && this.flashTo && (SECRET_SCENES.includes(this.flashTo) || this.flashTo === 'rocket')) { this.flashToT = -1; this.flashTo = null; return } // (lite: no film comes in under a flash)
    const t0 = this.flashToT, t = (this.flashToT += dt), IN = Math.max(0.01, this.filmExitIn), OUT = Math.max(0.05, this.filmExitOut)
    this.post.blind.value = t < IN ? Math.max(t / IN, this.midnightBlack) : Math.max(0, 1 - (t - IN) / OUT) // (out of midnight's black: it does not lift before the Nightmare is there)
    // (after the swap flashTo is still set until it ends: into the Nightmare, a black flash, not a white one)
    this.post.blindTone.value = this.flashTo === 'nightmare' ? 0 : 1.25
    if (t0 < IN && t >= IN && this.flashTo) { this.logoMode = this.titleMode = false; this.swapNow(this.flashTo); this.snow.scatter() }
    if (t >= IN + OUT) { this.flashToT = -1; this.flashTo = null; this.post.blind.value = 0; this.post.blindTone.value = 1.25; this.midnightBlack = 0 }
  }
  /**
   * Each film's light, on arrival: the pool round the globe changes for a few seconds and settles back. The Polar Express
   * comes in cold (a tighter, paler pool, the edges falling darker); the House warm (a brighter pool that flickers like
   * a fire); Home Alone with a stronger flicker; Wonka sweet (bright and wide); Oz opens out; the NeverEnding Story
   * draws in; Méliès' moon brightens when it is struck.
   */
  private lightCue(dt: number) {
    const s = this.cfg.scene
    if (s !== this.cueScene) {
      this.cueScene = s
      // Santa, as Home Alone is revealed: his line, `homeSayAfter` s after (if the House is still Home Alone by then)
      if (s === 'nightmare' && HINT_VOICES.nightmare) setTimeout(() => { if (this.cfg.scene === 'nightmare') { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.nightmare) } }, this.nightmareSayAfter * 1000)
      if (s === 'homealone' && HINT_VOICES.homealone) setTimeout(() => { if (this.cfg.scene === 'homealone') { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.homealone) } }, this.homeSayAfter * 1000)
      // …and as the Tin Man's Oz is revealed, `ozSayAfter` s after
      if (s === 'emerald' && HINT_VOICES.oz) setTimeout(() => { if (this.cfg.scene === 'emerald') { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.oz) } }, this.ozSayAfter * 1000)
      if (['polar', 'cabin', 'homealone', 'wonka', 'emerald', 'neverending'].includes(s)) { this.cueKind = s; this.cueT = 0 }
    }
    const cue = this.post.focusCue.value
    // the evening: dimmer and narrower as the minutes go by (to a floor), the pool wandering slowly about the globe
    const E = this.evening, ev = E.on ? Math.min(1, this.elapsed / (E.minutes * 60)) : 0
    const evX = -E.dim * ev, evZ = E.dim * 0.5 * ev
    this.eveningAt.set(Math.sin(this.elapsed / 47) * E.wander * (0.4 + 0.6 * ev), Math.sin(this.elapsed / 61 + 1) * E.wander * 0.5 * (0.4 + 0.6 * ev))
    if (this.cueT < 0 || !this.cueKind) { cue.set(evX, 0, evZ); return }
    const t = (this.cueT += dt), T = this.cueTime
    const env = Math.min(1, t / 0.6) * (t > T - 1.6 ? Math.max(0, (T - t) / 1.6) : 1)
    const fl = Math.sin(t * 11) * 0.5 + Math.sin(t * 17.3 + 1) * 0.3 + (Math.sin(t * 5.1) > 0.8 ? -0.6 : 0)
    const k = this.cueKind
    if (k === 'polar') cue.set(-0.06, -0.3, 0.18)
    else if (k === 'cabin') cue.set(0.12 + 0.06 * fl, 0.12, 0)
    else if (k === 'homealone') cue.set(0.16 + 0.12 * fl, 0.15, 0.05)
    else if (k === 'wonka') cue.set(0.2, 0.4, -0.1)
    else if (k === 'emerald') cue.set(0.12, 0.65, -0.15)
    else if (k === 'neverending') cue.set(0.08, -0.25, 0.3)
    else if (k === 'melies') { cue.set(0.05, 0.1, 0.1); this.sky.moonLit.value = Math.max(this.sky.moonLit.value, 0.7 * env) }
    cue.multiplyScalar(env).add(this.tmpV.set(evX, 0, evZ))
    if (t >= T) { this.cueT = -1; this.cueKind = null; cue.set(evX, 0, evZ) }
  }
  private filmExitStep(dt: number) {
    if (this.filmExitT < 0) return
    if (this.exitHold > 0) { this.exitHold -= dt; return }
    const t0 = this.filmExitT
    const t = (this.filmExitT += dt), IN = Math.max(0.01, this.filmExitIn), OUT = Math.max(0.05, this.filmExitOut)
    this.post.blind.value = t < IN ? t / IN : Math.max(0, 1 - (t - IN) / OUT)
    if (t0 < IN && t >= IN) { // (at the white's height: an ordinary scene, a new backdrop, all at once)
      const next = randomize(this.cfg)
      this.shake.release() // (let go of, as with any change of scene)
      this.applyAll(next, true)
      this.cfg = next
      this.onChange(this.config)
      this.sky.seed.value = Math.random() * 100 // (a new backdrop too, at once: the white hides the change)
      this.filmTitle.hide(); this.filmOwed = null // (and the film's title goes with it)
      this.snow.scatter()
      this.cooldown = Math.max(this.cooldown, 2)
    }
    if (t >= IN + OUT) { this.filmExitT = -1; this.post.blind.value = 0 }
  }
  get changing() { return this.wonkaT >= 0 || this.twistT >= 0 || this.polarBusy || this.nesT >= 0 || this.filmExitT >= 0 || this.flashToT >= 0 || this.dramaT >= 0 }
  wonkaNow() { if (this.tutorial.active) return; if (this.wonkaT < 0 && this.twistT < 0 && !this.polarBusy && this.nesT < 0 && this.cfg.scene !== 'wonka') { this.wonkaT = 0; this.wonkaFound = true; this.wonkaSwapped = false; this.oompaSaid = false; this.prepare('wonka'); this.prepareOz() } }
  /** the melody played, the gobstoppers raining: how hard the picture shakes (px), how far out of focus it drifts, how strong the swirl gathers before the change */
  wonkaShakePx = 6
  wonkaBlur = 0.6
  wonkaTwirl = 0.6
  /** the film's own music, while its scene is in the globe (also under its title, the first time: see tick) — lifted
   *  `titleMusic` × while the title is up, easing back to its own level over `titleMusicBack` s once the scene is there */
  titleMusic = 4
  titleMusicBack = 3
  private filmMusic(dt = 1 / 60) {
    { const want = this.filmTitle.revealingNow ? this.titleMusic : 1, b = this.sound.musicBoost
      this.sound.musicBoost = want > b ? want : b + (want - b) * (1 - Math.exp(-dt * 3 / Math.max(0.1, this.titleMusicBack))) }
    const oz = this.cfg.scene === 'emerald' && !this.logoMode && !this.titleMode
    const moon = this.cfg.scene === 'rocket' && !this.logoMode && this.sky.struckFor >= 0.3 // (from the moment the capsule strikes)
    const wonka = this.cfg.scene === 'wonka' && !this.logoMode && !this.titleMode
    const fantasia = this.cfg.scene === 'neverending' && !this.logoMode && !this.titleMode
    const express = this.cfg.scene === 'polar' && !this.logoMode && !this.titleMode
    const halloween = this.cfg.scene === 'nightmare' && !this.logoMode && !this.titleMode
    const home = this.cfg.scene === 'homealone' && !this.logoMode && !this.titleMode
    if (oz || moon || wonka || fantasia || express || halloween || home) this.sound.musicTrack = moon ? 'voyage' : wonka ? 'golden' : fantasia ? 'fantasia' : express ? 'polar' : halloween ? 'nightmare' : home ? 'homealone' : this.sound.ozTrack // (left as it was while one fades out)
    this.sound.musicWant = oz || moon || wonka || fantasia || express || halloween || home ? 1 : 0
  }
  private wonkaStep(dt: number) {
    if (this.wonkaT < 0) return
    const t0 = this.wonkaT, t1 = (this.wonkaT += dt)
    // the melody played: first it rains Everlasting Gobstoppers — out of the sky, bouncing and rolling round the globe —
    // and only once they are down does the white come and Wonka's world with it (they are still there when it clears)
    const R = Math.max(0, this.wonkaRain)
    if (t0 === 0) { this.baubles.scatterGobs(this.camera, this.globe.group.position); if (R > 0) this.sound.wonkaChord() }
    const t = t1 - R // (the flash's own clock, as it was)
    // while the gobstoppers rain: the picture shakes, harder and harder, it drifts out of focus, and the swirl of
    // Wonka's world begins to gather — the change is coming
    {
      const k = R > 0 ? Math.min(1, t1 / R) : 1, on = t < 0.35 && !this.wonkaSwapped
      const amp = on ? this.wonkaShakePx * Math.pow(k, 1.5) : 0
      this.canvas.style.transform = amp > 0.05 ? `translate(${(Math.random() - 0.5) * amp}px, ${(Math.random() - 0.5) * amp}px)` : ''
      this.post.soft.value = on ? this.wonkaBlur * k * k : 0
      this.swirlIn.pre = on ? this.wonkaTwirl * Math.max(0, (k - 0.45) / 0.55) ** 2 : 0
    }
    // a white flash, and under it the scene changes
    this.post.blind.value = t < 0 ? 0 : Math.min(1, t / 0.25) * (1 - ease((t - 0.6) / 0.8))
    if (t > 0.35 && !this.wonkaSwapped) {
      this.wonkaSwapped = true // (once: whatever comes after is not undone)
      this.logoMode = this.titleMode = false
      this.swapNow('wonka')
      this.gobsOut = true // (the shower that came before: they stay on its floor)
    }
    // Santa, on the Oompa-Loompas: `oompaSayAfter` s after the world is revealed
    if (this.wonkaSwapped && !this.oompaSaid && t > 0.35 + this.oompaSayAfter) { this.oompaSaid = true; this.hint.hide(); const url = HINT_VOICES.oompa; if (url) void this.sound.hintSay(url) }
    if (t > 1.5 && (this.oompaSaid || !HINT_VOICES.oompa)) { this.wonkaT = -1; this.post.blind.value = 0; this.swirlIn.pre = 0 }
    else if (t > 1.5) this.post.blind.value = 0
  }
  /** The NeverEnding Story: an ∞ drawn on the glass with the pointer — found in the line left on it */
  private infinity = new InfinityGesture()
  private nesT = -1
  /** the button is held and the hand is drawing on the glass (loops), not shaking it */
  private signDrawing = false
  /** the line on the glass so far (from the mouse trail): is it an ∞? Then the sign fogs up on the glass, a flash, and the scene */
  drawnOnGlass(stroke: readonly { x: number; y: number; t: number }[]) {
    if (this.tutorial.active) return
    if (stroke) return // (the ∞ no longer opens the NeverEnding Story: falling asleep under the idle smoke does)
    if (this.nesT >= 0 || this.wonkaT >= 0 || this.twistT >= 0 || this.polarBusy || this.phase !== 'idle') { this.infinity.info = `not looking: ${this.phase !== 'idle' ? 'phase ' + this.phase : 'a scene change is under way'}`; return }
    const circle = this.globeCircle()
    if (circle && this.infinity.feed(stroke, circle, performance.now() / 1000)) this.neverendingNow()
  }
  neverendingNow() {
    if (this.changing) return // (in its own scene too: the sign is breathed on the glass again, and the flash)
    this.flashFree = true; this.noFlashFor = 0; this.nesT = 0
    if (this.cfg.scene !== 'neverending') this.prepare('neverending') // (built while the sign fogs up)
    this.fogSign.show()
  }
  /** the sign written on the glass, drawn over it (bent over its curve) */
  private fogSign = (() => { const f = new FogSymbol(() => this.globeCircle()); f.project = (u, v) => this.glassPoint(u, v); f.onWrite = (speed, pan) => this.sound.smear(speed, pan); return f })() // (the fingers write with the pointer's sound on the glass)
  /** a point on the outside of the glass, `u` round and `v` up from the middle we look at (radians): where it shows, and how squarely it faces us */
  private glassPoint(u: number, v: number) {
    const C = this.globe.group.position, cam = this.camera.position, d = this.tmpV.subVectors(cam, C)
    const az = Math.atan2(d.x, d.z), el = Math.atan2(d.y, Math.hypot(d.x, d.z))
    const lat = el + v, lon = az + u / Math.max(0.3, Math.cos(el))
    const R = 1.005
    const px = C.x + R * Math.cos(lat) * Math.sin(lon), py = C.y + R * Math.sin(lat), pz = C.z + R * Math.cos(lat) * Math.cos(lon)
    const nx = px - C.x, ny = py - C.y, nz = pz - C.z, vx = cam.x - px, vy = cam.y - py, vz = cam.z - pz
    const f = (nx * vx + ny * vy + nz * vz) / (Math.hypot(nx, ny, nz) * Math.hypot(vx, vy, vz))
    const s = this.tmpV.set(px, py, pz).project(this.camera)
    return { x: (s.x * 0.5 + 0.5) * innerWidth, y: (0.5 - s.y * 0.5) * innerHeight, f: Math.max(0, f) }
  }
  /** debug: play the sign on the glass again, alone (no flash, no change of scene) */
  fogReplay() { if (this.nesT < 0) this.fogSign.show() }
  private nesStep(dt: number) {
    if (this.nesT < 0) return
    const t = (this.nesT += dt), F = this.fogSign.length // (the sign written and held: then the flash)
    if (t > F) {
      this.fogSign.hide()
      this.post.blind.value = Math.min(1, (t - F) / 0.25) * (1 - ease((t - F - 0.6) / 0.8))
      if (t > F + 0.35 && this.cfg.scene !== 'neverending' && this.twistT < 0 && this.wonkaT < 0) { this.logoMode = this.titleMode = false; this.swapNow('neverending') }
    }
    if (t > F + 1.5) { this.nesT = -1; this.post.blind.value = 0 }
  }
  polarNow() { if (this.tutorial.active) return; if (this.polarT < 0 && this.twistT < 0 && this.wonkaT < 0 && this.cfg.scene !== 'polar') { this.polarT = 0; this.polarFound = true; this.prepare('polar'); this.prepareOz() } }
  /** how fast the far train runs (backdrop widths per second) */
  trainSpeed = 1.1
  /** the ambience darker as the train goes by: how much (0 … 1), and from when (on its clock: the scene changes at 6.7) */
  trainDark = 0.6
  /** the dust the passing train throws up, in front of the camera */
  readonly trainDust = new TrainDust()
  /** dust hanging in the light pool behind the globe, stirred by a shake (backdrop/pool-dust.ts) */
  readonly poolDust = new PoolDust()
  private trainDustK = 0
  trainDarkFrom = 1.2
  /** seconds from the polar trigger to the scene change (the train comes, runs by and the white takes it in this time) */
  polarSwap = 2.5
  private get polarEnd() { return this.polarSwap + 1.5 }
  private polarStep(dt: number) {
    if (this.polarT < 0) return
    const SWAP = 6.7 // (the sequence as composed; played faster so it reaches its scene change at polarSwap)
    // its own clock: run up to the change at SWAP / polarSwap pace, then on in real seconds
    const k = SWAP / Math.max(0.2, this.polarSwap), clock = (s: number) => (s < this.polarSwap ? s * k : SWAP + (s - this.polarSwap))
    const r0 = this.polarT, r = (this.polarT += dt), t0 = clock(r0), t = clock(r), w = this.world, sky = this.sky
    const at = (s: number) => t0 < s && t >= s // (once, as the moment passes)
    // its sounds: the whistle far off as it comes and again as it goes, the steam let out at the reveal, then the bell
    if (at(1.4)) this.sound.farWhistle(0.8, 2.4)
    if (at(4.6)) this.sound.farWhistle(1, 1.4)
    if (at(SWAP - 0.2)) this.sound.steamHiss(1)
    if (at(SWAP + 1.2)) this.sound.bell(3, 0.8)
    // (the steam only once the engine is there: it bursts out from round it under the white)
    w.steamT.value = t > SWAP - 0.2 ? t - (SWAP - 0.2) : -1
    const running = t > 0.8 && t < SWAP
    sky.trainOn.value = running ? ease((t - 0.8) / 0.5) : 0
    sky.trainX.value = -0.9 + Math.max(0, t - 0.8) * this.trainSpeed // (left to right, as in its picture: nose first)
    sky.trainGlow.value = running ? ease((t - 5.4) / 1.2) : 0
    // the ground trembles as it goes by: up as it comes, gone as the white takes it
    this.trainShakeK = running ? ease((t - 0.8) / 1.5) * (1 - ease((t - (SWAP - 0.8)) / 0.6)) * this.trainShake : 0
    if (t < 7.9 && this.twistT < 0) this.post.blind.value = ease((t - 6.25) / 0.4) * (1 - ease((t - 6.9) / 0.8)) // (its own flash only: once it is over, or with a tornado blowing, the white is left to them)
    // the ambience darker as the train goes by — back up out of the white
    const passing = ease((t - this.trainDarkFrom) / 1.2) * (1 - ease((t - 6.5) / 0.5))
    this.post.trainDim.value = this.trainDark * passing
    this.trainDustK = passing // (and the dust it throws up, in the air before us: scenes/films/train-dust.ts)
    if (at(SWAP) && this.cfg.scene !== 'polar') this.swapNow(LITE ? peekRandom(this.cfg).scene : 'polar') // (once, at its moment: a scene that comes after is not pulled back; a phone: the next ordinary scene, not the film)
    if (r > 20 || (t > SWAP + 1.5 && this.cfg.scene !== 'polar')) { // (done — or cut short: another scene has taken over)
      this.polarT = -1
      this.post.trainDim.value = 0
      this.trainDustK = 0
      w.steamT.value = -1
      sky.trainOn.value = sky.trainGlow.value = 0
      this.post.blind.value = 0
      this.trainShakeK = 0
    }
  }
  /** straight to a scene, no blizzard (it changes unseen: under the smoke, or while the tab was away) */
  /** debug: build the scene in the globe again (after changing how it is built) */
  rebuildScene() {
    if (!this.current || this.logoMode || this.titleMode) return
    this.globe.contents.remove(this.current)
    disposeScene(this.current)
    this.current = buildScene(this.cfg.scene, this.cfg.seed)
    this.globe.contents.add(this.current)
  }
  private libraryUsed = false
  /** the NeverEnding Story's room: everything in it let go (geometry, materials) and made again from nothing, so a
   *  second visit starts as clean as the first — falling books, the tornado's frogs, the candle, the hourglass */
  private freshLibrary() {
    if (this.library) {
      this.scene.remove(this.library.group)
      this.library.group.traverse((o: any) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x: any) => x.dispose?.()) })
    }
    this.libraryUsed = false
    this.library = new Library()
    this.library.group.visible = false
    this.library.onBookHit = (hard) => this.sound.woodClack(0.3 + hard * 0.7)
    this.library.onSnuff = () => { if (this.cfg.scene === 'neverending') this.sound.puff(-0.3) } // (the candle out: 'pouff')
    // the hourglass has run out: wake from the dream — a white flash, and back where the dream began
    this.library.onDreamEnd = () => { if (this.cfg.scene === 'neverending') this.foundSecret('E22') /* (a secret: the sand run out) */; if (this.cfg.scene !== 'neverending' || this.flashToT >= 0 || this.changing) return; const to = this.dreamFrom ?? 'woods'; this.prepare(to); this.flashToT = 0; this.flashTo = to }
    this.scene.add(this.library.group)
  }
  /** the scene the NeverEnding Story was entered from (its dream ends back there) */
  private dreamFrom: SceneId | null = null
  glassBreak!: GlassBreak
  /** Oz, the glass broken: the witch's hat melts */
  readonly witchMelt = new WitchMelt()
  /** the crooked clock tower: how far the globe has turned since the last step, and midnight (−1, or seconds since it struck) */
  /** debug: set the crooked clock's hands */
  setClock(h: number, m: number) { (this.current?.userData.clock as { set(h: number, m: number): void } | undefined)?.set(h, m) }
  private clockTurn = 0
  private clockWait = 0
  private midnightT = -1
  /** midnight's bell: the camera's tilt — how far it is knocked over (rad), how fast it swings back, how soon it settles */
  readonly tollTilt = { angle: 0.07, swing: 3.2, settle: 1.1 }
  private tollT = -1
  private tollSide = 1
  /** midnight: how far the picture has gone to black (held through the flash into the Nightmare) */
  private midnightBlack = 0
  /** midnight: bats loose in the room as the dark comes down */
  readonly midnightBats = new MidnightBats()
  /** the Model House's third knock: striped snakes round the globe */
  readonly stripeSnakes = new StripeSnakes()
  /** the pirates' rain: rings opening on the wet table */
  readonly rainRipples = new RainRipples()
  private waterlineList: { x: number; z: number; r: number }[] = []
  private piratesWere = false
  /** a film's scene waiting for the black to come up over the old one (then put in under it) */
  private revealDefer: SceneId | null = null
  private revealSwapping = false
  /** the film's scene held still under the black and its title (see tick) */
  private revealHold = false
  /** Wonka's arrival swirl starts this long (s) before its reveal's ink opens (under the black) */
  swirlLead = 1
  /** the jingle: the film's music held back this long (s) under it, then it comes up */
  jingleHush = 1.2
  /** after a film's reveal: seconds its own arrival flash is still kept off */
  private noFlashFor = 0
  /** a new change has begun since the last reveal: its flash is not held back */
  private flashFree = false
  /** the black over a film's arrival, from this moment's flash */
  private coverNow(onNew = false) { this.flashFree = false; this.filmTitle.cover(this.post.blind.value, onNew) } // (onNew: the film is already in, and in sight: the black comes at once, not slowly over it)
  private rocketHitWas = false
  /** the clock menu: a found secret's picture filling the glass behind its words */
  readonly eggShot = new EggShot()
  private crookedClock(dt: number) {
    const clk = this.current?.userData.clock as { step(h: number, m: number): unknown; midnight: boolean } | undefined
    if (this.cfg.scene !== 'crooked' || !clk || this.logoMode || this.titleMode) { this.clockTurn = 0; this.midnightT = -1; if (this.flashToT < 0) { this.midnightDark = 0; if (this.midnightBlack > 0) { this.midnightBlack = 0; this.post.blind.value = 0; this.post.blindTone.value = 1.25 } } return }
    if (this.midnightT >= 0) {
      // midnight struck: the bats burst out, the room goes dark round them (over CROOKED.midnight); then a flash of light, and the Nightmare
      this.midnightT += dt
      const k = Math.min(1, this.midnightT / Math.max(0.05, CROOKED.midnight)); this.midnightDark = CROOKED.dark * k * k * (3 - 2 * k)
      // …and all the way out to black — nothing left — held black into the Nightmare's (black) flash
      this.midnightBlack = Math.pow(k, 1.5); this.post.blindTone.value = 0; this.post.blind.value = this.midnightBlack
      if (this.midnightT >= CROOKED.midnight + CROOKED.hold && !this.changing) { const to: SceneId = LITE ? peekRandom(this.cfg).scene : 'nightmare'; this.midnightT = -1; this.prepare(to); this.flashFree = true; this.noFlashFor = 0; this.flashToT = 0; this.flashTo = to } // (a phone: out of the black into the next ordinary scene, not the Nightmare)
      return
    }
    // turning the globe turns a hand, one step for each few degrees: spun to the right, the hours go on one by one;
    // spun to the left, the minute hand goes back five by five (anticlockwise)
    if (Math.abs(this.physics.spinRate) < 1e-3) { this.clockTurn *= 0.9; return }
    this.clockTurn += this.physics.spinRate * dt
    const step = (CROOKED.step * Math.PI) / 180
    this.clockWait -= dt
    // (no faster than `stepsPerSecond` steps: spun hard, the hand still goes one step at a time; the extra turn is let go)
    if (Math.abs(this.clockTurn) > step) this.clockTurn = Math.sign(this.clockTurn) * step
    while (Math.abs(this.clockTurn) >= step && this.clockWait <= 0) {
      this.clockWait = 1 / Math.max(0.2, CROOKED.stepsPerSecond)
      const right = this.clockTurn > 0
      this.clockTurn -= (right ? 1 : -1) * step
      clk.step(right ? 1 : 0, right ? 0 : -5) // (an hour on, or five minutes back: always a clean time)
      this.sound.clockStep(right)
      if (clk.midnight) { this.midnightT = 0; this.sound.toll(); this.tollT = 0; this.tollSide = Math.random() < 0.5 ? -1 : 1; this.shakeNow(0.6); this.clockTurn = 0; (clk as { burst?: () => void }).burst?.(); const g = this.globe.group; this.midnightBats.start(g.position, GLOBE.radius * g.scale.x, this.camera); break } // (and a flock of them loose in the room) // (and the bats burst out of the clock)
    }
  }
  /** Oz: the paper frog from the NeverEnding Story, carried along by its tornado — there only when Oz was reached from it */
  private ozFrog = (() => { const f = new OrigamiFrog(); f.glow.value = 0; return f })()
  private ozFrogOn = false
  private sceneWas: SceneId | null = null
  private swapNow(scene: SceneId) {
    if (this.tutorial.active) return // (the lesson: no scene changes)
    if (LITE && (SECRET_SCENES.includes(scene) || scene === 'rocket')) return // (lite, on a phone: never a film)
    // a film found for the first time: the old scene fades to black first, and only then is the film put in, under the
    // black (OLD SCENE → TITLE → NEW SCENE); see revealStep
    if (!this.rehearsing && !this.revealSwapping && scene !== 'rocket' && this.filmTitle.willReveal(scene) && this.cfg.scene !== scene) { // (Méliès' is found when the moon is struck, not when it comes)
      if (this.revealDefer !== scene) { this.revealDefer = scene; this.coverNow(); this.hintRibbon.clear() }
      return
    }
    if (scene === 'neverending' && this.cfg.scene !== 'neverending') this.dreamFrom = this.cfg.scene
    const next = { ...this.cfg, scene }
    this.applyAll(next, true)
    this.cfg = next
    this.onChange(this.config)
  }

  /** fetch all of Santa's recorded lines now, from the start (low priority: the pictures first); the films' music only
   *  later, in the background (a film opened before then fetches its own piece as it comes) */
  prefetchAudio() {
    if (!TEST.nomusic) this.sound.laterMusic([this.sound.ozTrack, 'golden', 'fantasia', 'polar', 'voyage', 'nightmare', 'homealone'])
    return this.sound.prefetchVoices(Object.values(HINT_VOICES))
  }
  async init() {
    // Home Alone: leaving — another tab (the page is hidden) or another window or app (the page loses
    // focus) — and coming back after `homeAway` s. If something is under way just then (a scene change,
    // a tornado) the change waits for it to finish.
    const left = () => { if (this.hiddenAt < 0) this.hiddenAt = performance.now() }
    const back = () => {
      if (this.hiddenAt < 0 || document.hidden) return
      const away = (performance.now() - this.hiddenAt) / 1000
      this.hiddenAt = -1
      if (away >= this.homeAway && this.cfg.scene === 'cabin' && !this.logoMode && !this.titleMode) this.homePending = true // (only from the house: leave it alone a moment and you are Home Alone)
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? left() : back()))
    addEventListener('blur', left)
    addEventListener('focus', back)
    await this.renderer.init()
    this.onProgress?.(0.05, 'Starting')
    await preloadTextures(this.renderer, (d, n) => this.onProgress?.(0.05 + 0.45 * (d / n), 'Pictures')) // (every picture, as KTX2, before anything is built with it)
    this.onProgress?.(0.5, 'Studio light')
    this.isWebGPU = (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true

    // no studio HDRI: the mood keeps env at 0, so it added nothing on screen. A tiny black map stands in for the glass's reflections.
    const env = new THREE.DataTexture(new Uint8Array(8), 2, 1)
    env.mapping = THREE.EquirectangularReflectionMapping
    env.needsUpdate = true

    this.sky = new MoodController(this.scene)
    if (this.secretsFound.has('E02')) this.sky.setRevealed() // (the window shaken on an earlier visit: the two hidden ornaments already down)
    this.sky.onClink = (s, pan, i) => this.sound.farClink(s, pan, i)
    // (sound may start only once the visitor has done something)
    for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) addEventListener(ev, () => this.sound.unlock(), { passive: true, capture: true })
    this.globe = new Globe(env, this.sky.interior as unknown as ReturnType<typeof vec3>, this.sky.backdropAt)
    // scratched long enough, the glass cracks and its top bursts (see glass-break.ts)
    this.glassBreak = new GlassBreak(this.globe)
    this.scene.add(this.glassBreak.shards)
    // (its own white beads running out of the cracks are not added: the water falls as beads on the lens — post.breakDrops)
    this.glassBreak.onCrack = (k) => { if (this.live) this.sound.glassCrack(k) }
    this.album.onCrack = (k) => this.sound.glassCrack(k)
    { let hid: THREE.Object3D[] = []; this.album.onSolid = (on) => { for (const m of hid) m.visible = true; hid = []; if (on && this.globe) for (const m of this.globe.group.children) if ((m as THREE.Mesh).isMesh && m.visible && (m as THREE.Mesh).geometry.type === 'SphereGeometry') { m.visible = false; hid.push(m) } } } // (broken: the globe's whole glass and the round shells inside it — its haze, its shade, its mist — are not there behind the pieces)
    this.album.onBurst = () => this.sound.glassShatter() // (the thump and the shatter: a small explosion)
    this.glassBreak.onBurst = () => {
      if (!this.live) return // (nothing breaks before the experience is under way)
      this.foundSecret(this.cfg.scene === 'plasma' ? 'E30' : this.cfg.scene === 'emerald' ? 'E06' : 'E05')
      this.sound.glassShatter()
      this.post.breakDrops.start() // (its water spills and falls round it, in beads in front of the camera)
      // Oz: the witch's hat goes with the top — flung off, it lands on the floor in the water, and melts
      if (this.cfg.scene === 'emerald' && this.ozHat?.visible && this.hatK > 0.9) this.witchMelt.start(this.ozHat, this.globe.group.position, GLOBE.radius * this.globe.group.scale.x)
      // Santa: Oz — the witch melting; Plasma — the lights gone; anywhere else — careful!
      const say = HINT_VOICES[this.cfg.scene === 'emerald' ? 'glass-oz' : this.cfg.scene === 'plasma' ? 'glass-lights-off' : 'glass-careful']
      if (say) setTimeout(() => { this.hint.hide(); void this.sound.hintSay(say) }, this.glassSayAfter * 1000)
    }
    this.scene.add(this.witchMelt.group)
    this.scene.add(this.midnightBats.group, this.eggShot.mesh, this.stripeSnakes.group, this.rainRipples.mesh, this.rainRipples.lines)
    this.scene.add(this.trainDust.group, this.poolDust.group)
    this.witchMelt.onHiss = (s) => this.sound.meltHiss(s)
    // taking hold of the globe leaves a fingerprint on the glass, where the hand went
    addEventListener('pointerdown', (e) => {
      if (this.phase !== 'idle' || this.changing || this.logoMode || this.tutorial.active) return
      const p = this.glassPointAt(e.clientX, e.clientY); if (p) this.globe.prints.press(p)
    })
    // the mouse passing over the glass (no button held) leaves fine scratches on it
    addEventListener('pointermove', (e) => {
      const ok = e.pointerType === 'mouse' && e.buttons === 0 && this.phase === 'idle' && !this.changing && !this.logoMode
      this.globe.scratches.move(ok && this.live && !this.tutorial.active ? this.glassPointAt(e.clientX, e.clientY) : null, GLOBE.radius)
    })
    setReflections(this.sky.backdropAt) // (what polished metal in a scene shows: the picture around it)
    ;(this as { spectre: Spectre }).spectre = new Spectre(this.globe.group, this.sky.eyeMid, this.sky.eyeRight)
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const) addEventListener(ev, this.stir, { passive: true })
    // not live yet: no key reaches the globe (Enter and Escape still answer the choice of sound, and Escape the lesson)
    if (!LITE) { this.shake.locked = true; this.sound.setHeld(true)
      addEventListener('keydown', (e) => { if (!this.live && e.key !== 'Enter' && e.key !== 'Escape' && !(e.target as HTMLElement)?.closest?.('.lil-gui, input, textarea')) e.stopImmediatePropagation() }, { capture: true }) }
    // a page over the globe: no key reaches it but Escape (which closes the page)
    addEventListener('keydown', (e) => { if (this.live && this.pageOpen && e.key !== 'Escape' && !(e.target as HTMLElement)?.closest?.('.lil-gui, input, textarea')) e.stopImmediatePropagation() }, { capture: true })
    // the lesson: every other key does nothing (S still shakes; Esc skips it), and no caption or voice but its own
    addEventListener('keydown', (e) => {
      if (!this.tutorial.active || (e.target as HTMLElement)?.closest?.('.lil-gui')) return
      if (e.key === 'Escape') { this.tutorial.skip(); e.stopImmediatePropagation(); return }
      if (e.key.toLowerCase() !== 's') { e.stopImmediatePropagation(); e.preventDefault() }
    }, { capture: true })
    Hint.blocked = () => this.tutorial.active
    this.sound.voiceBlocked = () => this.tutorial.active && !this.tutorial.knockOk // (the lesson's step IV lets Santa call the train it brings)
    // the base, dragged sideways, turns the globe (for those without a sideways scroll): it does not take hold of the globe
    {
      let lastX = -1, id = -1
      addEventListener('pointerdown', (e) => {
        if (this.pageOpen) return // (a page over the globe: its base does not turn)
        // (a phone: dragged anywhere but on the glass it turns — the base is small there; the glass itself is taken and shaken)
        const noSpin = LITE ? (this.overGlobe(e.clientX, e.clientY) && !this.lastOnBase) || !!(e.target as HTMLElement | null)?.closest?.('button') : !this.overBase(e.clientX, e.clientY)
        if (e.button !== 0 || this._menu?.isOpen || this._reel?.isOpen || noSpin || this.thingAt(e.clientX, e.clientY)) return // (a ball, a gift, an emerald in front of the base: that is taken, not the base)
        e.stopImmediatePropagation(); lastX = e.clientX; id = e.pointerId; this.cursors.set('spin')
      }, { capture: true })
      let hover = false
      addEventListener('pointermove', (e) => {
        // over the base, the open hand: it can be taken and turned
        if (id < 0 && e.pointerType === 'mouse' && e.buttons === 0) {
          const on = !this._menu?.isOpen && !this._reel?.isOpen && this.overBase(e.clientX, e.clientY) && !this.thingAt(e.clientX, e.clientY)
          if (on && (this.cursors.state === 'arrow' || this.cursors.state === 'grab')) { this.cursors.set('spin'); hover = true } else if (!on && hover) { hover = false; if (this.cursors.state === 'spin') this.cursors.set('arrow') }
        }
        if (e.pointerId !== id || lastX < 0) return
        const px = e.clientX - lastX; lastX = e.clientX
        this.spinTo += THREE.MathUtils.clamp(px, -120, 120) * this.spinPerPixel * this.baseSpin // (the front follows the hand)
        this.baseDragAt = performance.now()
      }, { capture: true })
      const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; lastX = -1; this.cursors.set(this.overBase(e.clientX, e.clientY) ? 'spin' : 'arrow'); hover = this.cursors.state === 'spin' }
      addEventListener('pointerup', end, { capture: true }); addEventListener('pointercancel', end, { capture: true })
    }
    addEventListener('pointerdown', this.pressEyes)
    addEventListener('pointerdown', this.pressOwl)
    addEventListener('pointerdown', this.pressLantern)
    addEventListener('pointerdown', this.pressMoon)
    // the NeverEnding Story: a click on the book (a press and let go, not a drag) turns its page
    { let at = { x: 0, y: 0, t: 0 }
      addEventListener('pointerdown', (e) => { at = { x: e.clientX, y: e.clientY, t: performance.now() } })
      addEventListener('pointerup', (e) => {
        if (this.cfg.scene !== 'neverending' || this.phase !== 'idle' || this.logoMode || performance.now() - at.t > 350 || Math.hypot(e.clientX - at.x, e.clientY - at.y) > 6) return
        const book = this.current?.userData.book as { hit(r: THREE.Raycaster): boolean; turn(): void } | undefined
        if (!book) return
        this.glassRay.setFromCamera(this.glassNdc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), this.camera)
        if (book.hit(this.glassRay)) book.turn()
      }) }
    // Nightmare: the spider web on the dead tree can be taken by its middle and pulled; after a few pulls it snaps
    addEventListener('pointerdown', (e) => {
      if (this.tutorial.active || this.cfg.scene !== 'nightmare' || this.logoMode || this.phase !== 'idle' || !this.deadTree.grabWeb(e.clientX, e.clientY, this.camera)) return
      e.stopImmediatePropagation()
    }, { capture: true })
    addEventListener('pointermove', (e) => this.deadTree.dragWeb(e.clientX, e.clientY, this.camera), { passive: true })
    for (const ev of ['pointerup', 'pointercancel', 'blur'] as const) addEventListener(ev, () => this.deadTree.releaseWeb(this.camera))
    for (const ev of ['pointerup', 'pointercancel', 'blur'] as const) addEventListener(ev, this.releaseMoon)
    ;(this as { baubles: Baubles }).baubles = new Baubles(this.scene, { grime: this.globe.grime, gain: this.globe.strokeGain })
    // the NeverEnding sword: falls beside the globe onto the floor when that scene comes
    this.sword = new FallingSword()
    this.sword.group.visible = false
    this.sword.onFall = (secs) => this.sound.swordFall(secs, SWORD.x / 2)
    this.sword.onStrike = (hard) => this.sound.swordStrike(hard, SWORD.x / 2)
    this.scene.add(this.sword.group)
    // the rabbit under the snowman's hat: Santa wonders aloud, `rabbitSayAfter` s later (once its ears are up)
    // …and a second before he finishes it, a hockey stick drops out of the sky beside the globe and leans on the glass
    RABBIT.onAppear = () => {
      const dropIn = (s: number) => setTimeout(() => { if (this.cfg.scene === 'snowman') this.hockey.drop() }, Math.max(0, s) * 1000)
      setTimeout(async () => {
        if (this.cfg.scene !== 'snowman') return
        this.hint.hide()
        const len = HINT_VOICES.rabbit ? await this.sound.hintSay(HINT_VOICES.rabbit) : undefined
        dropIn((len ?? 2) - this.hockeyBefore)
      }, this.rabbitSayAfter * 1000)
    }
    IGLOO_EYES.onAppear = () => { this.foundSecret('E14') /* (a secret: Ms Claus, peering out of the igloo) */; if (HINT_VOICES.igloo && !this.iglooSaid) { this.iglooSaid = true; this.hint.hide(); void this.sound.hintSay(HINT_VOICES.igloo) } } // (eyes in the igloo's tunnel; Santa says it once a visit)
    this.spires = new StoneSpires()
    this.spires.group.visible = false
    this.scene.add(this.spires.group)
    this.freshLibrary()
    this.ozFrog.group.visible = false
    this.scene.add(this.ozFrog.group)
    this.feathers = new FeatherFan()
    this.feathers.group.visible = false
    this.scene.add(this.feathers.group)
    this.cans = new PaintCans()
    this.cans.group.visible = false
    this.cans.onClash = (hard) => this.sound.swordStrike(Math.min(1, hard), 0)
    this.scene.add(this.cans.group)
    // Safari: one point light that is always in the scene (off unless a scene lends it its lamp), so the number of
    // lights never changes as scenes come and go — see the House's lamp in scenes/classic.ts
    { this.lamp = new THREE.PointLight(0xffffff, 0, 1, 2); this.scene.add(this.lamp) } // (always there, every browser: a scene's own light coming and going rebuilt every lit shader — the backdrop's above all, 40–90 ms at each change)
    this.bricks = new BrickRoad()
    this.bricks.mesh.visible = false
    this.scene.add(this.bricks.mesh)
    this.circlet = new PearlCirclet()
    this.circlet.group.visible = false
    this.globe.group.add(this.circlet.group)
    this.nutcracker = new Nutcracker()
    this.hangSpider = new HangingSpider()
    this.hangSpider.group.visible = false
    this.scene.add(this.hangSpider.group)
    // its thread creaks as it is pulled, twangs when let go; the swarm patters down
    this.hangSpider.onLand = () => this.sound.skitter()
    // the reel of found films: a still hold on the globe brings it up; a press picks a film, or puts it away
    addEventListener('pointerdown', (e) => {
      if (HOUR_MENU.enabled && this.menuAllowed && this.tutorial.menuOk && this.overGlobe(e.clientX, e.clientY)) { this.holdAt = performance.now(); this.holdFrom = { x: e.clientX, y: e.clientY } }
    }, { capture: true })
    addEventListener('pointermove', (e) => {
      if (this.holdAt >= 0 && Math.hypot(e.clientX - this.holdFrom.x, e.clientY - this.holdFrom.y) > 6) this.holdAt = -1 // (it moved: a shake, not a hold)
    })
    addEventListener('pointerup', () => { this.holdAt = -1 })
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this._reel?.isOpen) { this.reel.close(); this.shake.frozen = false } })
    this.hockey = new HockeyStick()
    this.hockey.onLand = (hard) => this.sound.woodClack(hard) // (wood on the floor)
    this.hockey.onLean = (hard) => this.sound.knock(0.15 + hard * 0.5, true) // (a tap on the glass, ringing)
    this.scene.add(this.hockey.group)
    this.deadTree = new DeadTree()
    this.deadTree.onWebRelease = (k) => { this.sound.stretchEnd(); this.sound.boing(0.25 + 0.35 * k, 0.6) }
    this.deadTree.onWebSplat = () => this.sound.giftThud(0.35, 0)
    this.deadTree.onWebSnap = () => { this.sound.stretchEnd(); this.sound.boing(1, 0.6, true); this.sound.skitter() }
    this.deadTree.group.visible = false
    this.scene.add(this.deadTree.group)
    this.lamplighter = new Lamplighter()
    // Nightmare's tornado: the moment things start flying, Santa laughs at it
    this.lamplighter.onSwept = () => { this.foundSecret('E25') /* (a secret: the lamplighter carried off) */; if (HINT_VOICES['nightmare-tornado']) { this.hint.hide(); void this.sound.hintSay(HINT_VOICES['nightmare-tornado']) } }
    this.outsidePumpkin = new OutsidePumpkin()
    this.scene.add(this.outsidePumpkin.group)
    this.scene.add(this.lamplighter.group)
    this.gate = new HalloweenGate()
    this.gate.group.visible = false
    this.scene.add(this.gate.group)
    this.nutcracker.walnuts.onCrunch = () => this.sound.crunch()
    this.sound.onWhistle = (l) => this.sky.auroraFlare(l) // (every whistle lights the northern lights up)
    this.nutcracker.onClatter = (hard) => this.sound.knock(0.25 + hard * 0.5, false) // (its pieces hitting the floor)
    // it bursts: the wood splits — and Santa has something to say about it, `nutcrackerSayAfter` s later
    this.nutcracker.onBurst = () => { this.foundSecret('E16') /* (a secret: ten walnuts, and it falls to pieces) */; this.sound.woodBurst(); if (HINT_VOICES.nutcracker) setTimeout(() => { if (this.cfg.scene === 'polar') { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.nutcracker) } }, this.nutcrackerSayAfter * 1000) }
    this.nutcracker.walnuts.onBell = (l) => this.sound.tinyBell(l)
    // the third walnut's bell: BELIEVE is punched into the ticket, letter by letter
    this.nutcracker.walnuts.onFound = () => { this.believeT = 0; this.foundSecret('E15') } // (a secret: the third crack, BELIEVE)
    addEventListener('sf-secret', (e) => this.foundSecret((e as CustomEvent<string>).detail)) // (secrets the scenes find themselves: the snowman's)
    this.gifts = new GiftDrop()
    this.gifts.onLand = (hard, pan) => this.sound.giftThud(hard, pan)
    this.emeralds = new EmeraldDrop()
    this.emeralds.onLand = (hard, pan) => this.sound.gemClink(hard, pan)
    // Wonka: the safe-door beside the globe — a tick a number, a clunk for each one taken, and Santa when it opens (hints/safe)
    this.safe.onTick = () => this.sound.clockStep(false)
    this.safe.onSet = () => { this.sound.clockStep(true); this.sound.gemClink(0.35, 0.6) }
    this.safe.onWrong = () => { this.sound.gemClink(0.2, 0.6); this.sound.clockStep(false) }
    this.safe.onOpen = () => { this.foundSecret('E20') /* (a secret: the combination right, the door opens) */; this.sound.clockStep(true); this.sound.gemClink(1, 0.6) }
    this.safe.onGreet = () => { this.hint.show(this.safeGreetText, true); if (HINT_VOICES.safe) void this.sound.hintSay(HINT_VOICES.safe) } // (the caption, and hints/safe as he appears — always, even while a title holds the captions back)
    this.safe.onClose = () => { this.sound.clockStep(true); this.hint.hide() }
    this.scene.add(this.safe.group, this.lollipops.group)
    this.lollipops.onLand = (k) => this.sound.knock(0.25 + 0.45 * k) // (each one sticking in the floor: a thunk)
    this.safeDrag()
    this.aboutLinkPress()
    this.emeralds.onShower = () => { this.foundSecret('E31'); this.sound.gemClink(1, 0); if (HINT_VOICES.riches) void this.sound.hintSay(HINT_VOICES.riches) } // (ten different stones taken up: twenty more fall, and Santa speaks — hints/riches)
    for (const o of [this.nutcracker.group, this.gifts.group, this.emeralds.group]) { o.visible = false; this.scene.add(o) }
    this.baubles.onClink = (s, size, pan, on, key, size2) => {
      this.sound.clink(s, size, pan, on, key, size2)
      // Santa, the moment the first of the shower lands on the floor
      if (this.ballsVoiceDue && on === 'floor') { this.ballsVoiceDue = false; this.hint.hide(); if (HINT_VOICES.balls) void this.sound.hintSay(HINT_VOICES.balls) }
    }
    // the glint the rocket vanishes in: a four-pointed star of light, facing the camera
    {
      const m = new THREE.MeshBasicNodeMaterial()
      const q = uv().sub(0.5).abs()
      const rays = q.x.mul(-70).exp().mul(q.y.mul(-7).exp()).max(q.y.mul(-70).exp().mul(q.x.mul(-7).exp()))
      const star = rays.add(q.length().mul(-26).exp().mul(1.6)).mul(this.glintGlow)
      m.colorNode = vec3(star.mul(2.2))
      m.opacityNode = star.min(1)
      m.transparent = true
      m.depthWrite = false
      m.depthTest = false
      m.blending = THREE.AdditiveBlending
      m.fog = false
      this.glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m)
      this.glint.visible = false
      this.glint.renderOrder = 3
      this.scene.add(this.glint)
    }
    this.world = new World()
    this.scene.add(this.world.group)
    this.scene.add(this.moonSpears.group, this.moonCrags.group, this.album.group)
    setTimeout(() => this.album.prepare(), 4000) // (its pieces cut ahead, in a quiet moment; its shaders are made in warmFirsts, drawn)
    setTimeout(() => { if (LITE) return; const b = bellScene(); this.compileAll(b).catch(() => {}).finally(() => disposeScene(b)) }, 6000) // (the bell's shaders too, so JINGLE BELLS shows it without a stop)
    this.snow = new Snow(this.renderer, this.isWebGPU)
    this.snowCount = this.snow.count
    this.globe.group.add(this.snow.object)
    this.globe.group.add(this.bubbles.object, this.stuckBubbles.object)
    this.scene.add(this.globe.group)

    {
      // The ground the globe stands on: a real floor at the foot of the base, so the two always
      // meet however the window is shaped. It is painted like the reference — pale snow lit from
      // behind on both sides, low drifts, dark under the globe and falling to black in the
      // foreground — and it dissolves into the painted backdrop in the distance.
      const mat = new THREE.MeshBasicNodeMaterial({ transparent: true })
      const x = positionWorld.x
      const z = positionWorld.z
      const drifts = texNoise(vec3(x.mul(0.55), z.mul(1.3), 3.0)).mul(0.5).add(0.5) // long low mounds
      const crust = texNoise(vec3(x.mul(3.1), z.mul(6.5), 7.0)).mul(0.5).add(0.5) // fine wind-combed texture
      const clear = smoothstep(0.75, 1.9, vec2(x.mul(0.8), z.sub(0.25)).length()) // dark around the base
      const behind = smoothstep(3.2, -0.6, z) // the light comes from behind: the foreground is dark
      const sides = smoothstep(9.0, 2.5, x.abs())
      const lit = clear.mul(behind).mul(sides)
      const snow = vec3(LIGHT.flake as unknown as THREE.Node<'vec3'>)
      const floorCol = snow.mul(lit.mul(smoothstep(0.25, 0.8, drifts).mul(0.6).add(0.1)).mul(crust.mul(0.3).add(0.85)).add(0.004))
      // Méliès' moon: the floor becomes the moon's, pocked with craters. Each is a real shape — a bowl
      // sunk in the ground with a raised rim that falls away outside — and is lit as one: the slope of
      // the ground there is worked out and turned to the light (behind, a little to the left), so the
      // near wall of a bowl is in shadow, the far wall and the rim catch the light. Each crater keeps
      // to its own cell, rim and all, so none ever runs into another; the small ones only where no
      // big one is. (Worked out only while it is shown.)
      const C = this.craters
      // one crater in its cell of the floor: returns its slope (x, z) and how far it reaches (in radii)
      const crater = (p: any, scale: any, seed: number) => {
        const q = p.mul(scale), cell: any = floor(q)
        const h = (k: number) => hash(cell.x.mul(17.13 + k).add(cell.y.mul(113.7 - k * 3)).add(seed * 31 + k * 7))
        const r = h(3).mul(0.11).add(0.15) // (radius, in cells: rim and all it stays inside the cell)
        const room = float(0.5).sub(r.mul(1.55)) // (how far its centre may wander and still keep inside)
        const rel = q.sub(cell.add(0.5).add(vec2(h(1), h(2)).sub(0.5).mul(2).mul(room)))
        const sD = rel.length().div(r) // distance from its centre, in radii
        const on = step(C.empty, h(4)) // (some cells hold none)
        const w = 0.22
        const ring = sD.sub(1).div(w)
        // the profile (heights in radii): a bowl inside, a rim round it falling away outside
        const dh = mix(sD.mul(2).mul(C.depth), float(0), step(1, sD)).add(ring.mul(-2 / w).mul(ring.mul(ring).negate().exp()).mul(C.rim))
        const dir = rel.div(rel.length().max(1e-4))
        return { slope: dir.mul(dh).mul(on).mul(smoothstep(1.6, 1.4, sD)), reach: mix(float(9), sD, on) }
      }
      const moonCol = Fn(() => {
        const p = vec2(x, z)
        const big = crater(p, C.big, 1)
        const small = crater(p, C.small, 7)
        const slope = big.slope.add(small.slope.mul(step(1.6, big.reach))) // (small ones only clear of the big)
        const n = vec3(slope.x.negate(), 1, slope.y.negate()).normalize()
        const L = vec3(-0.35, 0.55, -0.75).normalize()
        const shade = n.dot(L).div(L.y).clamp(0.08, 2.6) // (1 = as flat ground is lit)
        // the lit walls catch light even in the dark foreground; the moon's ground a touch paler than snow
        return floorCol.add(snow.mul(C.lift)).mul(shade).add(snow.mul(shade.sub(1).max(0).mul(C.glow)))
      })
      // The Tin Man's scene: the floor under the brick road (BrickRoad) is its mortar: dark, a little grainy.
      const brickCol = Fn(() => floorCol.mul(0.35).mul(texNoise(vec3(x.mul(14), z.mul(14), 11.0)).mul(0.2).add(0.9)))
      mat.colorNode = Fn(() => {
        const col = vec3(floorCol).toVar()
        If(this.moonFloor.greaterThan(0.001), () => {
          col.assign(mix(col, moonCol(), this.moonFloor))
        })
        If(this.brickFloor.greaterThan(0.001), () => {
          col.assign(mix(col, brickCol(), this.brickFloor))
        })
        return col
      })()
      mat.opacityNode = smoothstep(-6.0, -3.2, z).mul(smoothstep(13.0, 8.0, x.abs()))
      mat.fog = false
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(28, 12), mat)
      ground.rotation.x = -Math.PI / 2
      ground.position.set(0, -1.126, -0.5)
      ground.renderOrder = -3
      this.scene.add(ground)
    }
    {
      // soft black disc lying on the ground under the base
      const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
      const d = uv().sub(0.5).length().mul(2)
      mat.colorNode = vec3(0)
      mat.opacityNode = smoothstep(1.0, 0.42, d).pow(1.5).mul(0.92).mul(this.shadowAmt)
      mat.fog = false
      this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), mat)
      this.shadow.rotation.x = -Math.PI / 2
      this.shadow.position.y = -1.125
      this.shadow.renderOrder = -2
      this.scene.add(this.shadow)
    }

    // The globe is only handled where it is: pressing or scrolling anywhere else does nothing
    this.shake.canGrab = (ev) => this.overGlobe(ev.clientX, ev.clientY)
    // Drawing on the glass with the button held is not shaking it: a drag that turns smoothly, round and round
    // (loops, as an ∞ is drawn), rather than jerking back and forth, holds the globe still and brings no new world
    {
      let last: { x: number; y: number } | null = null, dir = NaN, turn = 0
      addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; dir = NaN; turn = 0; this.signDrawing = false; this.shake.frozen = false }, { capture: true })
      addEventListener('pointermove', (e) => {
        if (!e.buttons || !last) return
        const dx = e.clientX - last.x, dy = e.clientY - last.y
        if (Math.hypot(dx, dy) < 4) return
        last = { x: e.clientX, y: e.clientY }
        const a = Math.atan2(dy, dx)
        if (!Number.isNaN(dir)) {
          let d = a - dir
          d = Math.atan2(Math.sin(d), Math.cos(d))
          if (Math.abs(d) < 0.9) turn += Math.abs(d) // (a smooth bend counts; a jerk back the other way does not)
        }
        dir = a
        if (turn > 3.5 && !this.signDrawing) {
          this.signDrawing = true
          this.shake.frozen = true
          this.physics.target.set(0, 0, 0) // (the globe goes back to rest under the drawing hand)
        }
      }, { capture: true, passive: true })
      const up = () => { last = null; this.shake.frozen = false; setTimeout(() => { this.signDrawing = false }, 300) }
      addEventListener('pointerup', up, { capture: true })
      addEventListener('pointercancel', up, { capture: true })
    }

    // Scrolling sideways (two fingers on a trackpad, or shift + wheel) turns the globe round
    addEventListener('wheel', (ev) => {
      if ((ev.target as HTMLElement).closest?.('.panel, .lil-gui, input, textarea')) return
      if (this.pageOpen) return // (a page over the globe: it does not turn)
      // Wonka: scrolling up and down over the safe-door's dial turns it (sideways still turns the globe)
      if (this.cfg.scene === 'wonka' && Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && this.safe.over(ev.clientX, ev.clientY, this.camera)) { ev.preventDefault(); this.safe.scroll(ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY); return }
      // (any sideways push the other way breaks the run — even one that is mostly vertical or off the globe)
      const sx = Math.sign(ev.deltaX)
      if (sx !== 0 && sx !== this.scrollSign) { this.scrollHand = 0; this.scrollSign = sx; this.scrollFalling = 0; this.scrollLast = 0 }
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return
      if (!this.overGlobe(ev.clientX, ev.clientY)) return
      ev.preventDefault() // or the browser takes a sideways swipe as "go back"
      // Only scrolling by hand counts, all one way: the time between events is added up, except while
      // the trackpad is coasting after the fingers lift (a run of events each a little smaller than the
      // last) — that is left out, not held against it. Turning the other way, or stopping, starts over.
      const dxNow = ev.deltaMode === 1 ? ev.deltaX * 16 : ev.deltaX, now = performance.now(), sign = Math.sign(dxNow), size = Math.abs(dxNow)
      if (now - this.lastWheel > 400 || sign !== this.scrollSign || this.scrollHand === 0) { this.scrollHand = 0; this.scrollSign = sign; this.scrollFalling = 0; this.scrollHand = 1e-3 }
      else {
        this.scrollFalling = size < this.scrollLast * 0.97 ? this.scrollFalling + 1 : 0
        if (this.scrollFalling < 4) this.scrollHand += now - this.lastWheel
      }
      this.scrollLast = size
      this.lastWheel = now
      // the wheel's sideways turn, the other way round (invertWheel): the drag on the base is not touched
      const px = (ev.deltaMode === 1 ? ev.deltaX * 16 : ev.deltaX) * (this.invertWheel ? -1 : 1)
      this.spinTo += THREE.MathUtils.clamp(px, -120, 120) * this.spinPerPixel // (the globe's front follows the scroll)
    }, { passive: false })

    // Easter egg: typing a letter of the studio's name lights that letter on its face of the base
    addEventListener('keydown', (ev) => {
      if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return
      if ((ev.target as HTMLElement).closest?.('input, textarea, select')) return
      if (ev.key.length !== 1) return
      const at = this.globe.lightLetter(ev.key.toLowerCase())
      if (at === null) return
      this.sound.typeNote(this.globe.typed - 1) // (each letter the tune's next note: the chorus, a letter at a time)
      // turn the whole globe, the short way round, until that face looks at the viewer
      const TAU = Math.PI * 2
      const d = ((((-at - this.spinTo) % TAU) + TAU + Math.PI) % TAU) - Math.PI
      this.spinTo += d
      // the whole word is on the base: the studio's mark appears, at once
      if (this.globe.wordDone && !this.logoMode && this.dramaT < 0) {
        this.dramaT = 0
        this.foundSecret('E27') // (a secret: the studio's name typed)
        this.sky.rideSleigh() // and a sleigh crosses the sky behind the trees
      }
    })

    // Easter egg: the ornaments hanging in the backdrop are pull-cords. Drag one down far enough and
    // Christmas balls rain onto the floor; let go and it springs back.
    {
      const slack = (ev: PointerEvent) => (ev.pointerType === 'mouse' ? 0.012 : 0.035)
      let ball = -1
      let fromY = 0
      let fired = false
      let pullK = 0
      let loop = -1
      this.shake.onGrab = () => { if (this.phase === 'idle' && !this.logoMode && !LITE && !this.quietPage) this.motionRibbons.grab() } // (taken hold of: a ring tightens round the glass)
      this.shake.onTap = (ev) => {
        if (this.tutorial.active) return false // (the lesson: nothing but the globe meanwhile)
        // a Christmas ball on the floor can be picked up and dragged about
        // a paper frog (the NeverEnding Story's, or the one that came along to Oz): it croaks and leaps, startled
        for (const fr of [this.library?.frog, this.ozFrogOn ? this.ozFrog : null]) if (fr && fr.over(ev.clientX, ev.clientY, this.camera)) { fr.startle(); this.sound.croak((ev.clientX / innerWidth) * 2 - 1); this.foundSecret('E33'); return true } // (a secret: the paper frog made to croak)
        if (this.feathers.tap(ev.clientX, ev.clientY, this.camera)) { this.fanSneeze(); return true } // (the Home Alone fan: on, or off)
        if (this.nutcracker.overMouth(ev.clientX, ev.clientY, this.camera)) { this.nutcracker.bite(); this.hintRibbon.used('walnut'); return true } // (the nutcracker's mouth: it cracks its walnut)
        if (this.onCap(ev.clientX, ev.clientY)) { this.hintRibbon.used('cap'); this.capJumpT = 0; this.capWhistled = false; this.capSpin = this.pickCapSpin(); return true } // (the conductor's cap: a jump, a somersault, the whistle)
        if (this.baubles.grab(ev.clientX, ev.clientY, this.camera) || this.gifts.grab(ev.clientX, ev.clientY, this.camera) || this.emeralds.grab(ev.clientX, ev.clientY, this.camera)) {
          this.cursors.set('grabbing')
          return true
        }
        // every ornament can be pulled: one rains the balls down, three chime
        ball = this.sky.ballAt(ev.clientX, ev.clientY, slack(ev))
        // a hidden ornament's rope loop at the top can be pulled too — it stretches and springs back, nothing more
        if (ball < 0) {
          loop = this.sky.loopHit(ev.clientX, ev.clientY, slack(ev) * 1.5)
          if (loop < 0) return false
          fromY = ev.clientY
          this.cursors.set('pull')
          return true
        }
        fromY = ev.clientY
        fired = false
        this.cursors.set('pull')
        return true
      }
      let lastX = NaN
      addEventListener('pointermove', (ev) => {
        if (ev.pointerType === 'mouse') { this.mouseAt.x = ev.clientX; this.mouseAt.y = ev.clientY }
        this.pointerAt.x = ev.clientX; this.pointerAt.y = ev.clientY; this.pointerAt.t = performance.now()
        // brushing a thread or an ornament sets it swinging
        if (!Number.isNaN(lastX) && ball < 0) this.sky.brushBalls(lastX, ev.clientX, ev.clientY)
        this.baubles.point(ev.clientX, ev.clientY, this.camera)
        this.safe.point(this.safe.over(ev.clientX, ev.clientY, this.camera))
        if (this.baubles.holding || this.gifts.holding || this.emeralds.holding) {
          this.baubles.dragTo(ev.clientX, ev.clientY, this.camera)
          this.gifts.dragTo(ev.clientX, ev.clientY, this.camera)
          this.emeralds.dragTo(ev.clientX, ev.clientY, this.camera)
          return
        }
        lastX = ev.clientX
        if (loop >= 0) {
          pullK = this.sky.pullLoop(loop, ev.clientY - fromY)
          this.sound.stretch(pullK, this.sky.panOf(loop))
          return
        }
        if (ball < 0) {
          if (ev.pointerType === 'mouse') {
            if (this.cursors.state === 'spin' && this.overBase(ev.clientX, ev.clientY)) return // (the base: its own cursor)
            const hot = (this.tutorial.active && this.overGlobe(ev.clientX, ev.clientY)) || !this.tutorial.active && (this.sky.ballAt(ev.clientX, ev.clientY) >= 0 || this.sky.loopHit(ev.clientX, ev.clientY) >= 0 || this.onCap(ev.clientX, ev.clientY) || this.nutcracker.overMouth(ev.clientX, ev.clientY, this.camera) || this.overGlobe(ev.clientX, ev.clientY) || this.thingAt(ev.clientX, ev.clientY))
            this.cursors.set(this.physics.holding ? 'grabbing' : hot ? 'grab' : 'arrow')
          }
          return
        }
        const pulled = this.sky.pullBall(ball, ev.clientY - fromY)
        pullK = pulled
        this.heldOrnament = ball; this.heldPull = pulled
        this.sound.stretch(pulled, this.sky.panOf(ball)) // (the elastic creaks as it stretches)
        if (pulled > 0.62 && !fired) {
          fired = true
          // the secret is found: Christmas balls rain down onto the floor, and stay
          if (this.sky.isSecret(ball)) { if (!this.ballsFell) { this.ballsFell = true; this.foundSecret('E04'); this.baubles.scatter(this.camera, this.globe.group.position); this.sky.retire(ball); this.ballsVoiceDue = true } } // (once only: after the shower, that ornament does nothing more)
          else if (this.sky.isMoonCord(ball) && this.meliesStruck) { // (Méliès' scene, the moon down: its ornament is a palette — the print coloured by hand, a secret)
            if (!this.post.handColour.playing) { this.post.handColour.play(); this.foundSecret('E35'); this.sound.filmJingle() }
          }
          else if (this.sky.isMoonCord(ball) && this.sky.moonWanted && (this.secretsFound.has('E35') || this.coloursAlways)) { // (the print coloured by hand once: from then on the moon stays, and in some scenes the cord brings colour instead)
            if (this.cfg.scene === 'emerald' && !this.gemsGreen) { this.gemsGreen = true; this.sound.filmJingle() } // (Oz: the emeralds washed green — a colour, not a secret)
            if (this.cfg.scene === 'polar' && !this.ticketGold) { this.ticketGold = true; this.sound.filmJingle() } // (the Polar Express: the ticket washed gold)
            if (this.cfg.scene === 'neverending' && !this.neverColour) { this.neverColour = true; this.sound.filmJingle() } // (the NeverEnding Story: the hourglass and the candles)
            if (this.cfg.scene === 'wonka' && !this.wonkaColour) { this.wonkaColour = true; this.sound.filmJingle() } // (Willy Wonka: the bar, its chocolate and ticket, the hat)
            if (this.cfg.scene === 'homealone' && !this.houseColour) { this.houseColour = true; this.sound.filmJingle() } // (Home Alone: the lights outside red, the windows yellow)
            if (this.cfg.scene === 'nightmare' && !this.nightColour) { this.nightColour = true; this.sound.filmJingle() } // (the Nightmare: the coffin's ribbon red, the pumpkin orange)
          }
          else if (this.sky.isMoonCord(ball) && this.sky.moonWanted) { // (pulled again: the moon goes back up — except in Méliès' scene)
            if (this.cfg.scene !== 'rocket' && !this.moonAlways) this.sky.moonWanted = false // (not in Méliès' scene: there the moon stays)
          }
          else if (this.sky.isMoonCord(ball)) { // (the moon drops into the sky, and stays)
            if (!this.sky.moonWanted && this.cfg.scene !== 'lighthouse') { this.hint.hide(); const url = HINT_VOICES.moon; if (url) setTimeout(() => void this.sound.hintSay(url), this.moonSayAfter * 1000) } // (Santa, in wonder)
            this.sky.moonWanted = true
            this.foundSecret('E03') // (a secret: the moon pulled down)
            markMoonPulled() // (from now on the rocket can come in the shaking round)
          }
          else {
            // a chime: its note — and played in the right order, low, middle, high, three times over, Wonka
            const c = ball === this.sky.spiderOrn ? -1 : this.sky.chimeOf(ball) // (the spider's thread plays no note)
            if (c >= 0) { this.sound.chime(c, this.sky.panOf(ball), this.wonkaLoud(c)); this.wonkaNote(c) }
          }
        }
      })
      const drop = () => {
        if (this.baubles.holding || this.gifts.holding || this.emeralds.holding) {
          this.baubles.release()
          this.gifts.release()
          this.emeralds.release()
          this.cursors.set('arrow')
        }
        if (loop >= 0) {
          // it would not come: a hint that it wants something else
          this.sound.stretchEnd()
          if (pullK > 0.25) this.hint.show(this.loopHintText, true, 'rope') // (every time, for as long as the ropes hang there unshaken)
          this.sky.releaseLoop(); loop = -1; pullK = 0
          this.cursors.set('arrow')
          return
        }
        if (ball < 0) return
        // the moon's cord pulled, but not far enough: a hint, until the moon has come down
        if (this.sky.isMoonCord(ball) && !fired && pullK > 0.08 && !this.sky.moonWanted && this.sky.moonOut.value < 0.5) this.hint.show(this.moonHintText, true, 'light')
        this.sound.stretchEnd()
        if (pullK > 0.04 && (this.sky.isSecret(ball) || this.sky.isMoonCord(ball))) this.sound.boing(pullK, this.sky.panOf(ball), this.sky.isRetiring(ball)) // (the snap — only the balls' and the moon's: the note ornaments let their note ring)
        // the spider's thread, pulled far enough and let go: it twangs, and the sky rains spiders
        if (ball === this.sky.spiderOrn && this.cfg.scene === 'nightmare') { if (pullK > 0.04) this.sound.boing(pullK, this.sky.panOf(ball)); if (pullK >= HANGING_SPIDER.pullFor) this.hangSpider.swarmNow() }
        this.heldOrnament = -1; this.heldPull = 0
        pullK = 0
        ball = -1
        this.sky.releaseBall()
        this.cursors.set('arrow')
      }
      addEventListener('pointerup', drop)
      addEventListener('pointercancel', drop)
    }

    this.post = new Post(this.renderer, this.scene, this.camera, {
      treeAt: (uv) => this.sky.treeAt(uv),
      moonSeenAt: (uv) => this.sky.moonSeenAt(uv),
    })
    this.post.opening.at = () => this.globeCircle() // (the opening's words centred on the globe)
    // the film titles are laid over the finished picture by the post (its last step)
    this.post.setOverlay((n) => this.filmTitle.composite(n))

    this.applyAll(this.cfg, true)
    this.snow.scatter()

    addEventListener('resize', this.resize)
    this.resize()
    // every shader of the opening scene (the glass's above all) is built
    // off the main thread first, while the preloader is up; built on the first frame instead, it stalls everything
    this.onProgress?.(0.5, 'Shaders')
    // (and those of the things that show only in their scenes — the sword, the circlet, the nutcracker, the gifts —
    // so their first appearance does not stall either)
    const extras = [this.sword.group, this.spires.group, this.feathers.group, this.cans.group, this.circlet.group, this.nutcracker.group, this.gifts.group, this.emeralds.group]
    for (const o of extras) o.visible = true
    await this.renderer.compileAsync(this.scene, this.camera).catch(() => {})
    for (const o of extras) o.visible = false
    this.renderer.setAnimationLoop(TEST.noloop ? null : this.tick) // (?noloop: nothing drawn, to time the browser alone)
  }

  get config() {
    return { ...this.cfg }
  }

  /** Changing scene/seed goes through the blizzard; everything else applies live. */
  /** a scene's build settings changed: the copy made ready ahead is thrown away, and if it is the one in the globe it
   *  is built again now (so a change to its trees or size shows at once, not only some visit later) */
  rebuildOf(id: SceneId) {
    this.warmed.delete(id)
    if (this.cfg.scene === id && this.currentIsScene && !this.changing) this.rebuildScene()
  }
  set(patch: Partial<GlobeConfig>) {
    const next = { ...this.cfg, ...patch }
    if (WORLD_KEYS.some((k) => patch[k] !== undefined && patch[k] !== this.cfg[k])) {
      this.transitionTo(next)
    } else {
      this.applyAll(next)
      this.cfg = next
      this.onChange(this.config)
    }
  }

  /** the bell (JINGLE BELLS typed on the base): its strikes rung on the sound */
  private bellNow() { const b = bellScene(); b.userData.ring = (lv: number, f: number) => this.sound.handBell(lv, f); b.userData.note = (s: number, lv: number) => this.sound.carolNote(s, lv); return b }

  /** debug: put the bell in the globe now, without typing the word */
  showLogo() {
    this.rebuild = true
    this.applyAll(this.cfg)
  }

  shakeNow(strength = 1) {
    this.shake.flick(strength)
  }

  playIntro() {
    document.body.classList.remove('pre-open')
    this.openT = 0
    this.openSoft = this.post.titleK.value > 0 ? this.post.soft.value : this.opening.soft
    document.body.classList.add('intro-hold') // (the page's chrome waits for the end of the opening shot)
    this.inkIn = 0.0001
    const ink = this.inkSpots()
    ;[this.post.inkAt, this.post.inkAt2, this.post.inkAt3].forEach((at, i) => at.value.set(...ink.spots[i]))
    this.post.inkFar.value = ink.far
    this.post.setInk(true)
  }

  get busy() {
    return this.phase !== 'idle'
  }

  /** PNG of the current frame with a branded frame around it. */
  async snapshot(): Promise<Blob | null> {
    this.post.render()
    const src = await new Promise<Blob | null>((res) => this.canvas.toBlob(res, 'image/png'))
    if (!src) return null
    const img = await createImageBitmap(src)
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const pad = Math.round(c.height * 0.03)
    const fs = Math.round(c.height * 0.016)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.font = `500 ${fs}px ui-monospace, Menlo, monospace`
    ctx.textBaseline = 'top'
    ctx.fillText('SNOWREEL', pad, pad)
    ctx.textAlign = 'right'
    ctx.fillText('XMAS 2026', c.width - pad, pad)
    if (this.cfg.from) {
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillText(`FROM ${this.cfg.from.toUpperCase()}`, pad, c.height - pad)
    }
    return new Promise((res) => c.toBlob(res, 'image/png'))
  }

  // ---------------------------------------------------------------

  private transitionTo(next: GlobeConfig) {
    if (this.tutorial.active) return // (the lesson: no scene changes)
    if (this.phase === 'settling' && this.hold <= 0) return // mid-reveal: ignore
    this.pending = next
    // the blizzard comes in from the way the hand was shaking it (the last push), and blows the snow outside that way too
    if (this.phase === 'idle') {
      const ph = this.physics, sx = Math.abs(ph.vel.x) > 0.05 ? ph.vel.x : ph.slosh.x
      this.wipe = sx > 0 ? 1 : sx < 0 ? -1 : Math.random() < 0.5 ? -1 : 1
      this.world.windSign.value = this.wipe
    }
    if (this.phase === 'idle') { const d = BEAT_CUT.on ? this.sound.delayToBeat(0.45) : -1; this.cutWait = d >= 0 && d <= BEAT_CUT.wait ? d : 0; this.phase = 'rising'; this.hint.hide(); const clear = this.sound.cutForScene(); this.sound.sceneSwish(this.wipe, clear) } // (the old scene's sounds cut; then a breath of air sweeping up)
    navigator.vibrate?.(30)
  }

  /** the scene made ahead of time, if it is the one wanted now */
  /** the next shake's scene, built ahead during idle time and compiled (see warmAhead) */
  private ahead: { id: SceneId; seed: number; group: THREE.Group; ready: boolean } | null = null
  private aheadAt = 0
  private warmAhead() {
    // (only when nothing is going on, a moment after a scene has settled, and not while the shelf is warming another)
    if (this.preloading || this.phase !== 'idle' || this.twistT >= 0 || this.polarBusy || this.wonkaT >= 0 || this.warm.cur || this.logoMode || this.titleMode) return
    if (SECRET_SCENES.includes(this.cfg.scene)) return // (out of a film it goes to an ordinary scene by its own path)
    const next = peekRandom(this.cfg)
    if (KEPT.includes(next.scene)) return // (those are kept on the shelf already)
    const a = this.ahead
    if (a && a.id === next.scene && a.seed === next.seed) return // (built and compiled already: drawing it out of sight in the globe hid the globe)
    if (this.elapsed < this.aheadAt) return
    this.aheadAt = this.elapsed + 1
    if (a) { disposeScene(a.group); this.ahead = null }
    const cur = { id: next.scene, seed: next.seed, group: new THREE.Group(), ready: false }
    this.ahead = cur
    const go = () => {
      if (this.ahead !== cur) return
      cur.group = buildScene(cur.id, cur.seed)
      this.compileAll(cur.group).then(() => { cur.ready = true })
    }
    const idle = (window as any).requestIdleCallback as ((f: () => void, o?: object) => void) | undefined
    idle ? idle(go, { timeout: 2000 }) : setTimeout(go, 0)
  }
  /** a scene's shaders made ahead, out of sight — its hidden parts too (what it shows only later: a swarm, a burst, a
   *  glow): the renderer skips what is hidden, and each of those would otherwise be made while drawing, the moment it
   *  first shows — a stall, felt as a freeze (above all on phones) */
  private compileAll(group: THREE.Object3D) {
    const hidden: THREE.Object3D[] = []
    group.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true } })
    return this.renderer.compileAsync(group, this.camera, this.scene).catch(() => {}).finally(() => hidden.forEach((o) => (o.visible = false)))
  }
  private takeAhead(c: GlobeConfig) {
    const a = this.ahead
    if (!a || a.id !== c.scene || a.seed !== c.seed || !a.ready) return null
    this.ahead = null
    return a.group
  }
  private takePrepared(c: GlobeConfig) {
    const p = this.prepared
    if (!p || p.id !== c.scene || (p.seed !== c.seed && !KEPT.includes(p.id))) return null
    this.prepared = null
    return p.group
  }
  private applyAll(c: GlobeConfig, instant = false) {
    // (the floor balls all carried off by a tornado before the lighthouse's sea could float them: the ornament that
    //  brings them is hung again, so E34 stays within reach)
    if (this.ballsFell && this.baubles.count === 0 && !this.secretsFound.has('E34')) { this.ballsFell = false; this.sky.unretire() }
    const wasBell = this.logoMode && !!this.current
    const prev = this.current ? this.cfg : null
    const changed = !prev || prev.scene !== c.scene || prev.seed !== c.seed || !this.current
    if (changed) this.logoMode = this.titleMode = false // a scene was chosen: the studio's mark (or the film's title) gives way to it
    if (changed && !this.rehearsing) { this.globe?.scratches.clear(); this.glassBreak?.reset(); this.witchMelt?.reset(); this.safe.reset() } // (a new scene: clean glass, whole again)
    if (changed || this.rebuild) {
      if (this.current) {
        this.globe.contents.remove(this.current)
        // a secret scene left behind is kept, ready, for the next time its trigger comes (building it again
        // would stop a frame); every other scene is let go
        const was = prev?.scene, secret = was === 'emerald' || was === 'polar' || was === 'wonka' || was === 'neverending' || was === 'homealone' || was === 'cabin' || (IS_SAFARI && was === 'nightmare')
        // (the NeverEnding Story is never kept: its pop-up book, dragon and letters run on state — let go, and built new each visit)
        if (secret && was !== 'neverending' && this.currentIsScene && !this.rebuild && prev && !this.warmed.has(was!)) {
          this.warmed.set(was!, { seed: prev.seed, group: this.current })
          const qi = this.warm.queue.indexOf(was!)
          if (qi >= 0) this.warm.queue.splice(qi, 1)
        } else disposeScene(this.current)
        if (this.current === this.titleCard) this.titleCard = null
      }
      if (this.rebuild && !this.titleMode) this.logoMode = true
      this.rebuild = false
      // (a kept scene warmed ahead — the House, say, come by a shake — is taken from the shelf, not built now)
      if (!this.titleMode && !this.logoMode && this.prepared?.id !== c.scene && KEPT.includes(c.scene) && this.warmed.has(c.scene)) this.prepare(c.scene)
      this.current = this.titleMode
        ? this.titleCard ?? this.buildTitleCard()
        : this.logoMode ? this.bellNow() : this.takePrepared(c) ?? this.takeAhead(c) ?? buildScene(c.scene, c.seed)
      this.currentIsScene = !this.titleMode && !this.logoMode
      if (wasBell && !this.logoMode) this.globe.clearLetters() // (out of the bell: the base wiped, the words can be typed again)
      this.beetleDone = false; this.beetleTimes = [] // (a scene come in afresh: he may be called again)
      if (this.stripeSnakes.active) this.sound.snakeEnd()
      if (RACK.on && FOUND_FILMS.includes(c.scene) && !this.titleMode && !this.logoMode) this.rackT = 0 // (a film's scene: the focus pulls in to it)
      if (FOUND_FILMS.includes(c.scene) && !this.titleMode && !this.logoMode) this.filmInT = 0 // (…and starts close in, drawing back)
      this.stripeSnakes.clear() // (and the holes in the table are gone)
      this.globe.contents.add(this.current)
    }
    this.sky.set(c.sky, instant)
    this.snow.setLook(c.snow)
    this.snow.density.value = c.density
    this.physics.setLiquid(LIQUID_GLYCERIN[c.liquid] ?? 50)
    this.globe.setGlass(c.glass)
    this.globe.setBase(c.base)
    this.globe.setEngraving(c.engraving)
  }

  /** testing a slow machine: this many ms of busy work each frame (?slow=N; 0 = off) */
  slowMs = Math.max(0, Number(QUERY.get('slow')) || 0)
  /** how long the last frame's own work took on the main thread (ms): read by ?fps */
  tickMs = 0
  private skipped = false
  private tick = () => { if (TEST.fps30 && (this.skipped = !this.skipped)) return; const a = performance.now(); this.tickBody(); this.tickMs = performance.now() - a } // (?fps30: every other frame)
  private tickBody = () => {
    if (this.slowMs > 0) { const end = performance.now() + this.slowMs; while (performance.now() < end) { /* (busy: a slow machine) */ } }
    this.clock.update()
    const raw = this.clock.getDelta()
    this.lastRaw = raw
    const dt = Math.min(raw, 1 / 30)
    if (this.paused) return
    if (LITE && this.sky) { // (a phone held upright: the moon brought in from the left, over the globe, where it can be seen — set each
      // frame, after the settings have put it where a computer has it; turned sideways it goes back)
      const M = this.sky.moonAt.value
      if (this.camera.aspect < 0.9) { this.moonHome ??= { x: M.x, y: M.y }; M.set(LITE_VIEW.moonX, LITE_VIEW.moonY, M.z) }
      else if (this.moonHome) { M.set(this.moonHome.x, this.moonHome.y, M.z); this.moonHome = undefined }
    }
    this.adapt(raw)
    // a film found for the first time: from the moment it is put in under the black until the ink begins to open, its
    // scene waits — nothing in it moves, nothing starts — so all of its arrival (Oz's fall, Wonka's lollipops, the book
    // opening, Santa's line…) plays after the title, as the ink reveals it
    { // (any way a film comes for the first time — put in by swapNow, by the tornado, by a film's own sequence — it is held)
      const s = this.cfg.scene
      if (!this.revealHold && !this.rehearsing && s !== this.filmSceneWas && s !== 'rocket' && this.filmTitle.willReveal(s)) { this.revealHold = true; this.coverNow(true); this.hintRibbon.clear() }
    }
    if (this.revealHold) {
      const ft = this.filmTitle, s = this.cfg.scene
      if (s !== this.filmSceneWas && FILM_TITLES[s] && s !== 'rocket') { this.filmSceneWas = s; this.filmOwed = s; this.snow.scatter() }
      this.foundWait = this.filmOwed ? this.foundWait + dt : 0
      if (this.filmOwed && this.foundWait > this.filmTitle.titleWait) { ft.discover(this.filmOwed); this.filmOwed = null }
      ft.update(dt)
      // (its music already comes in under the title — the scene waits, the film's sound does not)
      this.filmMusic(dt)
      this.sound.update(dt, { wind: this.world.windNow, gust: 0, moving: 0, turning: 0, squall: 0 })
      // Wonka's swirl: begun under the black, `swirlLead` s before the ink opens, so the ink (as the white did) opens on
      // it already calming — not on its first, strongest turn round the globe
      if (s === 'wonka' && this.swirlSceneWas !== s && ft.since >= REVEAL.inkAt - this.swirlLead) { this.swirlIn.start(); this.swirlSceneWas = s }
      if (this.swirlSceneWas === s) { const c = this.globeCircle(); this.swirlIn.update(dt, c ? { x: c.x / innerWidth, y: c.y / innerHeight } : null) }
      if (!this.filmOwed && !ft.beforeInk) { this.revealHold = false; this.noFlashFor = 2.5 } // (the film's own arrival flash, picking up where it was held, is not shown either)
      this.post.blind.value = 0 // (the film's own flash is not shown under the ink)
      this.post.render()
      return
    }
    this.elapsed += dt
    // the knock hint, once the time for a second knock has run out (and not while it rests after being said 3 times)
    if (this.knockHintAt >= 0 && this.elapsed >= this.knockHintAt) {
      this.knockHintAt = -1
      if (!this.polarFound && this.polarTimes.length <= 1 && this.knockHintIn !== this.cfg.scene) {
        this.knockHintIn = this.cfg.scene // (once a visit to a scene: not again until another scene has come)
        this.hint.show(this.knockHintText, true, 'knock')
      }
    }
    if (this.knockHintIn && this.knockHintIn !== this.cfg.scene) this.knockHintIn = ''
    if (this.spinHintIn && this.spinHintIn !== this.cfg.scene) this.spinHintIn = ''
    if (this.cfg.scene !== this.voiceScene) { this.voiceScene = this.cfg.scene; this.sound.newScene() } // (Santa's lines: each once a visit to a scene)
    const ph = this.physics
    this.shake.windowMotion(dt)
    // the hanging ornaments are jolted by the window being shaken, and a little by the globe being shaken by hand
    this.joltV.copy(this.shake.windowPush)
    if (this.handJolt > 0) this.joltV.x += ph.acc.x * this.handJolt
    this.sky.jolt(this.joltV, dt)
    this.baubles.jolt(ph.deviceAcc, dt)
    // The launch. It is aimed by hand: press on the moon and hold. While the hold lasts, the globe
    // turns until the rocket on its ramp faces the moon, its engine lights and it shakes harder and harder (the
    // globe and the liquid with it). Let go early and all of it dies back. Held to the end, it
    // goes — along that line, faster and faster, full size — and the glass does not stop it: where
    // its nose touches, a star of light opens, and the rocket passes into it, nose first, each
    // part of it gone the moment it crosses. Then it is on its way to the moon (see sky.shootMoon).
    {
      const ready = this.rocketReady
      if (!ready) {
        this.aiming = false
        this.aim = 0
        this.launchT = -1
        this.gone = this.pierced = false
        this.rumble = 0
      }
      const flying = this.launchT >= 0
      if (!flying) {
        this.aim = THREE.MathUtils.clamp(this.aim + (this.aiming ? dt / Math.max(0.2, this.aimTime) : -dt * 1.4), 0, 1)
        if (this.aim >= 1) { this.launchT = 0; this.sound.rocketLaunch() }
      } else this.launchT += dt
      const a = this.aim
      const tf = Math.max(0, this.launchT)
      {
        const w = this.world as any, keys = Object.keys(this.moonStorm) as (keyof typeof this.moonStorm)[]
        if (a <= 0) this.calm = null // (at rest the sliders are the weather)
        else {
          this.calm ??= Object.fromEntries(keys.map((k) => [k, w[k].value]))
          const e = Math.expm1(this.stormCurve * a) / Math.expm1(this.stormCurve) // slow to start, then it comes on fast
          for (const k of keys) w[k].value = THREE.MathUtils.lerp(this.calm[k], this.moonStorm[k], e)
        }
      }
      // The moon answers the hold: the mist behind it lights up and the moon goes dark against it —
      // unsteadily, like a lamp with a bad contact, surer and brighter as the hold nears its end —
      // and the light that falls across the whole picture surges with it, so every silhouette in
      // the scene flickers too. All of it is gone once the rocket has fired.
      this.blink += dt * (7 + 9 * a)
      const flicker = 0.5 + 0.5 * Math.sin(this.blink) * Math.sin(this.blink * 0.37 + 1.3) + (Math.sin(this.blink * 2.9) > 0.55 ? -0.6 : 0)
      const on = flying ? Math.max(0, 1 - tf * 2) : a > 0 ? THREE.MathUtils.clamp(flicker + a * 0.55, 0, 1) * Math.min(1, a * 5) : 0
      this.lit += (on - this.lit) * (1 - Math.exp(-dt * 30))
      this.sky.moonLit.value = this.lit * this.holdGlow
      this.post.moonSurge.value = this.lit * this.holdSurge
      // the pointer over the moon, while the rocket waits: a soft glow round it, and a hand
      const hov = !this.tutorial.active && ready && !flying && !this.aiming && this.mouseAt.x >= 0 && this.onMoon(this.mouseAt.x, this.mouseAt.y, true)
      if (hov !== this.moonHovered) { this.moonHovered = hov; if (!this.physics.holding) this.cursors.set(hov ? 'moon' : 'arrow') }
      this.sky.moonHover.value += ((hov ? 1 : 0) - this.sky.moonHover.value) * (1 - Math.exp(-dt * 6))
      const flight = flying ? 0.2 * tf + 2.6 * tf * tf : 0
      const capsule = ready && !this.gone ? this.globe.contents.getObjectByName('rocket-capsule') : undefined
      if (capsule) {
        const home = this.rocketAt.copy(ROCKET.mid).addScaledVector(ROCKET.dir, ROCKET.slide)
        if (this.aiming && !flying) {
          // The rocket stays on its ramp: it is the globe that turns, until the rocket faces the
          // moon's side of the picture (the nearest such turn from wherever the globe is now).
          const TAU = Math.PI * 2
          const moonX = (this.sky.moonAt.value.x * 2) / (innerWidth / innerHeight)
          const facing = moonX < this.tmpV.copy(this.globe.group.position).project(this.camera).x ? Math.PI : 0 // moon to the left: turned half-way round
          this.spinTo = Math.round((this.spinTo - facing) / TAU) * TAU + facing
        }
        const dir = ROCKET.dir
        const amp = flying ? 0 : a > 0 ? 0.003 * a + 0.016 * a * a : 0
        const t = this.elapsed
        capsule.position.copy(home).addScaledVector(dir, flight)
        capsule.position.x += Math.sin(t * 71) * amp
        capsule.position.y += Math.sin(t * 83 + 1.7) * amp * 0.6
        capsule.position.z += Math.sin(t * 59 + 0.6) * amp
        capsule.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, dir)
        capsule.rotateZ(Math.sin(t * 67 + 2.1) * amp * 1.6)
        // the globe and the liquid tremble with it
        if (!flying && a > 0.02) {
          ph.deviceAcc.set(Math.sin(t * 53) * 9 * a * a, Math.sin(t * 61) * 6 * a * a, 0)
          this.trembling = true
        } else if (this.trembling) {
          ph.deviceAcc.set(0, 0, 0)
          this.trembling = false
        }
        this.rumble = flying ? Math.max(0, 1 - tf / 0.5) : a * a
        const NOSE = ROCKET.half + 0.07
        if (flying) {
          // how far it is to the glass along its line
          const b = home.dot(dir)
          const reach = -b + Math.sqrt(Math.max(0, b * b - home.lengthSq() + 0.9 ** 2))
          // its nose meets the glass: a glint there, which lasts while the rest of it goes through
          if (flight > reach - NOSE && !this.pierced) {
            this.pierced = true
            this.glintT = 0
            this.globe.contents.localToWorld(this.glint.position.copy(home).addScaledVector(dir, reach))
          }
          if (flight > reach + ROCKET.half + 0.1) { // the tail has followed it out
            this.gone = true
            capsule.visible = false
            this.rumble = 0
            // …and a moment later it comes into the sky from the left of the picture, on its way to the moon
            this.sky.shootMoon()
          }
        }
      }
      // the glint it leaves in
      if (this.glintT >= 0) {
        this.glintT += dt
        const f = Math.min(1, this.glintT * 18) * Math.exp(-Math.max(0, this.glintT - 0.35) * 3.2) // (it holds while the rocket is passing)
        this.glintGlow.value = f
        this.glint.visible = f > 0.01
        this.glint.quaternion.copy(this.camera.quaternion)
        this.glint.scale.setScalar(0.5 + this.glintT * 0.9)
        if (this.glintT > 2.5) this.glintT = -1
      } else this.glint.visible = false
      // the engine: a jet out of its tail that blows the snow away behind it, flickering as an engine does
      // (it catches like an old engine: a cough, a puff, another, then it builds to a roar — see IGNITION)
      const IG = this.ignition, ramp = THREE.MathUtils.smoothstep(a, IG.from, IG.full)
      const cough = a < IG.steady ? (Math.sin(this.elapsed * IG.coughRate * Math.PI * 2) > 0.35 ? 1 : 0.08) : 1
      const lit = capsule ? (flying ? 1 : a > IG.from ? Math.max(0.12, ramp) * cough : 0) : 0
      this.burn += (lit - this.burn) * (1 - Math.exp(-dt * (lit > this.burn ? 9 : 3)))
      if (this.burn > 0.001) {
        const dir = ROCKET.dir
        const tail = this.snow.jetAt.value.copy(this.rocketAt).addScaledVector(dir, flight - ROCKET.half - 0.02)
        this.snow.jetDir.value.copy(dir).negate()
        // (the jet strikes the snow bed where the line of the rocket meets it)
        const fall = Math.max(0, (tail.y - (GLOBE.groundY + 0.06)) / Math.max(0.2, dir.y))
        this.snow.jetHit.value.copy(tail).addScaledVector(dir, -fall).setY(GLOBE.groundY + 0.06)
        const swell = flying ? 1.9 : 1 + 0.9 * a
        this.snow.jet.value = this.burn * swell * this.enginePower * (0.8 + 0.2 * Math.sin(this.elapsed * 31) * Math.sin(this.elapsed * 17.3))
        // (the liquid around is stirred by it too, so the flakes spread through the wheel instead of riding it in a ring)
        if (this.burn > 0.05) ph.K = Math.max(ph.K, this.burn * ph.kCap * 0.3)
      } else this.snow.jet.value = 0
    }
    ph.step(dt)

    // a vigorous shake (turbulence above threshold) brings a new world
    this.cooldown -= dt
    // In a film's scene (or on its title card), a shake by hand ends it: a white flash, and under it one of the
    // ordinary scenes is back
    const inFilm = SECRET_SCENES.includes(this.cfg.scene) || this.titleMode
    // (by hand: the drag swung back and forth — or, on a phone, the phone shaken hard enough to stir it)
    // (never the window being moved about: that stirs the globe too, but it is not a hand on it)
    const windowStill = performance.now() / 1000 - this.shake.windowMovedAt > 1.5
    const shook = performance.now() / 1000 - this.shake.shookAt < 0.2 || (this.shake.motionEnabled && TOUCH && windowStill && ph.turbulence > this.swapThreshold)
    if (inFilm && !this.tutorial.active && this.filmExitT < 0 && shook && !this.changing && this.dramaT < 0 && !this.signDrawing) this.filmExitNow()
    this.filmExitStep(dt)
    this.flashToStep(dt)
    // (a real shake: swung back and forth — at least ShakeInput.SHAKE.turns swings left and right — never a single push to one side)
    if (!inFilm && !this.tutorial.active && this.phase === 'idle' && this.cooldown <= 0 && this.swapOnShake && shook && !this.signDrawing && this.dramaT < 0 && this.twistT < 0 && this.spinFastFor === 0 && performance.now() / 1000 - this.shake.windowMovedAt > 1.5) { // (nor while the globe is spun fast, the tornado is up, or the window has been moved in the last 1.5 s: spinning stirs the liquid, and that must not swap a random scene in before the tornado) // (not the shake the spelt word sets off: that one brings the studio's mark)
      ph.randomizeModes()
      this.transitionTo(randomize(this.cfg))
    }

    // The reward for spelling the word, the instant the last letter is typed. Like a lightning
    // strike: the picture snaps to its negative, cuts back, snaps again, then burns out to white —
    // and under that white the trees are swapped for the studio's mark. The globe is thrown into a
    // hard shake and a full turn, the camera lunges in and eases back, and as the white drains away
    // the mark is already climbing out of the snow, soaking in like ink.
    if (this.dramaT >= 0) {
      const t0 = this.dramaT
      this.dramaT += dt
      const t = this.dramaT
      const at = (when: number) => t0 < when && t >= when // true on the frame a moment is passed
      if (at(0.0001)) this.shakeNow(1.7)
      // (no strobing for people who have asked their system for reduced motion)
      this.post.strobe.value = !CALM && ((t > 0.02 && t < 0.11) || (t > 0.2 && t < 0.26)) ? 1 : 0
      const SWAP = 0.34
      this.post.blind.value = t < SWAP ? Math.max(0, (t - 0.28) / (SWAP - 0.28)) : Math.exp(-(t - SWAP) * 2.6)
      if (at(SWAP)) {
        this.rebuild = true
        this.applyAll(this.cfg)
        this.snow.scatter()
        this.spinTo -= Math.PI * 2
        this.shakeNow(1.2)
        navigator.vibrate?.([60, 40, 120])
      }
      // Santa, late, as his sleigh passes behind and the bell comes in (assets/audio/hints/late.mp3)
      if (at(SWAP + this.lateSayAt) && HINT_VOICES.late) { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.late, true, true) }
      if (t > 4) {
        this.dramaT = -1
        this.cooldown = Math.max(this.cooldown, 2) // (and the stir it left dies down before a shake can swap the mark away)
        this.post.blind.value = this.post.strobe.value = 0
      }
    }

    // blizzard state machine
    if (this.phase === 'rising') {
      if (this.cutWait > 0) this.cutWait = Math.max(0, this.cutWait - dt) // (held a moment, so the change lands on the music's beat)
      else this.storm = Math.min(1, this.storm + dt / 0.45)
      if (this.storm >= 1 && this.pending) {
        this.sky.swapBackdrop(this.renderer) // (a new world in the globe, and a new backdrop behind it, soaking in like ink)
        this.shake.release() // (the new scene comes free of the hand: the globe is let go, held or not)
        this.applyAll(this.pending)
        this.cfg = this.pending
        this.tutorialFill() // (the lesson's empty globe: the woods come in under the blizzard)
        this.pending = null
        this.snow.scatter()
        this.globe.contents.scale.setScalar(0.88)
        this.phase = 'settling'
        this.hold = 0.3
        this.sound.sceneArrive(this.wipe) // (and three glass-bell notes as the new world appears)
        this.onChange(this.config)
      }
    } else if (this.phase === 'settling') {
      this.hold -= dt
      if (this.hold <= 0) {
        this.storm = Math.max(0, this.storm - dt / 1.5)
        const s = this.globe.contents.scale.x
        this.globe.contents.scale.setScalar(s + (1 - s) * (1 - Math.exp(-dt * 4)))
        if (this.storm <= 0) {
          this.phase = 'idle'
          this.cooldown = 0.8
          this.globe.contents.scale.setScalar(1)
          this.onSettled()
        }
      }
    }
    this.globe.wipeDir.value = this.phase === 'idle' ? 0 : this.wipe
    this.globe.wipeOut.value = this.phase === 'settling' ? 1 : 0
    const stormEased = this.storm * this.storm * (3 - 2 * this.storm)
    // the glow as the scene changes: a quick, gentle flash round the edge of the glass — up in the last moment before the
    // change, gone in `swapFlashOut` s after it (`swapWhite` how bright, 0 = none; `globe.whiteEdge` 1 = the rim only)
    if (this.phase === 'rising') this.swapFlash = Math.max(this.swapFlash, Math.min(1, Math.max(0, (this.storm - 0.65) / 0.35)))
    else this.swapFlash *= Math.exp(-dt / Math.max(0.05, this.swapFlashOut / 3))
    // …and it grows while the globe is being shaken toward a change: each swing brings it up a step (only an ordinary
    // scene's, in the idle globe; it sinks back if the shaking stops short)
    const building = this.phase === 'idle' && this.swapOnShake && !SECRET_SCENES.includes(this.cfg.scene) ? this.shake.shakeProgress * this.swapBuild : 0
    this.swapBuildK += (building - this.swapBuildK) * (1 - Math.exp(-dt * (building > this.swapBuildK ? 10 : 3)))
    this.swapFlash = Math.max(this.swapFlash, this.swapBuildK)
    if (this.phase !== 'idle') this.globe.wipeDir.value = 0 // (all round at once: a flash, not a wipe)
    this.globe.setStorm(this.swapFlash * this.swapWhite)
    this.snow.storm.value = stormEased

    // globe: rigid body from physics + slow idle sway + intro drop
    const g = this.globe.group
    this.swayQ.setFromAxisAngle(this.yAxis, Math.sin(this.elapsed * 0.3) * 0.12)
    // A new scene always opens with the globe turned to face us, as it was made (what is in it set out to be seen from
    // the front): the moment the scene changes — under the white of the change — any turn by hand is undone at once
    // (whole turns still owed, as the shake's own spin round, are kept: they end facing the front too).
    if (this.cfg.scene !== this.spinScene) {
      this.spinScene = this.cfg.scene
      const T = Math.PI * 2
      this.spinNow = Math.round(this.spinNow / T) * T
      this.spinTo = Math.round(this.spinTo / T) * T
    }
    // turned by hand: scrolling sideways sets where it should face, and it eases round to there
    const before = this.spinNow
    this.spinNow += (this.spinTo - this.spinNow) * (1 - Math.exp(-dt * this.spinEase))
    ph.spinRate = dt > 0 ? (this.spinNow - before) / dt : 0
    this.twistStep(dt)
    this.jumpStep(dt)
    // the speed readout on the glass as it is spun — only in the town square with the clock tower; held on 88: the secret
    if (!this.speedAdded) { this.speedAdded = true; this.scene.add(this.speed.object); this.speed.onTarget = () => this.eightyEight() }
    // (the race to 88: turned by dragging the base — a plain mouse, no sideways wheel — it counts `dragTo88` times as fast,
    //  so it can be reached by hand too; eased between, so the needle does not jump as the hand lets go)
    this.dragBoost += ((performance.now() - this.baseDragAt < 350 ? this.dragTo88 : 1) - this.dragBoost) * Math.min(1, dt * 4)
    this.speed.update(dt, (this.physics.spinRate / (Math.PI * 2)) * this.dragBoost, this.cfg.scene === 'clocktower' && this.currentIsScene && !this.jumped && this.jumpT < 0 && this.twistT < 0 && !this.changing && this.phase === 'idle', this.globe.group.position, GLOBE.radius * this.globe.group.scale.x, this.camera)
    this.polarStep(Math.min(0.1, this.lastRaw)) // (the train runs on real time: a frame or two dropped while the next scene is built must not slow it down)
    this.believeStep(dt)
    this.wonkaStep(dt)
    this.nesStep(dt)
    // (leaving Wonka's scene, his gobstoppers go with it)
    if (this.gobsOut && this.cfg.scene !== 'wonka' && this.revealDefer !== 'wonka') { // (not while Wonka waits under its black to be put in)
      this.baubles.clearGobs(); this.gobsOut = false }
    if (this.homePending && this.phase === 'idle' && this.twistT < 0 && !this.polarBusy && this.wonkaT < 0 && this.nesT < 0 && this.filmExitT < 0 && this.flashToT < 0 && this.dramaT < 0) {
      this.homePending = false
      // (only from the House, as it still is: if something else came in the meantime — a tornado, a film — it is dropped)
      const ok = this.homeForced || (this.cfg.scene === 'cabin' && !this.logoMode && !this.titleMode)
      this.homeForced = false
      if (ok) {
      this.homeFound = true
      this.logoMode = this.titleMode = false
      if (this.cfg.scene !== 'homealone' && this.flashToT < 0) { this.prepare('homealone'); this.flashFree = true; this.noFlashFor = 0; this.flashToT = 0; this.flashTo = 'homealone' } // (in a white flash, as the other films come: the one warmed ahead, if it is ready)
      }
    }
    this.warmUp(dt)
    this.warmAhead() // (and the next shake's scene, ready before the shake)
    // (the globe answering a ribbon round its base: one whole turn, eased — only drawn, the spin itself untouched)
    let ribbonYaw = 0
    if (!Number.isNaN(this.ribbonSpinT)) {
      this.ribbonSpinT += dt
      const u = Math.min(1, Math.max(0, this.ribbonSpinT / Math.max(0.2, RIBBON_MOVE.spinTime)))
      ribbonYaw = Math.PI * 2 * (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
      if (u >= 1) this.ribbonSpinT = NaN
    }
    this.spinQ.setFromAxisAngle(this.yAxis, this.spinNow + ribbonYaw)
    g.quaternion.copy(this.spinQ).multiply(ph.quat).multiply(this.swayQ)
    // the town hall stays facing us while the globe is spun round it: it only leans round a few degrees the way it is
    // turning (more the faster, eased, never past `max`), and settles back to the front
    if (this.current && this.currentIsScene) {
      const T = this.towerFollow, hold = this.cfg.scene === 'clocktower' // (the crooked clock's clockwork turns with the globe; its hands keep to the front themselves)
      const want = hold ? THREE.MathUtils.clamp(ph.spinRate * T.gain, -T.max * Math.PI / 180, T.max * Math.PI / 180) : 0
      this.towerYaw += (want - this.towerYaw) * (1 - Math.exp(-dt * T.ease))
      if (hold) this.current.rotation.y = -this.spinNow + this.towerYaw // (other scenes' own turn is left alone)
    }
    let y = 0
    if (this.intro > 0) {
      this.intro = Math.min(1, this.intro + dt / 1.1)
      y = (1 - easeOutBack(this.intro)) * 2.5
      if (this.intro >= 1) this.intro = 0
    }
    // pivot at the base: rotate around the bottom of the base, not the glass centre
    const off = TURNED.copy(PIVOT).applyQuaternion(g.quaternion).negate().add(PIVOT)
    g.position.copy(ph.pos).add(off)
    if (!Number.isNaN(this.ribbonShakeT)) {
      // (a ribbon sweeping across: the globe jolted side to side, dying away — only drawn)
      this.ribbonShakeT += dt
      const u = this.ribbonShakeT / Math.max(0.1, SWEEP_RIBBON.shakeTime)
      if (u >= 1) this.ribbonShakeT = NaN
      else if (u > 0) g.position.x += Math.sin(this.ribbonShakeT * 42) * SWEEP_RIBBON.shake * g.scale.x * (1 - u)
    }
    if (!Number.isNaN(this.secretShakeT)) {
      // (a secret found: a very short, fast jolt, dying away — only drawn)
      this.secretShakeT += dt
      const S = SECRET_FOUND, u = this.secretShakeT / Math.max(0.05, S.shakeTime)
      if (u >= 1) this.secretShakeT = NaN
      else { const d = S.shake * g.scale.x * (1 - u) ** 2, w = this.secretShakeT * S.shakeHz; g.position.x += Math.sin(w) * d; g.position.y += Math.sin(w * 1.3 + 1) * d * 0.5 }
    }
    if (!Number.isNaN(this.ribbonHopT)) {
      // (the globe answering a ribbon from below: a little hop and a smaller one — only drawn, never a landing or a knock)
      this.ribbonHopT += dt
      const u = this.ribbonHopT / Math.max(0.2, RIBBON_MOVE.hopTime)
      if (u >= 1) this.ribbonHopT = NaN
      else if (u > 0) g.position.y += RIBBON_MOVE.hop * g.scale.y * (u < 0.62 ? Math.sin(Math.PI * u / 0.62) : 0.28 * Math.sin(Math.PI * (u - 0.62) / 0.38))
    }
    this.sky.beasts.scare(this.trainShakeK > 0.02) // (the animals out run off or hide while it goes by, the owl flies)
    if (this.trainShakeK > 0.001) {
      // the train going by: a low rattle of the globe on the floor, and the balls there hop now and then
      const t = this.elapsed, a = this.trainShakeK * 0.007
      g.position.x += Math.sin(t * 53) * a * 0.6
      g.position.y += Math.abs(Math.sin(t * 41 + 0.7)) * a
      this.baubles.rumble(this.trainShakeK, dt)
      this.glassBreak.rumble(this.trainShakeK, dt) // (and the broken glass on the floor hops with them)
      // …and the whole picture trembles with the ground
      const amp = this.trainTremor * this.trainShakeK
      this.canvas.style.transform = amp > 0.05 ? `translate(${(Math.random() - 0.5) * amp}px, ${(Math.random() - 0.5) * amp}px)` : ''
      this.trainTrembling = true
    } else if (this.trainTrembling) { this.trainTrembling = false; this.canvas.style.transform = '' }
    this.sky.treeBend.value += ((this.trainShakeK > 0.001 ? this.trainShakeK * this.trainBend : 0) - this.sky.treeBend.value) * (1 - Math.exp(-dt * 2.5)) // (the trees lean into the draught and spring back after)
    TREES_DRAUGHT.push = this.trainShakeK > 0.001 ? Math.min(1, this.trainShakeK) * this.trainBendGlobe : 0 // (and the woods in the globe: pushed over with it, springing back on their own when it has gone)
    if (this.rumble > 0.001) {
      // the rocket's engine shakes the whole globe on the floor: a fast, small rattle
      const t = this.elapsed, a = this.rumble * this.rumble * 0.014
      g.position.x += Math.sin(t * 61) * a + Math.sin(t * 97 + 1.3) * a * 0.5
      g.position.y += Math.abs(Math.sin(t * 73 + 0.4)) * a * 0.7
      g.rotation.z += Math.sin(t * 67 + 2.2) * a * 0.5
    }
    g.position.y += y
    // the tornado lifts the globe a little off the floor and sets it turning, tilted, its tilt
    // wheeling round as it goes (a top about to topple)
    if (this.gFall.on) {
      const gf = this.gFall, k = Math.min(1, gf.spin / Math.max(0.1, Math.PI * 2 * this.twistGlobeTurns))
      this.twistWheel += dt * (1.5 + 3 * k) * this.twistDir
      g.position.y += gf.h + (gf.h > 0.02 ? Math.sin(this.elapsed * 7) * 0.015 * k : 0)
      this.twistTilt.setFromAxisAngle(this.twistAxis.set(Math.cos(this.twistWheel), 0, Math.sin(this.twistWheel)), gf.tilt)
      g.quaternion.premultiply(this.twistTilt)
      this.spinTo += this.twistGlobeDir * gf.spin * dt
      // set down in the new film: once the spin is nearly spent, it carries on round to the nearest front,
      // so whoever lives in the globe ends up facing us (not left with their back turned)
      if (this.twistSwapped && gf.spin > 0 && gf.spin < this.faceFrontBelow) {
        const T = Math.PI * 2
        this.spinTo = (this.twistGlobeDir > 0 ? Math.ceil(this.spinTo / T) : Math.floor(this.spinTo / T)) * T
        gf.spin = 0
      }
    }
    // spun toward the tornado: before it breaks, the globe lifts off the floor, higher as the wind gathers, trembling
    // more — and settles back if the spinning stops short
    {
      const want = this.twistT < 0 && !this.physics.holding ? Math.pow(this.gather, 1.6) * this.spinLift : 0
      if (want >= this.preLift - 1e-4 && this.liftV >= 0) { this.preLift += (want - this.preLift) * (1 - Math.exp(-dt * 3)); this.liftV = 0 } // (rising with the wind)
      else {
        // let go of by the wind: it falls, under gravity, and lands on its base with a thud and a little bounce
        this.liftV -= this.twistGravity * dt
        this.preLift += this.liftV * dt
        if (this.preLift <= want) {
          const hit = -this.liftV
          this.preLift = want
          this.liftV = hit > 0.25 ? hit * this.twistBounce : 0
          if (hit > 0.25) { this.thud = Math.max(this.thud, Math.min(1, hit * 0.45)); this.sound.knock(Math.min(1, hit * 0.45), false) }
        }
      }
      if (this.twistT < 0) this.liftCarry = 0
      if (this.preLift > 1e-4) {
        const k = this.preLift / Math.max(1e-3, this.spinLift)
        g.position.y += this.preLift + (Math.sin(this.elapsed * 31) + Math.sin(this.elapsed * 47 + 1) * 0.6) * this.spinTremble * k * k
      }
    }

    // The landing: the globe squashes on its base for a few frames and springs back with a little stretch, the base
    // flexing more than the glass — a cartoon thud without a cartoon look. (Squashed from the bottom, so it stays put.)
    {
      const L = this.landSquash
      if (ph.landed > 0) { this.squashV -= ph.landed * L.amount * 40; this.startle.knock(ph.landed); this.snow.puff(ph.landed); if (this.phase === 'idle' && !this.logoMode && !this.quietPage) this.motionRibbons.land(ph.landed) } // (and the scene inside takes a fright)
      this.squashV += (-L.spring * L.spring * this.squash - 2 * L.spring * L.damp * this.squashV) * Math.min(dt, 1 / 30)
      this.squash += this.squashV * Math.min(dt, 1 / 30)
      // (only the base squashes: the glass stays round — its refraction is worked out for a sphere, and a squashed one
      // showed black through it for a frame or two — and sinks with the base's top as it gives)
      const s = this.squash, b = this.globe.baseTurn, by = 1 + s * L.base, bxz = 1 - s * L.base * 0.5
      const drop = (1 - by) * BASE_HEIGHT
      g.position.y -= drop
      b.scale.set(bxz, by, bxz)
      b.position.y = BASE_BOTTOM * (1 - by) + drop // (its foot stays on the floor)
    }
    this.startleY = this.startle.update(dt) // (the fright: the scene inside jumps — added where the scene is placed, below)
    this.globe.center.value.copy(g.position)
    // Contact shadow: the dark patch under the base. It follows the globe, and it shrinks and fades
    // as the globe is lifted — the cue that it has been picked up. Landing squashes it out for a moment.
    if (ph.landed > 0 && this.cfg.scene === 'neverending' && !this.logoMode) {
      // the NeverEnding Story's library: brought down hard from high up, the room shakes and books fall off the
      // shelves (no knock is counted toward the train here, and no hint is said for it)
      const lift = ph.peakSinceLand
      ph.peakSinceLand = 0
      this.library.bump(lift) // (the room's things hop, by how high it fell from)
      if (ph.landed > 0.12 && lift > LIBRARY.dropLift) { this.library.drop(Math.min(1, ph.landed)); if (this.cfg.scene === 'neverending') this.foundSecret('E21') } // (a secret: the books brought down)
      this.thud = Math.max(this.thud, ph.landed)
      this.sound.knock(ph.landed, false)
      ph.landed = 0
    }
    if (ph.landed > 0) {
      const clean = this.polarHit(ph.landed)
      this.thud = Math.max(this.thud, ph.landed)
      this.sound.knock(ph.landed, clean) // (back down from a shake: a thud, no ring)
      ph.landed = 0
    }
    this.thud *= Math.exp(-dt * 7)
    const height = Math.max(0, g.position.y)
    const near = 1 / (1 + height * 5)
    this.shadow.position.x = g.position.x
    this.shadow.scale.setScalar((0.55 + 0.45 * near) * (1 + this.thud * 0.18))
    this.shadowAmt.value = (0.25 + 0.75 * near) * (this.intro > 0 ? this.intro : 1)
    this.globe.updateBubble(ph.bubbleDir, ph.turbulence, this.elapsed)
    this.globe.updateLetters(dt)
    const bs = this.glassBreak.slosh // (the glass broken: the water left in it sloshes, and dies down)
    this.globe.liquidUp.value.copy(ph.surfaceUp).add(this.tmpV.set(bs.x, 0, bs.z)).normalize().applyQuaternion(g.quaternion)
    this.globe.fillBob.value = ph.surfaceBob + bs.bob
    this.globe.agitation.value = Math.min(1, Math.max(bs.ripple, ph.ripple + ph.slosh.length() * 0.3 + ph.coreRelLocal.length() * 0.1))
    this.globe.scaleU.value = g.scale.x
    this.globe.fillMin.value = this.glassBreak.level ?? 1.2 // (brim full in every scene: air at the top of the glass, seen up through the water, showed a ragged dark band as the liquid bobbed — unless the glass has cracked and leaks)
    if (this.glassBreak.level !== null) this.globe.fill.value = this.glassBreak.level
    else if (this.globe.fill.value < 1.2) this.globe.fill.value = 1.2
    this.snow.setSurface(ph.surfaceUp, this.globe.fillNow + ph.surfaceBob)
    this.bubbles.update(dt, ph, this.globe.fillNow)
    this.stuckBubbles.update(dt, ph, this.cfg.scene)
    // let the scene live (the figure reacts to shaking)
    // Moving hold: nothing in the globe is ever quite still — the scene breathes, a slow swell of about 1% up from where
    // it stands, each scene at its own pace (2–4 s)
    if (this.current && this.currentIsScene) {
      const B = this.breathe, cur = this.current
      const rest = (cur.userData.rest ??= { y: cur.position.y, s: cur.scale.y }) as { y: number; s: number }
      const per = 2 + 2 * ((this.cfg.scene.length * 0.618 + this.cfg.scene.charCodeAt(0) * 0.137) % 1)
      const b = B.on ? Math.sin((this.elapsed / per) * Math.PI * 2) * B.amount : 0
      cur.scale.set(rest.s * (1 - b * 0.4), rest.s * (1 + b), rest.s * (1 - b * 0.4))
      cur.position.y = rest.y + (GLOBE.groundY - rest.y) * -b + this.startleY // (from the snow bed up: its foot stays put; and the fright's jump)
    }
    this.lightCue(dt)
    // the music box's tune, as wound as it is (nothing anywhere else)
    // a lighthouse's beam lights the snow it passes through (in the snow's own space)
    {
      const beam = this.currentIsScene ? (this.current?.userData.beam as LighthouseBeam | undefined) : undefined
      // …and with its beam lit and the moon out, the pirates come: a shanty, the backdrop sinks into the dark, a ship
      // (once they have come they stay, for as long as the lighthouse is there — and its lamp stays lit)
      if (!beam) { this.piratesHere = false; this.pirateK = 0; this.world.rain.value = 0; this.lensFill = 0 } // (another scene: all back to normal at once — snow, not rain; no drops on the lens)
      else if (!this.piratesHere && beam.on > 0.5 && this.sky.moonOut.value > 0.5 && this.phase === 'idle' && !this.changing) {
        this.piratesHere = true; this.foundSecret('E08')
        if (this.baubles.floatAll() > 0) this.foundSecret('E34') // (the balls on the floor: the floor is sea now, and they float in it — a secret)
        // Santa, frightened, as the ship comes into sight
        if (HINT_VOICES.pirates) setTimeout(() => { if (this.piratesHere) { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.pirates) } }, this.piratesSayAfter * 1000)
      }
      const pirates = this.piratesHere
      // (with them, the snow outside turns to rain, and rain beads on the lens)
      // (quickly, not at once: snow turns to rain over `pirateRainIn` s; the lens fills with drops slowly, over `pirateLensFill` s,
      //  and clears again in a moment when they go)
      this.world.rain.value += ((pirates ? this.pirateRain : 0) - this.world.rain.value) * (1 - Math.exp(-dt / Math.max(0.02, this.pirateRainIn / 3)))
      this.lensFill = pirates ? Math.min(1, this.lensFill + dt / Math.max(0.1, this.pirateLensFill)) : Math.max(0, this.lensFill - dt / 1.2)
      this.post.lensRain.value = this.lensFill > 0 ? this.pirateLens : 0; this.post.lensFill.value = this.lensFill
      if (beam) beam.pirates = pirates ? 1 : 0
      this.pirateK += ((pirates ? 1 : 0) - this.pirateK) * (1 - Math.exp(-dt * (pirates ? 0.8 : 1.2)))
      // (a scene may darken the room round it too: the pumpkin's)
      const sceneDark = (this.currentIsScene && !this.changing ? (this.current?.userData.backdropDark as (() => number) | undefined)?.() : undefined) ?? 0
      this.sceneDarkK += (sceneDark - this.sceneDarkK) * (1 - Math.exp(-dt * 1.5))
      this.post.backdropDark.value = Math.max(this.pirateK * this.pirateDark, this.sceneDarkK)
      // (a scene may dim the glow behind it: the igloo's night sky needs it low, or stirred snow flares white in it)
      this.globe.hazeScene.value = (this.currentIsScene ? (this.current?.userData.backGlow as (() => number) | undefined)?.() : undefined) ?? 1
      this.sound.shanty(pirates ? 1 : 0, dt)
      const S = this.snow
      S.beamOn.value = beam?.on ?? 0
      if (beam && this.current) {
        this.current.updateWorldMatrix(true, false); S.object.updateWorldMatrix(true, false)
        const at = this.tmpV.copy(beam.at).applyMatrix4(this.current.matrixWorld)
        S.beamAt.value.copy(S.object.worldToLocal(at))
        const d = beam.dir.clone().transformDirection(this.current.matrixWorld)
        S.beamDir.value.copy(d.transformDirection(this.invM.copy(S.object.matrixWorld).invert()))
        S.beamCos.value = beam.cos
      }
    }
    // the music box: the globe is its crank — how far it turned this frame plays the tune on, a beat every few degrees
    // (either way round); after a rest, the next carol
    {
      const box = this.cfg.scene === 'musicbox' && this.currentIsScene ? (this.current?.userData.musicBox as MusicBoxControl | undefined) : undefined
      let turned = box && Number.isFinite(this.boxSpinWas) ? this.spinNow - this.boxSpinWas : 0
      if (Math.abs(turned) > 0.6) turned = 0 // (not a turn by hand: the globe set back to face front as a scene comes)
      this.boxSpinWas = box ? this.spinNow : NaN
      if (box && turned) box.crank(turned)
      const deg = Math.abs(turned) * 180 / Math.PI
      if (deg > 0.01) { this.boxFresh = this.elapsed - this.boxTurnedAt > 3; this.boxTurnedAt = this.elapsed } else this.boxFresh = false
      // Santa, pleased: the carol played forwards at a good pace (beats a second, smoothed) for `musicGood.for` seconds on end —
      // once a visit to the music box
      {
        const pdt = LITE ? Math.min(0.25, this.lastRaw) : dt // (a phone: the real time between its frames — at 30 a second, or fewer, the capped step would read the turning too fast)
        const G = this.musicGood, bps = pdt > 0 ? (Math.sign(turned) * deg) / MUSIC_BOX.degPerBeat / pdt : 0
        this.boxPace += (bps - this.boxPace) * (1 - Math.exp(-dt * 4))
        this.boxGoodFor = box && this.boxPace >= G.from && this.boxPace <= G.to ? this.boxGoodFor + dt : 0
        if (!box) this.boxPraised = false
        if (!this.ribbonAdded) { this.ribbonAdded = true; this.globe.group.add(this.ribbon.object) }
        if (this.boxGoodFor >= G.for && !this.boxPraised) { this.boxPraised = true; this.foundSecret('E10') /* (a secret: the carol kept in time, she dances) */; this.ribbon.show(); if (HINT_VOICES.musicbox) void this.sound.hintSay(HINT_VOICES.musicbox) } // (and a ribbon spirals round the globe)
        if (!box && this.ribbon.object.visible) this.ribbon.hide()
        this.ribbon.update(dt)
      }
      // (turned to the left — scrolled left — it plays forwards; to the right, backwards)
      this.sound.musicBox(deg > 0.01 ? (Math.sign(turned) * deg) / MUSIC_BOX.degPerBeat : 0, this.boxFresh)
    }
    // no captions while a film comes or goes (or its title is up)
    SparkleCaption.block(this.changing || this.phase !== 'idle' || this.twistT >= 0 || this.polarT >= 0 || this.wonkaT >= 0 || this.nesT >= 0 || this.flashToT >= 0 || this.dramaT >= 0 || this.filmExitT >= 0 || !!this.filmOwed || this.filmTitle.showing)
    if (this.owlGoneIn && this.owlGoneIn !== this.cfg.scene) { this.owlGoneIn = ''; this.sky.beasts.owlBack() }
    this.sky.noOwl.value = this.cfg.scene === 'cabin' || this.cfg.scene === 'lighthouse' ? 1 : 0 // (no owl in the House, nor ever in the Lighthouse)
    if (!this.logoMode && !this.titleMode) this.owlStep(dt)
    if (this.cfg.scene === 'cabin' && this.phase === 'idle' && !this.logoMode && !this.titleMode && !this.homeFound) {
      this.houseFor += dt
      if (this.houseFor > this.houseHintAfter && !this.houseHinted) { this.houseHinted = true; this.hint.show(this.houseHintText, true, 'house') }
    } else if (this.cfg.scene !== 'cabin') { this.houseFor = 0; this.houseHinted = false }
    // the scene busy — changing, a tornado, a jump through time, the film's title, the intro: the waiting cursor
    this.cursors.lock((this.post.titleK.value > 0 && this.post.reveal.value < 0.999) /* (the opening title: the waiting cursor, until its ink has opened the scene) */ || this.live && !this.tutorial.active && !this._menu?.isOpen && !this._reel?.isOpen && (!this.handFree || this.twistT >= 0 || this.jumpT >= 0 || this.midnightT >= 0 || this.flashToT >= 0 || this.wonkaT >= 0)) // (not with the menu or the reel up: they are their own)
    {
      const c = this.cursors.state
      if (ph.holding && this.cursors.down && c !== 'pull' && c !== 'moon') this.cursors.set(ph.turbulence > 0.45 ? 'shake' : 'grabbing')
      else if (!this.cursors.down && (c === 'grabbing' || c === 'shake')) this.cursors.set('arrow')
      else if (this.aiming) this.cursors.set('moon')
      // (Nightmare: over the lantern while it can be put out — the pointing hand)
      const lan = !this.tutorial.active && this.cfg.scene === 'nightmare' && !this.cursors.down && this.pointerAt.x >= 0 && this.lamplighter.canBlow && (this.glassRay.setFromCamera(this.glassNdc.set((this.pointerAt.x / innerWidth) * 2 - 1, 1 - (this.pointerAt.y / innerHeight) * 2), this.camera), this.lamplighter.over(this.glassRay.ray, GLOBE.radius * g.scale.x))
      if (lan && (c === 'arrow' || c === 'grab')) this.cursors.set('point')
      else if (!lan && c === 'point') this.cursors.set('arrow')
    }
    if (ph.holding) this.handledAt = performance.now() / 1000 // (the last moment the globe was in the visitor's hand)
    let look: THREE.Vector3 | null = null
    if (this.pointerAt.x >= 0 && performance.now() - this.pointerAt.t < 20000) {
      this.lookRay.setFromCamera(this.lookNdc.set((this.pointerAt.x / innerWidth) * 2 - 1, 1 - (this.pointerAt.y / innerHeight) * 2), this.camera)
      look = this.lookRay.ray.at(this.camera.position.distanceTo(g.position) * 0.6, this.lookAt) // (out in front of the glass, toward the viewer)
    }
    this.poolDust.update(dt, ph.turbulence, THREE.MathUtils.clamp(ph.slosh.x * 4, -1, 1))
    if (!LITE && this.live) this.shake.locked = this.pageOpen // (a page over it: the globe cannot be taken hold of, nor shaken)
    IDLE_BUSINESS.hold = this.quietPage || this.phase !== 'idle' || this.changing || !!this._menu?.isOpen || this.titleMode || this.logoMode || this.flashToT >= 0 || this.twistT >= 0 || this.polarT >= 0 // (the scenes' idle habits wait while anything else is happening)
    ;(this.current?.userData.update as ((dt: number, f: SceneFrame) => void) | undefined)?.(dt, {
      turbulence: ph.turbulence,
      arriving: this.phase !== 'idle',
      handled: ph.holding || performance.now() / 1000 - this.handledAt < 1 || (this.shake.motionEnabled && TOUCH && ph.turbulence > 0.2),
      push: THREE.MathUtils.clamp(ph.slosh.x * 4, -1, 1),
      look,
      ray: look ? this.lookRay.ray : null,
      spin: ph.spinRate,
    })
    if (this.scene.visible && !TEST.nosnow) this.snow.update(dt, ph)
    // the squall blows on what is outside the globe: the balls on the floor and the hanging ornaments
    const push = this.world.squallPush
    this.baubles.blow(push, dt)
    this.baubles.slope(this.filmCam.roll, this.camera, dt) // (the Nightmare's tilted world: they roll slowly downhill, to the right)
    this.sky.windPush = push
    if (this.library) this.library.solids(this.baubles.solids); else this.baubles.solids.length = 0 // (the book stacks, in the NeverEnding room: the balls knock against them)
    this.baubles.update(dt, this.camera, g.position)
    // (the NeverEnding Story's sword and stone spires are put away: its room is a library now)
    this.sword.group.visible = false
    this.library.group.visible = this.cfg.scene === 'neverending' && !this.logoMode
    if (this.library.group.visible) this.libraryUsed = true
    if (this.library.group.visible) this.library.update(dt, g.position, GLOBE.radius * g.scale.x, this.world.twister.value, this.twistDir)
    else if (this.libraryUsed) this.freshLibrary() // (left: the whole room let go, and made new for the next visit)
    // (Oz: the frog came along only if we came from the NeverEnding Story; it hops in front, as it did there)
    if (this.cfg.scene !== this.sceneWas) { this.ozFrogOn = this.cfg.scene === 'emerald' && this.sceneWas === 'neverending'; this.sceneWas = this.cfg.scene; if (this.ozFrogOn) { this.foundSecret('E07') /* (a secret: the frog carried to Oz) */; this.tmpV.set(g.position.x, FLOOR, g.position.z); this.ozFrog.place(this.tmpV, GLOBE.radius * g.scale.x) } }
    this.ozFrog.group.visible = this.ozFrogOn && this.cfg.scene === 'emerald' && !this.logoMode
    if (this.ozFrog.group.visible) { this.ozFrog.glow.value = OZ_FROG.glow.value; this.tmpV.set(g.position.x, FLOOR, g.position.z); this.ozFrog.place(this.tmpV, GLOBE.radius * g.scale.x); this.ozFrog.update(Math.min(dt, 1 / 20)) } // (live: its sliders apply at once)
    // (only in this scene: the edges of the picture ripple, as in a dream)
    this.post.dreamEdge.value += ((this.library.group.visible ? DREAM_EDGE.amount : 0) - this.post.dreamEdge.value) * (1 - Math.exp(-dt * 1.5))
    this.sword.globe.copy(g.position)
    this.spires.group.visible = this.library.group.visible // (its light from above; the stones put away)
    this.spires.globe.copy(g.position)
    this.feathers.group.visible = this.cfg.scene === 'homealone' && !this.logoMode
    this.feathers.globe.copy(g.position)
    this.feathers.globeR = GLOBE.radius * g.scale.x
    this.sound.fan(this.feathers.group.visible ? this.feathers.level : 0, FEATHERS.fanX / 2) // (its whir, from where it stands)
    // the fan's wind on the Christmas balls lying on the floor: a slow push, along its stream
    if (this.feathers.group.visible && this.feathers.level > 0.02) for (const b of this.baubles.onFloor) {
      const w = this.feathers.windAt(b.x, b.z, this.airPush)
      b.vx += w.x * dt * 0.25; b.vz += w.z * dt * 0.25
    }
    this.globe.scratches.update()
    this.globe.prints.update(dt)
    this.glassLesson.update(dt, this.globe.mist) // (the lesson's words on the glass)
    this.globe.mist.update(this.camera)
    if (this.globe.mist.mesh) this.post.breakDrops.update(dt, this.globeCircle(), { mesh: this.globe.mist.mesh, camera: this.camera, radius: GLOBE.radius, cut: this.globe.cut.value, jag: this.globe.cutJag.value }) // (on the glass itself: turning with it, never above where it is broken)
    this.sky.noChimes = this.cfg.scene === 'wonka' // (the note ornaments are not hung in Wonka's world)
    this.snow.candy.value = this.cfg.scene === 'wonka' ? 1 : 0 // (in Wonka's globe it is sweets that fall, not snow)
    this.safeStep(); if (this.safe.group.visible) this.safe.update(dt)
    { const on = this.cfg.scene === 'wonka' && !this.logoMode && !this.titleMode && LOLLIPOPS.on, L = this.lollipops
      L.group.visible = on
      if (on) { const g = this.globe.group; L.place(g.position, GLOBE.radius * g.scale.x, this.camera); L.update(dt, this.world.twister.value, this.twistDir) } else L.unplace() }
    this.safe.overlay(this.camera, this.safe.group.visible && !this._menu?.isOpen && !this._reel?.isOpen) // (his silhouette, sharp, over the picture)
    this.glassBreak.enabled = this.live && !this.album.isOpen && !this.tutorial.active && this.cfg.scene !== 'wonka' && this.cfg.scene !== 'polar' // (the glass holds in Wonka's and the Polar Express)
    { // the tornado whirls the broken glass up off the floor too (render/glass-break.ts SHARD_WIND)
      const t = this.twistT, e = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
      this.glassBreak.wind = t < 0 ? 0 : e(t / 1.2) * (1 - e((t - 3.8) / 0.6))
      this.glassBreak.windAt.copy(this.globe.group.position); this.glassBreak.windR = GLOBE.radius * this.globe.group.scale.x
    }
    this.glassBreak.update(dt)
    { const ps = this.cfg.scene === 'plasma' && !this.logoMode ? this.current?.userData.sound as { on: number; touch: number } | undefined : undefined; this.sound.plasmaSound(ps ? Math.min(1, ps.on) : 0, ps ? ps.touch : 0) } // (its hum and crackle)
    if (this.cfg.scene === 'plasma' && this.current) this.current.userData.power = this.glassBreak.level !== null ? 0 : 1 // (the glass burst: the plasma goes out)
    this.witchMelt.update(dt)
    { const g = this.globe?.group; this.eggShot.dimmed.value = Math.max(0.02, 1 - this.post.dusk.value * (1 - Math.max(0.05, this.post.duskLeft.value))); this.eggShot.update(dt, g ? g.position : null, g ? GLOBE.radius * g.scale.x : 1, this.camera) } // (lifted by just what the menu's dimming takes, as its smoke is)
    if (this.cfg.scene !== 'crooked' && this.flashToT < 0) this.midnightBats.stop(); this.midnightBats.update(dt, this.camera)
    const wasOut = this.stripeSnakes.active
    this.stripeSnakes.update(dt)
    this.baubles.onRipple ??= (x, z, r) => this.rainRipples.splash(x, z, r)
    this.baubles.sea = this.cfg.scene === 'lighthouse' && this.piratesHere // (a ball dropped now lands in the sea)
    this.baubles.onSea ??= () => this.foundSecret('E34')
    if (this.cfg.scene !== 'lighthouse' && this.piratesWere) { this.baubles.unfloat(); this.piratesWere = false } else if (this.piratesHere) this.piratesWere = true // (dry land again in another scene)
    this.rainRipples.setLines(this.baubles.waterlines(this.waterlineList))
    { const g = this.globe.group; this.rainRipples.update(dt, this.world.rain.value, g.position, GLOBE.radius * g.scale.x) } // (rain on the table)
    this.hintRibbon.onRing ??= (d, pan) => this.sound.ribbonSweep(d, pan) // (its glittering sweep)
    // the hint ribbon: only while nothing else is going on (not in the lesson, a menu, a change of scene)
    this.hintRibbon.update(dt, this.cfg.scene, HINT_RIBBON.random ? this.ribbonTargets() : NO_TARGETS, // (the targets worked out only if it rings on its own: otherwise not every frame)
      !this.album.isOpen && !this.tutorial.active && this.phase === 'idle' && this.filmTitle.settled && !this._menu?.isOpen && !this.logoMode && !this.titleMode && !this.polarBusy && this.flashToT < 0, this.camera) // (as soon as the train's arrival is over: not its long fade after)
    if (wasOut && !this.stripeSnakes.active) this.sound.snakeEnd() // (the last tail gone: silence)
    // the room goes dark while the snakes are out, and comes back as the last goes (the train's own darkening wins while it runs)
    this.snakeK = Math.min(1, Math.max(0, this.snakeK + (this.stripeSnakes.active ? 1 : -1) * dt / Math.max(0.05, this.snakeFade)))
    if (this.snakeK > 0.02 && this.snakeRumble > 0) this.baubles.rumble(this.snakeK * this.snakeRumble, dt) // (the balls on the floor tremble while the snakes are out)
    if (this.polarT < 0) this.post.trainDim.value = Math.max(this.snakeDark * this.snakeK * this.snakeK * (3 - 2 * this.snakeK), this.cfg.scene === 'neverending' && this.library ? (1 - Math.pow(1 - LIBRARY.dark, 2.2)) * (this.library.candlesOut ? 1 : 0) : 0) // (and the library, its candles out: darker — at once, as the flames go)
    this.post.handColour.update(dt)
    { const hold = this.album.settled; if (hold !== this.albumHeld) { this.albumHeld = hold; this.sound.setHeld(hold || !this.live) } } // (the collection standing open: the world's sounds — the glass, the moves, the ribbons — hushed; its own music and cues go on)
    { // the emeralds green: only in Oz, coming in slowly; gone with the scene
      if (this.cfg.scene !== 'emerald') this.gemsGreen = false
      const G = GEM_GREEN, to = this.gemsGreen ? G.strength : 0
      G.k.value = to > G.k.value ? Math.min(to, G.k.value + dt / Math.max(0.05, G.fadeIn)) : to
      G.blotsU.value = G.blots; G.edgeU.value = G.edge
      if (this.cfg.scene !== 'polar') this.ticketGold = false
      const T = TICKET_GOLD, toT = this.ticketGold ? T.strength : 0
      T.k.value = toT > T.k.value ? Math.min(toT, T.k.value + dt / Math.max(0.05, T.fadeIn)) : toT
      T.blotsU.value = T.blots; T.edgeU.value = T.edge
      if (this.cfg.scene !== 'nightmare') this.nightColour = false
      const Nc = NIGHT_COLOUR, toN = this.nightColour ? Nc.strength : 0
      Nc.k.value = toN > Nc.k.value ? Math.min(toN, Nc.k.value + dt / Math.max(0.05, Nc.fadeIn)) : toN
      if (this.cfg.scene !== 'homealone') this.houseColour = false
      const Hc = HOUSE_COLOUR, toH = this.houseColour ? Hc.strength : 0
      Hc.k.value = toH > Hc.k.value ? Math.min(toH, Hc.k.value + dt / Math.max(0.05, Hc.fadeIn)) : toH
      // (through the grey grade: whichever is up, its own colour)
      const gk = G.strength > 0 ? G.k.value / G.strength : 0, tk = T.strength > 0 ? T.k.value / T.strength : 0, nk = Nc.strength > 0 ? Nc.k.value / Nc.strength : 0
      const hk = Hc.strength > 0 ? Hc.k.value / Hc.strength : 0
      if (this.cfg.scene !== 'wonka') this.wonkaColour = false
      const Wc = WONKA_COLOUR, toW = this.wonkaColour ? Wc.strength : 0
      Wc.k.value = toW > Wc.k.value ? Math.min(toW, Wc.k.value + dt / Math.max(0.05, Wc.fadeIn)) : toW
      const wk = Wc.strength > 0 ? Wc.k.value / Wc.strength : 0
      if (this.cfg.scene !== 'neverending') this.neverColour = false
      const Ec = NEVER_COLOUR, toE = this.neverColour ? Ec.strength : 0
      Ec.k.value = toE > Ec.k.value ? Math.min(toE, Ec.k.value + dt / Math.max(0.05, Ec.fadeIn)) : toE
      const ek = Ec.strength > 0 ? Ec.k.value / Ec.strength : 0
      this.post.keepColour.value = Math.max(gk, tk, nk, hk, wk, ek)
      this.post.keepChroma.value = 0.32
      if (Math.max(nk, hk, wk, ek) > Math.max(gk, tk)) { this.post.keepAnyHue.value = 1; this.post.keepBox.value.set(0, 0, 1, 1); this.post.keepChroma.value = ek >= Math.max(nk, hk, wk) ? 0.18 : 0.45 } // (several colours: any strong one — strong enough that the settings' faint tints, a pinkish wood, stay grey)
      else if (tk > gk) {
        this.post.keepTint.value.set(0.95, 0.7, 0.22); this.post.keepAnyHue.value = 1; this.post.keepChroma.value = 0.06
        const o = TICKET_GOLD.obj, b = this.post.keepBox.value // (the ticket's own patch of screen: the stars' warm glints stay grey)
        if (o) {
          this.goldBox.setFromObject(o, true); b.set(1, 1, 0, 0) // (precise: from its bent vertices, not the flat plane's stale box)
          for (let i = 0; i < 8; i++) {
            const v = this.goldV.set(i & 1 ? this.goldBox.max.x : this.goldBox.min.x, i & 2 ? this.goldBox.max.y : this.goldBox.min.y, i & 4 ? this.goldBox.max.z : this.goldBox.min.z).project(this.camera)
            const u = v.x * 0.5 + 0.5, w = 0.5 - v.y * 0.5
            b.set(Math.min(b.x, u), Math.min(b.y, w), Math.max(b.z, u), Math.max(b.w, w))
          }
          const mx = (b.z - b.x) * 0.12, my = (b.w - b.y) * 0.08 // (a margin: all of the ticket, its ends and notches too, whatever the frame's lag)
          b.set(b.x - mx, b.y - my, b.z + mx, b.w + my)
        }
      } else { this.post.keepTint.value.set(0.18, 0.82, 0.36); this.post.keepBox.value.set(0, 0, 1, 1); this.post.keepAnyHue.value = 0 }
    }
    { // the clock open: its markers and icons for this scene's secrets kept gold through the grey grade (only round the dial,
      // and only while no other colour is being kept — those come first)
      const m = this._menu, want = m && m.isOpen && m.sceneEggs.size + m.sceneFilms.size > 0 ? 1 : 0
      this.menuGoldK += (want - this.menuGoldK) * (1 - Math.exp(-dt * 6))
      const c = this.globeCircle()
      if (this.menuGoldK > 0.001 && c && this.post.keepColour.value < 0.001) {
        const P = this.post, g = HOUR_MENU.gold.value, R = c.r * 2.3
        P.keepColour.value = this.menuGoldK; P.keepTint.value.set(g.r, g.g, g.b); P.keepAnyHue.value = 0; P.keepChroma.value = 0.25
        P.keepBox.value.set((c.x - R) / innerWidth, (c.y - R) / innerHeight, (c.x + R) / innerWidth, (c.y + R) / innerHeight)
      }
    }
    if (this.post.handColour.playing) { this.post.handColour.place(this.camera, this.globe.group.position, GLOBE.radius * this.globe.group.scale.x); } // (inside the glass and its base only)
    this.sky.paletteOrn.value += ((this.meliesStruck ? 1 : 0) - this.sky.paletteOrn.value) * (1 - Math.exp(-dt * 3)) // (only once the rocket has struck the moon — Méliès' picture: the moon's ornament turns palette)
    // the NeverEnding Story's world come, however it came: Santa wonders if he is dreaming (hints/neverending), a moment in
    if (this.cfg.scene !== this.saySceneWas) {
      { // (the film a scene leads to: its backdrop sheet — 4096 × 2048 — sent to the graphics card now, while nothing is
        //  happening, not the moment the film comes behind its title, which held the picture up)
        const ahead = ({ crooked: 'nightmare', clocktower: 'western' } as Record<string, SpriteSetName>)[this.cfg.scene]
        if (ahead) { const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300)); idle(() => { try { this.renderer.initTexture(ktx(SPRITE_SETS[ahead].texture)) } catch { /* (not loaded: it goes up when used) */ } }, { timeout: 3000 }) }
        // (and the Nightmare's things outside the glass — the gate, the dead tree, the pumpkin, the hanging spider — their
        //  shaders made now, from copies never put in the scene: hidden till then, they were made as the Nightmare came)
        if (this.cfg.scene === 'crooked' && !this.nightmareWarm) {
          this.nightmareWarm = true
          for (const o of [this.gate.group, this.deadTree.group, this.outsidePumpkin.group, this.hangSpider.group]) {
            const c = o.clone(); c.traverse((x) => (x.visible = true))
            void this.renderer.compileAsync(c, this.camera, this.scene).catch(() => {})
          }
        }
      }
      if (this.cfg.scene === 'neverending' && !this.rehearsing && !this.preloading && !this.tutorial.active && HINT_VOICES.neverending)
        setTimeout(() => { if (this.cfg.scene === 'neverending') { this.hint.hide(); void this.sound.hintSay(HINT_VOICES.neverending) } }, this.neverendingSayAfter * 1000)
      this.saySceneWas = this.cfg.scene
    }
    // Wonka's world coming in, however it came (the notes, the menu, a shake): spun in a swirl that unwinds
    // (a film's reveal: the swirl waits until the ink has wholly opened, so it turns the whole picture once — not inside the ink's hole first)
    if (this.cfg.scene !== this.swirlSceneWas && !this.filmTitle.revealingNow) { if (this.cfg.scene === 'wonka' && !this.rehearsing && !this.preloading) this.swirlIn.start(); this.swirlSceneWas = this.cfg.scene }
    { const c = this.globeCircle(); this.swirlIn.update(dt, c ? { x: c.x / innerWidth, y: c.y / innerHeight } : null) }
    WONKA_BAR_HOLD.held = (this.filmTitle.showing && this.filmTitle.glassLeft > WONKA_BAR.early) || this.filmTitle.revealingNow || this.changing || this.wonkaT >= 0 || (this.filmOwed === 'wonka' && (!this.filmTitle.found.has('wonka') || FILM_TITLE.always)) // (Wonka's bar waits for the title to go: its WONKA would cross it)
    this.shockwave.update(dt)
    this.trainDust.update(this.trainDustK, dt, this.camera)
    this.crookedClock(dt)
    if (this.album.jolt > 0.3) this.canvas.style.transform = `translate(${((Math.random() - 0.5) * this.album.jolt).toFixed(1)}px, ${((Math.random() - 0.5) * this.album.jolt).toFixed(1)}px)`
    else if (this.album.isOpen && this.canvas.style.transform) this.canvas.style.transform = ''
    if (this.glassBreak.jolt > 0.05) this.canvas.style.transform = `translate(${(Math.random() - 0.5) * this.glassBreak.jolt}px, ${(Math.random() - 0.5) * this.glassBreak.jolt}px)`
    else if (this.glassBreak.broken && this.twistT < 0 && this.canvas.style.transform) this.canvas.style.transform = ''
    this.cans.group.visible = this.cfg.scene === 'homealone' && !this.logoMode
    if (this.lamp) { // (Safari: the standing lamp takes the place of the shown scene's own, if it has one)
      const src = this.current?.userData.lamp as THREE.PointLight | undefined
      if (src && this.current) {
        this.lamp.color.copy(src.color); this.lamp.intensity = src.intensity; this.lamp.distance = src.distance * this.current.getWorldScale(this.tmpV).x; this.lamp.decay = src.decay
        this.current.updateWorldMatrix(true, false)
        this.lamp.position.copy(src.position).applyMatrix4(this.current.matrixWorld)
      } else this.lamp.intensity = 0
    }
    if (this.cans.group.visible && !this.cansWarm) { // (their shaders made ready the moment the scene comes, not at the first swing: that stopped the picture)
      this.cansWarm = true
      for (const o of this.cans.group.children) o.frustumCulled = false
      void this.renderer.compileAsync(this.cans.group, this.camera, this.scene).catch(() => {})
    }
    if (this.cans.group.visible) {
      // where on screen they hang: PAINT_CANS.top down from the top of the picture — the part between the cinema bands,
      // not the whole screen — at the depth they swing at (the camera at rest)
      const R = GLOBE.radius * g.scale.x, zc = g.position.z - R - 0.1 * PAINT_CANS.size - PAINT_CANS.behind, cam = this.camHome
      const band = this.filmTitle.bars.value as number, top = band + PAINT_CANS.top * (1 - 2 * band)
      const dir = this.tmpV.set(0, 1 - 2 * top, 0.5).unproject(this.camera).sub(this.camera.position).normalize()
      const restY = cam.y + dir.y * ((zc - cam.z) / dir.z)
      // (and the top of the picture, at that depth: the ropes run up past it)
      const dTop = this.tmpV.set(0, 1 - 2 * band, 0.5).unproject(this.camera).sub(this.camera.position).normalize()
      const topY = cam.y + dTop.y * ((zc - cam.z) / dTop.z)
      this.cans.update(dt, g.position, GLOBE.radius * g.scale.x, restY, this.camera.position.distanceTo(g.position), topY)
    }
    this.circlet.group.visible = this.sword.group.visible
    this.nutcracker.group.visible = this.gifts.group.visible = this.cfg.scene === 'polar' && !this.logoMode
    {
      { // the reel of found films: brought up by a still hold on the globe
        if (this.holdAt >= 0 && !this.menuAllowed) this.holdAt = -1 // (a change of scene began meanwhile: the hold counts for nothing)
        if (this.holdAt >= 0 && performance.now() - this.holdAt > HOUR_MENU.hold * 1000 && !this._menu?.isOpen && this.menuAllowed && this.tutorial.menuOk) {
          this.holdAt = -1
          this.shake.release(); this.shake.frozen = true // (the globe let go of, and kept still while the menu is up)
          this.filmTitle.hide() // (the film's title, if it is still held, gives way to the menu)
          { const g = this.menuGold(); this.menu.sceneEggs = g.eggs; this.menu.sceneFilms = g.films } // (what can still be found from here: gold in the clock — the lesson's too; only the gold words at the foot wait for it to end)
          this.menu.open(this.filmsFound)
          this.menuOpenedAt = performance.now()
          { const c = this.globeCircle(); this.shockwave.start(c ? { x: c.x / innerWidth, y: c.y / innerHeight } : null); this.chroma.menu() }
        }
        // (while it is held, before it opens, the dark gathers with the hold)
        if (HOUR_MENU.enabled) this.sound.warmOpen() // (fetched once the sound is on, so the first hold already has it)
        if (HOUR_MENU.enabled) this.menu.charge(this.holdAt >= 0 && !this._menu?.isOpen ? Math.min(1, (performance.now() - this.holdAt) / (HOUR_MENU.hold * 1000)) : 0)
        if (this._menu) this._menu.boost.value = 1 / Math.max(0.02, 1 - this.post.dusk.value * (1 - Math.max(0.05, this.post.duskLeft.value))) // (as the post dims the picture — never below its floor — so the markers stay as bright however dark the room)
        if (this._menu) this._menu.update(dt, g.position, GLOBE.radius * g.scale.x, this.camera)
        { // the gold key at the foot: in the clock, what gold means; now and then outside it, that the clock shows what is hidden here
          const m = this._menu, open = !!m && m.isOpen
          const quiet = !open && !this.tutorial.active && this.phase === 'idle' && !this.changing && !this.logoMode && !this.titleMode && !this.filmTitle.showing && !this.filmTitle.revealingNow
          // (what can still be found from here, as the clock gives their riddles — a secret's or a film's: worked out once a
          //  second, not every frame; a riddle up whose thing is found meanwhile is taken down)
          if ((this.legendCheck -= dt) <= 0) {
            this.legendCheck = 1
            this.legendRiddles = this.sceneRiddles()
            // (everything found — every film, every secret: no more hints, and the hint button goes)
            const all = REEL_FILMS.every((f) => this.filmsFound.has(f.scene)) && EGG_ICONS.every((e) => this.secretsFound.has(e.id))
            if (all !== this.allFound) { this.allFound = all; document.body.classList.toggle('all-found', all); if (all && this.live && !this.albumOpenedForAll) { this.albumOpenedForAll = true; setTimeout(() => this.openAlbum(), 3000) } } // (all found: the collection opens by itself — its share is the gold card now)
            if (all) this.legendRiddles = []
          }
          if (!LITE) this.secretFound.update(dt, this.live && !this.quietPage && !open && !this.album.isOpen, this.globeCircle())
          if (!LITE) this.clockLegend.update(dt, this.live && open && m!.sceneEggs.size + m!.sceneFilms.size > 0, this.live && quiet && !this.allFound && !this.album.isOpen, this.cfg.scene, this.legendRiddles) // (the key shows in the lesson's clock too; the riddles wait for the lesson to end)
        }
        { // the menu's line, lettered in the glass as a film's title is, and held while the menu is up
          const c = this.globeCircle()
          const at = c ? { x: c.x, y: c.y, w: c.r * 2 * HOUR_MENU.introWide } : null
          if (this.introAt >= 0 && performance.now() >= this.introAt && at && this._menu?.isOpen) { this.introAt = -1; this.filmTitle.showHeld(this._menu.introLines(), at, this._menu.introPx) }
          else if (at && this.filmTitle.held) this.filmTitle.place(at)
        }
        if (this._reel) {
          this._reel.boost.value = 1 / Math.max(0.05, 1 - this.post.dusk.value * (1 - Math.max(0.05, this.post.duskLeft.value)))
          this._reel.update(dt, g.position, GLOBE.radius * g.scale.x, this.camera, this.physics.turbulence)
        }
      }
      { // the hockey stick: only in the snowman's scene; gone when it is left
        const here = this.cfg.scene === 'snowman' && !this.logoMode
        if (!here) this.hockey.reset()
        else this.hockey.update(dt, g.position, GLOBE.radius * g.scale.x)
      }
      const hs = this.hangSpider, on = this.cfg.scene === 'nightmare' && !this.logoMode
      if (on !== hs.group.visible) { hs.reset(); this.gate.reset(); this.deadTree.reset(); this.outsidePumpkin.reset(); if (!on) this.sky.spiderOrnament(false) }
      this.gate.group.visible = this.deadTree.group.visible = this.outsidePumpkin.group.visible = on
      if (on) this.outsidePumpkin.update(g.position, GLOBE.radius * g.scale.x)
      if (on) { this.gate.update(g.position, GLOBE.radius * g.scale.x); this.deadTree.update(dt, g.position, GLOBE.radius * g.scale.x, this.physics.turbulence, this.world.windNow * this.world.gustNow * this.world.windSign.value, this.shake.windowPush.x, this.world.twister.value, this.twistDir); if (this.deadTree.webStretch > 0) this.sound.stretch(this.deadTree.webStretch * 0.6, 0.6) }
      this.lamplighter.update(dt, on, g.position, GLOBE.radius * g.scale.x, this.world.twister.value, this.twistDir)
      hs.group.visible = on
      if (on) {
        // it hangs on one of the ornaments' threads in place of its ball: drawn where that ball would be, at a depth
        // just behind the globe (so the swarm falls round it), turned along the thread
        this.sky.spiderOrnament(true)
        const i = this.sky.spiderOrn
        hs.body.visible = i >= 0
        const zc = g.position.z - 0.2
        const onPlane = (px: number, py: number, out: THREE.Vector3) => {
          const d = this.tmpV.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize()
          return out.copy(this.camera.position).addScaledVector(d, (zc - this.camera.position.z) / d.z)
        }
        const o = i >= 0 ? this.sky.ornamentOnScreen(i) : { x: 0, y: 0, r: 0, lean: 0 }
        const at = onPlane(o.x, o.y, this.spiderPtr), r = onPlane(o.x, o.y - o.r, this.spiderTop).distanceTo(at)
        const topY = onPlane(innerWidth / 2, 0, this.spiderTop).y
        hs.place(dt, at, r, -o.lean, this.heldOrnament === i && i >= 0, topY, g.position)
      }
    }
    this.nutcracker.globe.copy(g.position)
    this.gifts.globe.copy(g.position)
    this.gifts.pointer = this.baubles.pointer
    { // a film's title, owed the moment its film comes: when its scene is put in the globe (Méliès': when the rocket strikes
      // the moon) — then struck in half a second after the white of the change has cleared, however it came
      const s = this.cfg.scene
      if (this.rehearsing) this.filmSceneWas = s // (a rehearsal: no film found, no snow stirred)
      else if (s !== this.filmSceneWas) {
        this.filmSceneWas = s; this.filmOwed = s === 'rocket' ? null : s
        if (this.filmOwed && this.filmTitle.willReveal(s)) { this.coverNow(true); this.hintRibbon.clear(); this.revealHold = true } // (a film found for the first time: black, and its scene held until the ink)
        if (FILM_TITLES[s]) this.snow.scatter() // (a film found: the globe's snow fills it, as after a shake, however it came)
      }
      const hitNow = s === 'rocket' && this.sky.struckFor >= 0
      if (hitNow && !this.rocketHitWas) this.sound.rocketHit() // (the capsule buries its nose in the moon)
      this.rocketHitWas = hitNow
      const struck = s === 'rocket' && this.sky.struckFor >= 0.3
      if (struck && !this.rocketStruckWas) { this.snow.scatter(); this.filmOwed = 'rocket'; if (this.filmTitle.willReveal('rocket')) { this.coverNow(); this.hintRibbon.clear(); this.revealHold = true } this.cueKind = 'melies'; this.cueT = 0 }
      this.rocketStruckWas = struck
      if (this.revealDefer && this.filmTitle.blackFull) { const d = this.revealDefer; this.revealDefer = null; this.revealSwapping = true; this.swapNow(d); this.revealSwapping = false; this.revealHold = true }
      const revealing = !!this.filmOwed && this.filmTitle.willReveal(this.filmOwed)
      this.foundWait = this.filmOwed && (this.post.blind.value < 0.02 || revealing) ? this.foundWait + dt : 0
      if (this.filmOwed && this.foundWait > (this.filmTitle.willReveal(this.filmOwed) ? this.filmTitle.titleWait : 0.5)) { this.filmTitle.discover(this.filmOwed); this.filmOwed = null }
      this.filmTitle.update(dt)
    }
    this.gifts.cameraZ = this.camera.position.z
    // (the snow outside is laid out from where the camera rests, never where it is this moment: the flakes' drift is
    // scaled by that distance, so following the camera's small moves while the globe is dragged made them stall and jump)
    this.world.camZ.value = this.camHome.z; this.world.camY.value = this.camHome.y
    this.gifts.balls = this.gifts.group.visible ? this.baubles.onFloor : []
    // the emeralds: the gifts' kind of thing on the floor, in the Tin Man's scene
    this.emeralds.group.visible = this.cfg.scene === 'emerald' && !this.logoMode
    this.emeralds.globe.copy(g.position)
    this.emeralds.pointer = this.baubles.pointer
    this.emeralds.cameraZ = this.camera.position.z
    this.emeralds.balls = this.emeralds.group.visible ? this.baubles.onFloor : []
    { const m = !!this._menu?.isOpen; this.world.ceaseSnow(m); this.sound.menuDuckOn(m) } // (the menu up: the snow finishes falling, the music steps back)
    this.world.update(dt)
    // the music: Oz's while the Tin Man is in the globe (it comes up under the white of the tornado's flash);
    // the piano for Méliès' moon, from the launch site to the film's title card
    this.filmMusic(dt)
    // and the floor the globe stands on is the moon's in Méliès' scene
    {
      // the film dirt: in Méliès' scene the picture becomes a running print — its dirt moving frame to frame
      const wantDirt = this.cfg.scene === 'rocket' && !this.logoMode && this.sky.struckFor >= 0.3 ? 1 : 0 // (only once the rocket has hit the moon)
      this.dirtK += (wantDirt - this.dirtK) * Math.min(1, dt * 1.5)
      const k = this.dirtK, b = this.dirtBase, m = this.dirtMelies, P = this.post
      P.dirt.value = b.dirt + (m.dirt - b.dirt) * k
      P.smudge.value = b.smudge + (m.smudge - b.smudge) * k
      P.dirtSize.value = b.size + (m.size - b.size) * k
      P.dirtMove.value = k
      P.dirtFrame.value = Math.floor(this.elapsed * 18)
      // (only once the capsule has struck: it changes under the white of the flash, all at once)
      this.moonFloor.value = this.cfg.scene === 'rocket' && !this.logoMode && this.sky.struckFor >= 0.3 ? 1 : 0
      const road = this.cfg.scene === 'emerald' && !this.logoMode
      this.brickFloor.value = road ? 1 : 0 // (the Tin Man's road: the floor its mortar, the bricks on it)
      if (road && !this.bricks.mesh.visible) this.bricks.rebuild(this.globe.group.position) // (laid round where the globe stands)
      this.bricks.mesh.visible = road
    }
    this.sound.update(dt, { wind: this.world.windNow, gust: this.world.gustNow, moving: ph.vel.length(), turning: ph.rotVel.length(), squall: this.world.squallSound, twister: this.twistNow, hush: this.twistHush })
    this.seance(dt)
    this.eyes(dt)
    LIGHT.groundY.value = g.position.y + GLOBE.groundY
    LIGHT.center.value.copy(g.position)

    // the moon comes down when its ornament is pulled (or from the debug panel)
    if (this.moonAlways) this.sky.moonWanted = true
    this.post.moonOut.value = this.sky.moonOut.value ** 2
    // the moon's light comes up over the picture as it drops in (over a second or so)
    this.post.moonGlow.value += (this.sky.moonOut.value - this.post.moonGlow.value) * Math.min(1, dt * 1.6)
    {
      // (its light centred on it, wherever it is in its fall)
      const m = this.sky.moonAt.value
      this.post.moonPos.value.set(0.5 + m.x / (innerWidth / innerHeight), 1 - (m.y + this.sky.moonFall.value))
    }
    if (!this.titleMode && (this.aim > 0 || this.sky.shotPending)) this.prepareTitle()
    // (when the capsule has struck the moon, the film's title card is drawn in inside the globe)
    {
      // (leaving Méliès' scene — a shake, a tornado, any secret — leaves his moon behind: the shot undone, the moon whole)
      if (this.cfg.scene !== 'rocket' && (this.sky.struckFor >= 0 || this.sky.shotPending)) this.sky.resetShot()
      const t = this.sky.struckFor
      this.post.card.value = t < 0 ? 0 : Math.min(1, Math.max(0, t - 0.5) / Math.max(0.05, this.frameTime)) // drawn in, and then it stays
      this.moonSpears.update(dt, this.cfg.scene === 'rocket' ? t : -1)
      this.moonCrags.update(dt, this.cfg.scene === 'rocket' ? t : -1)
      // The blow shakes the whole picture: it is knocked askew, punched a little closer, and
      // rattles back to rest in under a second. Done by moving the finished picture itself (one
      // transform on the canvas, which the compositor applies on the graphics card), so every
      // layer of the scene — backdrop included — goes together and nothing is re-drawn for it.
      const cv = this.renderer.domElement
      if (t >= 0 && t < 1.2 && this.impactShake > 0) {
        const a = Math.exp(-t * 4.2) * this.impactShake
        const roll = Math.sin(t * 41) * 1.5 * a, dx = Math.sin(t * 53 + 1) * 9 * a, dy = Math.cos(t * 47) * 12 * a
        cv.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${roll.toFixed(3)}deg) scale(${(1 + 0.05 * a).toFixed(4)})`
        this.shaken = true
      } else if (this.shaken) {
        cv.style.transform = ''
        this.shaken = false
      }
      // the strike: a white flash, as at the other films' moments — up at once, the title card put in under it, then away
      if (t >= 0 && t < 1.4) {
        this.post.blind.value = Math.min(1, t / 0.08) * (1 - ease((t - 0.45) / 0.8))
        this.flashed = true
      } else if (this.flashed) {
        this.post.blind.value = 0
        this.flashed = false
      }
      // …for in the globe the launch site gives way to the film's title card
      if (t > 0.35 && !this.titleMode && this.cfg.scene === 'rocket') {
        this.titleMode = true
        this.rebuild = true
        this.applyAll(this.cfg)
      }
    }
    this.sky.update(dt)
    this.sky.auroraStep(dt, this.cfg.scene === 'polar' && !this.logoMode)
    const fx = this.sky.fx
    this.post.saturation.value = fx.sat
    this.post.grain.value = fx.grain
    this.post.vignette.value = fx.vig
    {
      const c = this.globeCircle()
      if (c) this.post.focusAt.value.set((c.x + this.eveningAt.x * c.r) / innerWidth, (c.y + this.eveningAt.y * c.r) / innerHeight, c.r / innerHeight) // (the picture is read from its top; the pool wanders with the evening)
    }
    this.scene.environmentIntensity = fx.env
    this.globe.envScale.value = fx.env
    this.globe.haze.value = fx.haze
    this.globe.setInkDim(fx.ink)
    this.globe.setMatte(fx.ink < 0.5)
    this.globe.drawn.value = 1 - fx.ink > 0.5 ? 1 : 0
    this.post.contrast.value = fx.contrast
    this.window(dt)
    if (this.anaglyph) {
      // two eyes either side of the main camera, meeting at the globe: its front half comes out of
      // the screen, the ground runs away behind it and the backdrop sits far back
      const dist = this.camera.position.distanceTo(this.camLook)
      const meet = Math.max(1, dist + this.meet3d)
      this.post.setEyes(this.camera, 0.08 * this.depth3d, meet)
      const fovT = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
      this.sky.eyeMid.value.copy(this.camera.position)
      this.sky.eyeRight.value.set(1, 0, 0).applyQuaternion(this.camera.quaternion)
      this.sky.eyeShift.value = this.far3d / (2 * meet * fovT * this.camera.aspect)
    }
    // ink in water: only once, when the site opens
    if (!this.live && this.inkIn > 0.05) this.goLive() // (the scene's ink opening: the globe and its world are live)
    if (this.inkIn > 0 && this.inkIn < 1) {
      this.inkIn = Math.min(1, this.inkIn + dt / 3.2)
      if (this.inkIn >= 1) this.post.setInk(false)
    }
    this.post.reveal.value = this.inkIn
    if (this.noFlashFor > 0) this.noFlashFor -= dt
    if ((this.filmTitle.revealingNow || this.noFlashFor > 0) && !this.flashFree) this.post.blind.value = 0 // (a new change begun since — its own flash is shown) // (a film's own arrival flash, still running under its title: the ink opens onto the scene, not onto white)
    if (!LITE && this.globe) { // (ribbons with the globe's moves, round the glass as it is about to be drawn)
      const gc = this.globeCircle(), ph = this.physics
      const moving = this.phase === 'idle' && !this.changing && !this.logoMode && !this.quietPage // (the moves' own soft sounds: not in a change, nor in the lesson)
      this.sound.globeMove(dt, moving ? ph.vel.y : 0, moving ? ph.spinRate / (Math.PI * 2) : 0)
      const whip = this.post.titleK.value > 0 && this.post.reveal.value <= 0 && openingWhip(this.post.titleT.value) // (the title's name landing: the shake's ribbons whip round the globe)
      this.chroma.update(dt, Math.hypot(ph.vel.x, ph.vel.z), ph.vel.y, gc ? { x: gc.x / innerWidth, y: gc.y / innerHeight, r: gc.r / innerHeight } : null, this.phase === 'idle' && !this.changing && !this.quietPage) // (red and blue split a little as it is shaken or lifted; along the menu's ring as it opens)
      if (gc) this.motionRibbons.update(dt, { glass: gc, spin: this.cfg.scene === 'musicbox' && !this.logoMode ? 0 : ph.spinRate, // (the music box: turning it plays the carol — no spin ribbons whirling round the base meanwhile)
        vx: whip ? OPENING.whipSpeed : ph.vel.x, vy: ph.vel.y, vz: ph.vel.z,
        pull: this.heldOrnament >= 0 && this.heldPull > 0.02 ? (() => { const o = this.sky.ornamentOnScreen(this.heldOrnament); return { x: o.x, y: o.y, r: o.r, k: this.heldPull } })() : null,
        change: !this.logoMode && !this.tutorial.active && (this.phase === 'rising' || this.phase === 'settling') ? { k: this.storm, out: this.phase === 'settling' } : null,
        allowed: whip || this.phase === 'idle' && !this.changing && !this.logoMode && !this.quietPage && // (none while the lesson runs, a page is over it, or it is still loading)
           !this._menu?.isOpen && !this.filmTitle.showing && this.twistT < 0 })
    }
    // the Nightmare scene is shot like stop-motion: the picture only changes NIGHTMARE.fps times a second (0 = every
    // frame). Everything still runs every frame — only the drawing waits — so it costs less, not more.
    // (…and, only if NIGHTMARE.smoothSwarm, not while the spider swarm runs: then the whole picture is drawn every frame)
    // (and Méliès likewise, at the old film's 16 a second, its light flickering from frame to frame)
    // (Méliès' own picture: once the rocket has struck the moon — its title card in the globe — not the rocket on its ramp)
    const stepFps = this.phase !== 'idle' || this.logoMode ? 0
      : this.meliesStruck ? MELIES_FILM.fps
      : !this.titleMode && this.cfg.scene === 'nightmare' && !(NIGHTMARE.smoothSwarm && this.hangSpider.swarming) ? NIGHTMARE.fps : 0
    if (stepFps > 0) {
      this.stepAcc += dt
      if (this.stepAcc < 1 / stepFps) return
      this.stepAcc %= 1 / stepFps
      this.post.gain.value = this.meliesStruck && MELIES_FILM.flicker > 0 ? 1 + (Math.random() - 0.5) * MELIES_FILM.flicker : 1 // (the projector's light, never quite the same twice)
    } else { this.stepAcc = 0; this.post.gain.value = 1 }
    this.post.render()
    this.feedHoloCard() // (the gold card's picture, live: read straight after the frame is drawn)
    // ?gputime only: read back the GPU time of the passes just rendered (ms, a frame or two late)
    // (a read-back covers every frame since the last one: one at a time, divided by the frames it covers)
    if (GPU_TIME) {
      this.gpuFrames++
      if (!this.gpuReading) {
        const n = this.gpuFrames; this.gpuFrames = 0; this.gpuReading = true
        this.renderer.resolveTimestampsAsync('render').then((ms) => { if (ms) this.gpuMs = ms / n; this.gpuReading = false })
      }
    }
  }

  /** GPU ms per frame, only with ?gputime (for tests/performance). */
  gpuMs = 0
  private stepAcc = 0
  /** a scene change held back this long, to land on the music's beat (s) */
  private cutWait = 0
  private gpuFrames = 0
  private gpuReading = false

  /** World units per CSS pixel at the globe's depth. */
  private unitsPerPixel() {
    const d = this.camera.position.length()
    return (2 * d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / innerHeight
  }

  /** smoothed frames per second, and the current resolution scale (1 = full) — shown in ?debug */
  fps = 60
  scale = 1
  /** lower the resolution automatically when the frame rate drops, raise it again when there is room */
  adaptive = QUALITY.adaptive
  private slowFor = 0
  /** smoothed time per frame (s): the frame rate is read from this — averaging 1 ÷ each frame's time instead overstates it badly whenever frames come unevenly */
  private frameAvg = 1 / 60
  private fastFor = 0

  /**
   * Adaptive resolution. Every effect is paid per pixel, so the surest way to keep things smooth on
   * any device is to draw fewer pixels when frames take too long. Steps are small and need to be
   * sustained (so one hitch does nothing), and it climbs back slowly to avoid flip-flopping.
   */
  /** how far below full quality a struggling device has been taken, past the lowest resolution (0 none … 2) */
  degrade = 0
  private setDegrade(d: number) {
    this.degrade = d
    this.sky.backdropEvery = Math.max(QUALITY.backdropEvery, [1, 2, 3][d])
    this.snow.object.count = Math.round(this.snow.count * (d >= 2 ? 0.6 : 1))
  }
  /** after the resolution has been lowered, it is not raised again for this long (s): every change of resolution
   *  resizes the picture's buffers, which costs a hitch of its own on slower machines — up and down again, over and
   *  over, was felt as freezes */
  adaptUpAfter = 30
  /** how long the picture must stay slow before the resolution is lowered, and fast before it is raised (s); and how
   *  many changes in all a visit may make before it is left where it is (each one rebuilds the picture's buffers: a
   *  hitch — near the edge, up and down over and over was felt as freezes) */
  adaptSlowFor = 3
  adaptFastFor = 5
  adaptMaxChanges = 4
  private adaptChanges = 0
  private adaptDownAt = -1e9
  private adapt(frameTime: number) {
    if (frameTime <= 0 || frameTime > 0.5) return // tab was in the background
    // (one long frame — a scene being changed, a title — counts as no more than a slow one: hitches alone never lower the
    // resolution, only a picture that stays heavy does)
    this.frameAvg += (Math.min(frameTime, 1 / 30) - this.frameAvg) * 0.05
    this.fps = 1 / this.frameAvg
    if (!this.adaptive) return
    // (nothing is judged while a scene changes or a film's title is up: those moments are meant to be heavy)
    if (this.phase !== 'idle' || this.changing || this.filmTitle.showing) { this.slowFor = this.fastFor = 0; return }
    this.slowFor = this.fps < 48 ? this.slowFor + frameTime : 0
    this.fastFor = this.fps > 57 && this.elapsed - this.adaptDownAt > this.adaptUpAfter ? this.fastFor + frameTime : 0
    let next = this.scale
    // (past the lowest resolution, the next steps down: the backdrop repainted every other frame, then every third
    // with fewer flakes drawn; on the way back up those come back first, then the resolution)
    if (this.adaptChanges >= this.adaptMaxChanges) return // (settled: left where it is for the rest of the visit)
    if (this.slowFor > this.adaptSlowFor && this.scale <= QUALITY.minScale && this.degrade < 2) { this.setDegrade(this.degrade + 1); this.slowFor = 0; return }
    if (this.fastFor > this.adaptFastFor && this.degrade > 0) { this.setDegrade(this.degrade - 1); this.fastFor = 0; return }
    if (this.slowFor > this.adaptSlowFor && this.scale > QUALITY.minScale) next = Math.max(QUALITY.minScale, this.scale - 0.1)
    else if (this.fastFor > this.adaptFastFor && this.scale < 1) next = Math.min(1, this.scale + 0.1)
    if (next !== this.scale) {
      if (next < this.scale) this.adaptDownAt = this.elapsed
      this.scale = next
      this.slowFor = this.fastFor = 0
      this.adaptChanges++
      this.renderer.setPixelRatio(this.basePixelRatio() * this.scale)
      this.renderer.setSize(innerWidth, innerHeight)
    }
  }

  private camHome = new THREE.Vector3()
  private camLook = new THREE.Vector3()
  /** ink reveal on load: 0 → 1 */
  private inkIn = 0
  /** the experience under way: until the scene's ink opens (the preloader, the choice of sound, the opening title) the
   *  globe can't be taken hold of, no key turns it, and the world makes no sound */
  private live = false
  private goLive() { this.live = true; this.globe?.scratches.clear(); this.glassBreak?.reset(); this.shake.locked = false; this.sound.setHeld(false) }

  /**
   * The screen as a window: the camera swings around the globe by a few degrees, following the
   * phone's tilt, so the trees inside shift against each other and the glass
   * highlights slide, the way a real object does when you move your head.
   */
  private window(dt: number) {
    // (the camera never moves on its own — no drift, no tilt, no arrival moves, no push: only the opening shot's ease in)
    // the opening shot: soft, sharpening over a few seconds
    const O = this.opening
    // the rack focus as a film's scene comes in (render/post.ts RACK)
    if (this.rackT >= 0) {
      const t = (this.rackT += dt), e = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
      const pulled = RACK.hold + RACK.pull, end = pulled + RACK.stay + RACK.back
      this.post.rackMix.value = e((t - RACK.hold) / RACK.pull)
      this.post.rack.value = 1 - e((t - pulled - RACK.stay) / RACK.back)
      if (t > end || !RACK.on) { this.rackT = -1; this.post.rack.value = 0 }
    }
    let open = 1
    if (this.openT < 0 && this.post.titleK.value > 0) open = 0 // (the opening title up: the camera already where the opening shot starts, so the ink opens on it with no jump)
    if (this.openT >= 0) {
      this.openT += dt
      const k = Math.min(1, this.openT / O.time)
      open = k * k * (3 - 2 * k)
      this.post.soft.value = (1 - Math.min(1, this.openT / (O.time * 0.8))) * this.openSoft // (from as soft as it was: no jump in focus as the ink comes)
      if (this.openT >= O.time && document.body.classList.contains('intro-hold')) {
        document.body.classList.remove('intro-hold'); document.body.classList.add('intro-show')
      }
      if (this.openT >= O.time + 1.5) { this.openT = -1; this.post.soft.value = 0 }
    }
    const zoom = THREE.MathUtils.lerp(O.close, 1, open)
    const v = this.camHome.clone().sub(this.camLook).multiplyScalar(zoom)
    this.camera.position.copy(this.camLook).add(v)
    // …except with the pirates about: the camera rides the swell like a ship's deck — rising and falling, drifting a
    // little side to side and rolling — eased in as they come, gone the moment the scene changes
    const k = this.pirateK, W = this.pirateSway
    if (k > 0.001) {
      const t = this.elapsed * W.speed
      this.camera.position.y += Math.sin(t * 0.9) * W.rise * k
      this.camera.position.x += Math.sin(t * 0.55 + 1.1) * W.rise * 0.6 * k
    }
    this.camera.lookAt(this.camLook)
    // the opening title's first shots: the globe close and far, from below, above, at a tilt — hard cuts, each drifting in a little
    { const sh = this.post.titleK.value > 0 && this.post.reveal.value <= 0 ? openingFrame(this.post.titleT.value) : null
      if (sh) {
        const r = GLOBE.radius * this.globe.group.scale.x, look = this.tmpV.copy(this.globe.group.position); look.y += sh.look * r
        const v = this.camHome.clone().sub(this.camLook)
        v.applyAxisAngle(this.tmpV2.set(0, 1, 0), sh.yaw)
        const right = this.tmpV3.set(0, 1, 0).cross(v).normalize(); v.applyAxisAngle(right, -sh.pitch)
        v.multiplyScalar(sh.dist * (1 - sh.drift * sh.k))
        this.camera.position.copy(look).add(v); this.camera.lookAt(look); if (sh.roll) this.camera.rotateZ(sh.roll)
      } else if (this.post.titleK.value > 0 && this.post.reveal.value <= 0) {
        // under the name: the picture comes in a touch close and settles back (the camera nearer along its own line)
        const z = openingZoom(this.post.titleT.value)
        if (z > 1) this.camera.position.sub(this.camLook).divideScalar(z).add(this.camLook)
      } }
    if (k > 0.001) this.camera.rotateZ(Math.sin(this.elapsed * W.speed * 0.72 + 0.4) * W.roll * k)
    // midnight's bell: the stroke knocks the picture over to one side — the camera lurches and rolls back, swinging
    // a little past level a couple of times as it settles (the backdrop tilting with it)
    let tollRoll = 0
    if (this.tollT >= 0) {
      const t = (this.tollT += dt), T = this.tollTilt
      tollRoll = T.angle * Math.sin(t * T.swing) * Math.exp(-t * T.settle) * this.tollSide
      this.camera.rotateZ(tollRoll)
      if (t > 6) this.tollT = -1
    }
    // (the backdrop is drawn to the screen: it does not ride with the camera — it sways on its own, the other way
    // and less, so the far sea and sky lag against the deck)
    if (this.sky) {
      if (k > 0.001) { const t = this.elapsed * W.speed, b = this.backdropSway * k; this.sky.sway.value.set(-Math.sin(t * 0.55 + 1.1) * W.rise * 0.6 * 0.4 * b, -Math.sin(t * 0.9) * W.rise * 0.4 * b, -Math.sin(this.elapsed * W.speed * 0.72 + 0.4) * W.roll * b) }
      else if (tollRoll !== 0) this.sky.sway.value.set(0, 0, tollRoll) // (the bell's tilt: the backdrop with the room)
      else if (this.sky.sway.value.lengthSq() > 0) this.sky.sway.value.set(0, 0, 0)
    }
    // the tornado: the camera pushes in on the globe and shakes, the picture smearing with it (render/twist-cam.ts)
    { const c = this.twistT >= 0 ? this.globeCircle() : null; this.twistCam.apply(this.camera, this.twistT, c ? { x: c.x / innerWidth, y: c.y / innerHeight } : null) }
    this.filmCam.apply(this.camera, FOUND_FILMS.includes(this.cfg.scene) && !this.logoMode && (this.cfg.scene === 'rocket' ? this.meliesStruck : !this.titleMode) ? this.cfg.scene : '', dt) // (Méliès: its iris only in the Voyage itself, once the moon is struck) // (and a film's own camera, on top)
    this.post.iris.value = Math.min(1, this.filmCam.vig) // (Méliès: the frame closing round it, as an old iris)
    if (this.sky && this.filmCam.roll) this.sky.sway.value.z += this.filmCam.roll // (the backdrop tilted with the camera, as the bell's)
    this.filmExit.update(dt, FOUND_FILMS.includes(this.cfg.scene) && !this.titleMode && !this.logoMode ? this.cfg.scene : '',
      this.phase === 'idle' && !this.filmTitle.showing && !this._menu?.isOpen && !this.tutorial.active && !this.changing)
    // a film's scene comes in: the picture starts a little close and eases back; and set down by the tornado, it shakes
    {
      let z = 1
      if (this.filmInT >= 0) {
        const t = (this.filmInT += dt), k = Math.min(1, t / Math.max(0.1, this.filmInOver)), e = 1 - (1 - k) ** 3
        z = 1 + this.filmInZoom * (1 - e)
        if (k >= 1) this.filmInT = -1
      }
      if (LENS_BREATH.on) z *= 1 + LENS_BREATH.amount * (this.post.rack.value * this.post.rackMix.value + this.post.soft.value * 0.6) // (lens breathing: racked close the picture grows a little; coming into focus it settles)
      if (z !== 1) { this.camera.zoom *= z; this.camera.updateProjectionMatrix() }
      // the picture shaken on screen — globe, room and backdrop together (the backdrop is drawn to the screen, so a turn
      // of the camera never moved it): while the snakes are out it trembles; set down by the tornado, it jolts
      let px = 0, py = 0
      if (this.snakeK > 0.001 && this.snakeShake > 0) {
        const T = this.elapsed * 23, d = this.snakeShake * this.snakeK * (0.7 + 0.3 * Math.sin(this.elapsed * 3.1))
        px += (Math.sin(T) + Math.sin(T * 1.9 + 1) * 0.6) * d; py += (Math.sin(T * 1.4 + 2) + Math.sin(T * 2.6) * 0.5) * d
      }
      if (this.landShakeT >= 0) {
        const t = (this.landShakeT += dt), d = Math.exp(-t * 5.5) * this.landShake * this.landShakeK, T = t * 38
        px += (Math.sin(T) + Math.sin(T * 1.7 + 1) * 0.5) * d; py += (Math.sin(T * 1.3 + 2) + Math.sin(T * 2.3) * 0.5) * d
        if (t > this.landShakeFor) this.landShakeT = -1
      }
      if (this.seasickOn && this.pirateK <= 0.001) { this.seasickOn = false; if (this.openT < 0) this.post.soft.value = 0 }
      // the pirates about: seasick — now and then the whole picture drifts out of focus, a few seconds, and back (two
      // slow waves, out of step)
      const roll = 0, grow = (Math.abs(px) + Math.abs(py)) * 2.2 / Math.min(innerWidth, innerHeight) // (the shakes: just enough that no edge shows)
      if (this.pirateK > 0.001 && this.openT < 0) { const a = Math.sin(this.elapsed * 0.83 + 0.5), b = Math.sin(this.elapsed * 0.37 + 2.1); this.post.soft.value = this.seasick * this.pirateK * Math.max(0, a * b) ** 2; this.seasickOn = true }
      if (Math.abs(px) + Math.abs(py) + Math.abs(roll) * 100 > 0.05) { this.canvas.style.transform = `translate(${px.toFixed(2)}px, ${py.toFixed(2)}px) rotate(${roll.toFixed(4)}rad) scale(${(1 + grow).toFixed(4)})`; this.screenShook = true }
      else if (this.screenShook) { this.screenShook = false; if (this.twistT < 0 && this.glassBreak.jolt <= 0.05) this.canvas.style.transform = '' }
    }
  }

  /** is this point of the window (in pixels) on the globe — its glass or its base? */
  /** the glass on screen: its middle and radius, in CSS pixels */
  globeCircle() {
    if (!this.globe) return null // (still loading: the pointer can move before the globe is built)
    const g = this.globe.group.position
    const c = this.tmpV.copy(g).project(this.camera)
    const fovT = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const dist = this.camera.position.distanceTo(g)
    const rim = (1 / Math.sqrt(Math.max(1.01, dist * dist - 1)) / fovT) * 0.5
    return { x: (c.x * 0.5 + 0.5) * innerWidth, y: (0.5 - c.y * 0.5) * innerHeight, r: rim * innerHeight }
  }
  /** where a point on the page is from the middle of the glass, in glass radii (x right, y up) */
  private glassAt(clientX: number, clientY: number, out: THREE.Vector2) {
    const g = this.globe.group.position, c = this.tmpV.copy(g).project(this.camera)
    const fovT = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), dist = this.camera.position.distanceTo(g)
    const rim = (1 / Math.sqrt(Math.max(1.01, dist * dist - 1)) / fovT) * 0.5
    return out.set(((clientX / innerWidth - (c.x * 0.5 + 0.5)) * (innerWidth / innerHeight)) / rim, -(clientY / innerHeight - (0.5 - c.y * 0.5)) / rim)
  }
  private owlLook = new THREE.Vector2()
  overGlobe(clientX: number, clientY: number) {
    if (!this.globe) return false // (still loading)
    const g = this.globe.group.position
    const c = this.tmpV.copy(g).project(this.camera)
    const fovT = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const dist = this.camera.position.distanceTo(g)
    const rim = (1 / Math.sqrt(Math.max(1.01, dist * dist - 1)) / fovT) * 0.5 // radius of the glass, in screen heights
    // offsets from the middle of the glass, in units of its radius (x right, y down)
    const x = ((clientX / innerWidth - (c.x * 0.5 + 0.5)) * (innerWidth / innerHeight)) / rim
    const y = (clientY / innerHeight - (0.5 - c.y * 0.5)) / rim
    const onGlass = Math.hypot(x, y) < 1.03
    const onBase = Math.abs(x) < 0.92 && y > 0.55 && y < 1.22
    this.lastOnBase = Math.abs(x) < 0.95 && y > 0.6 && y < 1.08 // (the whole base, from under the glass to its foot — measured on screen: dragged sideways, it turns the globe)
    return onGlass || onBase
  }
  private lastOnBase = false
  /** the globe as it is this frame, cut out where it sits on screen (`frame` × its width, `aspect` tall; `lower`: the cut sits that many radii below its middle, leaving room under it) — for the share card */
  /** the gold card's picture kept live while it is up: the globe as drawn this frame (no extra drawing), every third frame */
  private liveShot: HTMLCanvasElement | null = null
  private liveTick = 0
  private feedHoloCard() {
    if (!this.holoCard.isOpen || this.liveTick++ % 3) return // (20 a second: enough for the drift, a third of the reading)
    const s = this.globeShot(1.3, 470 / 508, this.album.isOpen ? -ALBUM.rise : 0, this.liveShot, false)
    if (!s) return
    this.liveShot = s.img
    this.holoCard.feed(s.img)
  }
  /** (`into`: a canvas to draw into, kept; `draw`: draw the picture first — off: as last drawn, straight after a frame) */
  globeShot(frame = 1.3, aspect = 1.25, lower = 0.5, into: HTMLCanvasElement | null = null, draw = true) {
    if (!this.globe) return null
    // (the collection's pieces stand where its own group is — lifted, not always over the globe: centred on them)
    const g = this.album.isOpen ? this.album.group.getWorldPosition(this.tmpV2) : this.globe.group.position, c = this.tmpV.copy(g).project(this.camera)
    if (this.album.isOpen) lower = 0
    const fovT = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), dist = this.camera.position.distanceTo(g)
    const W = innerWidth, H = innerHeight, rim = (1 / Math.sqrt(Math.max(1.01, dist * dist - 1)) / fovT) * 0.5 * H
    const w = rim * 2 * frame, h = w * aspect, x = (c.x * 0.5 + 0.5) * W - w / 2, y = (0.5 - c.y * 0.5) * H + rim * lower - h / 2
    if (draw) this.post.render() // (read straight after drawing, in the same task)
    const k = this.canvas.width / W, out = into ?? document.createElement('canvas')
    const ow = Math.round(w * k), oh = Math.round(h * k); if (out.width !== ow || out.height !== oh) { out.width = ow; out.height = oh }
    const ctx = out.getContext('2d')!; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, out.width, out.height)
    // (the part of the cut that is on the canvas — Safari draws nothing for a source rectangle past its edge)
    const sx = Math.max(0, x), sy = Math.max(0, y), sw = Math.min(W, x + w) - sx, sh = Math.min(H, y + h) - sy
    if (sw > 0 && sh > 0) ctx.drawImage(this.canvas, sx * k, sy * k, sw * k, sh * k, (sx - x) * k, (sy - y) * k, sw * k, sh * k)
    if (this.album.isOpen) {
      this.album.stampGems(ctx, x, y, k) // (the collection's secrets round the globe are on the page, not the canvas: drawn in)
    }
    return { img: out, x, y, w, h }
  }
  /** over the globe's base (below the glass)? */
  /** a ball, a gift or an emerald under the pointer: things lying about take the hand before the globe or its base */
  thingAt(x: number, y: number) {
    return !!this.baubles?.over(x, y, this.camera) || !!this.gifts?.over(x, y, this.camera) || !!this.emeralds?.over(x, y, this.camera)
  }
  overBase(clientX: number, clientY: number) { this.overGlobe(clientX, clientY); return this.lastOnBase }
  /** how far the globe turns for a pixel the base is dragged sideways (× the scroll's own) */
  baseSpin = 2.6
  /** the race to 88: the globe turned by dragging its base counts this many times as fast as by the wheel */
  dragTo88 = 3
  private dragBoost = 1
  private baseDragAt = -1e9
  /** scrolling sideways turns the globe the other way round */
  invertWheel = true

  /** pixel ratio for the current window: the device's, capped by the tier and by a total pixel budget */
  basePixelRatio() {
    // the screen's own pixel ratio, up to the tier's cap (1 everywhere: desktop and phones)
    const pr = Math.min(devicePixelRatio, QUALITY.maxPixelRatio)
    // a very large window (4K, ultrawide) is drawn at most maxMegapixels and stretched: the GPU's cost grows with pixels
    const mp = (innerWidth * innerHeight * pr * pr) / 1e6
    return mp > QUALITY.maxMegapixels ? pr * Math.sqrt(QUALITY.maxMegapixels / mp) : pr
  }

  /** how much room to keep each side of the globe in view (in globe radii, at the globe), so the films' side props are never cut off in a narrower window */
  sideRoom = 1.75
  private resize = () => {
    const w = innerWidth
    const h = innerHeight
    this.renderer.setPixelRatio(this.basePixelRatio() * this.scale)
    this.renderer.setSize(w, h)
    const aspect = w / h
    this.camera.aspect = aspect
    if (this.world) this.world.aspect.value = aspect
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const portrait = aspect < 0.9
    // frame the whole object: glass and base — and, on a screen that is not a phone's, room enough each side for the
    // things the films set beside the globe (the sword, the fan, the cans, the nutcracker), whatever the window's width
    const dist = Math.max(1.66 / t, (portrait ? 1.14 : 1.3) / (t * aspect), portrait ? 0 : this.sideRoom / (t * aspect)) * (LITE ? LITE_VIEW.zoomOut : 1) // (a phone: a little farther back)
    this.camHome.set(0, -0.36, dist)
    this.camLook.set(0, (portrait ? 0.2 : -0.07) - (LITE && portrait ? LITE_VIEW.up : 0), 0) // (a phone: raised toward the top, the words below)
    this.camera.position.copy(this.camHome)
    this.camera.lookAt(this.camLook)
    this.camera.updateProjectionMatrix()
    if (this.sky) this.sky.aspect.value = aspect
  }
}
