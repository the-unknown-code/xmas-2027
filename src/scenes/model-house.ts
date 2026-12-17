import * as THREE from 'three/webgpu'
import { atan, fract, int, length, mix, normalWorld, positionLocal, positionWorld, smoothstep, step, uniform, uniformArray, uv, vec2 } from 'three/tsl'
import { GLOBE, groundHeight } from '../core/dims'
import { type Rand, type SceneFrame } from './shared'
import { IdleBeat, IDLE_BUSINESS, keys } from './idle-business'
import { bakeInto, flattenInto, mergeByMaterial } from '../render/merge-by-material'

const col = (hex: string) => uniform(new THREE.Color(hex))
/** The model house, Burton-ish (German Expressionist: everything crooked, too tall, too thin, tapering, a spire that
 *  curls, a spiral path up a round hill, a gnarled tree, a rickety fence) — our own design, sat on a mossy hill that rises
 *  from the globe's floor, ringed at its foot by a black-and-white striped band.
 *  size (× the room it is given) · shadow (how dark the ground goes where the house meets it) · rise (how far the band stands above the snow floor) · plateau (the hill's flat top, × its radius) · lean (radians) · stripes (round the band) · light (the share of each stripe pair that is white) · lit (window glow) · wallLight (how light the
 *  painted surfaces are) · colors (each part's paint) */
/** the house's jump (the second knock), animated as a stop-motion puppet: a slow crouch, leaning back (anticipation);
 *  a snap of stretch leaving the ground; a falling arc, round at the top; stretched again coming down; a hard squash
 *  landing that wobbles out; the curled spire whipping behind (follow-through).
 *  height (globe units) · crouch / air / settle (seconds) · squash · stretch · twist (lean, radians) · whip (how much
 *  the spire lags) · fps (poses a second, as a puppet is shot: 12 = on twos; 0 = smooth) */
export const HOUSE_JUMP = { height: 0.15, crouch: 0.32, air: 0.5, settle: 0.75, squash: 0.24, stretch: 0.28, twist: 0.1, whip: 1.6, fps: 12 }
/** the house when the snakes come (the third knock): its windows flicker and go out one by one, the door creaks open
 *  on the dark, it leans back and shivers, the striped band creeps round faster and faster; then the lights come
 *  back, one by one, and the door slams. out (s: first light goes) · step (s between lights) · flicker (s each
 *  stutters first) · door (s: it starts to open) · doorOpen (radians) · doorOver (s) · shiver (radians) · lean
 *  (radians, back) · back (s: lights return, door slams) · creep (stripes a second, at its fastest) · swap (how many times a
 *  second the band's black and white change places while the snakes are out; 0 = never) */
export const HOUSE_SCARE = { out: 0.3, step: 0.2, flicker: 0.35, door: 0.7, doorOpen: 1.3, doorOver: 1.6, shiver: 0.012, lean: 0.06, back: 6, creep: 1.4, swap: 10 }
export const MODEL_HOUSE = {
  size: 1, rise: 0.06, plateau: 0.55, shadow: uniform(0.6), lean: 0.04, stripes: 28, bandPhase: uniform(0), bandSwap: uniform(0), light: uniform(0.68), lit: uniform(3.2), wallLight: uniform(1),
  colors: {
    walls: col('#d6d2c8'), roofs: col('#2b2b2e'), trim: col('#efeee9'), dark: col('#1c1c1e'),
    windows: col('#ffc35e'), door: col('#4d463f'), moss: col('#4a5436'), path: col('#8a7a5c'), tree: col('#2a2622'),
    stripeA: col('#f0efea'), stripeB: col('#1b1b1c'),
  },
}

/** painted flat, as a model under a lamp, with a touch of shading by facing so the forms read; boards = clapboard lines */
function paint(c: any, boards = 0) {
  const m = new THREE.MeshBasicNodeMaterial()
  const base = boards ? mix(c, c.mul(0.66), smoothstep(0.78, 0.94, fract(positionWorld.y.mul(boards)))) : c
  m.colorNode = (base as any).mul(normalWorld.x.mul(-0.14).add(normalWorld.y.mul(0.1)).add(0.9)).mul(MODEL_HOUSE.wallLight)
  return m
}

/** a box `w`×`h`×`d` standing on y = 0 that narrows to `top` of itself and leans its top `skew` along x */
function taper(w: number, h: number, d: number, top: number, skew: number) {
  const geo = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h, s = 1 - (1 - top) * t
    p.setXYZ(i, p.getX(i) * s + skew * t, p.getY(i), p.getZ(i) * s)
  }
  geo.computeVertexNormals()
  return geo
}

