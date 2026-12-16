import * as THREE from 'three/webgpu'
import { attribute, mix, positionLocal, smoothstep, time, uniform, uv } from 'three/tsl'
import { noiseAny } from '../render/noise'
import { GLOBE, groundHeight } from '../core/dims'
import { type Rand, type SceneFrame } from './shared'
import { IdleBeat, IDLE_BUSINESS } from './idle-business'

/**
 * The plasma globe: how many filaments, how far each wanders and how fast, how much they writhe (kink and speed), how
 * thick they are, how strongly the pointer on the glass draws them to it (and from how far round, radians), how much
 * brighter and thicker the one that reaches it is; the light's colour, the core's, and how bright everything is.
 */
export const PLASMA = {
  count: 16, wander: 5, pace: 3, writhe: 6, kink: 1, jitter: 1, width: 0.011, pull: 14, reach: 1.1, touchWidth: 2.4, touchBright: 2,
  color: uniform(new THREE.Color('#d9b8ff')), core: uniform(new THREE.Color('#ffffff')), bright: uniform(1.6), haze: uniform(0.3), crackle: 1,
}

const SEG = 30 // (points along a filament)

/**
 * A plasma lamp inside the snow globe: a dark ribbed stalk rising out of the snow to a glowing electrode, and from it
 * filaments of light writhing out to the glass — each forked near its end, flickering, drifting slowly round. Put the
 * pointer on the glass and they come to it as they do to a fingertip: the nearest bend toward it and one reaches it,
 * thick and bright, a splash of light where it touches.
 */
