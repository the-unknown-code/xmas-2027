import { clamp, ease } from '../core/util'
// The animals are puppets: each a handful of tapered limbs (a line from a to b, as thick as ra at
// one end and rb at the other) set out every frame from a skeleton — spine, neck, head, tail and
// legs with real joints. Nothing here knows about the picture: x runs forward, y up from the
// ground, in screen heights at the size of an animal standing among the nearest pines.
//
// How they move follows what animators and gait studies agree on:
// · a leg's cycle is stance (the foot is planted and the body passes over it) then swing (it is
//   lifted and carried forward); the share of the cycle spent planted is the duty factor — more
//   than half in a walk, less in a trot, where there is a moment with no foot down;
// · a gait is the four legs running that same cycle out of step: one after another in a walk
//   (hind, then the fore on the same side, then the other side), diagonal pairs together in a trot;
// · a planted foot does not slide: how far the cycle has gone is read off the distance travelled;
// · chest and hips are two bouncing balls, each highest as its leg passes upright under it, and
//   out of step with each other; the head rides against the chest; the tail follows late;
// · a hare bounds: both hind feet drive, the body flies stretched, the fore feet land one after
//   the other, and the hind feet swing past to land ahead of where the fore feet were;

export type Seg = [ax: number, ay: number, bx: number, by: number, ra: number, rb: number]

const TAU = Math.PI * 2
const fract = (x: number) => x - Math.floor(x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export { ease }

/** two bones from (ax, ay) reaching for (tx, ty): where the joint between them is, and where the far end gets to. `bend` = which way the joint points (±1) */
function reach(ax: number, ay: number, tx: number, ty: number, l1: number, l2: number, bend: number) {
  const dx = tx - ax, dy = ty - ay
  const far = Math.hypot(dx, dy) || 1e-6
  const d = clamp(far, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4)
  const base = Math.atan2(dy, dx)
  const a1 = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1))
  const jx = ax + Math.cos(base + bend * a1) * l1, jy = ay + Math.sin(base + bend * a1) * l1
  return [jx, jy, ax + (dx / far) * d, ay + (dy / far) * d] as const
}

/**
 * Where a foot is, measured from the point on the ground under its joint, at `lp` of its own
 * cycle (0 = it has just come down): planted for `duty` of the cycle, travelling back `span` as
 * the body passes over; then lifted `lift` and carried forward again.
 */
function step(lp: number, duty: number, span: number, lift: number) {
  if (lp < duty) return [span * (0.5 - lp / duty), 0, 0] as const
  const u = (lp - duty) / (1 - duty)
  // (it leaves the ground late and quickly, and comes down gently: the lift peaks before the middle)
  return [span * (-0.5 + ease(u)), lift * Math.sin(Math.PI * Math.pow(u, 0.8)), Math.sin(Math.PI * u)] as const
}

// ————————————————————————————————————————————————— four legs —————————————————————————————————————————————————

export interface Quad {
  /** hip to shoulder, and how high each is */
  L: number; hs: number; hh: number
  chestR: number; rumpR: number
  neckLen: number; neckAng: number; neckR0: number; neckR1: number
  headLen: number; headAng: number; headR: number; snoutR: number
  earLen: number; earR: number
  /** the tail: its joints, whole length, the angle it leaves the rump at (0 = straight back, negative = hanging), how it thickens and thins */
  tailN: number; tailLen: number; tailAng: number; tailR: [number, number, number]
  fUp: number; fLow: number; fPast: number
  thigh: number; shank: number; meta: number
  legR0: number; legR1: number; paw: number
  antlers?: boolean
}
export interface Gait { duty: number; /** distance covered in one cycle */ stride: number; lift: number; /** when each foot comes down: hind left, fore left, hind right, fore right */ at: [number, number, number, number]; bob: number }

export const WALK: Gait = { duty: 0.62, stride: 1, lift: 1, at: [0, 0.25, 0.5, 0.75], bob: 1 }
export const TROT: Gait = { duty: 0.42, stride: 1, lift: 1, at: [0, 0.52, 0.5, 0.02], bob: 1.6 }

