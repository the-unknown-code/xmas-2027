import * as THREE from 'three/webgpu'
import { atan, clamp, cross, dFdx, dFdy, float, mix, positionView, smoothstep, step, time, uniform, uv, vec3 } from 'three/tsl'
import { groundHeight } from '../core/dims'
import { type Rand, type SceneFrame } from './shared'
import { IdleBeat, IDLE_BUSINESS, keys } from './idle-business'
import { mergeByMaterial } from '../render/merge-by-material'

/** the crooked clock (the home scene): how many degrees of spin move a hand one step, how long midnight holds before the
 *  Nightmare comes (s), the bats that burst out at midnight */
export const CROOKED = { step: 50, stepsPerSecond: 1.4, batBurst: 1, bats: 120, midnight: 2, dark: 1.15, hold: 0.6 }
/** the clockwork inside: pendulum beats a second, seconds a blow when it strikes the hour, how bright its iron, how
 *  dramatic its light (0: soft from above … 1: hard, from low down), the cold glow behind it */
export const CLOCK_GEARS = {
  tick: 1, strike: 0.5, tone: uniform(0.38), drama: uniform(0.75), glow: uniform(0.7),
  /** how thick the wheels and pinions are (× as built; rebuilds); the colour of the wheels, of the pinions, of the iron (frame,
   *  anchor, hammer, arbors) */
  /** how big the whole movement is (× as built), how many more wheels are geared into it (each driven by one it meshes
   *  with), how big those are (×) — all three rebuild it */
  size: 1.3, extra: 6, extraSize: 1,
  thick: 1, wheel: uniform(new THREE.Color(1, 1, 1)), pinion: uniform(new THREE.Color(0.62, 0.62, 0.62)), iron: uniform(new THREE.Color(0.07, 0.07, 0.07)),
}
/** the two great hands outside the glass: their size, how much they bend round it, how much the minute hand snakes (S)
 *  (next build); how far out from the glass, how far above its middle they turn (degrees); how far a spin drags them
 *  round (s), at most (degrees), and how quickly they come back to the front */
export const CLOCK_HANDS = { size: 1.15, curve: 1, bend: 1, out: 0.04, up: 4, drag: 0.35, most: 40, back: 2.5 }
/** the frosted dial behind the hands, breathed onto the glass so the wheels behind go milky and the hands stand out:
 *  how thick (its opacity), its colour, how big round (× the minute hand, up to FROST_MAX), how soft its edge, how patchy, how fast it drifts */
export const CLOCK_FROST = { amount: uniform(0.62), color: uniform(new THREE.Color(0.86, 0.86, 0.86)), size: uniform(1.22), soft: uniform(0.4), patchy: uniform(0.45), drift: uniform(0.04) }
/** a spider's web cracked into the frost on the glass, a paper bat caught in it: on, how strong, how big round (world
 *  units, up to WEB_MAX), where on the glass (degrees across, up), how many spokes, how many rings, how much each thread
 *  sags between spokes, how thick the threads, their colour; the bat */
export const CLOCK_WEB = {
  on: true, amount: uniform(0.85), size: uniform(0.42), across: 26, up: 22, spokes: uniform(9), rings: uniform(7), sag: uniform(0.14),
  width: uniform(0.016), color: uniform(new THREE.Color(0.93, 0.93, 0.93)), bat: true,
}
const WEB_MAX = 0.7
const FROST_MAX = 1.8 // (the disc is built this big round (× the minute hand); \`size\` draws it smaller inside that)

// ---------------------------------------------------------------------------------------------------------------- looks

/** its own light, from the upper left in front, every facet a step lighter or darker by how it turns; and, as `drama`
 *  rises, a hard light from low on the right instead (footlights: long dark faces, bright edges) */
const LIGHT = vec3(-0.42, 0.5, 0.76).normalize(), LOW = vec3(0.72, -0.62, 0.3).normalize()
function mat(albedo: any, side: THREE.Side = THREE.FrontSide, dramatic = false) {
  const m = new THREE.MeshBasicNodeMaterial({ side })
  const n = cross(dFdx(positionView), dFdy(positionView)).normalize()
  const soft = clamp(n.dot(LIGHT), 0, 1).mul(0.75).add(0.32)
  m.colorNode = albedo.mul(dramatic ? mix(soft, clamp(n.dot(LOW), 0, 1).mul(1.7).add(0.05), CLOCK_GEARS.drama) : soft); m.fog = false
  return m
}
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

// ----------------------------------------------------------------------------------------------------------- geometry

