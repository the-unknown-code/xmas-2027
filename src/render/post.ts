/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { ktx } from '../assets/ktx'
import {
  dot, float, Fn, If, floor, hash, max, mix, pass, pow, screenCoordinate, screenSize, screenUV,
  min, smoothstep, step, texture, time, uint, uniform, vec2, vec3, vec4, sin, cos, fract, rtt, renderOutput,
} from 'three/tsl'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { QUALITY } from '../core/quality'
import { texNoise, texNoiseXYZ } from './noise'
import { drawDirt } from './dirt-draw'
import { TU } from './twist-cam'
import { SH } from './shockwave'
import { SI } from './swirl-in'
import { HandColour } from './hand-colour'
import { LITE } from '../core/lite'
import { BreakDrops } from './break-drops'
import { TEST } from '../core/test-switches'

const LUMA = vec3(0.2126, 0.7152, 0.0722)
/** the wave's travel: how far out real distance counts, and how much the sky adds per screen height */
export const WAVE_REACH = 6
export const WAVE_SKY = 7

const lum = (c: any) => dot(c, LUMA)

export interface PostOptions {
  /** how near a tree of the backdrop is at a screen position (0 = none) — the eyes in the fog live in the trees */
  treeAt: (uv: any) => any
  /** how much of the backdrop's moon is seen at a screen position (0 … 1) */
  moonSeenAt: (uv: any) => any
}

/**
 * scene → grade → vignette → grain → ink reveal (no bloom, no depth of field: both were off and only cost code)
 * The picture is shown as rendered: no paint filter.
 */
/** the NeverEnding Story's dream edge: how strong (0 … 1), where the rippling starts toward the frame (0 the middle … 1
 *  the edge), how many waves, how fast, how far they push the picture, and a pale haze in them */
export const DREAM_EDGE = { amount: 1, from: uniform(0.38), waves: 22, speed: 1.2, size: uniform(0.012), haze: uniform(0.16) }