export const DEER: Quad = {
  L: 0.08, hs: 0.094, hh: 0.097, chestR: 0.0215, rumpR: 0.0215,
  neckLen: 0.05, neckAng: 1.0, neckR0: 0.0135, neckR1: 0.0085, headLen: 0.033, headAng: -0.28, headR: 0.0105, snoutR: 0.0052,
  earLen: 0.024, earR: 0.0062, tailN: 1, tailLen: 0.017, tailAng: -0.9, tailR: [0.006, 0.0055, 0.004],
  fUp: 0.041, fLow: 0.037, fPast: 0.014, thigh: 0.04, shank: 0.041, meta: 0.031, legR0: 0.0072, legR1: 0.0032, paw: 0.0038,
}
export const STAG: Quad = { ...DEER, L: 0.094, hs: 0.112, hh: 0.113, chestR: 0.027, rumpR: 0.0245, neckLen: 0.056, neckAng: 1.05, neckR0: 0.019, neckR1: 0.011, headLen: 0.038, headR: 0.012, snoutR: 0.006,
  fUp: 0.049, fLow: 0.044, fPast: 0.016, thigh: 0.047, shank: 0.048, meta: 0.036, legR0: 0.0085, legR1: 0.0037, paw: 0.0044, antlers: true }
export const FOX: Quad = {
  L: 0.062, hs: 0.046, hh: 0.046, chestR: 0.0135, rumpR: 0.0125,
  neckLen: 0.021, neckAng: 0.6, neckR0: 0.0115, neckR1: 0.0095, headLen: 0.027, headAng: -0.22, headR: 0.0098, snoutR: 0.0028,
  earLen: 0.0155, earR: 0.006, tailN: 3, tailLen: 0.066, tailAng: -0.35, tailR: [0.006, 0.0135, 0.004],
  fUp: 0.021, fLow: 0.019, fPast: 0.007, thigh: 0.021, shank: 0.021, meta: 0.015, legR0: 0.0058, legR1: 0.003, paw: 0.0036,
}
export const WOLF: Quad = {
  L: 0.086, hs: 0.074, hh: 0.071, chestR: 0.022, rumpR: 0.0175,
  neckLen: 0.03, neckAng: 0.62, neckR0: 0.0185, neckR1: 0.0145, headLen: 0.038, headAng: -0.3, headR: 0.0138, snoutR: 0.0055,
  earLen: 0.0155, earR: 0.0065, tailN: 2, tailLen: 0.06, tailAng: -0.7, tailR: [0.0065, 0.0115, 0.004],
  fUp: 0.034, fLow: 0.031, fPast: 0.011, thigh: 0.034, shank: 0.033, meta: 0.025, legR0: 0.0085, legR1: 0.0046, paw: 0.0052,
}

export interface QuadPose {
  /** how far along the gait's cycle (distance travelled ÷ stride) */
  phase: number
  gait: Gait
  /** stride and lift for this animal (the gait's are multiplied by these) */
  stride: number; lift: number
  /** 0 walking … 1 standing square */
  stand?: number
  /** the neck raised (+) or lowered (−), in radians; the head tipped up (+) or down */
  neck?: number; head?: number
  /** 0 … 1: muzzle to the sky, jaws apart */
  howl?: number
  /** the ears turned (−1 back … 1 pricked forward); the tail lifted */
  ears?: number; tail?: number
  time: number
}

