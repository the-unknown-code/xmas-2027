import * as THREE from 'three/webgpu'
import {
  atan, cos, float, hash, instanceIndex, mix, mod, max, positionWorld, sin, smoothstep, step, time, uniform, uv, vec2,
  vec3,
} from 'three/tsl'
import { noise3, texNoise } from './noise'
import { LIGHT } from './materials'
import { QUALITY } from '../core/quality'
import { ease } from '../core/util'

/** What surrounds the globe: paper scraps drifting on the wind, and veils of fog. */
export class World {
  readonly group = new THREE.Group()
  // A small blizzard now and then (every 15–30 s): it hits in under a second, blows hard for three
  // or four, and is gone in one and a half — snow driven nearly flat, thick, and veils of it. `squall` is how much of one is blowing (0 … 1); while it does, the wind,
  // the fall, the streaks, the weave and the veils are all raised by these factors — on top of
  // whatever the sliders (or the storm while the moon is held) have set.
  readonly squall = uniform(0)
  /** a snow tornado round the globe (the Oz easter egg): how much (0 … 1), which way round (±1) */
  readonly twister = uniform(0)
  readonly twistDir = uniform(1)
  /** the held breath before the tornado: 0 … 1, the wind dropping away until the snow almost hangs */
  readonly still = uniform(0)
  /** how far the tornado has turned the snow round, and lifted it (summed frame by frame, so it picks the flakes up where they are) */
  private readonly twistAngle = uniform(0)
  private readonly twistLift = uniform(0)
  // One kind of blizzard (the gentle one). `wind` is ADDED to the wind (u/s); fall, streaks, weave and
  // veils are raised by ×(1 + value) at its height (the weave falls away: the wind takes everything flat);
  // `density` = how much extra snow comes with it; `len` = seconds at its height; `sound` = how loud (0 … 1).
  // Each launch nudges every value by up to ±`squallVary` (a fraction), so no two visits blow quite alike.
  readonly squallTypes = {
    small: { wind: 2.5, fall: 0.4, streak: 1.4, swirl: -0.6, veils: 1.5, density: 0.35, len: 2.5, sound: 0.5 },
  }
  squallVary = 0.15
  /** this launch's nudge for each value (−1 … 1), picked once */
  private readonly launchJitter = Object.fromEntries(Object.keys(this.squallTypes.small).map((k) => [k, Math.random() * 2 - 1])) as Record<keyof World['squallTypes']['small'], number>
  private readonly jit = { ...this.squallTypes.small }
  /** the kind blowing now (or last) */
  squallKind: keyof World['squallTypes'] = 'small'
  /** the blizzard's values as this launch has them */
  private get sq() {
    const b = this.squallTypes[this.squallKind], j = this.jit
    for (const k in b) { const key = k as keyof typeof b; j[key] = b[key] * (1 + this.launchJitter[key] * this.squallVary) }
    return j
  }
  /** how loud the blizzard should be heard right now (0 … 1) */
  get squallSound() { return this.squall.value * this.sq.sound }
  private readonly boost = uniform(new THREE.Vector4(3, 0.6, 2.2, -0.8))
  private readonly boostVeils = uniform(2.5)
  /** how many of the flakes are out: a third always; the rest come with the squall */
  private readonly thick = uniform(0)
  /** squalls on, and how long between them (s) */
  squalls = true
  squallEvery: [number, number] = [35, 45]
  private squallIn = 10 + Math.random() * 10
  private squallT = -1
  private squallLen = 5
  private squallPeak = 1
  /** the tornado's turn and lift put back to nothing (done unseen, under the white flash) */
  resetTwist() { this.twistAngle.value = 0 }
  /** 1 = the tornado's snow hangs where it is (its turning and lifting stopped); `drop` = how fast the lifted snow falls back (per second) */
  twistHold = 0
  twistDrop = 0
  /** how much of the swirl is still on the snow (1 … 0 as it settles: the flakes ease back into the plain field, never turning backwards) */
  readonly twistMix = uniform(1)
  /** which way the wind blows (+1 left → right, −1 back); after a tornado it keeps the tornado's way round */
  readonly windSign = uniform(1)
  /** after the tornado: the storm's extra snow thins out slowly instead of vanishing with the swirl (1 … 0) */
  twistLinger = 0
  /** which way the tornado's snow is heading up or down (+1 rising, −1 coming down once it lets go) */
  readonly twistUp = uniform(1)
  /** start one now */
  squallNow(kind?: keyof World['squallTypes']) { this.nextKind = kind; this.squallT = -1; this.squallIn = 0 } // (one already blowing gives way to it)
  private nextKind: keyof World['squallTypes'] | undefined
  // controls (see ?debug)
  readonly wind = uniform(3) // u/s, left → right
  readonly gust = uniform(0.45)
  readonly fall = uniform(0.4)
  /** 0 snow … 1 rain (the pirates' storm): the pieces become thin streaks of rain, falling fast, a little driven */
  readonly rain = uniform(0)
  /** with the rain: how much faster it falls than snow, and how long and thin its streaks are */
  readonly rainLook = { speed: 7, wind: 0.2, length: 9, thin: 0.06, bright: 0.45, amount: 1 }
  /** the angle the rain falls at on screen (worked out each frame from the wind and its fall: the streaks lie along it) */
  private readonly rainAngle = uniform(-Math.PI / 2)
  private readonly rainAmount = uniform(1)
  // How far the wind has carried the snow and how far it has fallen, summed frame by frame — so
  // the wind and fall speeds can change smoothly (time × speed would leap when the speed moved).
  private readonly blown = uniform(0)
  private readonly fallen = uniform(0)
  /** the snow told to stop: no new flakes — each one already falling falls on to the bottom of the picture and is gone
   *  (where the fall had got to when it was told, and how far it is stopped: 0 … 1, easing back when it may snow again) */
  private readonly ceaseFallen = uniform(0)
  private readonly cease = uniform(0)
  private ceasing = false
  /** stop the snow (it finishes falling), or let it snow again (it comes back gently) */
  ceaseSnow(on: boolean) {
    if (on === this.ceasing) return
    this.ceasing = on
    if (on) { this.ceaseFallen.value = this.fallen.value; this.cease.value = 1 }
  }
  private readonly drifted = uniform(0)
  private clock = 0
  /** how strongly the wind is blowing this moment, against its steady speed (1 = steady): its gusts */
  get gustNow() {
    const t = this.clock, g = this.gust.value
    return 1 + Math.sin(t * 0.5) * g + Math.sin(t * 1.3 + 1) * g * 0.35
  }
  /** the wind blowing this moment (u/s), squall and all */
  /** the squall's own push (u/s, signed the way the snow blows): 0 between squalls; small, medium and heavy each push harder */
  get squallPush() { return this.squall.value * this.sq.wind * (1 - 0.88 * this.still.value) * this.windSign.value }
  get windNow() { return this.wind.value + this.squall.value * this.sq.wind }
  update(dt: number) {
    const t = (this.clock += dt), g = this.gust.value
    // the squall: up in 0.7 s, blowing two or three (and gustier while it does), down in 1.5
    if (this.squallT < 0) {
      if (this.squalls && (this.squallIn -= dt) <= 0) {
        this.squallT = 0
        this.squallKind = this.nextKind ?? 'small'
        this.nextKind = undefined
        this.squallLen = this.sq.len * (0.85 + Math.random() * 0.3)
        this.squallPeak = 0.9 + Math.random() * 0.1
      }
    } else {
      const k = (this.squallT += dt), up = 0.7, down = 1.5
      const e = ease
      this.squall.value = this.squallPeak * e(k / up) * (1 - e((k - up - this.squallLen) / down)) * (1 + 0.18 * Math.sin(k * 2.3) * Math.sin(k * 0.9))
      if (k > up + this.squallLen + down) {
        this.squallT = -1
        this.squall.value = 0
        this.squallIn = this.squallEvery[0] + Math.random() * Math.max(0, this.squallEvery[1] - this.squallEvery[0])
      }
    }
    // (both accelerate: slow to start, and then faster and faster)
    const tw = this.twister.value
    const go = 1 - this.twistHold
    this.twistAngle.value -= tw * (0.6 + 2.8 * tw) * this.twistDir.value * dt * go // (the same way round as the globe is being turned)
    this.twistLift.value += (tw * tw * 1.8 * go - this.twistDrop) * dt
    const b = this.sq, q = this.squall.value
    this.boost.value.set(b.wind, b.fall, b.streak, b.swirl)
    this.boostVeils.value = b.veils
    this.thick.value = Math.min(1, Math.max(q * b.density, this.twister.value, this.twistLinger))
    const calm = 1 - 0.88 * this.still.value
    const rr = this.rain.value, wind = (this.wind.value + q * b.wind) * calm * this.windSign.value * (1 - rr * (1 - this.rainLook.wind)) // (rain: the wind drives it only a little)
    this.blown.value += wind * (1 + Math.sin(t * 0.5) * g + Math.sin(t * 1.3 + 1) * g * 0.35) * dt
    const fallNow = this.fall.value * (1 + q * b.fall) * calm * (1 + rr * this.rainLook.speed)
    this.fallen.value += fallNow * dt
    this.rainAngle.value = Math.atan2(-fallNow, wind); this.rainAmount.value = this.rainLook.amount
    this.rainLen.value = this.rainLook.length; this.rainThin.value = this.rainLook.thin; this.rainBright.value = this.rainLook.bright
    if (!this.ceasing && this.cease.value > 0) this.cease.value = Math.max(0, this.cease.value - dt / 1.5) // (back, over a second and a half)
    this.drifted.value += wind * dt
  }
  readonly swirl = uniform(1)
  /** stretch along the direction of travel (0 = none) */
  readonly streak = uniform(0.55)
  private readonly rainLen = uniform(6)
  private readonly rainThin = uniform(0.1)
  private readonly rainBright = uniform(0.55)
  /** brightness of the middle and the far layer of pieces (the near layer is white = 1) */
  readonly toneMid = uniform(0.68)
  readonly toneFar = uniform(0.42)
  /** the darkest a piece of snow may be, however far (keeps them all white-ish) */
  readonly toneFloor = uniform(0.82)
  /** how close to the lens the snowfall comes (z; the camera is at ~6.2, the globe at 0) */
  readonly snowNear = uniform(3.8)
  /** 0 = true parallax (near flakes cross the screen faster) … 1 = every depth drifts at the same gentle pace on screen */
  readonly depthPace = uniform(0.7)
  /** how many of the snow pieces exist at all (0 … 1 of the most): fewer is lighter to draw too */
  private flakeSprite?: THREE.Sprite
  private flakeMax = 0
  private _amount = 0.55
  get snowAmount() { return this._amount }
  set snowAmount(v: number) { this._amount = v; if (this.flakeSprite) this.flakeSprite.count = Math.max(1, Math.round(this.flakeMax * v)) }
  /** set by the experience: where the camera is and its shape, so the front layer fills just what is seen */
  readonly camZ = uniform(6.2)
  readonly camY = uniform(0)
  readonly aspect = uniform(1.6)
  /** motion blur on the pieces as they are blown fast (0 = always crisp scraps … 1 = soft dashes at speed) */
  readonly blur = uniform(1)
  readonly veils = uniform(0.61)
  /** the steam's puffs: how thick (opacity), and how big */
  readonly dryIceThick = uniform(1)
  readonly dryIceHeight = uniform(1)
  /** how big the sheets of blown snow are (1 = as before; larger = broader), and how much clear air is between them (higher = fewer) */
  readonly veilSize = uniform(2.6)
  readonly veilGaps = uniform(0.3)
  // (the same, with the squall in them: what the snow is drawn with)
  private readonly windE = this.wind.add(this.squall.mul(this.boost.x)).mul(this.still.mul(-0.88).add(1)).mul(this.windSign)
  private readonly fallE = this.fall.mul(this.squall.mul(this.boost.y).add(1))
  private readonly streakE = this.streak.mul(this.squall.mul(this.boost.z).add(1))
  private readonly swirlE = this.swirl.mul(this.squall.mul(this.boost.w).add(1))
  private readonly veilsE = this.veils.mul(this.squall.mul(this.boostVeils).add(1))