export class Post {
  /** the pipeline drawing now. Each output the picture can have (plain or inked, flat or 3-D, with the titles laid
   *  over) keeps a pipeline of its own, built once: switching between them (the ink comes on as a film's title starts,
   *  and goes once the scene has cleared) only picks another — no node graph is rebuilt, so there is no hitch */
  private active!: THREE.RenderPipeline
  get pipeline() { return this.active }
  private pipes = new Map<any, THREE.RenderPipeline>()
  readonly saturation = uniform(1.15)
  readonly grain = uniform(0.015)
  /** how often the grain pattern changes per second; 0 = still */
  readonly grainFps = uniform(0)
  /** a fine dither added to the finished picture, in steps of the screen's 256 greys (0 = none): hides the banding in the
   *  soft dark gradients. Added after the picture is turned into the screen's colours, where a step is one grey level */
  readonly dither = uniform(1)
  readonly contrast = uniform(0)
  /** eyes in the fog: where the one pair is (x, y in screen heights from the middle) and how open (0 = not there) */
  readonly eyeAt = uniform(new THREE.Vector3(9, 9, 0))
  /** how near the tree is that the one pair looks out of (sets its size) */
  readonly eyeNear = uniform(1)
  /** eyes on the farthest trees: how far above their tree's own grey they are (0 = lost in it) */
  readonly eyeFar = uniform(0.3)
  /** how much light is left in the picture once the eyes are caught (1 = no darker) */
  readonly duskLeft = uniform(0.4)
  /** …and how much of that the backdrop keeps (1 = as dark as the rest, less = darker) */
  readonly duskBack = uniform(0.7)
  /** 0 … 1: the picture sunk toward black, and the background full of eyes */
  readonly dusk = uniform(0)
  readonly eyesMany = uniform(0)
  /** how much the picture is painted in brush strokes (0 = not at all) */
  readonly brush = uniform(0.45)
  /** where the brush works: 0 = the whole picture … 1 = only the dark shapes */
  readonly brushDarks = uniform(0)
  /** moonlight from the upper left: how strong (0 = none), and how much it wavers */
  readonly moon = uniform(0.4)
  /** the moon's own light over the whole picture once it is in the sky (0 … 1, eased in as it comes), and how much brighter it makes everything */
  readonly moonGlow = uniform(0)
  readonly moonBright = uniform(0.3)
  /** where the moon is on the screen (uv, y down): its light is strongest round it, and follows it as it drops */
  readonly moonPos = uniform(new THREE.Vector2(0.3, 0.15))
  readonly moonFlicker = uniform(0.5)
  /** the film's title card (it stands inside the globe: see titleCardScene): how far it has been drawn in (0 = not there … 1 = complete) */
  readonly card = uniform(0)
  /** the card's brightness (0 = black … 1 = as photographed), how much it weaves and flickers (0 = still), and the line drawn along its opening: how wide (0 = none) and how light */
  readonly cardTone = uniform(0.7)
  readonly cardWeave = uniform(0.12)
  readonly cardStroke = uniform(2.4)
  /** how big the frame's corners are (1 = each reaches half-way up the picture) */
  readonly cardSize = uniform(1)
  readonly cardStrokeTone = uniform(0.9)
  /** the moon itself is out (0 … 1): its light is that much stronger */
  readonly moonOut = uniform(0)
  /** a passing surge in the moonlight over the whole picture (0 = none) */
  readonly moonSurge = uniform(0)
  /** dirt on the picture: specks, flecks and hairs (dark on the light parts, pale on the dark) */
  readonly dirt = uniform(0.6)
  /** uneven, smudged tone, as if the surface had been wiped */
  readonly smudge = uniform(0.35)
  /** how large the dirt is drawn */
  readonly dirtSize = uniform(1)
  /** the dirt as on a running film (0 = still on the plate … 1 = moving): every film frame the marks jump to new places, the light flickers, now and then a scratch runs down */
  readonly dirtMove = uniform(0)
  /** which film frame it is (counted at the film's 18 frames a second) */
  readonly dirtFrame = uniform(0)
  readonly vignette = uniform(0.4)
  /** an old cinema iris closing round the picture (0 none … 1 full): a soft round window, the corners quite black */
  readonly iris = uniform(0)
  /** the whole picture's light, × (1 = as it is): an old projector's flicker */
  readonly gain = uniform(1)
  /** the globe on screen (set every frame): its middle (0…1 of the picture) and radius (fraction of the height) */
  readonly focusAt = uniform(new THREE.Vector3(0.5, 0.5, 0.25))
  /** Méliès' hand-coloured print (E35): the globe washed in watercolour for a while */
  readonly handColour = new HandColour()
  /** 0 … 1: let things painted in a strong colour keep it through the grey grade */
  readonly keepColour = uniform(0)
  /** …and which colour that is (only things near its hue keep theirs) */
  readonly keepTint = uniform(new THREE.Vector3(0.2, 0.8, 0.35))
  /** 1: any colour within the box keeps (not only `keepTint`'s) */
  readonly keepAnyHue = uniform(0)
  /** how strong a colour has to be to keep it */
  readonly keepChroma = uniform(0.32)
  /** …and only within this part of the screen (x0, y0, x1, y1: screen uv, y down) */
  readonly keepBox = uniform(new THREE.Vector4(0, 0, 1, 1))
  /** the light pool round the globe: x = how much brighter at the globe, y = how far it reaches (× the globe's radius),
   *  z = how dark the far edges go (0 = not at all … 1 = black) */
  readonly focusLook = uniform(new THREE.Vector3(0.22, 2.6, 0.55))
  /** a film's light cue on top of that (set every frame): x = brighter by, y = reaches further by (×), z = edges darker by */
  readonly focusCue = uniform(new THREE.Vector3())
  /** the rack focus as a film's scene comes in (core/experience.ts drives it, RACK): how strong (0 … 1), and where the
   *  focus is (0 = far: the globe soft, the room sharp … 1 = the globe: it sharp, the room soft) */
  readonly rack = uniform(0)
  readonly rackMix = uniform(0)
  /** the whole picture out of focus (0 sharp … 1 soft): the opening shot starts soft and sharpens */
  readonly soft = uniform(0)
  /** the backdrop sunk toward black (0 … 1): only the far backdrop, never the globe or what stands before it */
  readonly backdropDark = uniform(0)
  /** the negative: where the wave started (0…1 across and down the screen), how far it has spread, and the state it leaves behind */
  readonly waveAt = uniform(new THREE.Vector2(0.5, 0.5))
  readonly waveR = uniform(0)
  /** red/cyan 3-D in the dark picture: how much the blacks are lifted (0 = not at all) */
  readonly lift3d = uniform(0)
  /** red/cyan 3-D: 1 = the two eyes are exchanged (red and cyan shifts swap sides; depth reverses) */
  readonly swapEyes = uniform(0)
  /** how much the wave's edge spreads like ink (fingers, curls, blots); 0 = a clean ring */
  readonly waveInk = uniform(1)
  /** the middle of the globe as the camera sees it, the size of the view at distance 1, and the globe's radius on screen */
  readonly waveC = uniform(new THREE.Vector3(0, 0, -6))
  readonly waveAt2 = uniform(new THREE.Vector2(0.5, 0.5))
  readonly waveAt3 = uniform(new THREE.Vector2(0.5, 0.5))
  readonly waveC2 = uniform(new THREE.Vector3(0, 0, -6))
  readonly waveC3 = uniform(new THREE.Vector3(0, 0, -6))
  readonly waveTan = uniform(new THREE.Vector2(1, 1))
  readonly flipped = uniform(0)
  /** 1 = the picture is momentarily its own negative (lightning-like strobes) */
  readonly strobe = uniform(0)
  /** 0…1: the picture is burnt out to white */
  readonly blind = uniform(0)
  /** what the flash floods the picture with: 1.25 = white (as ever), 0 = black (into the Nightmare) */
  readonly blindTone = uniform(1.25)
  /** Polar Express: the ambience darker as the train goes by (0 … 1) */
  readonly trainDim = uniform(0)
  /** dreaming (the idle): the whole picture softened into a pale mist, thickest at the edges (0 none … 1 full) */
  readonly dream = uniform(0)
  /** the NeverEnding Story: the edges of the picture rippling like a dream (0 … 1) */
  readonly dreamEdge = uniform(0)
  /** rain on the lens (the pirates' storm): 0 … 1 — drops on the glass in front of the camera, each bending the picture
   *  behind it, some sitting, some running down; how big, how many, how strongly they bend it */
  readonly lensRain = uniform(0)
  /** the glass broken: water falling round the globe in beads in front of the camera (see break-drops.ts) */
  readonly breakDrops = new BreakDrops()
  /** how far the lens has filled with drops yet (0 … 1): they gather, not all at once */
  readonly lensFill = uniform(0)
  readonly lensRainLook = {
    amount: uniform(1), size: uniform(1), speed: uniform(0.25), bend: uniform(0.22),
    fog: uniform(1), fogBlur: uniform(1.5), fogDark: uniform(0.2), fogLight: uniform(0.2),
  }
  /** ink reveal: 0 = the screen is black, 1 = the whole picture has bled in */
  /** the black the ink opens out of (matches the preloader's page, #0a0a0a; in the picture's own, linear, light) */
  readonly inkBlack = uniform(new THREE.Vector3(0, 0, 0)) // (true black: the page's #0a0a0a is laid over it, the same on every screen — ui/tutorial.ts .tu-lift)
  readonly reveal = uniform(0) // (black from the start: nothing of the scene shows before the opening opens it)
  /** the opening title (SNOWREEL / A Christmas Experiment), drawn in ink on the black before the scene opens: how far
   *  its ink has soaked in (0 … 1), its own clock, and its height (screen heights) — see titleShow / titleStep */
  readonly titleK = uniform(0)
  readonly titleT = uniform(0)
  readonly titleH = uniform(0.34)
  /** INK_TITLE's timings and brightness, live (soak, subAfter, subSoak, bright): changed in the panel without rebuilding */
  readonly titleU = uniform(new THREE.Vector4(2.2, 1.8, 3.4, 1))
  private titleTex = titleTexture()
  /** draw the title's letters again (its words or weights changed) */
  redrawTitle() { const t = titleTexture(); this.titleTex.image = t.image; this.titleTex.needsUpdate = true }
  private titleGoing = false
  /** INK_TITLE: how long its ink takes to soak in (s), how far the ink bleeds into the black around the letters, how fast its edge crawls, its height (screen heights), how bright */
  titleShow(on: boolean) { this.titleGoing = on; this.titleK.value = 0; if (on) { this.titleT.value = 0; this.redrawTitle() /* (its words and weight as the panel has them now) */ } else this.titleTex.dispose() } // (its picture let go off the graphics card once done: uploaded again if played again)
  titleStep(dt: number) {
    if (!this.titleGoing) return
    this.titleU.value.set(Math.max(0.05, INK_TITLE.soak), INK_TITLE.subAfter, Math.max(0.05, INK_TITLE.subSoak), INK_TITLE.bright)
    this.titleT.value += dt
    this.titleK.value = Math.min(1, this.titleK.value + dt / Math.max(0.1, INK_TITLE.soak))
    this.titleH.value = Math.min(INK_TITLE.size, ((innerWidth / innerHeight) / 4) * 0.9) * (1 + this.titleT.value * INK_TITLE.drift) // (it creeps toward us, all the while; never wider than a narrow window)
  }
  /** where on the screen the ink starts, and how far the farthest corner is from there (in screen heights) */
  readonly inkAt = uniform(new THREE.Vector2(0.5, 0.5))
  readonly inkAt2 = uniform(new THREE.Vector2(0.5, 0.5))
  readonly inkAt3 = uniform(new THREE.Vector2(0.5, 0.5))
  readonly inkFar = uniform(1.02)
  private renderer: THREE.WebGPURenderer
  private brushA: any
  private brushB: any
  private fieldSize = new THREE.Vector2()
  private bufSize = new THREE.Vector2()