export function quadruped(q: Quad, p: QuadPose): Seg[] {
  const out: Seg[] = []
  const g = p.gait, stand = p.stand ?? 0, moving = 1 - stand
  const howl = p.howl ?? 0
  const span = g.stride * p.stride * g.duty
  // chest and hips: each highest as a leg of its pair stands upright under it
  const bobAt = (first: number) => Math.cos(2 * TAU * (p.phase - first - g.duty / 2)) * 0.0045 * g.bob * (q.hs / 0.09) * moving
  const bobF = bobAt(g.at[1]), bobH = bobAt(g.at[0])
  const sx = q.L / 2, sy = q.hs + bobF + howl * 0.004
  const hx = -q.L / 2, hy = q.hh + bobH - howl * 0.006
  // the far legs first (they are behind the body), then the trunk, then the near legs
  const leg = (i: number, far: boolean) => {
    const fore = i % 2 === 1
    const [fx, fy, air] = step(fract(p.phase - g.at[i]), g.duty, span, g.lift * p.lift)
    const shift = far ? 0.3 * (fore ? q.fPast : q.meta) : 0
    const gx = (fore ? sx : hx) + shift
    // standing square: fore feet under the shoulder, hind feet a little behind the hip
    const tx = gx + mix(fx + (fore ? 0 : -0.1 * q.meta), fore ? 0.002 : -0.25 * q.meta, stand)
    const ty = fy * moving
    const lift = air * moving
    if (fore) {
      const jy = sy - q.chestR * 0.35
      // the pastern stands on the hoof, and trails as the foot is carried forward
      const pa = -0.15 - lift * 0.9
      const wx = tx + Math.sin(pa) * q.fPast, wy = ty + Math.cos(pa) * q.fPast
      const [ex, ey, kx, ky] = reach(gx, jy, wx, wy, q.fUp, q.fLow, -1)
      const dx = tx - wx, dy = ty - wy // (if the leg is at full stretch the hoof follows the wrist)
      out.push([gx, jy, ex, ey, q.legR0 * 1.25, q.legR0 * 0.8], [ex, ey, kx, ky, q.legR0 * 0.78, q.legR1 * 1.05], [kx, ky, kx + dx, ky + dy, q.legR1, q.paw])
    } else {
      const jy = hy - q.rumpR * 0.2
      // the hock is behind and above the foot — further behind while the foot trails
      const ma = -0.42 - lift * 0.75
      const kx0 = tx + Math.sin(ma) * q.meta, ky0 = ty + Math.cos(ma) * q.meta
      const [ex, ey, kx, ky] = reach(gx, jy, kx0, ky0, q.thigh, q.shank, 1)
      out.push([gx, jy, ex, ey, q.rumpR * 0.62, q.legR0 * 1.05], [ex, ey, kx, ky, q.legR0, q.legR1 * 1.15], [kx, ky, kx + (tx - kx0), ky + (ty - ky0), q.legR1 * 1.05, q.paw])
    }
  }
  leg(2, true); leg(3, true)
  out.push([hx, hy, sx, sy, q.rumpR, q.chestR])
  out.push([hx + q.L * 0.3, mix(hy, sy, 0.3) - q.rumpR * 0.18, sx - q.L * 0.25, mix(hy, sy, 0.75) - q.chestR * 0.2, q.rumpR * 0.9, q.chestR * 0.92]) // belly
  // neck and head: the head rides against the chest's bounce
  const na = q.neckAng + (p.neck ?? 0) - bobF * 6 + howl * (1.25 - q.neckAng)
  const nx0 = sx + q.chestR * 0.45, ny0 = sy + q.chestR * 0.4
  const nx = nx0 + Math.cos(na) * q.neckLen, ny = ny0 + Math.sin(na) * q.neckLen
  out.push([nx0 - q.chestR * 0.3, ny0 - q.chestR * 0.25, nx, ny, q.neckR0, q.neckR1])
  const ha = q.headAng + (p.head ?? 0) + (p.neck ?? 0) * 0.35 + howl * (1.15 - q.headAng) + Math.sin(p.time * 33) * 0.02 * howl
  const hdx = Math.cos(ha), hdy = Math.sin(ha)
  if (howl > 0.3) {
    // jaws apart
    const open = (howl - 0.3) / 0.7 * 0.3
    out.push([nx, ny, nx + Math.cos(ha + open * 0.4) * q.headLen, ny + Math.sin(ha + open * 0.4) * q.headLen, q.headR, q.snoutR * 0.8])
    out.push([nx, ny, nx + Math.cos(ha - open) * q.headLen * 0.82, ny + Math.sin(ha - open) * q.headLen * 0.82, q.headR * 0.8, q.snoutR * 0.6])
  } else out.push([nx, ny, nx + hdx * q.headLen, ny + hdy * q.headLen, q.headR, q.snoutR])
  // ears: on the back of the skull, one a little behind the other
  const ea = ha + 1.75 - (p.ears ?? 0) * 0.45 + howl * 0.7
  for (const k of [0, 1]) {
    const bx = nx - hdx * q.headR * 0.25 - hdy * q.headR * 0.55, by = ny - hdy * q.headR * 0.25 + hdx * q.headR * 0.55
    const a = ea + (k ? 0.42 : 0)
    out.push([bx, by, bx + Math.cos(a) * q.earLen, by + Math.sin(a) * q.earLen, q.earR, q.earR * 0.12])
  }
  if (q.antlers) {
    // a beam swept up and back from the brow, tines standing off it; the far antler a little ahead
    for (const k of [0, 1]) {
      const bx = nx - hdy * q.headR * 0.7 + k * 0.004, by = ny + hdx * q.headR * 0.7
      const a0 = ha + 1.9 - k * 0.22
      const m1x = bx + Math.cos(a0) * 0.03, m1y = by + Math.sin(a0) * 0.03
      const m2x = m1x + Math.cos(a0 - 0.55) * 0.032, m2y = m1y + Math.sin(a0 - 0.55) * 0.032
      out.push([bx, by, m1x, m1y, 0.0032, 0.0026], [m1x, m1y, m2x, m2y, 0.0026, 0.0012])
      out.push([bx + Math.cos(a0) * 0.008, by + Math.sin(a0) * 0.008, bx + Math.cos(a0) * 0.008 + Math.cos(a0 - 1.25) * 0.018, by + Math.sin(a0) * 0.008 + Math.sin(a0 - 1.25) * 0.018, 0.0024, 0.001])
      out.push([m1x, m1y, m1x + Math.cos(a0 + 0.55) * 0.022, m1y + Math.sin(a0 + 0.55) * 0.022, 0.0023, 0.001])
      if (!k) out.push([mix(m1x, m2x, 0.55), mix(m1y, m2y, 0.55), mix(m1x, m2x, 0.55) + Math.cos(a0 + 0.3) * 0.018, mix(m1y, m2y, 0.55) + Math.sin(a0 + 0.3) * 0.018, 0.002, 0.001])
    }
  }
  // the tail: each joint follows the one before it, late
  {
    let x = hx - q.rumpR * 0.75, y = hy + q.rumpR * 0.25
    let a = Math.PI - q.tailAng - (p.tail ?? 0) // straight back is π; a hanging tail turns down from there
    const n = q.tailN, each = q.tailLen / n
    for (let i = 0; i < n; i++) {
      a += Math.sin(2 * TAU * p.phase - 1.1 - i * 0.9) * 0.1 * moving * (i + 1) + Math.sin(p.time * 1.3 + i) * 0.03
      const r0 = i === 0 ? q.tailR[0] : mix(q.tailR[1], q.tailR[2], (i - 0.5) / Math.max(1, n - 1)) * (i === 1 ? 1 : 1)
      const r1 = i === n - 1 ? q.tailR[2] : q.tailR[1]
      const nx2 = x + Math.cos(a) * each, ny2 = y + Math.sin(a) * each
      out.push([x, y, nx2, ny2, n === 1 ? q.tailR[0] : r0, n === 1 ? q.tailR[2] : r1])
      x = nx2; y = ny2
      a += n > 1 ? 0.12 : 0
    }
  }
  leg(0, false); leg(1, false)
  return out
}