/** a steep gable roof, its triangle to the front: `w` wide, `d` deep, `h` high, base at y = 0 */
function gable(w: number, d: number, h: number, mat: THREE.Material) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0.01, h); s.lineTo(-w / 2, 0)
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), mat)
}

/** a tapering limb of `n` segments that bends more toward its tip (`bend` radians a joint at the tip); returns its joints */
function curl(parent: THREE.Object3D, r0: number, len: number, n: number, bend: number, mat: THREE.Material, sides = 7) {
  let p = parent; const seg = len / n, joints: THREE.Group[] = []
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(r0 * (1 - (i + 1) / n), 0.0015), r0 * (1 - i / n), seg * 1.06, sides), mat)
    m.position.y = seg / 2; p.add(m)
    const j = new THREE.Group(); j.position.y = seg; j.rotation.z = bend * ((i + 1) / n) ** 2; p.add(j)
    joints.push(j); p = j
  }
  return joints
}

export function modelHouse(r: Rand) {
  const g = new THREE.Group(), C = MODEL_HOUSE, K = C.colors
  const wall = paint(K.walls, 140), roof = paint(K.roofs), trim = paint(K.trim), dark = paint(K.dark)
  const doorM = paint(K.door), voidM = new THREE.MeshBasicNodeMaterial(); voidM.colorNode = K.dark.mul(0.15)
  const hinge = new THREE.Group()
  const moss = paint(K.moss), dirt = paint(K.path), bark = paint(K.tree)
  // each window its own light, so they can go out one by one
  // (every window lit by one material: each its own light, read from a list by the number written into its uvs — so
  //  the windows of a wall are one draw, and still each goes out on its own)
  const lightVals: number[] = new Array(16).fill(1), lightArr = uniformArray(lightVals, 'float')
  const lights: { value: number }[] = []
  const winMat = new THREE.MeshBasicNodeMaterial(); winMat.colorNode = K.windows.mul(C.lit).mul((lightArr as any).element(int(uv().x)))
  const winMesh = (geo: THREE.BufferGeometry) => {
    const i = lights.length, u = geo.getAttribute('uv')
    lights.push({ get value() { return lightVals[i] }, set value(v: number) { lightVals[i] = v } })
    for (let k = 0; k < u.count; k++) u.setXY(k, i + 0.5, 0.5)
    return new THREE.Mesh(geo, winMat)
  }
  const band = new THREE.MeshBasicNodeMaterial()
  band.colorNode = mix(K.stripeA, K.stripeB, step(C.light, fract(atan(positionLocal.z, positionLocal.x).div(Math.PI * 2).mul(C.stripes).add(C.bandPhase))).sub(C.bandSwap).abs()) // (bandSwap 1: black and white change places).mul(C.wallLight)

  // ── the hill: a mossy dome rising from the globe's floor, its foot a striped band sunk into the ground ──
  const R = GLOBE.groundRadius * 0.82, foot = groundHeight(R, 0) - 0.04, base = groundHeight(0, 0) + C.rise, hM = 0.13
  // flat on top where the house stands (so its door is on the ground), rounding down only past it
  const Rp = R * C.plateau, surf = (rr: number) => rr <= Rp ? base + hM : base + hM * Math.sqrt(Math.max(0, 1 - ((rr - Rp) / (R - Rp)) ** 2))
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, base - foot, 64, 1, true).translate(0, (base + foot) / 2, 0), band))
  const dome: THREE.Vector2[] = []
  dome.push(new THREE.Vector2(0, base + hM))
  for (let i = 0; i <= 20; i++) { const rr = Rp + (R - Rp) * (1 - Math.cos((i / 20) * Math.PI / 2)); dome.push(new THREE.Vector2(rr, surf(rr))) }
  // the ground darkens where the house stands on it, as a lamp-lit model's would: it reads as ground, the house as sat on it
  moss.colorNode = (moss.colorNode as any).mul(mix((C.shadow as any).oneMinus().oneMinus(), 1, smoothstep(0.1, 0.3, length(positionWorld.xz.sub(vec2(0, -0.02))))))
  g.add(new THREE.Mesh(new THREE.LatheGeometry(dome.reverse(), 48), moss))
  // the path, spiralling up the hill to the door, pressed flat into the moss
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 70; i++) {
    const t = i / 70, a = 1.35 + t * Math.PI * 2.1, rr = R * (0.94 - 0.56 * t)
    pts.push(new THREE.Vector3(Math.sin(a) * rr, surf(rr) + 0.001, Math.cos(a) * rr))
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.014, 5), dirt))
  // a rickety fence round the hill's rim, every post leaning its own way, its foot in the moss
  for (let i = 0; i < 9; i++) {
    const a = 2.1 + i * 0.36, rr = R * 0.9, ph = 0.05 + r() * 0.04
    const post = new THREE.Mesh(taper(0.014, ph, 0.014, 0.6, (r() - 0.5) * 0.02), bark)
    post.position.set(Math.sin(a) * rr, surf(rr) - 0.015, Math.cos(a) * rr); post.rotation.set((r() - 0.5) * 0.35, a, (r() - 0.5) * 0.45); g.add(post)
  }
  // a gnarled tree, thin and curling, branches hooking back
  { const rr = R * 0.6, a = -2.2, t = new THREE.Group()
    t.position.set(Math.sin(a) * rr, surf(rr) - 0.02, Math.cos(a) * rr); t.rotation.set(0, 0.6, 0.12)
    const trunk = curl(t, 0.026, 0.56, 9, -0.6, bark)
    for (const [j, bend, len, rz] of [[3, 0.9, 0.2, 0.8], [5, -1, 0.16, -0.9], [7, 1.1, 0.12, 0.7]] as const) {
      const b = new THREE.Group(); b.rotation.z = rz; trunk[j].add(b); curl(b, 0.008, len, 5, bend, bark, 5)
    }
    g.add(t); flattenInto(t); mergeByMaterial(t) } // (it never moves: its 24 segments, one draw)

  // ── the house (its own units; fitted into the glass after), every piece standing on or in another ──
  const h = new THREE.Group()
  let spire: THREE.Group[] = []
  /** the walls carry on down into the hill, so wherever the curved ground falls away under a lean, there's wall, never a gap */
  const windows: THREE.Group[] = []
  const sinks: THREE.Mesh[] = [], sink = (w: number, d: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d).translate(0, -0.15 + 0.001, 0), wall); sinks.push(m); return m }
  /** a tall narrow window on a tapering face (box bw×bh×bd, narrowing to top, leaning by skew), at u across, y up */
  const windowOn = (grp: THREE.Group, _bw: number, bh: number, bd: number, top: number, skew: number, u: number, y: number, ww = 0.045, wh = 0.13) => {
    const s = 1 - (1 - top) * y / bh, z = bd / 2 * s, tilt = Math.atan((1 - top) * bd / 2 / bh)
    const wg = new THREE.Group(); wg.position.set(u * s + skew * y / bh, y, z); wg.rotation.set(-tilt, 0, (r() - 0.5) * 0.16)
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(ww + 0.018, wh + 0.018, 0.012), trim))
    const glass = winMesh(new THREE.BoxGeometry(ww, wh, 0.012)); glass.position.z = 0.003; wg.add(glass)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.03, 0.012, 0.024), trim); sill.position.set(0, -wh / 2 - 0.012, 0.006); wg.add(sill)
    grp.add(wg); windows.push(wg)
  }
  // the main body: too tall, narrowing, its top leaning off
  const W = 0.34, H = 0.64, D = 0.3, T = 0.8, S = 0.035
  const main = new THREE.Group(); main.add(new THREE.Mesh(taper(W, H, D, T, S), wall), sink(W, D)); h.add(main)
  for (const u of [-0.085, 0.085]) windowOn(main, W, H, D, T, S, u, 0.43)
  windowOn(main, W, H, D, T, S, 0.085, 0.2)
  { const rf = gable(W * T + 0.07, D * T + 0.07, 0.34, roof); rf.position.set(S, H - 0.004, 0); rf.rotation.z = -0.05; main.add(rf)
    const eye = winMesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 20)); eye.rotation.x = Math.PI / 2; eye.position.set(S + 0.004, H + 0.1, (D * T + 0.07) / 2 + 0.004); main.add(eye)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 5, 20), trim); ring.position.copy(eye.position); main.add(ring) }
  // the chimney, crooked, its foot buried in the roof
  { const c = new THREE.Mesh(taper(0.05, 0.22, 0.05, 0.75, -0.03), dark); c.position.set(S + 0.08, H + 0.08, -0.06); c.rotation.z = -0.14; main.add(c) }
  // the door, too tall and narrow; a porch roof over it on two thin posts; steps down into the hill
  { const doorway = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.004), voidM); doorway.position.set(-0.07, 0.075, D / 2 + 0.002); main.add(doorway)
    hinge.position.set(-0.1, 0.075, D / 2 + 0.006); main.add(hinge)
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.01).translate(0.03, 0, 0), doorM); hinge.add(door)
    const pr = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.014, 0.11), roof); pr.position.set(-0.07, 0.2, D / 2 + 0.05); pr.rotation.set(0.2, 0, -0.06); main.add(pr)
    for (const x of [-0.14, 0.0]) { const p = new THREE.Mesh(taper(0.012, 0.2, 0.012, 0.7, 0.006), trim); p.position.set(x, 0, D / 2 + 0.095); main.add(p) }
  }
  // the wing: lower, to the right, leaning the other way
  { const ww = 0.2, wh = 0.36, wd = 0.24, wt = 0.86, wsk = -0.02, wing = new THREE.Group(); wing.position.set(W / 2 + 0.07, 0, -0.02)
    wing.add(new THREE.Mesh(taper(ww, wh, wd, wt, wsk), wall), sink(ww, wd)); windowOn(wing, ww, wh, wd, wt, wsk, 0, 0.19, 0.05, 0.14)
    const rf = gable(ww * wt + 0.06, wd * wt + 0.06, 0.24, roof); rf.position.set(wsk, wh - 0.004, 0); rf.rotation.z = 0.06; wing.add(rf)
    h.add(wing) }
  // the turret: thin, eight-sided, far too tall, leaning out; its spire curls over at the tip
  { const tur = new THREE.Group(); tur.position.set(-W / 2 - 0.02, 0, 0.04); tur.rotation.z = 0.06
    const TH = 0.92; tur.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, TH, 8).translate(0, TH / 2, 0), wall), sink(0.13, 0.13))
    const slit = winMesh(new THREE.BoxGeometry(0.03, 0.12, 0.012)); slit.position.set(0, 0.36, 0.068); slit.rotation.x = 0.016; tur.add(slit)
    const eye = winMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 20)); eye.rotation.x = Math.PI / 2; eye.position.set(0, 0.7, 0.062); tur.add(eye)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 5, 20), trim); ring.position.copy(eye.position); tur.add(ring)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 8), trim); cap.position.y = TH; tur.add(cap)
    const sp = new THREE.Group(); sp.position.y = TH + 0.01; tur.add(sp); spire = curl(sp, 0.095, 0.5, 12, -1.25, roof, 8)
    h.add(tur) }

  // (fewer draws: the still parts of each body — walls, roofs, trims, the windows' frames — one mesh per material; the
  //  door on its hinge, the spire's joints and the walls sunk in the hill (shown and hidden) kept apart)
  { const keep = new Set<THREE.Object3D>(sinks); windows.forEach(bakeInto); for (const part of h.children) mergeByMaterial(part, keep) }
  mergeByMaterial(g) // (and on the hill: the fence's posts, one draw)
  h.rotation.set(0, 0.3, -C.lean)
  h.position.set(0, base + hM - 0.004, -0.04) // (on the flat top)
  g.add(h)
  const box = new THREE.Box3()
  const fits = (k: number) => {
    h.scale.setScalar(k); h.updateMatrixWorld(true); box.setFromObject(h)
    for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) if (Math.hypot(x, box.max.y, z) > GLOBE.innerRadius * 0.93) return false
    return true
  }
  let k = 1.4 * C.size
  while (k > 0.3 && !fits(k)) k *= 0.97
  // the jump: squash and stretch about its foot (it is built standing on y = 0)
  const y0 = h.position.y, rz0 = h.rotation.z, spire0 = spire.map((j) => j.rotation.z)
  let jt = -1, whip = 0, whipV = 0, lastY = 0, st = -1, sk = 0
  const flick = (t: number, i: number) => (Math.sin(t * 71 + i * 13.1) + Math.sin(t * 43 + i * 5.7) > 0.2 ? 1 : 0.08)
  const ease = (u: number) => (1 - Math.cos(Math.min(1, u) * Math.PI)) / 2
  g.userData.jump = () => { jt = 0 }
  g.userData.scare = () => { st = 0 }
  const idle = new IdleBeat('house', 1.4)
  let idleWin = -1
  g.userData.update = (dt: number, f?: SceneFrame) => {
    { // (idle: somebody inside twitches a curtain — one window's light dips twice, and steadies)
      const ip = st >= 0 ? -1 : idle.step(dt, f)
      if (idle.fresh) idleWin = Math.floor(Math.random() * lights.length)
      if (idleWin >= 0 && lights[idleWin]) {
        lights[idleWin].value = ip < 0 ? 1 : 1 - 0.8 * Math.min(1, IDLE_BUSINESS.amount) * keys(ip, [[0, 0], [0.12, 1], [0.28, 0.25], [0.42, 0.9], [0.6, 0.6], [0.85, 0.1], [1, 0]])
        if (ip < 0) idleWin = -1
      }
    }
    if (jt < 0 && st < 0 && Math.abs(whip) < 1e-4 && Math.abs(whipV) < 1e-3) return
    // the snakes: lights out one by one, the door creaks open, the house cowers; then lights back, the door slams
    let shiverX = 0, shiverZ = 0, lean = 0
    if (st >= 0) {
      const X = HOUSE_SCARE; st += dt
      sk = st < X.back ? Math.min(1, st / 0.5) : Math.max(0, 1 - (st - X.back) / 0.6)
      lights.forEach((l, i) => {
        const off = X.out + i * X.step, on = X.back + i * 0.12
        l.value = st < off - X.flicker ? 1 : st < off ? flick(st, i) : st < on ? 0 : st < on + 0.3 ? flick(st, i) : 1
      })
      const e = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
      hinge.rotation.y = st < X.back ? -X.doorOpen * e((st - X.door) / X.doorOver) * (1 + 0.04 * Math.sin(st * 9) * e((st - X.door) / 0.3)) : -X.doorOpen * Math.max(0, 1 - (st - X.back) / 0.1) // (creaks open, juddering; slams)
      shiverX = (Math.sin(st * 61) + Math.sin(st * 37 + 1) * 0.6) * X.shiver * sk
      shiverZ = (Math.sin(st * 53 + 2) + Math.sin(st * 29) * 0.6) * X.shiver * sk
      lean = -X.lean * sk
      C.bandPhase.value += dt * X.creep * sk * sk * Math.min(1, st / 3) // (the band creeps round, faster and faster)
      C.bandSwap.value = X.swap > 0 && st > X.out && st < X.back ? Math.floor(st * X.swap) % 2 : 0 // (black and white swapping, fast, while the snakes are out)
      if (st > X.back + 1.2) { st = -1; lights.forEach((l) => (l.value = 1)); hinge.rotation.y = 0; C.bandSwap.value = 0 }
    }
    const J = HOUSE_JUMP, a = J.crouch, b = a + J.air, c = b + J.settle
    let sy = 1, y = 0, tilt = 0
    if (jt >= 0) {
      jt += dt
      const t = J.fps > 0 ? Math.floor(jt * J.fps) / J.fps : jt // (held poses, as a puppet is shot)
      if (t < a) { const e = ease(t / a); sy = 1 - J.squash * e; tilt = -J.twist * 0.6 * e } // (crouching, leaning back to look up)
      else if (t < b) {
        const u = (t - a) / J.air, speed = Math.abs(1 - 2 * u) // (fast at both ends of the arc, still at its top)
        y = 4 * J.height * u * (1 - u)
        sy = 1 + J.stretch * speed ** 1.5 * (u < 0.5 ? 1 : 0.6)
        tilt = J.twist * (-0.6 * (1 - u) ** 3 + 0.7 * Math.sin(u * Math.PI))
      } else if (t < c) {
        const u = (t - b) / J.settle, k2 = Math.exp(-u * 5)
        sy = 1 - J.squash * 1.25 * k2 * Math.cos(u * Math.PI * 3.5) // (lands hard: squash, overshoot, settle)
        tilt = -J.twist * 0.35 * k2 * Math.sin(u * Math.PI * 3)
      } else jt = -1
    }
    // the spire lags the house: rising, it bends down; falling, it flicks up; then it springs back (smooth, not on twos)
    const vy = dt > 0 ? (y - lastY) / dt : 0; lastY = y
    whipV += ((-vy * J.whip - whip) * 140 - whipV * 11) * dt; whip += whipV * dt
    spire.forEach((j, i) => { j.rotation.z = spire0[i] + whip * ((i + 1) / spire.length) ** 1.5 })
    const sx = 1 / Math.sqrt(Math.max(0.3, sy)) // (keeps its volume)
    h.scale.set(k * sx, k * sy, k * sx); h.position.y = y0 + y; h.rotation.z = rz0 + tilt + shiverZ; h.rotation.x = lean + shiverX
    for (const m of sinks) m.visible = y < 0.002 // (its walls down in the hill aren't seen off the ground)
  }
  return g
}