  private bare: any
  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera, opts: PostOptions) {
    this.renderer = renderer
    const scenePass = pass(scene, camera)
    const color: any = scenePass.getTextureNode('output')
    this.bare = color // (?nopost: the scene alone, no effects)

    // The brush's field: everything about the strokes that depends only on where on the screen a
    // point is — the way the stroke goes there, the ragged push of its edges, how far each bristle
    // runs (fray), the bristle streaks and the paint load. Worked out once, pixel for pixel, and
    // again only when the picture changes size; the brush then reads two textures instead of seven
    // noises every frame. (Half floats: the same values to well under a thousandth.)
    const fieldAt = () => {
      const asp = screenSize.x.div(screenSize.y)
      const bq = screenUV.mul(vec2(asp, 1))
      const swing = texNoise(vec3(bq.x.mul(26), bq.y.mul(26), 5.0)).mul(3.14).add(texNoise(vec3(bq.x.mul(90), bq.y.mul(90), 9.0)).mul(0.8))
      const going = vec2(swing.cos(), swing.sin())
      const along = bq.dot(going)
      const across = bq.dot(vec2(going.y.negate(), going.x))
      return { bq, going, along, across }
    }
    this.brushA = rtt(Fn(() => {
      const { bq, going } = fieldAt()
      return vec4(going, texNoise(vec3(bq.x.mul(700), bq.y.mul(700), 2.0)), texNoise(vec3(bq.x.mul(700).add(7), bq.y.mul(700), 3.0)))
    })(), null, null, { autoUpdate: false })
    this.brushB = rtt(Fn(() => {
      const { along, across } = fieldAt()
      // (dry brush: along its stroke each bristle runs a little further or stops a little short, so an
      // edge the stroke crosses is frayed into fingers instead of merely blurred)
      const fray = texNoise(vec3(across.mul(900), along.mul(36), 6.0)).sub(0.5)
      const bristle = texNoise(vec3(across.mul(2400), along.mul(110), 4.0))
      const load = texNoise(vec3(across.mul(70), along.mul(9), 7.0)).sub(0.5)
      return vec4(fray, bristle, load, 1)
    })(), null, null, { autoUpdate: false })

    // Everything after the scene is drawn is built by this, once for the normal picture and once for
    // the red/cyan 3-D one; `sample` says what the scene looks like at a point of the screen.
    const build = (sample: (uv: any) => any, lens: boolean, viewZ: any) => {
      // (the blurs: few reads, their pattern turned by a different amount at every pixel — the speckle that leaves
      //  is lost in the film's grain — so a handful of reads look as smooth as twice as many in a fixed ring)
      const turnBy = fract(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))).mul(52.9829189)).sub(0.5).mul(BLUR.jitter)
      const disc = (k: number, n: number) => { const a = turnBy.mul(Math.PI * 2).add(k * 2.39996); return vec2(cos(a), sin(a)).mul(Math.sqrt((k + 0.5) / n)) } // (a sunflower's spread over a disc)
      const taps = Math.max(3, Math.round(BLUR.taps)), few = Math.max(3, taps - 2)
      // Easter egg: the picture turns into its negative. The change is a circle growing from the
      // middle of the globe (Experience drives it in two beats: the glass first, then the world).
      // Its front has a bright line on it and bends the picture as it passes; outside the globe it
      // turns ragged, like ink.
      const asp = screenSize.x.div(screenSize.y)
      // (worked out only while a wave is out: the noise in its fingers costs every pixel otherwise)
      const waveBehind = Fn(() => {
        const v = float(0).toVar()
        If(this.waveR.greaterThan(0.0001), () => {
          // How far the wave has to travel to reach what this pixel shows. Inside the glass it is the
          // distance from the middle of the globe on screen (0 at the middle, 1 at the rim). Outside it
          // is the real distance in space from the globe to the thing drawn there, read from the depth
          // of the picture, so the front runs out over the ground as a ring lying on the snow — or the
          // distance from the rim on screen, whichever comes first, so the sky opens around the glass at
          // the same time and the whole thing is one stroke.
          const deep = viewZ.negate()
          const ndc = vec2(screenUV.x.mul(2).sub(1), screenUV.y.mul(-2).add(1))
          const seen = (vec3 as any)(ndc.mul(this.waveTan).mul(deep), viewZ)
          // It starts from two or three places at once; each pixel belongs to whichever reaches it first.
          let wq: any, reachOut: any, wSeed: any
          for (const [at, c] of [[this.waveAt, this.waveC], [this.waveAt2, this.waveC2], [this.waveAt3, this.waveC3]] as const) {
            const q = screenUV.sub(at).mul(vec2(asp, 1))
            const reach = seen.sub(c).length().min(WAVE_REACH).min(q.length().mul(WAVE_SKY))
            const seed = at.x.mul(37).add(at.y.mul(17)) // so each pool has its own shape
            if (!reachOut) { wq = q; reachOut = reach; wSeed = seed; continue }
            const nearer = step(reach, reachOut)
            wq = mix(wq, q, nearer)
            wSeed = mix(wSeed, seed, nearer)
            reachOut = reachOut.min(reach)
          }
          const wd = wq.length()
          // The front spreads like the ink the page opens with: it advances in fingers — long ones with
          // finer ones on them, which change with direction and hardly with distance, so they point
          // outward — curled a little by a slow swirl, with small wBlots roughening the edge.
          const wn = (x: any, y: any, z: any) => texNoise(vec3(x, y, z))
          const out = wq.div(wd.max(0.0001))
          const curl = wn(wq.x.mul(2.6), wq.y.mul(2.6), 6.0).mul(0.55)
          const way = out.add(vec2(out.y.negate(), out.x).mul(curl)) // the direction, swung sideways by the swirl
          const wFingers = wn(way.x.mul(2.2), way.y.mul(2.2), wd.mul(0.5).add(wSeed)).mul(0.5)
            .add(wn(way.x.mul(6.5).add(4), way.y.mul(6.5), wd.mul(1.2).add(2).add(wSeed)).mul(0.3))
            .add(wn(way.x.mul(19).add(9), way.y.mul(19), wd.mul(2.6).add(5).add(wSeed)).mul(0.2))
          const wBlots = wn(wq.x.mul(7), wq.y.mul(7), 3.0).mul(0.3).add(wn(wq.x.mul(21), wq.y.mul(21), 8.0).mul(0.15))
          const travel = reachOut.mul(wFingers.mul(0.34).mul(this.waveInk).add(1)).add(wBlots.mul(this.waveInk).mul(reachOut.min(1)))
          const front = travel.sub(this.waveR) // below 0: the wave has passed
          const passed = smoothstep(0.02, -0.02, front)
          // diluted ink just behind the edge: the change is not quite complete there yet
          const wWash = smoothstep(-0.55, 0.0, front).pow(2).mul(0.4).mul(this.waveInk.min(1))
          v.assign(passed.mul(wWash.oneMinus()))
        })
        return v
      })()
      // Brush. The picture is laid down in strokes: every place has a direction the brush was going
      // (it swings slowly across the picture, with smaller turns on top), the paint is dragged a
      // little way along it, edges are pushed about so none is ruled, and the bristles leave their
      // streaks in the lit paint.
      // (all of it — seven reads of the noise and three of the picture — only while the brush is down)
      let lit: any = Fn(() => {
        const out = vec3(0).toVar()
        If(this.brush.greaterThan(LITE ? 2 : 0.001), () => { // (a phone: never the brush — the picture as it is)
          // (the brush's own field — which way each stroke goes, its ragged edges, the fray of its
          // bristles, its streaks and its load — never changes, so it is read from `brushField`)
          const fa = this.brushA.sample(screenUV), fb = this.brushB.sample(screenUV)
          const going = fa.xy
          const drag = going.div(vec2(asp, 1)).mul(0.0026).mul(this.brush)
          const ragged = fa.zw.mul(0.0016).mul(this.brush)
          const at = screenUV.add(ragged).add(going.div(vec2(asp, 1)).mul(fb.x).mul(0.006).mul(this.brush))
          // three dabs along the stroke. `brushDarks` keeps the brush to the dark shapes and their edges:
          // it neither picks white paint up nor touches anything white itself (snow, the star, the glints stay)
          const dab = drag.mul(1.6)
          const plain = sample(screenUV)
          const notWhite = (c: any) => smoothstep(0.6, 0.35, lum(c))
          const dabAt = (uv: any) => {
            const c = sample(uv)
            return mix(c, mix(plain, c, notWhite(c)), this.brushDarks)
          }
          const painted = LITE ? dabAt(at) : dabAt(at).mul(0.4).add(dabAt(at.add(dab)).mul(0.3)).add(dabAt(at.sub(dab)).mul(0.3)) // (a phone: one dab, not three)
          const where = mix(float(1), smoothstep(0.4, 0.06, lum(plain).min(lum(painted))).mul(notWhite(plain)), this.brushDarks)
          let c: any = mix(plain, painted, where)
          const stroke = where.mul(this.brush)
          // bristle streaks in the lit paint; the brush carrying more paint here and less there; and
          // in the darks, the pale scratches a nearly dry brush leaves
          const bristle = fb.y
          const load = fb.z
          c = c.mul(bristle.mul(0.3).mul(stroke).mul(smoothstep(0.01, 0.25, lum(c))).add(1)).mul(load.mul(0.16).mul(stroke).add(1))
          c = c.add(bristle.pow(3).mul(0.03).mul(stroke).mul(smoothstep(0.3, 0.0, lum(c))))
          out.assign(c)
        }).Else(() => {
          out.assign(sample(screenUV))
        })
        // (the tornado's camera: the picture smeared along the way the shaking camera moved this frame, and rushing in
        //  toward the globe — 8 reads along the way; only while the tornado is up: render/twist-cam.ts)
        If(TU.dir.length().add(TU.rush).greaterThan(0.00005), () => {
          let acc: any = vec3(0)
          for (let i = 0; i < few; i++) { const f = turnBy.add(i + 0.5).div(few).sub(0.5); acc = acc.add(sample(screenUV.add(TU.dir.mul(f)).add(screenUV.sub(TU.at).mul(TU.rush.mul(f))))) }
          out.assign(acc.mul(1 / few))
        })
        // (Wonka's world coming in: the picture spun round the globe, unwinding to rest; a little closer at first —
        //  render/swirl-in.ts. Only in its first moment)
        If(SI.k.greaterThan(0.001), () => {
          const A = vec2(asp, 1)
          const p0 = screenUV.sub(SI.at).mul(A).mul(float(1).sub(SI.zoom))
          const r = p0.length()
          const fall = smoothstep(SI.reach, 0, r) // (strongest near the globe, none at its reach)
          // in waves: each ring twisted its own way, the ripples running outward
          const a = SI.k.mul(fall).mul(sin(r.div(SI.reach).mul(SI.waves).mul(Math.PI * 2).sub(SI.phase)))
          const p1 = vec2(p0.x.mul(a.cos()).sub(p0.y.mul(a.sin())), p0.x.mul(a.sin()).add(p0.y.mul(a.cos())))
          out.assign(sample(SI.at.add(p1.div(A))))
        })
        // (the menu opening: a shockwave out from the globe — the ring shoves the picture outward and smears it along
        //  the way it runs, the whole picture blurred toward the globe at first — render/shockwave.ts. Only while it runs)
        If(SH.k.greaterThan(0.001), () => {
          const A = vec2(asp, 1)
          const p = screenUV.sub(SH.at).mul(A)
          const r = max(p.length(), 0.0001)
          const dir = p.div(r)
          const d = r.sub(SH.R).div(SH.width)
          const band = float(1).div(d.mul(d).mul(4).add(1)).mul(smoothstep(0.0, 0.15, SH.R.sub(r).add(SH.width))) // (the ring, soft each side)
          const shift = dir.mul(band.mul(SH.push)).div(A)
          const smear = dir.mul(band.mul(SH.blur).add(SH.zoom.mul(r))).div(A)
          let acc: any = vec3(0)
          for (let i = 0; i < few; i++) acc = acc.add(sample(screenUV.sub(shift).sub(smear.mul(turnBy.add(i + 0.5).div(few)))))
          out.assign(acc.mul(1 / few).add(band.mul(SH.k).mul(0.06))) // (and a faint light along its front)
        })
        // (the dream's edge, the NeverEnding Story only: toward the frame the picture melts — it wavers in slow
        //  rings, goes soft, and a pale haze breathes in it, as if remembered rather than seen)
        If(this.dreamEdge.greaterThan(0.001), () => {
          const p = screenUV.sub(0.5).mul(vec2(asp, 1))
          const rr = p.length()
          const edge = smoothstep(DREAM_EDGE.from, DREAM_EDGE.from.add(0.45), rr).mul(this.dreamEdge)
          const t = time.mul(DREAM_EDGE.speed)
          const ring = sin(rr.mul(DREAM_EDGE.waves).sub(t.mul(2))).add(sin(p.x.mul(DREAM_EDGE.waves * 0.6).add(t)).mul(0.5)).add(sin(p.y.mul(DREAM_EDGE.waves * 0.7).sub(t.mul(1.3))).mul(0.5))
          const dir = p.div(rr.max(0.001)).div(vec2(asp, 1))
          const w = dir.mul(ring).mul(DREAM_EDGE.size).mul(edge)
          const s = edge.mul(DREAM_EDGE.size).mul(2.5) // (softening: four taps round the wavering point)
          const uv0 = screenUV.add(w)
          const soft = sample(uv0.add(vec2(s, 0))).add(sample(uv0.sub(vec2(s, 0)))).add(sample(uv0.add(vec2(0, s)))).add(sample(uv0.sub(vec2(0, s)))).mul(0.25)
          const breathe = sin(time.mul(0.7)).mul(0.3).add(0.7)
          out.assign(mix(out, soft, edge.min(1)).add(edge.mul(edge).mul(DREAM_EDGE.haze).mul(breathe)))
        })
        // (rain on the lens — the pirates' storm. The way of greentec's "rain drops" (after eliemichel's): the picture
        //  behind the glass blurred; over it, four grids of drops from big to small. In each cell a lump where two
        //  crossing waves (bent by a slow noise, so no lump is round) rise past a level; it is there only by its own
        //  chance, and only for a while — it appears, then shrinks away. Each lump's surface leans by the waves' slope,
        //  and that lean sends the eye off to another part of the picture: the world seen through a bead of water.)
        If(this.lensRain.greaterThan(0.001), () => {
          const R = this.lensRainLook
          const P = screenUV.mul(vec2(asp, 1)) // (square units: the picture's height = 1)
          // the glass: the picture behind it out of focus
          const b = R.fogBlur.mul(0.006)
          let blur: any = sample(screenUV)
          for (let n = 0; n < few; n++) blur = blur.add(sample(screenUV.add(disc(n, few).mul(vec2(b.div(asp), b)))))
          blur = blur.div(few + 1).mul(float(1).sub(R.fogDark.mul(0.25))).add(R.fogLight.mul(0.04))
          out.assign(mix(out, blur, R.fog.mul(this.lensRain).mul(this.lensFill.mul(2.5).min(1)))) // (the mist comes up first, quickly)
          // the slow noise that bends the waves (so the drops are lumpy, each its own shape)
          const nz = vec2(sin(P.x.mul(23).add(P.y.mul(9)).add(sin(P.y.mul(31)).mul(1.5))), sin(P.y.mul(19).sub(P.x.mul(13)).add(sin(P.x.mul(27)).mul(1.5)))).mul(0.5).add(0.5)
          for (const r of [4, 3, 2, 1]) {
            const G = P.mul(float(15 * r).div(R.size))
            const cell = floor(G), f = G.sub(cell)
            const id = cell.x.mul(13.71).add(cell.y.mul(71.37)).add(r * 101)
            const dr = hash(id), dg = hash(id.add(1.7)), db = hash(id.add(3.3))
            const p = f.mul(Math.PI * 2).add(nz.sub(0.5).mul(1.1)) // (bent, but not so far a lump is cut off at its cell's edge)
            const life = float(1).sub(time.mul(R.speed).mul(db.add(0.1)).add(dg).fract().mul(2)).max(0)
            const t = sin(p.x).add(sin(p.y)).mul(life)
            const here = step(dr, float((5 - r) * 0.08).mul(R.amount).mul(this.lensFill.mul(this.lensFill))).mul(smoothstep(0.5, 0.62, t)).mul(this.lensRain) // (its edge softened a touch: a hard step crawled)
            const v = (vec3 as any)(p.x.cos(), p.y.cos(), mix(0.2, 2, t.sub(0.5))).negate().normalize()
            const seen = sample(screenUV.sub(vec2(v.x, v.y).mul(R.bend).mul(0.3)))
            out.assign(mix(out, seen, here))
          }
        })
        this.breakDrops.draw(out, sample, asp) // (the glass broken: its water falling round it, in beads on the lens)
        return out
      })()

      // Moonlight. A pale light falls across the picture from the upper left and is never quite
      // steady — it swells and sinks slowly, as if thin cloud were passing the moon, with a faint
      // quick tremble on top. It multiplies what is there, so black stays black.
      {
        const t = time
        const waver = t.mul(0.31).sin().mul(0.5).add(t.mul(0.83).add(1.3).sin().mul(0.3)).add(t.mul(2.9).add(4.1).sin().mul(0.13)).add(t.mul(11.7).sin().mul(t.mul(7.3).sin()).mul(0.07))
        const from = vec2(asp.mul(0.12), 0.02).add(vec2(t.mul(0.07).sin(), t.mul(0.05).cos()).mul(0.05)) // (the moon is just off the top left, and drifts)
        const fall = smoothstep(1.35, 0.05, screenUV.mul(vec2(asp, 1)).sub(from).length())
        const steady = fall.mul(1.15).sub(0.3)
        lit = lit.mul(this.moon.mul(this.moonOut.mul(0.15).add(1).add(this.moonSurge)).mul(steady.add(waver.mul(this.moonFlicker).mul(fall.mul(0.6).add(0.25)))).add(1).max(0))
        // (and with the moon up, everything a little brighter for its light)
        const nearMoon = smoothstep(1.3, 0.0, screenUV.sub(this.moonPos).mul(vec2(asp, 1)).length())
        lit = lit.mul(this.moonGlow.mul(this.moonBright).mul(nearMoon.mul(0.7).add(0.4)).add(1))
      }

      // Eyes in the fog. Now and then one pair of small bright eyes opens somewhere in the backdrop
      // for a second. If it is clicked in time, the whole picture sinks toward black and the
      // background fills with pairs of eyes, opening and closing each in its own time.
      // (They are only ever drawn on the backdrop itself, never over the globe, the ground or anything else.)
      const eq = vec2(screenUV.x.sub(0.5).mul(asp), screenUV.y.oneMinus().sub(0.5)) // 0 in the middle, up is up, in screen heights
      const backdropOnly = step(60, viewZ.negate())
      const pair = (centre: any, size: any, open: any, near: any) => {
        const gap = size.mul(2.6)
        const d = (side: number) => {
          const o = eq.sub(centre).sub(vec2(gap.mul(side), 0))
          return vec2(o.x, o.y.div(open.max(0.05))).length() // the lids close by squashing it flat
        }
        const dot2 = (dd: any) => smoothstep(size, size.mul(mix(float(0.05), float(0.55), near)), dd).add(dd.div(size.mul(2)).pow(2).negate().exp().mul(0.05)) // (barely any glow round it)
        return dot2(d(-1)).add(dot2(d(1)))
      }
      // Eyes belong to trees: a pair only opens where a tree of the backdrop stands, and the tree's
      // distance sets its size and brightness — large and bright in the black pines in front, small
      // and faint in the pale giants far back.
      const sized = (near: any) => mix(float(0.001), float(0.003), near)
      // the one that can be caught (its place and its tree's nearness are chosen by whoever opens it)
      // (both are skipped outright while there are no eyes to draw — which is nearly always)
      const lure = Fn(() => {
        const v = float(0).toVar()
        If(this.eyeAt.z.greaterThan(0.001), () => {
          v.assign(pair(this.eyeAt.xy, sized(this.eyeNear), float(1), this.eyeNear).mul(this.eyeAt.z))
        })
        return v
      })()
      // The many: in each of three scatterings there is one pair to a patch of the picture — if a
      // tree stands at that spot — and every pair is on its own quick clock: snapping open, staring,
      // blinking, shutting.
      const eyesAt = (patch: number, salt: number) => {
        const cellAt = floor(eq.div(patch).add(salt * 0.37))
        const seed = cellAt.x.add(90).mul(131).add(cellAt.y.add(90).mul(57)).add(salt * 1000) // (a whole, positive number for every patch)
        const where = cellAt.sub(salt * 0.37).add(vec2(hash(seed.add(1)), hash(seed.add(2))).mul(0.64).add(0.18)).mul(patch)
        const near = opts.treeAt(vec2(where.x.div(asp).add(0.5), where.y.negate().add(0.5)))
        const clock = time.mul(hash(seed.add(3)).mul(1.6).add(1.1)).add(hash(seed.add(4)).mul(6.28)).sin()
        const lids = smoothstep(-0.2, -0.05, clock).mul(smoothstep(0.99, 0.95, time.mul(3.1).add(hash(seed.add(5)).mul(9)).sin()))
        return pair(where, sized(near).mul(hash(seed.add(6)).mul(0.4).add(0.8)), lids, near)
          .mul(step(0.25, near)).mul(step(0.15, hash(seed.add(7)))).mul(lids.min(1))
      }
      const crowd = Fn(() => {
        const v = float(0).toVar()
        If(this.eyesMany.greaterThan(0.001), () => {
          v.assign(eyesAt(0.12, 1).add(eyesAt(0.07, 2)).add(eyesAt(0.042, 3)).mul(this.eyesMany))
        })
        return v
      })()
      // The colour follows the row the tree stands in: white in the front rows, and in the far ones
      // only a little above the tree's own grey.
      const row = smoothstep(0.3, 0.7, opts.treeAt(screenUV))
      // (the floor sinks into the dark nearly as far as the backdrop: darkened alone, the backdrop met the floor in a hard line)
      lit = lit.mul(float(1).sub(this.backdropDark.mul(mix(float(0.8), float(1), backdropOnly))))
      lit = lit.mul(mix(float(1), this.duskLeft.max(0.05).mul(mix(float(1), this.duskBack, backdropOnly)), this.dusk).max(0.02)) // (never quite to nothing; the backdrop a step darker than what stands before it)
      const eyeColour = mix(lit.add(this.eyeFar.mul(mix(float(1.8), float(1), this.dusk))), vec3(1.5), row.pow(1.3)) // (in the dark, grey has to be very low to read as grey at all)
      lit = mix(lit, eyeColour, lure.add(crowd).mul(backdropOnly).min(1))

      // Out of focus (the opening shot): a soft ring of reads round each point, more the softer it is
      const lit2 = lit
      lit = Fn(() => {
        const o = vec3(lit2).toVar()
        // (and the rack focus: inside the globe or outside it, by where the focus is)
        const inG = smoothstep(1.12, 0.86, screenUV.sub(this.focusAt.xy).mul(vec2(asp, 1)).length().div(this.focusAt.z.max(0.01)))
        const amt = this.soft.add(this.rack.mul(mix(inG, inG.oneMinus().mul(RACK.bg), this.rackMix)).mul(RACK.size))
        If(amt.greaterThan(0.001), () => {
          const r = amt.mul(0.014), aspS = vec2(asp, 1)
          let acc: any = o
          for (let k = 0; k < taps; k++) acc = acc.add(sample(screenUV.add(disc(k, taps).mul(r).div(aspS))))
          o.assign(mix(o, acc.div(taps + 1), amt.mul(3).min(1)))
        })
        return o
      })()

      // (the two eyes arrive already grey, one per colour channel: mixing the channels would undo the 3-D)
      // (things painted strongly in the colour asked for keep it while `keepColour` is up — the emeralds washed green — though
      // the picture is graded grey: only colour well clear of the lights' faint tints)
      const litK = lit // (the strong colours kept through the grey grade: worked out only while some are)
      const satHere = Fn(() => {
        const satHere = float(this.saturation).toVar()
        If(this.keepColour.greaterThan(0.0005), () => {
            const chroma = max(litK.r, max(litK.g, litK.b)).sub(min(litK.r, min(litK.g, litK.b))).div(max(litK.r, max(litK.g, litK.b)).max(0.001))
            // (only the colour asked for, `keepTint`: the emeralds' green and not the yellow bricks, the ticket's gold…)
            const hueOf = (c: any) => c.sub(vec3(lum(c))).normalize()
            const likeIt = smoothstep(0.9, 0.97, hueOf(litK).dot(hueOf(this.keepTint)))
            const inBox = step(this.keepBox.x, screenUV.x).mul(step(screenUV.x, this.keepBox.z)).mul(step(this.keepBox.y, screenUV.y)).mul(step(screenUV.y, this.keepBox.w))
            const lo = this.keepChroma // (the ticket: all of it, in its box — its pale gold and its holly too: a low bar)
            satHere.assign(max(this.saturation, smoothstep(lo, lo.add(0.12), chroma).mul(mix(likeIt, float(1), this.keepAnyHue)).mul(inBox).mul(this.keepColour).mul(1.3))) // (and a little richer than painted: the grade's contrast dulls it) // (strong colour only: the lights' warm glints stay grey)
        })
        return satHere
      })()
      const sat = lens ? mix(vec3(lum(lit)), lit, satHere) : lit
      // high contrast: crush the darks to black, push the lit fog toward white
      const graded = mix(sat, pow(max(sat, 0), vec3(1.6)).mul(1.35), this.contrast)
      // flipped already, or the wave has passed — not both; and a strobe can throw the whole picture
      // into the opposite for an instant
      const negative = this.flipped.sub(waveBehind).abs().sub(this.strobe).abs()
      const shown = pow(max(graded, 0).min(1), vec3(1 / 2.2)) // inverted the way the eye sees it, not in light units
      // Red/cyan 3-D needs light to work with: in the dark picture most of the screen is black in
      // both eyes, so there is nothing for the eyes to match up, and white on black leaks through
      // the wrong lens. So the dark picture is lifted for 3-D — blacks become dark grey, the darks
      // open up — which is what the light picture has by nature.
      const dark: any = lens ? graded : pow(mix(shown, shown.pow(0.72).mul(0.82).add(0.18), this.lift3d), vec3(2.2))
      const turned: any = mix(dark, pow(shown.oneMinus(), vec3(2.2)), negative)
      const toned: any = mix(this.handColour.node(turned, viewZ, opts.moonSeenAt(screenUV).mul(step(60, viewZ.negate()))).mul(this.trainDim.oneMinus()), vec3(this.blindTone), this.blind)
      const v = screenUV.sub(0.5).length()
      // the frame's light gathers on the globe: brighter round it, falling away toward the edges (an ellipse a little
      // wider than tall, as a pool of light on the backdrop would be), so the eye goes to the globe first
      const aspect = screenSize.x.div(screenSize.y)
      const fq = screenUV.sub(this.focusAt.xy).mul(vec2(aspect, 1)).div(vec2(1.25, 1))
      const fd = fq.length().div(this.focusAt.z.mul(this.focusLook.y).max(0.01))
      const fdc = fd.div(this.focusCue.y.add(1).max(0.2))
      const pool = float(1).add(this.focusLook.x.add(this.focusCue.x).mul(smoothstep(1, 0, fdc)))
        .mul(mix(float(1), float(1).sub(this.focusLook.z.add(this.focusCue.z).clamp(0, 1)), smoothstep(0.6, 1.9, fdc)))
      const irisD = screenUV.sub(0.5).mul(vec2(aspect, 1)).length() // (round on any screen, measured in screen heights)
      const irisMask = mix(float(1), smoothstep(0.62, 0.4, irisD), this.iris.clamp(0, 1))
      const vignette = mix(float(1), smoothstep(0.85, 0.2, v), this.vignette).max(0).mul(pool).mul(irisMask).mul(this.gain)

      // Fine grain that lives in the lit areas only — silhouettes stay pure black.
      // Integer maths on purpose: with floats the frame counter grows until the pixel's x position is
      // rounded away (after ~90 s), and the grain collapses into horizontal lines.
      const p = floor(screenCoordinate)
      const frame = floor(time.mul(this.grainFps)).mod(4096).toUint()
      const noise = hash(p.x.toUint().add(p.y.toUint().mul(uint(4099))).add(frame.mul(uint(7919)))).sub(0.5)
      const grain = noise.mul(this.grain).mul(smoothstep(0.03, 0.5, lum(graded)))

      // Edge smoothing as one screen pass. It runs before the grain (so grain stays crisp) and on
      // display-encoded colour, which is what FXAA's edge detection expects.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let final: any = toned.mul(vignette)
      // dreaming: the darks lifted, the contrast eased, and a slow pale mist drifting in from the edges
      {
        const drift = sin(screenUV.x.mul(5.3).add(time.mul(0.21))).mul(sin(screenUV.y.mul(4.1).sub(time.mul(0.17)))).mul(0.3).add(0.7)
        const mist = smoothstep(0.12, 0.72, v).mul(drift)
        const soft = final.mul(0.62).add(0.24)
        final = mix(final, mix(soft, vec3(0.86), mist.mul(0.7)), this.dream)
      }
      if (QUALITY.fxaa) final = pow(max((fxaa(pow(max(final, 0), vec3(1 / 2.2))) as any).rgb, 0), vec3(2.2))
      if (!LITE) { // (a phone: no dirt — barely seen at its size, and worked out for every pixel)
        // Dirt. It sits on the picture, not in the scene, the way dust sits on a painted plate: one
        // read of a small picture drawn once (red = dark marks, green = pale marks) plus two reads of
        // the noise for the smudging.
        const dq = screenUV.sub(0.5).mul(vec2(screenSize.x.div(screenSize.y).max(1), screenSize.y.div(screenSize.x).max(1)))
        // (running film: each frame the marks are read from somewhere else on the picture of them — turned
        // about too — so they jump frame to frame, as dust on a projected print does)
        const fr = this.dirtFrame
        const jump = vec2(hash(fr.add(0.5)), hash(fr.add(7.5))).mul(this.dirtMove)
        const turn = step(0.5, hash(fr.add(3.5))).mul(2).sub(1).mul(this.dirtMove).add(this.dirtMove.oneMinus())
        const marks = texture(dirtTexture(), vec2(dq.x.mul(turn), dq.y).div(this.dirtSize).add(0.5).add(jump))
        const wipe = texNoise(vec3(dq.x.mul(3.1), dq.y.mul(5.3), 4.0)).mul(0.65).add(texNoise(vec3(dq.x.mul(11), dq.y.mul(17), 9.0)).mul(0.35))
        final = final.mul(wipe.mul(0.45).mul(this.smudge).add(1)).add(wipe.max(0).mul(0.02).mul(this.smudge))
        final = final.mul(marks.r.mul(this.dirt).min(1).oneMinus()).add(marks.g.mul(this.dirt).mul(0.42))
        const still = final
        final = Fn(() => {
          const f = vec3(still).toVar()
          If(this.dirtMove.greaterThan(0.001), () => {
            // the projector's light flickering frame to frame, and a fine scratch down the print now and then, wandering
            const flick = hash(fr.add(11.5)).sub(0.5).mul(0.07).mul(this.dirtMove)
            const sx = hash(floor(fr.div(9)).add(21.5)).sub(0.5).mul(0.9).add(sin(fr.mul(0.7)).mul(0.004))
            const scratch = smoothstep(0.0016, 0, dq.x.sub(sx).abs()).mul(step(0.55, hash(floor(fr.div(9)).add(31.5)))).mul(hash(fr.add(41.5)).mul(0.5).add(0.5))
            f.assign(f.mul(flick.add(1)).add(scratch.mul(0.18).mul(this.dirtMove).mul(this.dirt)))
          })
          return f
        })()
      }
      final = final.add(vec3(grain))
      const plain = vec4(final, float(1))

      // Ink. The screen starts black and a clear pool opens in the middle and spreads to the edges.
      // Its rim behaves like ink on wet paper: a hard black edge that advances in fingers — long ones
      // with finer ones on them — never a soft fade, with a thin band of diluted grey just inside it.
      // (worked out only while the pool is still opening — after the first seconds it is all open)
      const inked = Fn(() => {
        const v = vec4(plain).toVar()
        If(this.reveal.lessThan(0.9999), () => {
          const iAsp = vec2(screenSize.x.div(screenSize.y), 1)
          // two or three pools at once; each pixel belongs to the nearest
          let q0: any, iSeed: any
          for (const at of [this.inkAt, this.inkAt2, this.inkAt3]) {
            const q = screenUV.sub(at).mul(iAsp)
            const seed = at.x.mul(37).add(at.y.mul(17))
            if (!q0) { q0 = q; iSeed = seed; continue }
            const nearer = step(q.length(), q0.length())
            q0 = mix(q0, q, nearer)
            iSeed = mix(iSeed, seed, nearer)
          }
          const rad = q0.length()
          const dir = q0.div(rad.max(0.0001)) // the direction from the pool's middle, without the seam an angle would have
          const n2 = texNoiseXYZ
          // fingers: they change with direction and hardly at all with distance, so they point outward
          const fingers = n2(dir.x.mul(2.2), dir.y.mul(2.2), rad.mul(0.5).add(iSeed)).mul(0.5)
            .add(n2(dir.x.mul(6.5).add(4), dir.y.mul(6.5), rad.mul(1.2).add(2)).mul(0.3))
            .add(n2(dir.x.mul(19).add(9), dir.y.mul(19), rad.mul(2.6).add(5)).mul(0.2))
          // small blots that roughen the rim
          const blots = n2(q0.x.mul(7), q0.y.mul(7), 3.0).mul(0.05).add(n2(q0.x.mul(21), q0.y.mul(21), 8.0).mul(0.025))
          const reach = rad.mul(fingers.mul(0.42).add(1)).add(blots).max(0)
          const eased = this.reveal.oneMinus().pow(1.4).oneMinus() // a little quicker at first, settling at the end
          const rim = eased.mul(this.inkFar).mul(1.72)
          const open = smoothstep(rim, rim.sub(0.012), reach) // hard edge
          const wash = smoothstep(rim.sub(0.16), rim, reach).pow(2).mul(0.45) // diluted ink just inside it
          v.assign(vec4(mix(this.inkBlack, plain.rgb.mul(wash.oneMinus()), open), float(1))) // (the black before the ink: #0a0a0a, as the preloader)
          // the title, in pale ink on the black: it soaks in from pools scattered through the letters (never letter by
          // letter), its edges forever crawling and bleeding a little into the black — and where the scene's ink opens,
          // it goes with the black (the same mask)
          If(this.titleK.greaterThan(0), () => {
            const tq = screenUV.sub(vec2(0.5, 0.47)).mul(iAsp).div(vec2(this.titleH.mul(4), this.titleH)).add(0.5)
            const inside = step(0, tq.x).mul(step(tq.x, 1)).mul(step(0, tq.y)).mul(step(tq.y, 1))
            const tx = texture(this.titleTex, vec2(tq.x, tq.y.oneMinus()))
            // the title fades in from its middle out to its ends; then the subtitle, letter by letter from its middle out
            // (blue: each subtitle letter's place in that order, 0 … 1)
            const p1 = this.titleT.div(this.titleU.x), d1 = tq.x.sub(0.5).abs().div(0.5).min(1) // (0 in the middle … 1 at the texture's ends: the title reaches nearly to them)
            const a1 = tx.r.mul(p1.mul(1.45).sub(d1).div(0.45).clamp(0, 1).smoothstep(0, 1))
            const p2 = this.titleT.sub(this.titleU.y).div(this.titleU.z)
            const a2 = tx.g.mul(p2.sub(tx.b.mul(0.75)).div(0.25).clamp(0, 1).smoothstep(0, 1))
            const breathe = sin(this.titleT.mul(1.3)).mul(0.03).add(0.97)
            const a = a1.max(a2).mul(inside).mul(open.oneMinus()).mul(breathe).mul(this.titleU.w)
            v.assign(vec4(mix(v.rgb, vec3(0.92, 0.92, 0.9), a), float(1)))
          })
        })
        return v
      })()

      return { plain, inked }
    }

    this.flat = build((at) => color.sample(at).rgb, true, scenePass.getViewZNode())
    // Red/cyan 3-D: the scene is drawn twice, from two eyes a little apart, so every piece of snow,
    // every trunk inside the glass and the ground all get their own true depth. The left eye's
    // picture goes to the red channel and the right eye's to green and blue. (Only drawn while it
    // is switched on.)
    const leftPass = pass(scene, this.eyeL)
    const left: any = leftPass.getTextureNode('output')
    const right: any = pass(scene, this.eyeR).getTextureNode('output')
    this.deep = build((at) => {
      const l0 = lum(left.sample(at).rgb)
      const r0 = lum(right.sample(at).rgb)
      const l = mix(l0, r0, this.swapEyes)
      const r = mix(r0, l0, this.swapEyes)
      return vec3(l, r, r)
    }, false, leftPass.getViewZNode())
    this.show()
  }

  private flat!: { plain: any; inked: any }
  private deep!: { plain: any; inked: any }
  private inkOn = true
  private anaglyph = false
  // the two eyes of the red/cyan 3-D picture: ordinary cameras, so the renderer sets them up
  // exactly like the main one (same shape of picture on WebGPU and WebGL)
  private eyeL = new THREE.PerspectiveCamera()
  private eyeR = new THREE.PerspectiveCamera()
  private tmp = new THREE.Vector3()

  /**
   * Put the two eyes either side of the main camera, `apart` from each other, both looking the same
   * way, with their views sliding together at distance `meet` (things there sit on the screen).
   */
  setEyes(camera: THREE.PerspectiveCamera, apart: number, meet: number) {
    const right = this.tmp.set(1, 0, 0).applyQuaternion(camera.quaternion)
    for (const [eye, side] of [[this.eyeL, -1], [this.eyeR, 1]] as const) {
      eye.fov = camera.fov
      eye.aspect = camera.aspect
      eye.near = camera.near
      eye.far = camera.far
      eye.zoom = camera.zoom
      eye.position.copy(camera.position).addScaledVector(right, (side * apart) / 2)
      eye.quaternion.copy(camera.quaternion)
      eye.filmOffset = ((-side * apart) / 2 / meet) * eye.getFilmWidth()
      eye.updateProjectionMatrix()
    }
  }

  /** something laid over the finished picture, last (the film titles): each output wrapped once, and kept */
  private overlay: ((n: any) => any) | null = null
  private wrapped = new Map<any, any>()
  setOverlay(fn: (n: any) => any) {
    this.overlay = fn
    this.wrapped.clear()
    for (const p of this.pipes.values()) p.dispose()
    this.pipes.clear()
    this.show()
  }

  private show() {
    const view = this.anaglyph ? this.deep : this.flat
    let node = TEST.nopost ? this.bare : this.inkOn ? view.inked : view.plain
    if (this.overlay) {
      const base = node
      node = this.wrapped.get(base) ?? this.overlay(base)
      this.wrapped.set(base, node)
    }
    let p = this.pipes.get(node)
    if (!p) {
      p = new THREE.RenderPipeline(this.renderer)
      // (the screen's colours worked out here, so the dither lands on whole grey levels: two interleaved-gradient noises,
      //  one pixel to the next, summed into a triangle (−1 … 1 level) — no texture read, no flicker, the same on every channel)
      const at = screenCoordinate.xy, ign = (o: any) => fract(fract(dot(at.add(o), vec2(0.06711056, 0.00583715))).mul(52.9829189))
      const tri = ign(vec2(0, 0)).add(ign(vec2(5.588238, 3.1785))).sub(1)
      p.outputColorTransform = false
      p.outputNode = vec4(renderOutput(node).rgb.add(tri.mul(this.dither).div(255)), 1)
      this.pipes.set(node, p)
    } // (opaque on screen: the scene's alpha marks the bare backdrop for the glass — render/globe.ts)
    this.active = p
  }

  /** red/cyan 3-D on or off */
  setAnaglyph(on: boolean) {
    this.anaglyph = on
    this.show()
  }

  /**
   * Switch the ink on (for the opening) or off. Off removes it from the picture altogether, so it
   * costs nothing once the scene has cleared.
   */
  setInk(on: boolean) {
    this.inkOn = on
    this.show()
  }


  render() {
    // (the brush's field is redrawn only when the picture changes size)
    this.renderer.getDrawingBufferSize(this.bufSize)
    if (!this.bufSize.equals(this.fieldSize)) {
      this.fieldSize.copy(this.bufSize)
      this.brushA.textureNeedsUpdate = this.brushB.textureNeedsUpdate = true
    }
    // (a scene pass interrupted by an async compile can leave its target bound: the picture would
    // then go off-screen and the canvas freeze on its last frame)
    this.renderer.setRenderTarget(null)
    this.active.render()
  }
}