// ————————————————————————————————————————————————— the hare —————————————————————————————————————————————————

export const HARE_BOUND = 0.15 // how far one bound carries it

export interface HarePose { /** how far through the bound (0 = the hind feet have just landed) */ phase: number; /** 0 bounding … 1 sitting up */ sit: number; /** ears: −1 laid back … 1 up */ ears: number; time: number; /** how big the bounds are (1 = a full run) */ size?: number }

export function hare(p: HarePose): Seg[] {
  const out: Seg[] = []
  const sit = p.sit, run = 1 - sit, size = p.size ?? 1
  const ph = fract(p.phase)
  const D = HARE_BOUND * size
  // in the air between the hind feet leaving (0.4) and the fore feet landing (0.8)
  const air = ph > 0.4 && ph < 0.8 ? Math.sin(Math.PI * (ph - 0.4) / 0.4) : 0
  const arc = air * 0.034 * size * run
  // nose up as it drives off, level in the air, nose down onto the fore feet, gathered under itself after
  const pitch = mix(0.36 * Math.cos(TAU * (ph - 0.3)) * size, 0.78, sit)
  const stretch = mix(1 + 0.16 * Math.sin(TAU * (ph - 0.35)) * size, 0.92, sit)
  const L = 0.046 * stretch
  const cy = mix(0.036, 0.04, sit) + arc
  const c = Math.cos(pitch), s = Math.sin(pitch)
  const hx = -L / 2 * c, hy = cy - L / 2 * s, sx = L / 2 * c, sy = cy + L / 2 * s
  // hind feet: down for the first 0.4 of the bound, then swung far forward, past where the fore feet stood
  const hind = (late: number, far: boolean) => {
    const lp = fract(ph - late)
    const duty = 0.4, land = 0.034
    let fx: number, fy: number, heel: number // heel: 0 the long foot lies flat … 1 it stands on its toes
    if (lp < duty) { const u = lp / duty; fx = land - D * duty * u; fy = 0; heel = ease((u - 0.45) / 0.55) }
    else { const u = (lp - duty) / (1 - duty); fx = mix(land - D * duty, land, ease((u - 0.4) / 0.6)) - 0.02 * Math.sin(Math.PI * Math.min(1, u / 0.6)); fy = arc * 0.8 + 0.012 * Math.sin(Math.PI * u); heel = 1 - ease((u - 0.6) / 0.4) }
    fx = mix(fx, hx + 0.02, sit) + (far ? 0.006 : 0); fy *= run; heel *= run
    const fa = Math.PI - heel * 1.25 // the foot runs back from the toes, and tips up as it pushes
    const kx0 = fx + Math.cos(fa) * 0.03, ky0 = fy + Math.sin(fa) * 0.03 + 0.003
    const [ex, ey, kx, ky] = reach(hx, hy, kx0, ky0, 0.027, 0.03, 1)
    out.push([hx, hy, ex, ey, 0.0135, 0.0065], [ex, ey, kx, ky, 0.006, 0.0038], [kx, ky, kx + (fx - kx0), ky + (fy - (ky0 - 0.003)) , 0.0038, 0.0032])
  }
  // fore feet: down briefly (0.8 … 1.0), one after the other, then reaching out ahead
  const fore = (late: number, far: boolean) => {
    const lp = fract(ph - 0.8 - late)
    const duty = 0.22, land = L / 2 + 0.022
    let fx: number, fy: number
    if (lp < duty) { fx = land - D * duty * (lp / duty); fy = 0 }
    else { const u = (lp - duty) / (1 - duty); fx = mix(land - D * duty, land, ease(u)) + 0.012 * Math.sin(Math.PI * u); fy = arc * 0.85 + 0.012 * Math.sin(Math.PI * u) + 0.004 }
    fx = mix(fx, sx + 0.004, sit) + (far ? 0.005 : 0); fy *= run
    const [ex, ey, kx, ky] = reach(sx, sy - 0.004, fx, fy + 0.003, 0.019, 0.021, -1)
    out.push([sx, sy - 0.004, ex, ey, 0.0058, 0.0038], [ex, ey, kx, ky - 0.001, 0.0036, 0.0028])
  }
  hind(0.03, true); fore(0.07, true)
  out.push([hx, hy, sx, sy, 0.0205, 0.0145])
  out.push([hx - 0.016 * c + 0.004 * s, hy - 0.016 * s + 0.002, hx - 0.017 * c + 0.004 * s, hy - 0.017 * s + 0.003, 0.0075, 0.0075]) // scut
  // head, held level whatever the body does
  const na = mix(0.55, 1.15, sit) + pitch * 0.5
  const nx = sx + Math.cos(na) * 0.019, ny = sy + Math.sin(na) * 0.019
  out.push([sx, sy, nx, ny, 0.012, 0.011])
  const ha = -0.18 + Math.sin(p.time * 9) * 0.03 * sit // (its nose works when it sits)
  out.push([nx, ny, nx + Math.cos(ha) * 0.015, ny + Math.sin(ha) * 0.015, 0.0112, 0.0062])
  // ears: long; up when it listens, laid along its back when it runs
  const ea = mix(2.75, 1.45, clamp(p.ears * 0.5 + 0.5))
  for (const k of [0, 1]) {
    const a = ea + (k ? 0.3 : 0) + Math.sin(p.time * 2.3 + k * 2) * 0.05 * sit
    const bx = nx - 0.004, by = ny + 0.008
    out.push([bx, by, bx + Math.cos(a) * 0.036, by + Math.sin(a) * 0.036, 0.0046, 0.003])
  }
  hind(0, false); fore(0, false)
  return out
}