/** a crooked bar: a tube along a wandering curve, tapering toward its tip */
function curl(from: THREE.Vector3, dir: THREE.Vector3, len: number, r0: number, curlAmt: number, r: () => number, segs = 9) {
  const pts: THREE.Vector3[] = [from.clone()]
  const d = dir.clone().normalize(), side = new THREE.Vector3(-d.y, d.x, 0.3 * (r() - 0.5)).normalize()
  let p = from.clone()
  for (let i = 1; i <= segs; i++) {
    const t = i / segs
    d.applyAxisAngle(new THREE.Vector3(0, 0, 1), (r() - 0.5) * 0.35 + curlAmt * t * t * 1.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.4)
    p = p.clone().addScaledVector(d, len / segs).addScaledVector(side, Math.sin(t * 3) * 0.004)
    pts.push(p)
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs * 4, r0, 6, false)
  const a = tube.getAttribute('position'), rings = segs * 4 + 1, per = 7
  const path = new THREE.CatmullRomCurve3(pts)
  for (let i = 0; i < rings; i++) {
    const c = path.getPoint(i / (rings - 1)), s = 1 - 0.6 * (i / (rings - 1))
    for (let j = 0; j < per; j++) { const k = i * per + j; a.setXYZ(k, c.x + (a.getX(k) - c.x) * s, c.y + (a.getY(k) - c.y) * s, c.z + (a.getZ(k) - c.z) * s) }
  }
  return tube
}

/** a spiral, as a flat strip (its outline): from the middle out, `turns` times round, `w` wide */
function spiralPts(cx: number, cy: number, R: number, w: number, turns: number) {
  const N = Math.round(turns * 28), A = turns * Math.PI * 2, out: THREE.Vector2[] = [], back: THREE.Vector2[] = []
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * A, r = w + (R - w) * (i / N), h = (w / 2) * (0.5 + 0.5 * i / N)
    out.push(new THREE.Vector2(cx + Math.cos(a) * (r + h), cy + Math.sin(a) * (r + h))); back.push(new THREE.Vector2(cx + Math.cos(a) * (r - h), cy + Math.sin(a) * (r - h)))
  }
  return new THREE.Shape([...out, ...back.reverse()])
}

/** one wheel of the train, `N` teeth of module `m` (pitch radius m·N/2), tooth k centred at angle k·2π/N, so two that
 *  mesh can be set to mesh: a wheel's teeth pointed ogives, its spokes bent into S-curls; a pinion a star of deep leaves;
 *  the escape wheel's teeth hooked, leaning forward, like claws */
function wheelGeo(N: number, m: number, kind: 'wheel' | 'pinion' | 'escape', depth: number) {
  const r = (m * N) / 2, s = (Math.PI * 2) / N, pts: THREE.Vector2[] = []
  const P = (a: number, rad: number) => pts.push(new THREE.Vector2(Math.cos(a) * rad, Math.sin(a) * rad))
  for (let k = 0; k < N; k++) {
    const c = k * s
    if (kind === 'escape') { const tip = r, root = r * 0.8; P(c - 0.5 * s, root); P(c + 0.22 * s, tip); P(c + 0.3 * s, tip - (tip - root) * 0.18); P(c + 0.08 * s, root) }
    else {
      const tip = r + m * (kind === 'pinion' ? 1.1 : 1), root = r - m * (kind === 'pinion' ? 1.4 : 1.25), half = kind === 'pinion' ? 0.24 : 0.21
      P(c - 0.5 * s, root); P(c - half * s, root); P(c - half * 0.95 * s, r); P(c - half * 0.6 * s, tip - m * 0.3); P(c, tip); P(c + half * 0.6 * s, tip - m * 0.3); P(c + half * 0.95 * s, r); P(c + half * s, root)
    }
  }
  const sh = new THREE.Shape(pts)
  if (kind !== 'pinion' && r > 0.07) {
    const n = kind === 'escape' ? 5 : r > 0.17 ? 6 : 4, rIn = r * 0.22, rOut = r * (kind === 'escape' ? 0.66 : 0.74)
    const bend = (t: number) => Math.sin(t * Math.PI * 2) * 0.22 // (each spoke's S)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, w = ((Math.PI * 2) / n) * 0.66, win: THREE.Vector2[] = []
      for (let i = 0; i <= 10; i++) { const t = i / 10, rad = rIn + (rOut - rIn) * t; win.push(new THREE.Vector2(Math.cos(a + bend(t)) * rad, Math.sin(a + bend(t)) * rad)) }
      for (let i = 1; i < 8; i++) { const b = a + (i / 8) * w; win.push(new THREE.Vector2(Math.cos(b) * rOut, Math.sin(b) * rOut)) }
      for (let i = 10; i >= 0; i--) { const t = i / 10, rad = rIn + (rOut - rIn) * t; win.push(new THREE.Vector2(Math.cos(a + w + bend(t)) * rad, Math.sin(a + w + bend(t)) * rad)) }
      for (let i = 7; i > 0; i--) { const b = a + (i / 8) * w; win.push(new THREE.Vector2(Math.cos(b) * rIn, Math.sin(b) * rIn)) }
      sh.holes.push(new THREE.Path(win))
    }
  }
  return new THREE.ExtrudeGeometry(sh, { depth: depth * Math.max(0.05, CLOCK_GEARS.thick), bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 4 })
}

/** how a driven wheel (Ng teeth) stands when its driver (Nd teeth, turned to `ad`) meshes with it along the line from
 *  driver to driven at angle `d`: a tooth of the one always in a gap of the other */
const mesh = (ad: number, Nd: number, Ng: number, d: number) => d + Math.PI - Math.PI / Ng + ((d - ad) * Nd) / Ng

// -------------------------------------------------------------------------------------------------------------- scene

