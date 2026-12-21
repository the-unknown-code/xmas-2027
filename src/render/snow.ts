import * as THREE from 'three/webgpu'
import {
  Fn, If, Loop, abs, atan, uint, uv, cos, cross, exp, float, floor, hash, instanceIndex, instancedArray, max, mix, normalize, sin,
  smoothstep, step, time, uniform, uniformArray, vec2, vec3, vec4, modelViewMatrix,
} from 'three/tsl'
import type { SnowId } from '../core/config'
import { GLOBE } from '../core/dims'
import { LIGHT } from './materials'
import { GRAVITY, MODE_COUNT, type GlobePhysics } from '../physics/physics'
import { QUALITY } from '../core/quality'
import { paperScrap } from './world'
import { LITE } from '../core/lite'

/** drawn size of the largest pieces per snow type (world units) */
const SNOW_SIZE: Record<SnowId, number> = { paper: 0.028 }

/**
 * Snow particles in the liquid, simulated on the GPU (compute on WebGPU, transform feedback on WebGL2).
 *
 * Each flake is a small heavy particle in a viscous fluid (Stokes regime):
 *   dv/dt = (u_fluid − v)/τ + β·g_eff      (Stokes drag 6πμrv + buoyancy)
 * integrated exactly over the step, so it is stable for any τ:
 *   v ← v_target + (v − v_target)·e^(−dt/τ),   v_target = u_fluid + τβ·g_eff
 * τβ·|g| is the terminal speed v_t = 2r²(ρp − ρf)g / 9μ, from the real liquid and flake
 * properties (glycerin–water, plastic flakes): a full snowfall lasts roughly 20–60 s.
 * Flat flakes flutter sideways while sinking; they slide down the glass, rest on the
 * snow when the liquid is calm, and are lifted again when local flow exceeds a threshold.
 */
/** The globe set down hard: the snow lying on the bed kicks up — the follow-through of the landing — and sinks back
 *  through the liquid. on · from (how hard a landing, 0 … 1) · amount (share of the bed's flakes thrown up, at the
 *  hardest) · up (how fast they're thrown up) · out (how fast flung outward, toward the glass) — over a quarter second */
export const SNOW_PUFF = { on: true, from: 0.15, amount: 0.55, up: 0.32, out: 0.14 }

export class Snow {
  readonly object: THREE.Sprite
  readonly count: number

  readonly storm = uniform(0)
  /** a landing's puff this frame (0 … 1; one frame only): see SNOW_PUFF */
  private puffU = uniform(0)
  private puffUp = uniform(0.32)
  private puffOut = uniform(0.14)
  private puffAmt = uniform(0.55)
  private puffK = 0
  private puffT = 1
  /** the globe landed this hard (0 … 1): the bed's snow kicks up next frame */
  puff(k: number) { if (SNOW_PUFF.on && k >= SNOW_PUFF.from) { this.puffK = Math.max(this.puffT < 0.25 ? this.puffK : 0, Math.min(1, k)); this.puffT = 0 } }
  /** a jet in the liquid: how fast (0 = off), where its nozzle is, which way it blows, and where it strikes the ground */
  readonly jet = uniform(0)
  /** a tornado in the liquid: how strong (0 = none), and which way round it turns (±1) */
  readonly twister = uniform(0)
  readonly twistDir = uniform(1)
  readonly jetAt = uniform(new THREE.Vector3())
  readonly jetDir = uniform(new THREE.Vector3(0, -1, 0))
  readonly jetHit = uniform(new THREE.Vector3())
  /** how broad the blast is (1 = as designed), and how far along the ground it keeps its strength (globe radii) */
  readonly jetArea = uniform(1)
  readonly jetReach = uniform(1)
  /** how strongly the blast sets the whole liquid turning (fraction of its speed, at the glass) */
  readonly jetSwirl = uniform(0.22)
  readonly density = uniform(0.22)
  /** a lighthouse's beam lighting the flakes it passes through: how lit (0 … 1), from where, which way, and its cone (cos of half its spread) — in the snow's own space */
  readonly beamOn = uniform(0)
  /** 0 paper snow … 1 sweets: wrapped candies and lollipops (Wonka's) */
  readonly candy = uniform(0)
  /** how much bigger a sweet is than a scrap of paper */
  readonly candySize = uniform(4.5)
  /** Wonka's: the sweets lying on the bed hop now and then, gently, as if thrown up by the chocolate falling behind
   *  them (more toward the back, where it lands): hops a second each, how hard (up) */
  readonly candyHop = uniform(0.6)
  readonly candyHopUp = uniform(0.22)
  /** of the snow's pieces, the share that are sweets (fewer and bigger, so each reads as one) */
  readonly candyShare = uniform(0.07)
  /** Wonka's sweets kept afloat: instead of settling, each circles round the globe at a height and distance of its own,
   *  drifting up and down, so the glass is always full of them turning (0 = they fall as snow does … 1 = always afloat);
   *  and how fast they go round (units a second) */
  readonly candyFloat = uniform(1)
  readonly candySwirl = uniform(0.22)
  /** the lowest the sweets go round (× the globe's radius, from its middle; they reach up 1.3 radii above that) */
  readonly candyLow = uniform(-0.55)
  readonly beamAt = uniform(new THREE.Vector3())
  readonly beamDir = uniform(new THREE.Vector3(1, 0, 0))
  readonly beamCos = uniform(0.98)
  /** a clear view of the figure: the snow between it and the camera thinned (0 = none … 1 = all gone there) */
  readonly clearFront = uniform(0.75)
  /** how wide that clear lane is (× the glass radius, either side of the middle as seen) */
  readonly clearWidth = uniform(0.45)
  /** from how far in front of the middle it starts thinning (× the radius; 0 = right at the figure) */
  readonly clearFrom = uniform(0.05)