// ————————————————————————————————————————————————— the owl —————————————————————————————————————————————————

/** the owl in flight, side on, going +x: body level, head forward, wings beating (`flap` 0 … 1 a stroke) */
export function owlFlying(p: { flap: number; tilt: number }): Seg[] {
  const out: Seg[] = []
  const c = Math.cos(p.tilt), s = Math.sin(p.tilt)
  const R = (x: number, y: number): [number, number] => [x * c - y * s, 0.04 + x * s + y * c]
  const seg = (ax: number, ay: number, bx: number, by: number, ra: number, rb: number) => { const a = R(ax, ay), b = R(bx, by); out.push([a[0], a[1], b[0], b[1], ra, rb]) }
  seg(-0.022, -0.002, 0.016, 0.004, 0.016, 0.017) // body
  seg(-0.022, -0.002, -0.042, -0.006, 0.009, 0.004) // tail
  seg(0.028, 0.01, 0.0285, 0.0105, 0.0165, 0.0165) // head
  seg(-0.006, -0.012, -0.016, -0.02, 0.003, 0.003) // feet, tucked
  // the wings: down hard, up easy; the far one a little behind and shorter
  for (const [lag, k] of [[0.12, 0.8], [0, 1]]) {
    const w = Math.sin((p.flap - lag) * Math.PI * 2)
    const ex = -0.006, ey = 0.006 + w * 0.032 * k, tx = -0.03, ty = 0.008 + w * 0.07 * k + Math.max(0, -w) * 0.01
    seg(0.004, 0.008, ex, ey, 0.009, 0.007)
    seg(ex, ey, tx, ty, 0.007, 0.002)
  }
  return out
}