  constructor() {
    this.group.add(this.flakes(QUALITY.outsideCount * 3), this.veil(-3.5, 0.55, 0))
    this.group.add(this.steam(110))
    if (QUALITY.frontVeil) this.group.add(this.veil(2.4, 0.07, 20))
  }



  /**
   * Paper scraps carried on the wind, at mixed depths with a few large ones close to the lens.
   * Gusts speed everything up and down together; each scrap also rides its own slow eddy,
   * and spins and flips as it goes.
   * Animated entirely in the vertex shader (positions are closed-form in time).
   */
  private flakes(N: number) {
    const mat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const i = instanceIndex.toFloat()
    const h1 = hash(i)
    const h2 = hash(i.add(17))
    const h3 = hash(i.add(41))
    const h4 = hash(i.add(73))
    const near = smoothstep(0.96, 0.985, hash(i.add(5))) // few big out-of-focus flakes

    // gusts: the time integral of (1 + a·sin ωt) so speed varies without flakes jumping
    const t = time
    const gustV = float(1).add(sin(t.mul(0.5)).mul(this.gust)).add(sin(t.mul(1.3).add(1)).mul(this.gust).mul(0.35))

    // one snowfall from far behind the globe to just before the lens; each flake kept within what the camera sees at its
    // depth (so none is wasted off screen, and the nearer the more of them on screen), and the near ones slowed by
    // `depthPace` so that close to the lens they drift as gently as the rest
    const z = mix(h4.pow(1.6).mul(this.snowNear.add(9)).sub(9), h4.mul(2).add(2.2), near)
    const dist = this.camZ.sub(z).max(0.3)
    const fs = mix(float(1), dist.div(this.camZ).clamp(0.15, 1), this.depthPace)
    const viewH = dist.mul(0.536).mul(1.15) // (2·tan 15° — the camera's 30° — with a margin)
    const speed = mix(0.6, 1.4, h3).mul(mix(float(1), float(1.8), near)).mul(fs)
    const W = 22
    const H = 8
    const x0 = h1.mul(W).add(this.blown.mul(speed))
    const Wv = viewH.mul(this.aspect).min(W)
    const x = mod(x0, Wv).sub(Wv.div(2))
    // own eddy: slow vertical weave that depends on where the flake is along the wind
    const weaveF = mix(0.25, 0.6, h2)
    const weavePhase = x0.mul(weaveF).add(h4.mul(40))
    const weave = sin(weavePhase).mul(mix(0.25, 0.7, h1)).mul(this.swirlE).mul(fs)
    const y0 = h2.mul(H).sub(this.fallen.mul(mix(0.6, 1.3, h4)).mul(fs)).add(this.twistLift.mul(mix(0.6, 1.4, h3)))
    // the wind itself curls: slow, wide waves that every flake in the same place shares, so whole
    // sheets of snow rise and dip together (two per width of the field, so it wraps without a seam)
    const curlK = (Math.PI * 4) / W
    const curlPhase = x.mul(curlK).add(t.mul(0.35)).add(z.mul(0.4))
    const curlAmt = this.swirlE.mul(0.55).mul(fs)
    const Hv = viewH.min(H)
    // (stopped: a flake that has come round past the bottom since then is not drawn again)
    const y0s = h2.mul(H).sub(this.ceaseFallen.mul(mix(0.6, 1.3, h4)).mul(fs)).add(this.twistLift.mul(mix(0.6, 1.4, h3)))
    const gone = y0.div(Hv).floor().notEqual(y0s.div(Hv).floor()).select(this.cease, float(0))
    const y = mod(y0, Hv).sub(Hv.div(2)).add(mix(this.camY, float(0), Hv.div(H))).add(weave).add(sin(curlPhase).mul(curlAmt))
    // The tornado: the whole field of snow is taken up — each flake from where it is — and swung
    // round a great upright axis behind the globe, the near ones racing across the picture, the far
    // ones slower, all of it drawn in toward a funnel (narrow below, wide above) and rising.
    const axis = vec2(0, -3)
    const off = vec2(x, z).sub(axis)
    const r0 = off.length().max(0.01)
    const hgt = y.add(H / 2).div(H).clamp(0, 1)
    // (each flake turned round the axis from exactly where it is, and drawn a little inward: it never jumps or slides)
    const rr = mix(r0, r0.mul(0.6).add(mix(float(0.9), float(3.2), hgt)), this.twister.mul(0.7))
    const spinA = atan(off.y, off.x).add(this.twistAngle.mul(mix(1.5, 0.8, hgt)).div(r0.mul(0.12).add(1)))
    const p = mix(vec3(x, y, z), vec3(axis.x.add(spinA.cos().mul(rr)), y, axis.y.add(spinA.sin().mul(rr)).min(3)), this.twistMix)
    mat.positionNode = p

    // Paper specks: small crisp scraps that tumble and flip as they drift (no blur, no soft edges).
    const vx0 = this.windE.mul(speed).mul(gustV)
    const vy0 = cos(weavePhase).mul(weaveF).mul(vx0).mul(mix(0.25, 0.7, h1)).mul(this.swirlE).sub(this.fallE.mul(fs))
      .add(cos(curlPhase).mul(curlAmt).mul(vx0.mul(curlK).add(0.35)))
    // (in the tornado they go round and up)
    const vx = mix(vx0, spinA.sin().mul(rr).mul(this.twistDir).mul(1.9), this.twister)
    const vy = mix(vy0, this.twistUp.mul(1.6), this.twister)
    // (and in the tornado the dashes are drawn out long, the more the faster it goes)
    // In a blizzard the pieces are drawn out into dashes along the way they are going; in still air
    // they tumble freely. `streak` moves between the two.
    const along = this.streakE.mul(4).min(1)
    const spin = time.mul(mix(-1.6, 1.6, h2)).add(h1.mul(6.28)).mul(along.oneMinus())
    mat.rotationNode = mix(spin.add(atan(vy, vx).mul(along)), this.rainAngle, this.rain) // (rain: every streak along the way it is falling — nearly straight down)
    const flipPhase = time.mul(mix(0.8, 2.6, h3)).add(h4.mul(6.28))
    const flip = cos(flipPhase).abs().mul(0.85).add(0.15) // seen edge-on ↔ face-on
    const size = mix(mix(float(0.018), float(0.05), h2.mul(h2)), float(0.085), near).mul(mix(float(1), fs.max(0.3), this.depthPace)) // (and kept from growing huge by the lens)
    // (drawn out, but only so far: a dash, never a slash across the picture — the big close ones least)
    const stretch = float(1).add(vec2(vx, vy).length().mul(this.streakE.add(this.twister.mul(1.2)))).min(mix(float(7).add(this.twister.mul(5)), float(1.8), near))
    const outside = smoothstep(1.05, 1.3, p.length()) // never inside the globe
    const out = step(hash(i.add(99)), mix(float(1 / 3), float(1), this.thick)) // (two thirds of them only in a squall)
    const snowScale = vec2(size.mul(mix(0.6, 1.3, h1)).mul(stretch), size.mul(flip))
    const rainScale = vec2(size.mul(this.rainLen).mul(mix(0.7, 1.3, h1)), size.mul(this.rainThin))
    const rainKept = mix(float(1), step(hash(i.add(733)), this.rainAmount), this.rain) // (how much rain: a share of the pieces)
    mat.scaleNode = mix(snowScale, rainScale, this.rain).mul(outside).mul(out).mul(gone.oneMinus()).mul(rainKept)

    // Motion blur: the faster a piece goes (the harder the blizzard blows), the more it is a soft dash
    // than a crisp scrap — its ends feathered, a little fainter for being spread out (`blur` scales it)
    const smear = smoothstep(1.3, 4.5, stretch).mul(this.blur).min(1).toVarying() as unknown as THREE.Node<'float'>
    const c2 = uv().sub(0.5).mul(2)
    const dash = smoothstep(1, 0.15, c2.x.abs()).mul(smoothstep(1, 0.35, c2.y.abs())).mul(0.85)
    const streakShape = smoothstep(1, 0.1, c2.x.abs()).mul(smoothstep(1, 0, c2.y.abs())).mul(this.rainBright) // (a raindrop's streak: thin, fading at both ends, half seen)
    mat.opacityNode = mix(mix(paperScrap(i), dash, smear), streakShape, this.rain)
    // three tones by distance from the camera, like layers of cut paper: the nearest pieces are
    // white, the middle ones very light grey, the far ones light grey — never darker than `toneFloor`
    // (in a blizzard the far ones would otherwise read as dark specks against the bright mist)
    const tone = mix(this.toneFar, mix(this.toneMid, float(1), step(-1.5, z)), step(-5.5, z)).max(this.toneFloor)
    mat.colorNode = LIGHT.flake.mul(1.15).mul(tone)
    const s = new THREE.Sprite(mat)
    s.count = N
    s.frustumCulled = false
    s.renderOrder = 5
    this.flakeSprite = s; this.flakeMax = N; this.snowAmount = this._amount
    return s
  }