/** the opening title (see Post.titleShow): how long it takes to fade in from its middle out (s), when the subtitle starts
 *  (s) and how long its letters take to come (s), its height (screen heights), how it creeps toward us (a second), how bright,
 *  the subtitle's words, how much lighter its letters are drawn (px pared off each stroke; Didot has no light weight) */
/** the rack focus as a film's scene comes in: the globe soft and the room sharp, then the focus pulls to the globe —
 *  it sharpens as the room goes soft — and the room comes back. on · hold (s, soft before the pull) · pull (s) · stay
 *  (s, the room soft) · back (s, the room sharpening) · size (how soft, at most) · bg (how soft the room goes, × size) */
/** the blurs' reads: how many for the focus blur (the lens rain's and the tornado's: two fewer; next visit), and how much
 *  their pattern is turned pixel to pixel (0 = the same everywhere: banded; 1 = smooth, a speckle the grain hides) */
export const BLUR = { taps: 7, jitter: uniform(1) }
export const RACK = { on: true, hold: 0.25, pull: 1.3, stay: 1.1, back: 1.4, size: uniform(0.9), bg: uniform(0.55) }
export const INK_TITLE = { soak: 2.2, subAfter: 1.8, subSoak: 3.4, size: 0.3, drift: 0.012, bright: 1, sub: 'An Unknown Christmas Experiment', subThin: 0 }
/** the title's letters (red: sharp; green: blurred, for the bleed), white on black, 4:1 */
function titleTexture() {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
  const font = (px: number) => `400 ${px}px Didot, "Bodoni 72", "Playfair Display", Georgia, serif`
  g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  // red: the title
  g.fillStyle = '#f00'; g.font = font(250); (g as any).letterSpacing = '40px'; g.fillText('SNOWREEL', W / 2 + 20, 300)
  // green: the subtitle, same face, capitals, smaller — set letter by letter; blue: behind each letter, its place in the
  // order they come (from the middle out)
  // (the subtitle in the corner label's own mono face, as it reads top left in the game)
  const mono = getComputedStyle(document.documentElement).getPropertyValue('--sf-font-mono').trim() || 'ui-monospace, Menlo, monospace'
  ;(g as any).letterSpacing = '0px'; g.font = `400 42px ${mono}`; g.textAlign = 'left'
  const text = INK_TITLE.sub.toUpperCase(), sp = 16
  const ws = [...text].map((ch) => g.measureText(ch).width), total = ws.reduce((a, b) => a + b + sp, -sp)
  let x = W / 2 - total / 2
  const mid = (text.length - 1) / 2
  // (the letters on their own canvas, white, pared thinner by a black outline, then tinted green and added in)
  const sc = document.createElement('canvas'); sc.width = W; sc.height = H
  const sg = sc.getContext('2d')!
  sg.fillStyle = '#000'; sg.fillRect(0, 0, W, H)
  sg.font = g.font; sg.textAlign = 'left'; sg.textBaseline = 'alphabetic'; sg.lineJoin = 'round'
  ;[...text].forEach((ch, i) => {
    const k = Math.abs(i - mid) / Math.max(1, mid)
    g.fillStyle = `rgb(0,0,${Math.round(k * 255)})`; g.fillRect(x - sp / 2, 360, ws[i] + sp, 90)
    sg.fillStyle = '#fff'; sg.fillText(ch, x, 420)
    if (INK_TITLE.subThin > 0) { sg.strokeStyle = '#000'; sg.lineWidth = INK_TITLE.subThin * 2; sg.strokeText(ch, x, 420) }
    x += ws[i] + sp
  })
  sg.globalCompositeOperation = 'multiply'; sg.fillStyle = '#0f0'; sg.fillRect(0, 0, W, H)
  g.drawImage(sc, 0, 0)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}