export interface OwlSitting { /** −1 … 1: the head turned left or right */ turn: number; /** 0 … 1: sunk down, about to go (or just landed) */ crouch: number; time: number }

export function owlSitting(p: OwlSitting): Seg[] {
  const out: Seg[] = []
  const low = p.crouch * 0.008
  const breathe = Math.sin(p.time * 1.1) * 0.0006
  out.push([0, 0.014, 0, 0.05 - low, 0.019 + breathe, 0.0178])
  out.push([0.003, 0.014, 0.007, -0.014, 0.009, 0.006]) // tail
  for (const sg of [-1, 1]) out.push([sg * 0.007, 0.004, sg * 0.008, 0, 0.0035, 0.004]) // feet
  const hx = p.turn * 0.0045, hy = 0.067 - low * 1.3
  out.push([hx, hy, hx, hy + 0.0005, 0.0172, 0.0172])
  // ear tufts: as the head turns, one comes forward and the other is hidden
  for (const sg of [-1, 1]) {
    const tx = hx + sg * 0.0105 * (1 - 0.35 * Math.abs(p.turn)) + p.turn * 0.004
    out.push([tx, hy + 0.012, tx + sg * 0.0035, hy + 0.0225, 0.0042, 0.0012])
  }
  // the beak, seen only in profile
  if (Math.abs(p.turn) > 0.4) out.push([hx + Math.sign(p.turn) * 0.015, hy - 0.002, hx + Math.sign(p.turn) * 0.02, hy - 0.006, 0.003, 0.001])
  return out
}