  private dt = uniform(0)
  private gLocal = uniform(new THREE.Vector3(0, -GRAVITY, 0))
  private omegaShell = uniform(new THREE.Vector3())
  private omegaCore = uniform(new THREE.Vector3())
  private secAxis = uniform(new THREE.Vector3(0, 1, 0))
  private secSpeed = uniform(0)
  private slosh = uniform(new THREE.Vector3())
  private surfaceUp = uniform(new THREE.Vector3(0, 1, 0))
  private surfaceLevel = uniform(10)
  private stokesC = uniform(2.7e-6)
  // tunables (see the ?debug panel)
  readonly rMin = uniform(65) // flake radius, µm
  readonly rMax = uniform(373)
  readonly flutterAmt = uniform(0.66)
  /** fastest a single piece turns around itself, radians per second (each piece gets its own rate up to this) */
  readonly spinMax = uniform(0.8)
  /** fastest a single piece flips over, radians per second */
  readonly flipMax = uniform(1.2)
  /** Turbulent dispersion: each flake's own random velocity (fraction of the turbulence speed) */
  readonly jitterAmt = uniform(0.27)
  /** how long a flake keeps its random direction (s) */
  readonly jitterTime = uniform(0.15)
  private turbRaw = uniform(0)
  private frame = uniform(0)
  readonly liftAmt = uniform(1.15)
  /** how much of a shake moves all pieces together (1) rather than as a jet through the middle (0) */
  readonly bulk = uniform(0.7)
  readonly stickyAmt = uniform(0.04)
  private tauC = uniform(1.5e-7)
  private turbU = uniform(0)
  private modesK = uniformArray(Array.from({ length: MODE_COUNT }, () => new THREE.Vector4()), 'vec4')
  private modesA = uniformArray(Array.from({ length: MODE_COUNT }, () => new THREE.Vector4()), 'vec4')
  private scatterSeed = uniform(0)

  /** drawn size of the largest pieces (world units) */
  readonly size = uniform(0.028)
  /** smallest pieces, as a fraction of the largest */
  readonly sizeMin = uniform(0.26)
  /** size spread exponent */
  readonly sizeExp = uniform(1.1)

  private initCompute: THREE.ComputeNode
  private updateCompute: THREE.ComputeNode