  /**
   * Steam (the Polar Express): an engine venting at the floor. Soft puffs burst out low from round the
   * globe's base — most at once, a few after — roll out along the floor to both sides and toward us,
   * swelling as they go and lifting a little, their tops lit, and thin away; together they pile into a
   * low, rolling bank. `steamT` = seconds since it began (−1 = none).
   */
  readonly steamT = uniform(-1)
  private steam(N: number) {
    const mat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const i = instanceIndex.toFloat()
    const h1 = hash(i.add(3)), h2 = hash(i.add(29)), h3 = hash(i.add(57)), h4 = hash(i.add(91)), h5 = hash(i.add(133))
    const FLOOR = -1.126
    const start = h1.pow(1.8).mul(4.5) // (most at once, the rest trailing after)
    const life = mix(float(6), float(10), h2)
    const age = this.steamT.sub(start)
    const k = age.div(life).clamp(0, 1)
    const alive = step(0, age).mul(step(age, life)).mul(step(0, this.steamT))
    const side = step(0.5, h3).mul(2).sub(1)
    const travel = float(1).sub(k.oneMinus().pow(2.4)).mul(mix(float(1.2), float(5.5), h4))
    // (it all happens behind the glass — round the engine's feet, out to the sides and back — never in front of the sphere)
    const origin = vec3(side.mul(mix(float(0.2), float(0.9), h5)), FLOOR + 0.06, mix(float(-1.3), float(-2.2), h2))
    const out = vec3(side.mul(mix(float(0.75), float(1), h4)), 0, mix(float(-0.6), float(0.05), h5)).normalize()
    mat.positionNode = origin.add(out.mul(travel)).add(vec3(0, travel.mul(0.05).add(k.mul(mix(float(0.35), float(0.9), h3))), 0))
    const size = mix(float(0.5), float(0.85), h3).add(travel.mul(0.45).mul(mix(float(0.8), float(1.2), h2))).mul(this.dryIceHeight)
    mat.scaleNode = vec2(size.mul(1.25), size).mul(alive)
    // the puff: a soft round cloud with a torn edge, lit on top
    const q = uv().sub(0.5).mul(2)
    const n = texNoise(vec3(q.x.mul(1.2).add(h1.mul(40)), q.y.mul(1.2).add(h2.mul(40)), age.mul(0.1)))
    const shape = smoothstep(1, 0, q.length().add(n.mul(0.18))).pow(1.6)
    const lit = smoothstep(-0.9, 0.9, q.y).mul(0.22).add(0.82)
    mat.colorNode = vec3(LIGHT.flake as unknown as THREE.Node<'vec3'>).mul(lit)
    mat.opacityNode = shape.mul(smoothstep(0, 0.1, k)).mul(smoothstep(1, 0.5, k)).mul(0.55).mul(this.dryIceThick).mul(alive)
    mat.fog = false
    const sp = new THREE.Sprite(mat)
    sp.count = N
    sp.frustumCulled = false
    sp.renderOrder = 0 // (drawn before the glass, behind it)
    return sp
  }

