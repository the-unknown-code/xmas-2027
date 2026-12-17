import * as THREE from 'three/webgpu'

/**
 * Physical model of a hand-held snow globe.
 *
 * Units: 1 world unit = 5 cm (globe Ø ≈ 10 cm). Gravity 9.81 m/s² = 196 u/s².
 *
 * Container: a rigid body pulled by the hand through a spring (drag / flick), with the
 * glass swinging on its base like an inverted pendulum. Its acceleration and angular
 * velocity are what the liquid feels.
 *
 * Liquid (water + glycerin, fully filled):
 *  - a filled sphere translated rigidly does not slosh; relative flow comes from rotation:
 *    the liquid's rotation relaxes toward the container's (spin-up / spin-down, time Ts)
 *  - shaking also injects turbulent kinetic energy K that decays with eddy time Tt
 *  - turbulence is a sum of divergence-free Fourier modes (incompressible) whose
 *    phases advance with the eddy turnover rate
 */

export const UNITS_PER_METER = 20
export const GRAVITY = 9.81 * UNITS_PER_METER

export const MODE_COUNT = 8

/** Glycerin–water mixtures at ~20 °C: [glycerin %, viscosity Pa·s]. Density ≈ 998 + 2.6·% kg/m³. */
const VISCOSITY: [number, number][] = [[0, 1.0e-3], [10, 1.31e-3], [20, 1.76e-3], [30, 2.5e-3], [40, 3.72e-3], [50, 6.0e-3]]
export const LIQUID_GLYCERIN = { light: 30, classic: 50, thick: 50 } as const
/** Plastic flake density: slightly heavier than the liquid, so it sinks slowly. */
export const FLAKE_DENSITY = 1400

export class GlobePhysics {
  // container (world space)
  readonly pos = new THREE.Vector3()
  readonly vel = new THREE.Vector3()
  readonly acc = new THREE.Vector3()
  /** tilt (x, z) and twist (y) angles, radians */
  readonly rot = new THREE.Vector3()
  readonly rotVel = new THREE.Vector3()
  readonly quat = new THREE.Quaternion()

  // hand / device inputs
  readonly target = new THREE.Vector3()
  readonly deviceAcc = new THREE.Vector3() // u/s², world
  /** which way is down, as seen on screen (unit vector). Follows the phone when it is tilted. */
  readonly gravityDir = new THREE.Vector3(0, -1, 0)
  readonly deviceRot = new THREE.Vector3() // rad/s, world
  holding = false
  /** how fast the globe is being turned round by hand (scrolling sideways), radians per second: the liquid feels it */
  spinRate = 0
  /** how high the globe is carried while held, in globe radii */
  lift = 0.04
  /** set to 0…1 (how hard) when the globe lands on the ground; the reader resets it */
  landed = 0
  /** sideways speed at that landing (same units as `landed`) */
  landedSide = 0
  /** highest the globe has been since it last landed (the reader resets it) */
  peakSinceLand = 0
  /** scripted hand shake (button / keyboard): seconds left, strength */
  private autoT = 0
  private autoA = 0
  private autoDir = 1

  // liquid
  // The liquid next to the glass follows the globe quickly; the core lags for seconds.
  readonly shellOmega = new THREE.Vector3() // world angular velocity, liquid near the glass
  readonly coreOmega = new THREE.Vector3() // world angular velocity, liquid in the middle
  readonly shellRelLocal = new THREE.Vector3() // same, seen from the glass
  readonly coreRelLocal = new THREE.Vector3()
  /** Secondary "tea-leaf" circulation: axis (glass frame) and speed on the axis (u/s, + = up the axis). */
  readonly secAxis = new THREE.Vector3(0, 1, 0)
  secSpeed = 0