  constructor(private renderer: THREE.WebGPURenderer, isWebGPU: boolean) {
    this.count = QUALITY.snowCount[isWebGPU ? 0 : 1]
    const N = this.count
    const pos = instancedArray(N, 'vec3')
    const vel = instancedArray(N, 'vec3')
    const rnd = instancedArray(N, 'vec3') // per-flake turbulent velocity (random walk)

    const R = float(GLOBE.innerRadius)
    const groundAt = Fn(([p]: [THREE.Node<'vec3'>]) => {
      const r2 = p.x.mul(p.x).add(p.z.mul(p.z))
      const k = max(float(0), float(1).sub(r2.div(GLOBE.groundRadius ** 2)))
      return float(GLOBE.groundY).add(k.mul(GLOBE.moundHeight))
    })

    /** Liquid velocity in the glass frame: lagging rotation + incompressible eddies, damped at the wall. */
    const fluidAt = Fn(([p]: [THREE.Node<'vec3'>]) => {
      const r0 = p.length()
      // outer liquid follows the glass first; the core keeps turning
      const omega = mix(this.omegaCore, this.omegaShell, smoothstep(R.mul(0.5), R.mul(0.95), r0))
      const u = cross(omega, p).toVar()
      // secondary circulation (Hill's spherical vortex): divergence-free, no flow through the glass
      const z = p.dot(this.secAxis)
      const sVec = p.sub(this.secAxis.mul(z))
      const s2 = sVec.dot(sVec)
      const cell = sVec.mul(z).add(this.secAxis.mul(R.mul(R).sub(z.mul(z)).sub(s2.mul(2))))
      u.addAssign(cell.mul(this.secSpeed.div(R.mul(R))))
      // slosh: the same kind of cell, aligned with the shake — a jet through the middle of the globe
      // along the shake direction, returning along the glass
      const sLen = this.slosh.length()
      const sAxis = this.slosh.div(max(sLen, 1e-4))
      const sz = p.dot(sAxis)
      const sPerp = p.sub(sAxis.mul(sz))
      const sCell = sPerp.mul(sz).add(sAxis.mul(R.mul(R).sub(sz.mul(sz)).sub(sPerp.dot(sPerp).mul(2))))
      u.addAssign(sCell.mul(sLen.div(R.mul(R))).mul(this.bulk.oneMinus()))
      // …and the liquid as one body: with air in the globe the whole fill lags behind a jerk, so
      // every piece is carried the same way at once, not only the ones in the middle. It eases off
      // right at the glass, where the liquid has to turn.
      u.addAssign(this.slosh.mul(this.bulk).mul(smoothstep(1.0, 0.78, p.length().div(R))))
      Loop(MODE_COUNT, ({ i }) => {
        const k = this.modesK.element(i) as unknown as THREE.Node<'vec4'>
        const a = this.modesA.element(i) as unknown as THREE.Node<'vec4'>
        u.addAssign(a.xyz.mul(sin(k.xyz.dot(p).add(k.w))).mul(this.turbU))
      })
      const r = p.length()
      const n = p.div(max(r, 1e-4))
      u.subAssign(n.mul(u.dot(n)).mul(smoothstep(R.mul(0.7), R, r))) // no flow through the glass
      u.mulAssign(mix(float(1), float(0.35), smoothstep(R.mul(0.82), R, r))) // boundary layer
      return u
    })

    this.initCompute = Fn(() => {
      const i = instanceIndex.toFloat().add(this.scatterSeed.mul(9973))
      const theta = hash(i).mul(Math.PI * 2)
      const z = hash(i.add(11)).mul(2).sub(1)
      const r = hash(i.add(23)).pow(1 / 3).mul(R.mul(0.96))
      const s = float(1).sub(z.mul(z)).sqrt()
      const p = vec3(s.mul(cos(theta)), z, s.mul(sin(theta))).mul(r).toVar()
      p.y.assign(max(p.y, groundAt(p).add(0.02)))
      pos.element(instanceIndex).assign(p)
      vel.element(instanceIndex).assign(vec3(0))
    })().compute(N)

    this.updateCompute = Fn(() => {
      const p = pos.element(instanceIndex)
      const v = vel.element(instanceIndex)
      const id = instanceIndex.toFloat()
      const s = hash(id.add(313)) // size class 0..1
      const big = step(0.9, s)
      // flake radius 80–160 µm; star flakes are wider but flat, so they sink less than a sphere would
      const rUm = mix(this.rMin, this.rMax, s).add(big.mul(60))
      const shape = mix(float(1), float(0.55), big)
      const r2 = rUm.mul(rUm)
      const vt = this.stokesC.mul(r2).mul(shape) // Stokes terminal speed
      const tau = max(this.tauC.mul(r2), 1e-4) // response time: a few milliseconds
      const g = this.gLocal
      const gDir = normalize(g)
      const tb = vt.div(GRAVITY)

      // A jet in the liquid (the rocket's engine): a fast stream out of the nozzle — the flakes are
      // its flame and its smoke. Skipped altogether while the engine is off.
      const u = fluidAt(p).toVar()
      If(this.jet.greaterThan(0.001), () => {
        const d = p.sub(this.jetAt)
        const along = d.dot(this.jetDir)
        const off = d.sub(this.jetDir.mul(along)).length()
        const wide = along.max(0).mul(0.6).add(0.13).mul(this.jetArea)
        const stream = this.jetDir.mul(exp(off.div(wide).pow(2).negate()).mul(smoothstep(-0.05, 0.03, along)).div(along.max(0).div(0.6).add(1)))
        // …and where it strikes the snow bed it is turned along it, still going the way the engine
        // points: one plume running out behind the rocket, fanning a little, low at first and
        // lifting as it nears the glass. Nothing is blown the other way.
        const g2 = p.sub(this.jetHit)
        const back = normalize(vec3(this.jetDir.x, 0, this.jetDir.z))
        const run = g2.dot(back)
        const aside = vec3(g2.x, 0, g2.z).sub(back.mul(run)).length()
        const fan = run.max(0).mul(0.38).add(0.14).mul(this.jetArea)
        const plume = exp(aside.div(fan).pow(2).negate()).mul(smoothstep(-0.08, 0.05, run)).mul(exp(run.max(0).div(this.jetReach).negate())).mul(exp(g2.y.max(0).div(run.max(0).mul(0.5).add(0.16).mul(this.jetArea)).negate()))
        const blast = normalize(back.add(vec3(0, run.max(0).mul(1.1).add(0.12), 0))).mul(plume)
        // And the liquid has nowhere to go but round: what the plume drives into the glass climbs
        // it, goes over the top and comes down the far side to be caught again — one great wheel
        // turning in the plane of the blast, which carries the flakes all the way round the globe
        // instead of leaving them heaped against the side.
        const wheel = cross(normalize(cross(back, vec3(0, 1, 0))), p).mul(this.jetSwirl)
        u.addAssign(stream.add(blast).add(wheel).mul(this.jet))
      })

      // A tornado (the easter egg: the globe spun round and round): a funnel of liquid turning about
      // the upright axis — slow at the middle, fastest at its rim, the rim narrow at the foot and
      // wide at the top; drawn in along the snow bed, lifted up the middle, flung out at the top.
      If(this.twister.greaterThan(0.001), () => {
        const sl = vec3(p.x, 0, p.z).length().max(1e-3)
        const hgt = p.y.sub(GLOBE.groundY).div(R.sub(GLOBE.groundY)).clamp(0, 1)
        const rc = mix(float(0.06), float(0.34), hgt.pow(0.8))
        const k = sl.div(rc)
        const round = vec3(p.z.negate(), 0, p.x).div(sl).mul(k.mul(k.oneMinus().exp()).mul(this.twistDir)) // (a smooth Rankine vortex: 1 at the rim)
        const up = vec3(0, 1, 0).mul(k.mul(k).negate().exp().mul(1.3).add(0.15))
        const inward = vec3(p.x, 0, p.z).div(sl).mul(hgt.mul(-7).exp().mul(-0.9).add(smoothstep(0.65, 1, hgt).mul(0.7)))
        u.addAssign(round.mul(2.6).add(up).add(inward).mul(this.twister))
      })

      // falling-leaf flutter of flat flakes, perpendicular to gravity
      const w = normalize(vec3(hash(id.add(1)).sub(0.5), hash(id.add(2)).sub(0.5), hash(id.add(3)).sub(0.5)))
      const side = normalize(cross(gDir, w).add(vec3(1e-4, 0, 0)))
      const flutter = side.mul(sin(time.mul(mix(1.6, 3.2, hash(id.add(4)))).add(id)).mul(vt).mul(this.flutterAmt))
      // small-eddy jitter just after a shake (looks like Brownian motion, fades with the turbulence)
      const jt = floor(time.mul(30))
      // Unresolved small eddies: an Ornstein–Uhlenbeck random walk per flake. This is what spreads
      // the snow through the whole globe instead of letting it line up along the big swirls.
      const jitter = rnd.element(instanceIndex)
      const key = instanceIndex.add(this.frame.toUint().mul(uint(196613)))
      const xi = vec3(hash(key), hash(key.add(uint(7919))), hash(key.add(uint(104729)))).sub(0.5).mul(3.464)
      const keepW = exp(this.dt.negate().div(this.jitterTime))
      const sigma = this.turbRaw.mul(this.jitterAmt)
      jitter.assign(jitter.mul(keepW).add(xi.mul(sigma).mul(float(1).sub(keepW.mul(keepW)).sqrt())))

      let target: any = u.add(g.mul(tb)).add(flutter).add(jitter)
      { // Wonka's sweets, kept afloat and going round: each on an orbit of its own (how far out, how high), bobbing
        const sw = this.candy.mul(step(hash(id.add(907)), this.candyShare)).mul(this.candyFloat)
        const rxz = max(vec2(p.x, p.z).length(), 0.05)
        const ring = hash(id.add(77)).mul(0.5).add(0.3).mul(R)
        const lvl = hash(id.add(78)).mul(1.3).add(this.candyLow).mul(R)
        const tang = vec3(p.z.negate(), 0, p.x).div(rxz).mul(this.candySwirl.mul(hash(id.add(79)).mul(0.6).add(0.7)))
        const radial = vec3(p.x, 0, p.z).div(rxz).mul(ring.sub(rxz).mul(0.8))
        const vert = lvl.sub(p.y).mul(0.6).add(sin(time.mul(0.7).add(id)).mul(0.04))
        target = mix(target, tang.add(radial).add(vec3(0, vert, 0)).add(jitter.mul(0.3)), sw)
      }
      const k = exp(this.dt.negate().div(tau))
      v.assign(target.add(v.sub(target).mul(k)))
      // a few flat flakes cling to the glass until the flow pulls them off
      const sticky = step(hash(id.add(555)), this.stickyAmt)
      const atGlass = step(R.sub(0.004), p.length())
      const calm = step(u.length(), 0.1)
      v.mulAssign(float(1).sub(sticky.mul(atGlass).mul(calm)))
      p.addAssign(v.mul(this.dt))

      // glass: flakes slide along it
      const r = p.length()
      // the water line: snow stays in the liquid
      const over = p.dot(this.surfaceUp).sub(this.surfaceLevel)
      If(over.greaterThan(0), () => {
        p.subAssign(this.surfaceUp.mul(over))
        v.subAssign(this.surfaceUp.mul(max(v.dot(this.surfaceUp), 0)))
        jitter.subAssign(this.surfaceUp.mul(max(jitter.dot(this.surfaceUp), 0).mul(1.5)))
      })
      If(r.greaterThan(R), () => {
        const n = p.div(r)
        p.assign(n.mul(R))
        v.subAssign(n.mul(max(v.dot(n), 0)))
        // bounce the random motion back inside, so flakes don't pile up in lines on the glass
        jitter.subAssign(n.mul(max(jitter.dot(n), 0).mul(1.8)))
      })

      // snow bed: rest when calm, lifted when the local flow beats the threshold
      const gy = groundAt(p)
      const uj = u.add(jitter)
      If(p.y.lessThan(gy), () => {
        p.y.assign(gy)
        jitter.y.assign(abs(jitter.y)) // turbulence at the bed kicks flakes upward
        const crit = mix(float(0.1), float(0.2), s) // heavier flakes need a stronger flow to lift
        If(uj.length().lessThan(crit), () => {
          v.assign(vec3(0))
        }).Else(() => {
          // turbulent bursts pick flakes off the bed and into the flow
          p.y.addAssign(uj.length().sub(crit).mul(this.dt).mul(this.liftAmt).mul(hash(id.add(jt)).add(0.5)))
        })
        // Wonka's sweets, lying on the bed: now and then one is tossed up — a little spout — and sinks back through the
        // liquid (the flow's own drag brings it down gently); more of them toward the back, where the waterfall lands
        const sweetHere = this.candy.mul(step(hash(id.add(907)), this.candyShare))
        const back = smoothstep(0.4, -0.6, p.z.div(R)).mul(0.75).add(0.25)
        If(sweetHere.greaterThan(0.5).and(hash(key.add(uint(31337))).lessThan(this.candyHop.mul(this.dt).mul(back))), () => {
          v.y.assign(this.candyHopUp.mul(hash(key.add(uint(4242))).mul(0.8).add(0.6)))
          v.x.addAssign(hash(key.add(uint(777))).sub(0.5).mul(0.06))
          v.z.addAssign(hash(key.add(uint(888))).mul(0.05))
          p.y.addAssign(0.003)
        })
      })
      // the globe set down hard: a share of the flakes on (and just above) the bed thrown up and out over a moment —
      // the liquid's drag then lets them sink back by themselves
      If(this.puffU.greaterThan(0.001), () => {
        const near = smoothstep(gy.add(0.22), gy, p.y).mul(step(hash(id.add(60013)), this.puffAmt))
        const rxz = max(vec2(p.x, p.z).length(), 0.02)
        const e = hash(id.add(60017)).mul(0.9).add(0.55)
        p.addAssign(vec3(p.x, 0, p.z).div(rxz).mul(this.puffOut).add(vec3(0, this.puffUp, 0)).mul(e.mul(near).mul(this.puffU).mul(this.dt).mul(3)))
      })
    })().compute(N)

    // ---- material ----
    const mat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const h = hash(instanceIndex.add(101))
    const s = hash(instanceIndex.add(313))
    const alive = step(instanceIndex.toFloat(), this.density.mul(N).sub(0.5)) // (the first `amount` of them: only those are moved and drawn — see update)
    mat.positionNode = pos.toAttribute()
    // Paper scraps (same shapes as outside): each turns and flips at its own steady rate, up to the
    // two maximums below. (The rate used to follow the piece's speed, but angle = time × rate, so
    // every change of speed was multiplied by the whole elapsed time and pieces whirled wildly.)
    const idf = instanceIndex.toFloat()
    const turnRate = mix(-1, 1, h).mul(this.spinMax)
    mat.rotationNode = h.mul(6.28).add(time.mul(turnRate))
    const flip = abs(cos(h.mul(40).add(time.mul(this.flipMax).mul(mix(0.35, 1, s))))).mul(0.85).add(0.15)
    // drawn size: from sizeMin × size (smallest) up to size (largest); the exponent bends the spread
    //   1 = even mix, above 1 = mostly small with a few large, below 1 = mostly large
    // the clear lane: as seen by the camera, pieces in front of the middle of the glass and across the figure
    // are thinned (each piece kept or not by its own chance, so it reads as less snow there, not smaller snow)
    const vp = modelViewMatrix.mul(vec4(pos.toAttribute(), 1)).xyz
    const vc = modelViewMatrix.mul(vec4(0, 0, 0, 1)).xyz
    const Rv = modelViewMatrix.mul(vec4(GLOBE.radius, 0, 0, 0)).xyz.length()
    const d = vp.sub(vc).div(Rv)
    const inFront = smoothstep(this.clearFrom, this.clearFrom.add(0.35), d.z)
    const across = smoothstep(this.clearWidth, this.clearWidth.mul(0.55), abs(d.x))
    const keep = step(this.clearFront.mul(inFront).mul(across), hash(instanceIndex.add(555)))
    const sz = this.size.mul(mix(this.sizeMin, float(1), s.pow(this.sizeExp))).mul(alive).mul(keep)
    const candyKept = mix(float(1), step(hash(idf.add(907)), this.candyShare), this.candy)
    const csz = sz.mul(mix(float(1), this.candySize, this.candy)).mul(candyKept)
    mat.scaleNode = vec2(csz.mul(mix(0.7, 1.3, hash(idf.add(9))).mul(this.candy.oneMinus()).add(this.candy)), csz.mul(mix(flip, flip.max(0.6), this.candy)))
    // a lighthouse's beam, where there is one: the flakes inside its cone catch the light
    const bv = pos.toAttribute().sub(this.beamAt), bl = bv.length().max(1e-4)
    const inBeam = smoothstep(this.beamCos, this.beamCos.add(0.015), bv.dot(this.beamDir).div(bl)).mul(smoothstep(1.4, 0.2, bl))
    // the sweets (Wonka's): half wrapped candies — a round sweet, its wrapper twisted off either end — half lollipops,
    // a disc on a stick, a swirl painted round it; drawn in the sprite, the swirl and the wrapper's stripes a darker tone
    const p = uv().sub(0.5)
    const lolly = step(0.5, hash(idf.add(21)))
    const body = smoothstep(0.215, 0.195, vec2(p.x.mul(0.8), p.y).length())
    const ax = abs(p.x)
    const ends = step(0.17, ax).mul(step(ax, 0.46)).mul(step(abs(p.y), ax.sub(0.17).mul(0.85).add(0.03)))
    const wrapped = body.max(ends)
    const wrapStripe = step(0.5, sin(p.x.add(p.y).mul(60)).mul(0.5).add(0.5)).mul(body)
    const pc = p.sub(vec2(0, 0.12)), rc = pc.length()
    const disc = smoothstep(0.27, 0.25, rc)
    const stick = step(abs(p.x), 0.028).mul(step(-0.47, p.y)).mul(step(p.y, 0))
    const lollipop = disc.max(stick)
    const swirl = step(0.5, sin(atan(pc.y, pc.x).add(rc.mul(38))).mul(0.5).add(0.5)).mul(disc)
    const sweet = mix(wrapped, lollipop, lolly)
    const shade = mix(wrapStripe.mul(0.45), swirl.mul(0.5), lolly)
    mat.colorNode = LIGHT.flake.mul(1.15).mul(inBeam.mul(this.beamOn).mul(2.2).add(1)).mul(float(1).sub(shade.mul(this.candy)))
    mat.opacityNode = mix(paperScrap(idf), sweet, this.candy)

    this.object = new THREE.Sprite(mat)
    this.object.count = N
    this.object.frustumCulled = false
    this.object.renderOrder = 1
  }