  /** Spindrift: soft veils of blown snow streaming across, behind and in front of the globe. */
  private veil(z: number, strength: number, seed: number) {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    const q = positionWorld
    // Big or nothing: a few broad sheets of blown snow with clear air between them — never a scatter of
    // little puffs (which read as a fault). `veilSize` scales the sheets; the threshold keeps most of the
    // plane empty and lets only the tops of the broad swells through, with a soft edge.
    const k = this.veilSize.reciprocal()
    const drift = this.drifted.mul(0.35)
    const n1 = noise3(vec3(q.x.mul(k.mul(0.22)).sub(drift.mul(k)), q.y.mul(k.mul(0.7)).add(q.x.mul(k.mul(0.1))), time.mul(0.06).add(seed)))
    const n2 = noise3(vec3(q.x.mul(k.mul(0.55)).sub(drift.mul(k.mul(1.6))), q.y.mul(k.mul(1.6)), time.mul(0.12).add(seed + 9)))
    const wisps = smoothstep(this.veilGaps, this.veilGaps.add(0.45), n1.add(n2.mul(0.25)))
    const edge = smoothstep(1.0, 0.6, uv().sub(0.5).mul(2).abs().max(0).length())
    mat.colorNode = LIGHT.flake
    // fade out before the plane meets the ground, so there is no hard line
    const lift = float(1)
    mat.opacityNode = wisps.mul(edge).mul(lift).mul(this.veilsE).mul(strength)
    mat.fog = false
    const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), mat)
    m.position.set(0, 1.5, z)
    m.renderOrder = z > 0 ? 6 : 0
    return m
  }
}