  // liquid + flake properties (SI), set by setLiquid()
  mu = 1.76e-3
  rho = 1050
  /** Stokes settling: v_t [u/s] = stokesC · r²[µm²];  response time τ [s] = tauC · r²[µm²] */
  stokesC = 0
  tauC = 0
  readonly gLocal = new THREE.Vector3(0, -GRAVITY, 0) // effective gravity in glass frame
  /**
   * The globe is not quite full: a pocket of air floats at whatever point of the glass is "up"
   * right now (opposite the effective gravity). It rushes there, overshoots and wobbles a little.
   */
  readonly bubbleDir = new THREE.Vector3(0, 1, 0)
  /**
   * The free surface of the liquid. Water in a small bowl is a lightly damped oscillator: knock it
   * and the surface rocks back and forth several times a second for a couple of seconds before it
   * lies flat again. `surfaceUp` is the surface normal (glass frame), `surfaceBob` a small rise and
   * fall of the whole level, `ripple` how choppy it is (0 calm … 1 rough).
   */
  readonly surfaceUp = new THREE.Vector3(0, 1, 0)
  surfaceBob = 0
  ripple = 0
  sloshHz = 0.5 // natural rocking frequency of the surface (a 10 cm globe: about 2.5–3 Hz)
  sloshDamping = 0.01 // 0 = rocks forever, 1 = no rocking at all
  private surfaceVel = new THREE.Vector3()
  /** how fast the surface is rocking right now */
  get surfaceSpeed() {
    return this.surfaceVel.length()
  }
  private bobVel = 0
  private bubbleVel = new THREE.Vector3()
  K = 0 // turbulent kinetic energy (u²/s²)
  get turbulence() {
    return Math.sqrt(this.K)
  }
  /** RMS eddy speed the flakes feel (u/s) */
  get eddySpeed() {
    return Math.sqrt(this.K) * this.eddyAmp
  }

  /** per-mode wave vector (xyz) + phase (w) and amplitude direction (xyz) + turnover (w) */
  readonly modesK = Array.from({ length: MODE_COUNT }, () => new THREE.Vector4())
  readonly modesA = Array.from({ length: MODE_COUNT }, () => new THREE.Vector4())

  // tuning (real-ish values)
  // ---- tunables (see the ?debug panel) ----
  springK = 245 // hand stiffness (1/s²)
  springZeta = 0.45 // under-damped: the globe bounces a little
  pendulumL = 1.25 // glass centre above the hand pivot (u)
  tiltK = 90
  tiltC = 7
  wristTwist = 0.2 // sideways hand move → twist
  glycerin = 50 // %
  flakeDensity = FLAKE_DENSITY // kg/m³
  spinUpCore = 8 // s
  spinUpShell = 0.5 // s
  kFromAccel = 5e-6 // shaking → turbulent energy
  kFromShear = 0.11
  kCap = 1.7
  /** Turbulence dissipates as ε = K^1.5 / L: a hard shake calms within a second, a slow drift lingers. */
  eddyLength = 0.2 // u
  viscousTime = 2 // s, final viscous die-out
  eddyAmp = 0.08 // flake-visible eddy speed per unit of turbulence
  eddyWave = 1.2 // typical eddy wavenumber (lower = bigger swirls)
  secGain = 0 // tea-leaf circulation strength
  kSwirl = 0.039 // shaking → bulk rotation of the liquid
  private swirlAxis = new THREE.Vector3(0, 1, 0)
  private sinceJolt = 99
  /**
   * Slosh: the liquid in the middle lags behind the glass when it is jerked, and returns along the
   * walls. `slosh` is that lag as a velocity in the glass frame (direction = along the shake).
   * This is what throws the snow up when you shake up and down, or sideways when you shake sideways.
   */
  readonly slosh = new THREE.Vector3()
  kSlosh = 1 // how much of the jerk becomes slosh
  sloshTime = 0.32 // s, how long a slosh keeps going

  private prevOmegaC = new THREE.Vector3()
  private tmp = new THREE.Vector3()
  private tmpOmega = new THREE.Vector3()
  private tmpQ = new THREE.Quaternion()
  private euler = new THREE.Euler()

  constructor() {
    this.randomizeModes()
    this.setLiquid(LIQUID_GLYCERIN.classic)
  }