let dirtTex: THREE.CanvasTexture | null = null

/**
 * The dirt, painted once: red holds the dark marks, green the pale ones. Mostly pin-prick specks,
 * some ragged flecks, a few hairs and short scratches — irregular on purpose, nothing round or ruled.
 */
/**
 * One corner of the title card of "Le Voyage dans la Lune" (voyage-frame.png, cut from the card
 * itself: the picture's corner is at the top left). Four things are kept in it: red = the card as
 * it was photographed (worn grey, with its pale leaves); alpha = where the card is (the rest is the
 * opening); blue = how close a point is to the edge of the opening (1 on it … 0 twelve pixels
 * away), so a line of any width can be drawn along it; green = when each part of that line is
 * drawn — 0 at the middle of each side … 1 where the two meet in the corner.
 */
export const frameTexture = () => ktx('voyage-frame')


function dirtTexture() {
  if (dirtTex) return dirtTex
  const N = QUALITY.tier === 'low' ? 1024 : 2048
  // a blank square of the right size at once (so the shader is built and its size never changes), and the dirt drawn
  // in a worker (it takes ~80 ms) and put on it when it comes back — or drawn here if the browser can't
  const c = document.createElement('canvas')
  c.width = c.height = N
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, N, N)
  dirtTex = new THREE.CanvasTexture(c)
  dirtTex.wrapS = dirtTex.wrapT = THREE.RepeatWrapping
  dirtTex.colorSpace = THREE.NoColorSpace
  const tex = dirtTex
  const here = () => { drawDirt(g, N); tex.needsUpdate = true }
  if (typeof OffscreenCanvas === 'undefined') here()
  else {
    try {
      const w = new Worker(new URL('./dirt-worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<ImageBitmap>) => { g.drawImage(e.data, 0, 0); e.data.close(); tex.needsUpdate = true; w.terminate() }
      w.onerror = () => { w.terminate(); here() }
      w.postMessage({ N })
    } catch { here() }
  }
  return dirtTex
}