export function plasma(_r: Rand) {
  const g = new THREE.Group(), C = PLASMA
  /** the power: 1 on … 0 dead (the glass broken: the gas is gone, and the light with it) */
  const pw = uniform(1)
  let power = 1, dying = 0
  g.userData.power = 1
  const Rg = GLOBE.innerRadius * 0.95
  const core = new THREE.Vector3(0, 0.02, 0)
  // the stalk: dark glass, ribbed, out of the snow up to the electrode
  const y0 = groundHeight(0, 0) - 0.02, h = core.y - 0.07 - y0
  const ribs = new THREE.LatheGeometry([...Array(26)].map((_, i) => new THREE.Vector2(0.045 + (i % 2 ? 0.006 : 0) + (i === 25 ? -0.02 : 0), (i / 25) * h)), 24)
  const stalkM = new THREE.MeshBasicNodeMaterial(); stalkM.colorNode = (C.color as any).mul(0.08).add(0.03)
  const stalk = new THREE.Mesh(ribs, stalkM); stalk.position.y = y0; g.add(stalk)
  // the electrode: a glowing ball, its surface churning
  const ballM = new THREE.MeshBasicNodeMaterial()
  ballM.colorNode = mix(C.color as any, C.core as any, noiseAny(positionLocal.mul(14).add(time.mul(1.3))).mul(0.5).add(0.5)).mul(C.bright.mul(0.9)).mul(pw.mul(0.92).add(0.08))
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 20), ballM); ball.position.copy(core); g.add(ball)
  // the haze round it, and the faint violet that fills the glass
  const hazeM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  hazeM.colorNode = C.color; hazeM.opacityNode = smoothstep(0.5, 0, uv().sub(0.5).length()).pow(2).mul(C.haze).mul(pw)
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), hazeM); haze.position.copy(core); g.add(haze)
  const fillM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide })
  fillM.colorNode = C.color; fillM.opacityNode = C.haze.mul(0.08).mul(pw)
  g.add(new THREE.Mesh(new THREE.SphereGeometry(Rg, 32, 16), fillM))

  // the filaments: each a strip of quads facing us, rebuilt every frame (a trunk, and a fork off it near the end)
  const STRANDS = 40
  const verts = STRANDS * (SEG + 1) * 2
  const pos = new Float32Array(verts * 3), glowA = new Float32Array(verts), across = new Float32Array(verts)
  const idx: number[] = []
  for (let s = 0; s < STRANDS; s++) for (let i = 0; i < SEG; i++) { const a = (s * (SEG + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  for (let v = 0; v < verts; v++) across[v] = v % 2
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('glow', new THREE.BufferAttribute(glowA, 1)); geo.setAttribute('across', new THREE.BufferAttribute(across, 1))
  geo.setIndex(idx)
  const fm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  { const x = attribute('across', 'float').sub(0.5).abs().mul(2), k = attribute('glow', 'float')
    const corePart = smoothstep(0.35, 0, x), halo = smoothstep(1, 0, x).pow(2)
    fm.colorNode = mix(C.color as any, C.core as any, corePart).mul(halo.mul(0.5).add(corePart)).mul(k).mul(C.bright) }
  const strands = new THREE.Mesh(geo, fm); strands.frustumCulled = false; g.add(strands)
  // the splashes of light where they meet the glass
  const tipM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  tipM.colorNode = mix(C.color as any, C.core as any, smoothstep(0.2, 0, uv().sub(0.5).length())); tipM.opacityNode = smoothstep(0.5, 0, uv().sub(0.5).length()).pow(1.5).mul(attribute('tip', 'float'))
  const tipGeo = new THREE.PlaneGeometry(1, 1), tipA = new THREE.InstancedBufferAttribute(new Float32Array(STRANDS), 1)
  tipGeo.setAttribute('tip', tipA)
  const tips = new THREE.InstancedMesh(tipGeo, tipM, STRANDS); tips.frustumCulled = false; g.add(tips)

  // each filament: where it reaches the glass (a direction, wandering), its own rhythm
  const rand = () => Math.random()
  const fil = [...Array(32)].map(() => {
    const d = new THREE.Vector3(rand() - 0.5, rand() * 0.9 - 0.2, rand() - 0.5).normalize()
    return { d, w: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5), ph: rand() * 100, sp: 0.6 + rand() * 0.8, fork: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.5), flick: rand() * 10, tk: 0 }
  })
  const inv = new THREE.Matrix4(), ray = new THREE.Ray(), sph = new THREE.Sphere(new THREE.Vector3(), GLOBE.innerRadius * 0.98), hit = new THREE.Vector3()
  const touch = new THREE.Vector3(), tmp = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), Pn = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3()
  const view = new THREE.Vector3(0, 0, 1)
  let t = 0, touching = 0, touchK = 0, nearest = 0
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3()

  /** a filament's path, from `S` to `E`, written into the strip from vertex `v0`: kinked by waves that run along it */
  const path = (s: number, S: THREE.Vector3, E: THREE.Vector3, seed: number, width: number, bright: number) => {
    tmp.subVectors(E, S); const L = tmp.length()
    A.set(0, 1, 0).cross(tmp).normalize(); if (A.lengthSq() < 0.01) A.set(1, 0, 0); B.crossVectors(tmp, A).normalize()
    const W = C.writhe * t, K = C.kink
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, env = Math.sin(Math.PI * u) * (0.35 + u * 0.65)
      const a = Math.sin(u * 7 * K + W * 1.7 + seed) * 0.6 + Math.sin(u * 15 * K - W * 2.9 + seed * 2) * 0.3 + Math.sin(u * 41 * K + W * 9 + seed * 5) * 0.08 * C.crackle
      const b = Math.sin(u * 6 * K - W * 1.3 + seed * 3) * 0.6 + Math.sin(u * 13 * K + W * 2.3 + seed * 7) * 0.3 + Math.sin(u * 37 * K - W * 11 + seed) * 0.08 * C.crackle
      P.copy(S).addScaledVector(tmp, u).addScaledVector(A, a * env * L * 0.09).addScaledVector(B, b * env * L * 0.09)
      // (its tangent, for the width: from this point toward the next)
      const u2 = Math.min(1, u + 1 / SEG)
      Pn.copy(S).addScaledVector(tmp, u2)
      tan.subVectors(Pn, S).addScaledVector(tmp, 0).normalize()
      side.crossVectors(tan.subVectors(Pn, P).normalize(), view).normalize()
      const wd = width * (1.25 - u * 0.55) // (thicker at the electrode, thinner out at the glass)
      const v = (s * (SEG + 1) + i) * 2
      pos[v * 3] = P.x - side.x * wd; pos[v * 3 + 1] = P.y - side.y * wd; pos[v * 3 + 2] = P.z - side.z * wd
      pos[v * 3 + 3] = P.x + side.x * wd; pos[v * 3 + 4] = P.y + side.y * wd; pos[v * 3 + 5] = P.z + side.z * wd
      const k = bright * (0.55 + 0.45 * Math.min(1, u * 3)) * (0.75 + 0.25 * Math.sin(u * 30 - t * 45 + seed)) // (a pulse running out along it)
      glowA[v] = glowA[v + 1] = k
    }
  }

  const idle = new IdleBeat('plasma', 1.6), idleAt = new THREE.Vector3()
  g.userData.update = (dt: number, f: SceneFrame) => {
    dt = Math.min(dt, 1 / 30); t += dt
    // the power: when the glass goes, it does not just stop — it sputters, flares a last time or two, and dies
    const want = g.userData.power as number
    if (want < 0.5 && power > 0) { dying += dt; power = Math.max(0, 1 - dying / 1.4); pw.value = power * (dying < 1.2 && Math.sin(dying * 40) * Math.sin(dying * 17) > 0.2 ? 1.6 : 0.4 + 0.6 * Math.sin(dying * 9) ** 2) }
    else if (want >= 0.5) { dying = 0; power = Math.min(1, power + dt * 2); pw.value = power }
    g.userData.sound = { on: power, touch: 0 }
    if (power <= 0) { pw.value = 0; strands.visible = tips.visible = false; return }
    strands.visible = tips.visible = true
    const n = Math.min(fil.length, Math.max(1, Math.round(C.count)))
    // the pointer on the glass: where its line first meets the inside of the sphere (in the globe's own space)
    touching = 0
    if (f.ray) {
      inv.copy(g.matrixWorld).invert()
      ray.copy(f.ray).applyMatrix4(inv)
      if (ray.intersectSphere(sph, hit) && hit.y > groundHeight(hit.x, hit.z) + 0.05) { touch.copy(hit).normalize(); touching = 1 }
    }
    { // (idle: one filament reaches out to a spot on the glass of its own accord, clings, and lets go)
      const ip = touching ? -1 : idle.step(dt, f)
      if (idle.fresh) { const a = Math.random() * Math.PI * 2, y = 0.15 + Math.random() * 0.5, r = Math.sqrt(1 - y * y); idleAt.set(Math.cos(a) * r, y, Math.sin(a) * r) }
      if (ip > 0.1 && ip < 0.75 && IDLE_BUSINESS.amount > 0.05) { touching = 1; touch.copy(idleAt) }
    }
    touchK += (touching - touchK) * (1 - Math.exp(-dt * 8))
    if (touching) { let best = -2; for (let i = 0; i < n; i++) { const c = fil[i].d.dot(touch); if (c > best) { best = c; nearest = i } } }
    for (let i = 0; i < n; i++) {
      const F = fil[i]
      // wandering: its end drifts round the glass, now this way, now that
      // (its drift: smooth, never a jump — three slow waves of its own in each direction)
      const tsp = t * F.sp * C.pace // (how quickly it changes where it is going)
      F.w.set(Math.sin(tsp * 1.3 + F.ph) + 0.5 * Math.sin(tsp * 3.1 + F.ph * 2), Math.sin(tsp * 1.1 + F.ph * 3) + 0.5 * Math.sin(tsp * 2.7 + F.ph), Math.sin(tsp * 1.7 + F.ph * 5) + 0.5 * Math.sin(tsp * 2.3 + F.ph * 4)).multiplyScalar(0.6)
      F.d.addScaledVector(F.w, dt * C.wander * F.sp)
      // drawn to the fingertip: the nearer, the harder; the nearest goes all the way
      if (touching) {
        const c = F.d.dot(touch), w = i === nearest ? 1 : Math.max(0, (c - Math.cos(C.reach)) / (1 - Math.cos(C.reach)))
        F.d.lerp(touch, Math.min(1, dt * C.pull * (i === nearest ? 3 : w * w)))
      }
      F.d.normalize()
      if (F.d.y < -0.45) F.d.y += (-0.45 - F.d.y) * 0.5 // (never down into the snow)
      F.d.normalize()
      // (the one that reaches the fingertip swells smoothly, and the one it hands over to takes over smoothly)
      F.tk += ((touching && i === nearest ? 1 : 0) - F.tk) * (1 - Math.exp(-dt * 6))
      const tw = 1 + (C.touchWidth - 1) * F.tk, tb = (1 + (C.touchBright - 1) * F.tk) * (1 - 0.3 * C.jitter * (0.5 + 0.25 * Math.sin(t * 17 + F.ph) + 0.25 * Math.sin(t * 31 + F.ph * 2))) // (flickering, quickly but smoothly)
      const S = tmp.copy(F.d).multiplyScalar(0.085).add(core).clone()
      // (its end on the glass dances: a fast, small shiver on top of the wander)
      const E = F.d.clone().add(new THREE.Vector3(Math.sin(t * 23 + F.ph), Math.sin(t * 29 + F.ph * 2), Math.sin(t * 19 + F.ph * 3)).multiplyScalar(0.02 * C.jitter)).normalize().multiplyScalar(Rg)
      const tbp = tb * pw.value
      path(i * 2, S, E, F.ph, C.width * tw, tbp)
      // the fork: off the trunk two-thirds of the way out, to a point near its end
      const fs = (i * 2 + 1) * (SEG + 1) * 2, ts = (i * 2) * (SEG + 1) * 2 + Math.round(SEG * 0.62) * 2
      const S2 = new THREE.Vector3((pos[ts * 3] + pos[ts * 3 + 3]) / 2, (pos[ts * 3 + 1] + pos[ts * 3 + 4]) / 2, (pos[ts * 3 + 2] + pos[ts * 3 + 5]) / 2)
      const E2 = F.d.clone().add(F.fork.clone().multiplyScalar(0.6 + 0.2 * Math.sin(t * 0.7 + F.ph))).normalize().multiplyScalar(Rg)
      path(i * 2 + 1, S2, E2, F.ph * 1.7, C.width * 0.6 * tw, tbp * 0.7)
      void fs
      // the splashes on the glass
      for (const [k, at, s] of [[i * 2, E, 0.07 * tw], [i * 2 + 1, E2, 0.045]] as const) {
        q.identity()
        tips.setMatrixAt(k, mm.compose(at, q, sc.set(s, s, s)))
        tipA.setX(k, tbp * (k === i * 2 ? 0.6 + 0.8 * F.tk : 0.6))
      }
    }
    // (the filaments not in use: folded away)
    for (let s = n * 2; s < STRANDS; s++) { for (let v = s * (SEG + 1) * 2; v < (s + 1) * (SEG + 1) * 2; v++) { glowA[v] = 0; pos[v * 3] = pos[v * 3 + 1] = pos[v * 3 + 2] = 0 } tipA.setX(s, 0) }
    geo.attributes.position.needsUpdate = true; geo.attributes.glow.needsUpdate = true
    tips.instanceMatrix.needsUpdate = true; tipA.needsUpdate = true
    g.userData.sound = { on: pw.value, touch: touchK }
    haze.scale.setScalar(1 + touchK * 0.15 + Math.sin(t * 3) * 0.03)
  }
  g.name = 'plasma'
  return g
}