  setLook(id: SnowId) {
    this.size.value = SNOW_SIZE[id] ?? SNOW_SIZE.paper
  }

  /** Where the liquid ends: `up` in the glass frame, and the fill level as a fraction of the radius. */
  setSurface(up: THREE.Vector3, fill: number) {
    this.surfaceUp.value.copy(up)
    this.surfaceLevel.value = fill >= 0.99 ? 10 : fill * GLOBE.innerRadius - 0.01
  }

  /** Re-suspend every flake through the liquid (scene swap happens behind the whiteout). */
  scatter() {
    this.scatterSeed.value = Math.random() * 1000
    this.renderer.compute(this.initCompute)
  }

  update(dt: number, ph: GlobePhysics) {
    { const D = 0.25; this.puffU.value = this.puffT < D ? this.puffK * (1 - this.puffT / D) : 0; this.puffT += dt; this.puffAmt.value = SNOW_PUFF.amount; this.puffUp.value = SNOW_PUFF.up; this.puffOut.value = SNOW_PUFF.out } // (the puff runs over a quarter of a second, easing off)
    this.gLocal.value.copy(ph.gLocal)
    this.omegaShell.value.copy(ph.shellRelLocal)
    this.omegaCore.value.copy(ph.coreRelLocal)
    this.secAxis.value.copy(ph.secAxis)
    this.secSpeed.value = ph.secSpeed
    this.slosh.value.copy(ph.slosh)
    this.stokesC.value = ph.stokesC
    this.tauC.value = ph.tauC
    this.turbU.value = ph.eddySpeed
    this.turbRaw.value = ph.turbulence
    for (let i = 0; i < MODE_COUNT; i++) {
      ;(this.modesK.array[i] as THREE.Vector4).copy(ph.modesK[i])
      ;(this.modesA.array[i] as THREE.Vector4).copy(ph.modesA[i])
    }
    { // (only the flakes in use — the first `amount` of them, scattered at random like the rest — are moved and drawn:
      //  the others cost nothing; at the usual amount, a tenth, that is nine flakes in ten never touched)
      const live = Math.min(this.count, Math.ceil(this.density.value * (LITE ? 0.55 : 1) * this.count) + 64) // (a phone: a little over half of them)
      this.object.count = live; (this.updateCompute as any).count = live
    }
    // fast swirls are integrated in substeps where the device can afford it
    const n = QUALITY.snowSubsteps
    this.dt.value = Math.min(dt, 1 / 30) / n
    for (let i = 0; i < n; i++) {
      this.frame.value = (this.frame.value + 1) % 16384
      this.renderer.compute(this.updateCompute)
    }
  }
}