  /** Glycerin share of the liquid (%): thicker and denser liquid → slower snowfall. */
  setLiquid(glycerinPct = this.glycerin) {
    this.glycerin = glycerinPct
    const t = VISCOSITY
    let mu = t[t.length - 1][1]
    for (let i = 1; i < t.length; i++) {
      if (glycerinPct <= t[i][0]) {
        const f = (glycerinPct - t[i - 1][0]) / (t[i][0] - t[i - 1][0])
        mu = t[i - 1][1] + (t[i][1] - t[i - 1][1]) * Math.max(0, f)
        break
      }
    }
    this.mu = mu
    this.rho = 998 + 2.6 * glycerinPct
    // Stokes: v_t = 2 r² (ρp − ρf) g / (9 μ);  τ = 2 r² ρp / (9 μ)
    this.stokesC = ((2 * (this.flakeDensity - this.rho) * 9.81) / (9 * mu)) * 1e-12 * UNITS_PER_METER
    this.tauC = ((2 * this.flakeDensity) / (9 * mu)) * 1e-12
    // spin-up time ∝ 1/√ν; thicker liquid also calms a little sooner
    const nuRel = Math.sqrt(1.76e-3 / mu)
    this.spinUpCore = 8 * nuRel
    this.spinUpShell = 0.5 * nuRel
    this.viscousTime = 2 * (1.76e-3 / mu)
  }

  /** New eddy layout: random directions, A ⟂ k so each mode is divergence-free. */
  randomizeModes() {
    for (let i = 0; i < MODE_COUNT; i++) {
      const k = new THREE.Vector3().randomDirection().multiplyScalar(this.eddyWave * (0.55 + Math.random() * 0.9)) // few, globe-sized eddies
      const a = new THREE.Vector3().randomDirection()
      a.sub(k.clone().normalize().multiplyScalar(a.dot(k.clone().normalize()))).normalize()
      a.multiplyScalar(Math.sqrt(2 / MODE_COUNT)) // RMS speed = eddySpeed // RMS speed ≈ sqrt(K)
      this.modesK[i].set(k.x, k.y, k.z, Math.random() * Math.PI * 2)
      this.modesA[i].set(a.x, a.y, a.z, 0.6 + Math.random() * 0.8)
    }
  }

  /** Instant hand impulse (keyboard / button shake). */
  impulse(v: THREE.Vector3, spin = 0) {
    this.vel.add(v)
    this.rotVel.z += spin
    this.rotVel.y += spin * 0.6 * (Math.random() - 0.5)
  }

  /** A real wrist shake: ~4 Hz back-and-forth for a moment (peak ≈ 2 g at full strength). */
  shake(strength = 1) {
    this.autoT = 0.75
    this.autoA = 1.0 * strength
    this.autoDir = Math.random() < 0.5 ? -1 : 1
  }