/**
 * The home scene: a clock's movement standing bare in the snow, its iron gone black — the real thing: the going train of
 * an old thirty-hour longcase (main wheel 70 → centre pinion 10; centre wheel 60 → third pinion 8; third wheel 56 →
 * escape pinion 7; escape wheel 30), let on half a tooth at each beat of the pendulum by its anchor; the motion work in
 * front (cannon pinion 12 → minute wheel 36, minute pinion 6 → hour wheel 24: twelve to one); and its strike train on the
 * right (pin wheel 64 → warning pinion 8, warning wheel 48 → fly pinion 8, the fly's vanes whirling) whose pins lift the
 * hammer onto a bell, once for each hour. All held up on crooked iron bars, lit hard from below, a cold glow behind.
 * Outside the glass, its two great hands. Turned by the globe — at midnight the bell tolls and the Nightmare comes (see
 * the experience).
 */
export function crookedClock(r: Rand) {
  const g = new THREE.Group()
  const C = CROOKED, GR = CLOCK_GEARS, R = rand(7), Z = -0.3
  const ironM = mat(GR.iron, THREE.FrontSide, true)
  const wheelM = mat(GR.wheel.mul(GR.tone), THREE.FrontSide, true), pinionM = mat(GR.pinion.mul(GR.tone), THREE.FrontSide, true)
  // (the whole movement in one group: like the hands, it does not turn with the globe — dragged a little, it eases back)
  const works = new THREE.Group(); g.add(works)
  // (and inside it, the movement itself, made bigger or smaller about a point low down, so it still stands in the snow)
  const mech = new THREE.Group(), PIV = new THREE.Vector3(0, -0.25, -0.3); mech.scale.setScalar(GR.size); mech.position.copy(PIV).multiplyScalar(1 - GR.size); works.add(mech)
  const arbors: THREE.Group[] = [] // (each turns as one: its rod, wheels, pinions, pins merged into one draw a material)
  const V = (x: number, y: number) => new THREE.Vector2(x, y)
  const at = (o: THREE.Vector2, deg: number, d: number) => V(o.x + Math.cos((deg * Math.PI) / 180) * d, o.y + Math.sin((deg * Math.PI) / 180) * d)
  const dir = (a: THREE.Vector2, b: THREE.Vector2) => Math.atan2(b.y - a.y, b.x - a.x)

  // ---- where each arbor stands (two that mesh: their pitch radii apart)
  const mA = 0.0075, mB = 0.007, mC = 0.005, mD = 0.005, mE = 0.008, mS = 0.006, mF = 0.005
  const M = V(-0.42, -0.2), Cc = at(M, 25, (mA * (70 + 10)) / 2), T = at(Cc, 75, (mB * (60 + 8)) / 2), E = at(T, 20, (mC * (56 + 7)) / 2)
  const rE = 0.12, A = V(E.x, E.y + rE + 0.05) // (the anchor's pivot, over the escape wheel)
  const Mw = at(Cc, -35, (mD * (12 + 36)) / 2)
  const Pw = V(0.42, -0.2), W = at(Pw, 110, (mS * (64 + 8)) / 2), F = at(W, 70, (mF * (48 + 8)) / 2)
  
  /** an arbor: its rod from back to front, and on it its wheels and pinions at their depths */
  const arbor = (p: THREE.Vector2, z0: number, z1: number) => {
    const o = new THREE.Group(); o.position.set(p.x, p.y, Z)
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, z1 - z0, 8), ironM); rod.rotation.x = Math.PI / 2; rod.position.z = (z0 + z1) / 2
    o.add(rod); mech.add(o); arbors.push(o); return o
  }
  const put = (o: THREE.Group, geo: THREE.BufferGeometry, z: number, m: THREE.Material) => { const w = new THREE.Mesh(geo, m); w.position.z = z; o.add(w); return w }
  // the going train
  const aM = arbor(M, -0.1, 0.0); put(aM, wheelGeo(70, mA, 'wheel', 0.014), -0.035, wheelM)
  { const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24, 1, true), ironM); barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.075; aM.add(barrel) }
  const aC = arbor(Cc, -0.06, 0.15); put(aC, wheelGeo(10, mA, 'pinion', 0.03), -0.045, pinionM); put(aC, wheelGeo(60, mB, 'wheel', 0.014), 0, wheelM)
  put(aC, wheelGeo(12, mD, 'pinion', 0.02), 0.09, pinionM)
  const aH = new THREE.Group(); aH.position.set(Cc.x, Cc.y, Z); put(aH, wheelGeo(24, mE, 'wheel', 0.012), 0.125, wheelM); mech.add(aH) // (the hour wheel: on a pipe round the centre arbor)
  const aT = arbor(T, -0.06, 0.06); put(aT, wheelGeo(8, mB, 'pinion', 0.03), -0.01, pinionM); put(aT, wheelGeo(56, mC, 'wheel', 0.012), 0.03, wheelM)
  const aE = arbor(E, -0.06, 0.09); put(aE, wheelGeo(7, mC, 'pinion', 0.03), 0.02, pinionM); put(aE, wheelGeo(30, (rE * 2) / 30, 'escape', 0.01), 0.065, wheelM)
  const aMw = arbor(Mw, 0.07, 0.15); put(aMw, wheelGeo(36, mD, 'wheel', 0.012), 0.09, wheelM); put(aMw, wheelGeo(6, mE, 'pinion', 0.022), 0.115, pinionM)
  // the anchor: a crooked yoke over the escape wheel, its two pallets hooked down into the teeth, seven and a half apart
  const aA = arbor(A, -0.1, 0.09)
  {
    const py = E.y - A.y + Math.sin(Math.PI / 4) * rE * 0.92, px = Math.cos(Math.PI / 4) * rE * 0.92, yoke = new THREE.Shape()
    yoke.moveTo(-px - 0.012, py); yoke.quadraticCurveTo(-px * 0.7, 0.03, 0, 0.018); yoke.quadraticCurveTo(px * 0.7, 0.03, px + 0.012, py)
    yoke.lineTo(px + 0.004, py - 0.03); yoke.lineTo(px - 0.012, py + 0.004); yoke.quadraticCurveTo(px * 0.5, -0.006, 0, -0.012); yoke.quadraticCurveTo(-px * 0.5, -0.006, -px + 0.012, py + 0.004)
    yoke.lineTo(-px - 0.004, py - 0.03); yoke.closePath()
    put(aA, new THREE.ExtrudeGeometry([yoke, spiralPts(0, 0.03, 0.03, 0.007, 1.6)], { depth: 0.012, bevelEnabled: false, curveSegments: 8 }), 0.06, ironM)
  }
  // the strike train
  const aP = arbor(Pw, -0.07, 0.01); put(aP, wheelGeo(64, mS, 'wheel', 0.014), -0.035, wheelM)
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, pin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 6), ironM); pin.rotation.x = Math.PI / 2; pin.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, -0.005); aP.add(pin) }
  const aW = arbor(W, -0.07, 0.04); put(aW, wheelGeo(8, mS, 'pinion', 0.03), -0.045, pinionM); put(aW, wheelGeo(48, mF, 'wheel', 0.012), 0.005, wheelM)
  const aF = arbor(F, -0.03, 0.08); put(aF, wheelGeo(8, mF, 'pinion', 0.03), -0.005, pinionM)
  for (const sd of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.004, 0.045), ironM); v.position.set(sd * 0.035, 0, 0.055); aF.add(v) } // (the fly: two vanes, braking it on the air)
  for (const o of [...arbors, aH]) mergeByMaterial(o) // (fewer draws: an arbor's parts never move apart)

  // ---- the frame: crooked iron bars from pivot to pivot behind it all, a bridge in front over the motion work, and two
  // posts down into the snow
  const bar = (ps: THREE.Vector2[], z: number, w = 0.009) => {
    const pts = ps.map((p, i) => new THREE.Vector3(p.x + (i % 2 ? 0.015 : -0.01), p.y, Z + z))
    mech.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), ps.length * 10, w, 6), ironM))
  }
  bar([M, Cc, T, E, A], -0.1); bar([A, V(0.36, 0.32), Pw], -0.1); bar([Pw, W, F], -0.075); bar([Cc, Mw], 0.15, 0.007)
  for (const p of [M, Pw]) { const gy = PIV.y + (groundHeight(p.x * GR.size, Z - 0.1) - 0.06 - PIV.y) / GR.size; mech.add(new THREE.Mesh(curl(new THREE.Vector3(p.x, gy, Z - 0.1), new THREE.Vector3(0, 1, 0), p.y - gy, 0.016, 0, R, 8), ironM)) }
  // ---- more wheels geared in, each driven by one it meshes with (same module, same plane), kept clear of the others
  // in that plane and inside the glass
  type Gear = { p: THREE.Vector2, N: number, m: number, z: number, o: THREE.Group }
  const drivers: Gear[] = [{ p: M, N: 70, m: mA, z: -0.035, o: aM }, { p: Cc, N: 60, m: mB, z: 0, o: aC }, { p: T, N: 56, m: mC, z: 0.03, o: aT }, { p: Pw, N: 64, m: mS, z: -0.035, o: aP }, { p: W, N: 48, m: mF, z: 0.005, o: aW }, { p: Mw, N: 36, m: mD, z: 0.09, o: aMw }]
  const taken: { p: THREE.Vector2, r: number, z: number }[] = [
    ...drivers.map((d) => ({ p: d.p, r: (d.m * d.N) / 2 + d.m, z: d.z })), { p: E, r: rE, z: 0.065 }, { p: A, r: 0.12, z: 0.06 },
    { p: Cc, r: 0.06, z: -0.045 }, { p: T, r: 0.04, z: -0.01 }, { p: E, r: 0.03, z: 0.02 }, { p: W, r: 0.04, z: -0.045 }, { p: F, r: 0.09, z: 0.03 }, { p: Mw, r: 0.05, z: 0.115 }, { p: Cc, r: 0.11, z: 0.125 },
  ]
  const idlers: { d: Gear, me: Gear, dir: number }[] = []
  for (let k = 0, tries = 0; k < Math.round(GR.extra) && tries < 400; tries++) {
    const d = drivers[Math.floor(R() * drivers.length)], N = Math.round((16 + R() * 44) * GR.extraSize), ang = R() * Math.PI * 2
    const r = (d.m * N) / 2, p = at(d.p, (ang * 180) / Math.PI, (d.m * (d.N + N)) / 2)
    const wx = p.x * GR.size, wy = PIV.y + (p.y - PIV.y) * GR.size, wz = PIV.z + (Z + d.z - PIV.z) * GR.size, wr = (r + d.m) * GR.size
    if (Math.hypot(wx, wy, wz) + wr > 0.88 || wy - wr < -0.42) continue // (inside the glass, above the snow)
    if (taken.some((q) => q.p !== d.p && Math.abs(q.z - d.z) < 0.025 && q.p.distanceTo(p) < q.r + r + d.m + 0.012)) continue
    const o = arbor(p, -0.1, d.z + 0.03); put(o, wheelGeo(N, d.m, 'wheel', 0.012 + R() * 0.008), d.z, wheelM)
    const me = { p, N, m: d.m, z: d.z, o }
    drivers.push(me); taken.push({ p, r: r + d.m, z: d.z }); idlers.push({ d, me, dir: dir(d.p, p) }); k++
    bar([d.p, p], -0.1, 0.007) // (held from the frame)
  }
  // a cold glow behind, so it all stands black against it; breathing, like a light far off
  {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const breathe = time.mul(0.9).sin().mul(0.1).add(time.mul(2.3).sin().mul(0.04)).add(1)
    m.colorNode = vec3(0.9, 0.93, 1).mul(smoothstep(0.5, 0, uv().sub(0.5).length()).pow(1.6)).mul(GR.glow).mul(breathe); m.fog = false
    const glowM = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), m); glowM.position.set(0.02, 0, -0.66); mech.add(glowM)
  }

  // ---- the hands: two great crooked iron hands outside the glass, bent round it, turning about a point in front of its
  // middle. They do not turn with the globe: a spin drags them round a little way, then they ease back to the front
  const HH = CLOCK_HANDS, RH = 1.012 // (built on the glass; `out` moves them further out)
  const hands = new THREE.Group(); g.add(hands)
  const handM = mat(vec3(0.06)); handM.transparent = true // (drawn after the glass, over it: they are in front of it)
  const onSphere = (geo: THREE.BufferGeometry, lift = 0) => {
    const p = geo.getAttribute('position'), k = HH.curve
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), rad = RH + lift + p.getZ(i), d = Math.hypot(x, y), th = d / RH, s = d > 1e-6 ? (Math.sin(th) * rad) / d : 1
      p.setXYZ(i, x * (1 - k + k * s), y * (1 - k + k * s), rad * (1 - k + k * Math.cos(th)))
    }
    geo.computeVertexNormals(); return geo
  }
  // (spindly black iron: the hour hand straight, thorned, ending in a spade; the minute hand snaking in an S to a crescent
  //  moon; each tail curls into a spiral)
  const handGeo = (len: number, w: number, tip: 'spade' | 'moon') => {
    const y0 = -len * 0.16, y1 = len * 0.74, left: THREE.Vector2[] = [], right: THREE.Vector2[] = []
    const widthAt = (y: number) => w * (1 - 0.55 * ((y - y0) / (y1 - y0)))
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, y = y0 + (y1 - y0) * t, cx = tip === 'moon' ? Math.sin(t * Math.PI * 2) * w * 3 * HH.bend : 0
      left.push(V(cx - widthAt(y), y)); right.push(V(cx + widthAt(y), y))
    }
    const shapes = [new THREE.Shape([...left, ...right.reverse()]), spiralPts(0, y0 - w * 2.6, w * 3.2, w * 0.9, 1.7)]
    if (tip === 'spade') {
      const t = new THREE.Shape(); t.moveTo(0, len); t.quadraticCurveTo(w * 5, len * 0.84, w * 3, len * 0.68); t.lineTo(0, len * 0.75); t.lineTo(-w * 3, len * 0.68); t.quadraticCurveTo(-w * 5, len * 0.84, 0, len); shapes.push(t)
      for (const f of [0.3, 0.5]) for (const sd of [-1, 1]) { const y = len * f, ww = widthAt(y); shapes.push(new THREE.Shape(sd > 0 ? [V(ww * 0.5, y), V(ww + w * 1.8, y - len * 0.02), V(ww * 0.5, y + len * 0.07)] : [V(-ww * 0.5, y), V(-ww * 0.5, y + len * 0.07), V(-ww - w * 1.8, y - len * 0.02)])) }
    } else { const m = new THREE.Shape(); m.absarc(0, len * 0.87, w * 4, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(w * 1.8, len * 0.89, w * 3.3, 0, Math.PI * 2, true); m.holes.push(hole); shapes.push(m) }
    const ring = new THREE.Shape(); ring.absarc(0, 0, w * 2.4, 0, Math.PI * 2, false); shapes.push(ring)
    return new THREE.ExtrudeGeometry(shapes, { depth: 0.01, bevelEnabled: false, curveSegments: 10 })
  }
  const handLen = { h: 0.48 * HH.size, m: 0.72 * HH.size }
  const hourHand = new THREE.Mesh(onSphere(handGeo(handLen.h, 0.024 * HH.size, 'spade')), handM)
  const minuteHand = new THREE.Mesh(onSphere(handGeo(handLen.m, 0.017 * HH.size, 'moon'), 0.012), handM)
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 12), handM); hub.rotation.x = Math.PI / 2; hub.position.z = RH + 0.02
  hands.add(hourHand, minuteHand, hub)
  // the frosted dial: a disc of breath-mist on the glass just under them, patchy, thickest in the middle, soft at its rim
  const FR = CLOCK_FROST, frostM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); frostM.fog = false
  {
    // (no noise texture: a few crossing waves — so it is there from its very first frame, nothing to wait for)
    const q = uv().sub(0.5).mul(2).mul(FROST_MAX).div(FR.size), d = q.length(), tt = time.mul(FR.drift).mul(6)
    const n = q.x.mul(3.1).add(tt).sin().mul(q.y.mul(2.7).sub(tt.mul(0.7)).sin()).mul(0.6).add(q.x.add(q.y).mul(7.3).add(tt.mul(1.3)).sin().mul(q.x.sub(q.y).mul(5.1).sin()).mul(0.4))
    const patch = mix(float(1), n.mul(0.5).add(0.65).clamp(0, 1), FR.patchy)
    frostM.colorNode = (FR.color as any).mul(n.mul(0.05).add(1))
    frostM.opacityNode = FR.amount.mul(patch).mul(smoothstep(1, float(1).sub(FR.soft).max(0.01), d)).mul(smoothstep(1.15, 0.2, d).mul(0.25).add(0.75))
  }
  // (inside the glass, just under it — so the glass shows it as it shows the clockwork: it comes and goes with the
  //  scene, under the same snow; turned with the hands, but not moved out with them)
  const frost = new THREE.Mesh(onSphere(new THREE.RingGeometry(0.0005, handLen.m * FROST_MAX, 72, 24), 0.935 - RH), frostM)
  const frostHold = new THREE.Group(); frostHold.add(frost); g.add(frostHold)
  // the cracked web: spokes out from a middle, threads round between them sagging inward, a few broken; on the glass,
  // inside it like the frost (it comes with the scene), set where CLOCK_WEB puts it
  const WB = CLOCK_WEB, webM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); webM.fog = false
  {
    const hash = (x: any) => x.mul(12.9898).sin().mul(43758.5453).fract()
    const q = uv().sub(0.5).mul(2).mul(WEB_MAX).div(WB.size), r = q.length(), a = atan(q.y, q.x).div(Math.PI * 2).add(0.5)
    const sp = a.mul(WB.spokes), si = sp.floor(), tf = sp.fract()
    const spokeD = tf.min(float(1).sub(tf)).mul(r).mul(Math.PI * 2).div(WB.spokes) // (how far from the nearest spoke)
    const rr = r.div(float(1).sub(WB.sag.mul(tf.mul(Math.PI).sin()))).mul(WB.rings), ri = rr.floor(), rf = rr.fract()
    const ringD = rf.min(float(1).sub(rf)).div(WB.rings) // (how far from the nearest thread round)
    const whole = step(0.22, hash(ri.mul(7.1).add(si.mul(3.3)))) // (some threads broken)
    const w = WB.width, line = (d: any) => smoothstep(w, w.mul(0.25), d)
    const threads = line(spokeD).mul(smoothstep(0.02, 0.08, r)).max(line(ringD).mul(whole).mul(step(0.5, rr)))
    webM.colorNode = WB.color as any
    webM.opacityNode = WB.amount.mul(threads).mul(smoothstep(1, 0.72, r))
  }
  const webHold = new THREE.Group(); webHold.rotation.order = 'YXZ'; frostHold.add(webHold)
  webHold.add(new THREE.Mesh(onSphere(new THREE.RingGeometry(0.0005, WEB_MAX, 64, 28), 0.94 - RH), webM))
  // twelve iron studs round them on the glass, the one at twelve bigger
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, th = (handLen.m * 1.1) / RH, st = new THREE.Mesh(new THREE.OctahedronGeometry(i ? 0.018 : 0.032, 0), handM)
    st.position.set(Math.sin(a) * Math.sin(th) * RH, Math.cos(a) * Math.sin(th) * RH, Math.cos(th) * RH); st.lookAt(0, 0, 0); st.scale.set(1, 1.6, 0.6); hands.add(st)
  }
  hands.traverse((o) => { o.renderOrder = 30 })
  const gq = new THREE.Quaternion(), hq = new THREE.Quaternion(), wq = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), he = new THREE.Euler(), fwd = new THREE.Vector3()
  let lastYaw = NaN, drag = 0, tickT = 0

  // ---- midnight: a swarm of paper bats bursts out of the clockwork and whirls up round the inside of the glass
  const batShape = new THREE.Shape()
  batShape.moveTo(0, 0.01); batShape.quadraticCurveTo(0.02, 0.02, 0.045, 0.012); batShape.lineTo(0.036, 0.002); batShape.lineTo(0.03, 0.008); batShape.lineTo(0.022, -0.002); batShape.lineTo(0.016, 0.004); batShape.lineTo(0.008, -0.006); batShape.lineTo(0, -0.004)
  batShape.lineTo(-0.008, -0.006); batShape.lineTo(-0.016, 0.004); batShape.lineTo(-0.022, -0.002); batShape.lineTo(-0.03, 0.008); batShape.lineTo(-0.036, 0.002); batShape.lineTo(-0.045, 0.012); batShape.quadraticCurveTo(-0.02, 0.02, 0, 0.01)
  const batGeo = new THREE.ShapeGeometry(batShape), batM = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); batM.colorNode = vec3(0.03); batM.fog = false
  const caught = new THREE.Mesh(batGeo, batM) // (the paper bat caught in the web)
  { const x = 0.07, y = -0.06, z = Math.sqrt(0.945 ** 2 - x * x - y * y); caught.position.set(x, y, z); caught.lookAt(x * 2, y * 2, z * 2); caught.rotateZ(-0.5); caught.scale.setScalar(2.4); webHold.add(caught) }
  const SWARM = 200 // (room for as many as CROOKED.bats asks)
  const swarm = new THREE.InstancedMesh(batGeo, batM, SWARM); swarm.frustumCulled = false; swarm.count = 0 // (none until midnight, but not hidden: so its shader is made with the scene, not at midnight)
  g.add(swarm)
  const swarmBats = [...Array(SWARM)].map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), wing: 11 + Math.random() * 8, delay: 0, s: 0, spin: 1 }))
  let swarmT = -1
  const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), se = new THREE.Euler(), sp = new THREE.Vector3(), ss = new THREE.Vector3()

  // ---- the clock's time, and turning it
  // a time of its own each visit — never midnight, always a clean one: on the hour or on a five (1 … 11 o'clock)
  const now = { hour: 1 + Math.floor(Math.random() * 11), minute: Math.floor(Math.random() * 12) * 5 }
  let shownH = 0, shownM = 0, vH = 0, vM = 0, t = 0
  // (the two hands kept apart: the hour hand points at its hour, whatever the minutes — it does not creep on with them)
  const target = () => ({ h: -(now.hour % 12) / 12 * Math.PI * 2, m: -(now.minute / 60) * Math.PI * 2 })
  { const a = target(); shownH = a.h; shownM = a.m }
  // striking the hour: blows still to come, how far into this one, blows struck so far
  let blows = 0, blowT = 0, struck = 0
  // (fewer draws: every part that never moves on its own baked into one mesh per material)
  mergeByMaterial(hands, new Set<THREE.Object3D>([hourHand, minuteHand])); mergeByMaterial(mech)
  g.userData.clock = {
    /** the clock face: where it is in the world, and how big round (world units) — for the ribbon round it */
    faceAt(v: THREE.Vector3) { hub.getWorldPosition(v); const s = new THREE.Vector3(); hub.getWorldScale(s); return handLen.m * s.x },
    get hour() { return now.hour }, get minute() { return now.minute },
    /** turn the hands: hours (+1 forward, −1 back), minutes likewise; returns the time it now shows */
    step(hours: number, minutes: number) {
      now.minute += minutes
      now.minute = ((now.minute % 60) + 60) % 60 // (round past twelve and on: the hour is left as it is)
      now.hour = ((now.hour + hours) % 12 + 12) % 12
      if (hours && now.hour) { blows = now.hour; blowT = 0 } // (a new hour: it strikes it — not midnight, which has its own bell)
      return { hour: now.hour, minute: now.minute }
    },
    get midnight() { return now.hour === 0 && now.minute === 0 },
    set(h: number, m: number) { now.hour = ((h % 12) + 12) % 12; now.minute = ((Math.round(m / 5) * 5) % 60 + 60) % 60 }, // (minutes always on a five)
    /** midnight struck: the bats burst out of the clockwork */
    burst() {
      swarmT = 0; swarm.visible = true; swarm.count = Math.min(SWARM, Math.max(0, Math.round(C.bats)))
      // (all at once, as from a burst: flung out every way from the centre arbor — most toward us and up — fast)
      for (const b of swarmBats) {
        const d = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.15, Math.random() * 0.9 - 0.2).normalize()
        b.p.set(Cc.x, Cc.y, Z + 0.15).addScaledVector(d, 0.02); b.v.copy(d).multiplyScalar((1.6 + Math.random() * 2.2) * C.batBurst)
        b.delay = Math.random() * 0.12; b.s = 0.7 + Math.random() * 0.7; b.spin = Math.random() < 0.5 ? -1 : 1
      }
    },
  }
  const dMC = dir(M, Cc), dCT = dir(Cc, T), dTE = dir(T, E), dCMw = dir(Cc, Mw), dMwC = dir(Mw, Cc), dPW = dir(Pw, W), dWF = dir(W, F)
  const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
  const backOut = (x: number) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2
  const idle = new IdleBeat('crooked', 2.2)
  g.userData.update = (dt: number, f?: SceneFrame) => {
    dt = Math.min(dt, 1 / 30); t += dt
    let kick = 0
    { // (idle: the anchor is knocked — it rocks wider a while, and settles)
      const ip = swarmT >= 0 ? -1 : idle.step(dt, f)
      kick = IDLE_BUSINESS.amount * (ip < 0 ? 0 : keys(ip, [[0, 0], [0.2, 1], [0.6, 0.6], [1, 0]]))
    }
    // the hands follow on a stiff spring: each step a quick jump, a small overshoot, settling (old clockwork)
    const a = target()
    vH += (wrap(a.h - shownH) * 260 - vH * 22) * dt; shownH += vH * dt
    vM += (wrap(a.m - shownM) * 300 - vM * 24) * dt; shownM += vM * dt
    hourHand.rotation.z = shownH; minuteHand.rotation.z = shownM
    // the pendulum beats; at each beat the anchor lets the escape wheel on half a tooth (quick, a little recoil)
    tickT += dt * GR.tick
    const n = Math.floor(tickT), fr = tickT - n, beat = n + (fr < 0.16 ? backOut(fr / 0.16) : 1)
    aA.rotation.z = Math.sin(tickT * Math.PI) * (0.09 + 0.1 * kick) // (the anchor rocking at each beat)
    // the whole train from the centre arbor, which carries the minute hand (12 turns to the hour hand's one): set by the
    // hands as they are turned, crept on by the escape wheel's beats; every other arbor from it, tooth to tooth
    const c = 12 * shownH + shownM - (beat * Math.PI) / 30 / 60
    aC.rotation.z = c
    aM.rotation.z = dMC - (c - (dMC + Math.PI - Math.PI / 10)) / 7
    aT.rotation.z = mesh(c, 60, 8, dCT)
    aE.rotation.z = mesh(aT.rotation.z, 56, 7, dTE)
    aMw.rotation.z = mesh(c, 12, 36, dCMw); aH.rotation.z = mesh(aMw.rotation.z, 6, 24, dMwC)
    // striking: for each blow the pin wheel turns on one pin (an eighth), the fly whirling to brake it
    if (blows > 0) { blowT += dt / Math.max(0.15, GR.strike); if (blowT >= 1) { blowT -= 1; blows--; struck++ } }
    const up = blows > 0 ? Math.min(1, blowT / 0.8) : 0
    const pin = -((struck + up) * Math.PI) / 4
    aP.rotation.z = pin; aW.rotation.z = mesh(pin, 64, 8, dPW); aF.rotation.z = mesh(aW.rotation.z, 48, 8, dWF)
    for (const i of idlers) i.me.o.rotation.z = mesh(i.d.o.rotation.z, i.d.N, i.me.N, i.dir)
    // the hands and the movement keep to the front: a spin drags them round after it (as far as `most`), and they ease back
    g.getWorldQuaternion(gq); fwd.set(0, 0, 1).applyQuaternion(gq)
    const yaw = Math.atan2(fwd.x, fwd.z), jump = Number.isNaN(lastYaw) ? 0 : wrap(yaw - lastYaw); lastYaw = yaw
    // (a jump no hand could spin — the globe's turn set back as the scene arrives — is not a spin: nothing dragged)
    const dy = Math.abs(jump) > 0.2 ? 0 : jump
    const most = (HH.most * Math.PI) / 180, want = Math.max(-most, Math.min(most, (dt > 0 ? dy / dt : 0) * HH.drag))
    drag = f?.arriving ? 0 : drag + (want - drag) * (1 - Math.exp(-dt * HH.back)) // (the shake's own spin round as it arrives: they are there, at the front, from the start)
    hq.setFromEuler(he.set((-HH.up * Math.PI) / 180, drag, 0, 'YXZ'))
    hands.quaternion.copy(gq).invert().multiply(hq); hands.scale.setScalar(1 + HH.out); frostHold.quaternion.copy(hands.quaternion)
    webHold.visible = WB.on; caught.visible = WB.bat; webHold.rotation.set((-WB.up * Math.PI) / 180, (WB.across * Math.PI) / 180, 0)
    works.quaternion.copy(gq).invert().multiply(wq.setFromAxisAngle(UP, drag)) // (the movement the same, upright)
    // the swarm: wheeling round inside the glass, rising and spreading, kept inside it (they turn back from the glass)
    if (swarmT >= 0) {
      swarmT += dt
      const RR = 0.85
      swarmBats.forEach((b, i) => {
        if (i >= swarm.count) return
        const on = swarmT > b.delay
        if (on) {
          b.v.multiplyScalar(Math.exp(-dt * 2.2))
          const whirl = Math.min(1, swarmT / 0.8)
          b.v.x += -b.p.z * b.spin * 2.2 * whirl * dt; b.v.z += b.p.x * b.spin * 2.2 * whirl * dt
          b.v.y += Math.sin(t * 2 + i) * 0.4 * dt
          b.p.addScaledVector(b.v, dt)
          const L = b.p.length(); if (L > RR) { b.p.multiplyScalar(RR / L); const nn = b.p.clone().normalize(); b.v.addScaledVector(nn, -1.6 * b.v.dot(nn)) }
          if (b.p.y < -0.45) { b.p.y = -0.45; b.v.y = Math.abs(b.v.y) }
        }
        const k = on ? Math.min(1, (swarmT - b.delay) * 10) : 0
        sp.copy(b.p)
        se.set(0, Math.atan2(-b.v.z, b.v.x), Math.sin(t * 3 + i) * 0.3); sq.setFromEuler(se)
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * b.wing + i))
        swarm.setMatrixAt(i, sm.compose(sp, sq, ss.set(b.s * k, b.s * k * flap, b.s * k)))
      })
      swarm.instanceMatrix.needsUpdate = true
    }
  }
  void r
  return g
}