/**
 * Paper scrap: an irregular polygon with 5 to 8 straight edges, each at its own random angle and
 * distance from the centre (the piece is the area inside all of its edges). `id` is the per-piece
 * index as a float; used for the snow inside the globe and the pieces drifting outside.
 */
export function paperScrap(id: THREE.Node<'float'>) {
  const c = uv().sub(0.5).mul(2)
  const sides = float(5).add(hash(id).mul(4).floor()) // 5, 6, 7 or 8
  const turn = hash(id.add(17)).mul(6.28)
  let edge: THREE.Node<'float'> = float(-1)
  for (let k = 0; k < 8; k++) {
    const jitter = hash(id.add(101 + k * 13)).sub(0.5).mul(0.9) // uneven angles between edges
    const ang = float(k).add(jitter).div(sides).mul(Math.PI * 2).add(turn)
    // pieces with fewer sides push the unused edges far away, so they never cut
    const dist = mix(mix(0.42, 0.78, hash(id.add(211 + k * 17))), float(9), step(sides, float(k)))
    // The edge (direction and distance) is the same for the whole piece, so it is worked out once
    // per corner and handed to the pixels, instead of being recomputed for every pixel.
    const e = vec3(cos(ang), sin(ang), dist).toVarying() as unknown as THREE.Node<'vec3'>
    edge = max(edge, c.x.mul(e.x).add(c.y.mul(e.y)).sub(e.z)) as THREE.Node<'float'>
  }
  return smoothstep(0.0, -0.04, edge)
}