  step(dt: number) {
    const sub = Math.max(1, Math.ceil(dt / (1 / 240)))
    const h = dt / sub
    for (let i = 0; i < sub; i++) this.substep(h)

    // eddies turn over faster when energetic
    const U = this.turbulence
    for (let i = 0; i < MODE_COUNT; i++) {
      const k = this.modesK[i]
      const len = Math.hypot(k.x, k.y, k.z)
      k.w += dt * (0.1 + U * len * this.modesA[i].w * 0.2)
    }

    // effective gravity and liquid rotation, expressed in the glass frame
    this.tmpQ.copy(this.quat).invert()
    this.gLocal.copy(this.gravityDir).multiplyScalar(GRAVITY).sub(this.acc).sub(this.deviceAcc).applyQuaternion(this.tmpQ)

    // free surface: a lightly damped oscillator pulled toward "level" (perpendicular to the
    // effective gravity), so it overshoots and keeps rocking after the globe stops
    {
      const up = this.gLocal.clone().normalize().negate()
      const w = this.sloshHz * Math.PI * 2
      const n = Math.max(1, Math.ceil(dt / (1 / 240)))
      const h = dt / n
      // vertical jolts make the whole level heave
      const heave = THREE.MathUtils.clamp((this.gLocal.length() - GRAVITY) / GRAVITY, -2, 2)
      for (let i = 0; i < n; i++) {
        this.surfaceVel.addScaledVector(up.clone().sub(this.surfaceUp), w * w * h)
        this.surfaceVel.multiplyScalar(Math.exp(-2 * this.sloshDamping * w * h))
        if (this.surfaceVel.length() > 14) this.surfaceVel.setLength(14)
        this.surfaceUp.addScaledVector(this.surfaceVel, h).normalize()
        const wb = w * 1.35
        this.bobVel += (-wb * wb * this.surfaceBob - 0.03 * wb * wb * heave) * h
        this.bobVel *= Math.exp(-2 * this.sloshDamping * 1.5 * wb * h)
        this.surfaceBob = THREE.MathUtils.clamp(this.surfaceBob + this.bobVel * h, -0.09, 0.09)
      }
      // chop builds quickly while the surface is moving and takes a second or two to smooth out
      const drive = Math.min(1, this.surfaceVel.length() * 0.1 + Math.abs(this.bobVel) * 0.7 + this.turbulence)
      this.ripple += (drive - this.ripple) * (1 - Math.exp(-dt / (drive > this.ripple ? 0.08 : 0.9)))
    }

    // air bubble: sprung toward "up" along the inside of the glass
    const upLocal = this.gLocal.clone().normalize().negate()
    const bs = Math.max(1, Math.ceil(dt / (1 / 120)))
    for (let i = 0; i < bs; i++) {
      const h = dt / bs
      this.bubbleVel.addScaledVector(upLocal.clone().sub(this.bubbleDir), 70 * h).multiplyScalar(Math.exp(-9 * h))
      this.bubbleDir.addScaledVector(this.bubbleVel, h).normalize()
    }
    const omegaC = this.containerOmega(this.tmp)
    this.shellRelLocal.copy(this.shellOmega).sub(omegaC).applyQuaternion(this.tmpQ)
    this.coreRelLocal.copy(this.coreOmega).sub(omegaC).applyQuaternion(this.tmpQ)

    // Tea-leaf effect: when the liquid spins faster than the glass (spin-down) the bottom
    // boundary layer flows inward and rises up the axis; during spin-up it reverses.
    const wCore = this.coreOmega.length()
    const wCont = omegaC.length()
    const target = THREE.MathUtils.clamp(this.secGain * (wCore - wCont), -0.3, 0.3)
    this.secSpeed += (target - this.secSpeed) * (1 - Math.exp(-dt / 0.4))
    const axisW = wCore > wCont ? this.coreOmega : omegaC
    if (axisW.lengthSq() > 1e-6) {
      const a = this.secAxis.copy(axisW).normalize().applyQuaternion(this.tmpQ)
      if (a.dot(this.gLocal) > 0) a.negate() // the cell is defined relative to "up"
    }
  }

  private containerOmega(out: THREE.Vector3) {
    out.set(this.rotVel.x, this.rotVel.y, this.rotVel.z).add(this.deviceRot)
    out.y += this.spinRate
    return out
  }

  private substep(h: number) {
    // translational spring toward the hand target
    const k = this.springK
    const c = 2 * Math.sqrt(k) * this.springZeta
    // picked up: while a hand holds it (or it shakes itself) the globe is carried a little above the ground
    const carried = this.holding || this.autoT > 0
    let target = this.holding ? this.tmp.copy(this.target) : this.tmp.set(0, 0, 0)
    if (this.autoT > 0 && !this.holding) {
      this.autoT -= h
      const ph = (0.75 - this.autoT) * Math.PI * 2 * 4
      const env = Math.min(1, this.autoT / 0.15)
      target = this.tmp.set(Math.sin(ph) * this.autoA * env * this.autoDir, Math.sin(ph * 2) * this.autoA * 0.25 * env, 0)
    }
    if (carried) target.y = Math.max(0, target.y + this.lift) // the hand cannot push it into the ground
    this.acc.copy(target).sub(this.pos).multiplyScalar(k).addScaledVector(this.vel, -c)
    this.vel.addScaledVector(this.acc, h)
    this.pos.addScaledVector(this.vel, h)
    // the ground stops it, held or not. It lands with a small bounce, and the jolt goes into the liquid
    // like any other knock.
    if (this.pos.y > this.peakSinceLand) this.peakSinceLand = this.pos.y
    if (this.pos.y < 0) {
      const v = this.vel.y
      this.pos.y = 0
      if (v < 0) {
        this.vel.y = -v * 0.2
        this.acc.y += Math.min((-v * 1.2) / h, 420)
        this.landed = Math.max(this.landed, Math.min(1, -v / 1.2))
        this.landedSide = Math.hypot(this.vel.x, this.vel.z) / 1.2
      }
    }

    // pendulum tilt: accelerating the base makes the top lag behind
    const a = this.acc.clone().add(this.deviceAcc)
    const L = this.pendulumL
    const wrist = a.x * this.wristTwist // a sideways hand move also twists the globe a little
    const ax = -this.tiltK * this.rot.x - this.tiltC * this.rotVel.x + (a.z / L) * 0.25
    const az = -this.tiltK * this.rot.z - this.tiltC * this.rotVel.z - (a.x / L) * 0.25
    const ay = -this.tiltK * 0.5 * this.rot.y - this.tiltC * 0.6 * this.rotVel.y + wrist
    this.rotVel.x += ax * h
    this.rotVel.y += ay * h
    this.rotVel.z += az * h
    this.rot.addScaledVector(this.rotVel, h)
    this.rot.x = THREE.MathUtils.clamp(this.rot.x, -0.6, 0.6)
    this.rot.z = THREE.MathUtils.clamp(this.rot.z, -0.6, 0.6)
    this.quat.setFromEuler(this.euler.set(this.rot.x, this.rot.y, this.rot.z))

    // liquid spin-up toward the container (Ekman-like exponential relaxation)
    const omegaC = this.containerOmega(this.tmpOmega)
    // glass drags the outer liquid, which in turn drags the core
    this.shellOmega.lerp(omegaC, 1 - Math.exp(-h / this.spinUpShell))
    this.coreOmega.lerp(this.shellOmega, 1 - Math.exp(-h / this.spinUpCore))
    const shear = this.coreOmega.distanceToSquared(omegaC)
    const angAcc = omegaC.clone().sub(this.prevOmegaC).length() / h
    this.prevOmegaC.copy(omegaC)

    // turbulent energy: produced by acceleration and shear, decays over eddy time
    const accMag = a.length()
    // A shake is never perfectly straight: it leaves the liquid turning as a whole.
    // Each new shake picks its own (mostly upright) axis.
    // (a new shake only — not a lull between the swings of the same one — and the way the liquid still turns, if it
    // still does, is kept: a fresh shake never sends a whirl still going the other way round all at once)
    this.sinceJolt += h
    if (this.K < 0.02 && accMag > 40 && this.sinceJolt > 0.6) {
      this.swirlAxis.set(Math.random() - 0.5, (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random()), Math.random() - 0.5).normalize()
      if (this.coreOmega.length() > 0.3 && this.swirlAxis.dot(this.coreOmega) < 0) this.swirlAxis.negate()
    }
    if (accMag > 40) this.sinceJolt = 0
    this.coreOmega.addScaledVector(this.swirlAxis, accMag * this.kSwirl * h)
    // slosh opposes the acceleration (inertia), in the glass's own frame, and dies away
    const aLocal = a.clone().applyQuaternion(this.tmpQ.copy(this.quat).invert())
    this.slosh.addScaledVector(aLocal, -this.kSlosh * h)
    this.slosh.multiplyScalar(Math.exp(-h / this.sloshTime))
    if (this.slosh.length() > 4) this.slosh.setLength(4)
    if (this.coreOmega.length() > 7) this.coreOmega.setLength(7)
    const P = this.kFromAccel * accMag * accMag + this.kFromShear * shear + 0.002 * angAcc
    const eps = Math.pow(this.K, 1.5) / this.eddyLength + this.K / this.viscousTime
    this.K = Math.min(Math.max(0, this.K + (P - eps) * h), this.kCap)
  }
}
