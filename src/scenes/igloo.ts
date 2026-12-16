import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, cos, float, fract, length, mix, normalWorld, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec2, vec3 } from 'three/tsl'
import { noiseAny } from '../render/noise'
import { groundHeight } from '../core/dims'
import { LIGHT, toon } from '../render/materials'
import type { SceneFrame } from './shared'
import { IdleBeat, IDLE_BUSINESS, keys } from './idle-business'
import { IglooEyes, IGLOO_EYES } from './igloo-eyes'
import { type Rand, GEO, mesh, ring } from './shared'

/** the igloo: its size, how many trees stand round it, how much of the globe's glow shows behind it, how hard a shake must be to stir the northern lights
 *  (turbulence), how strongly it ripples them, how much faster even a soft shake makes them run (and the fastest
 *  they may ever run — any faster and the curtains strobe), how long they take to fade (s), how fast they ripple, how far a shake makes
 *  them ripple, how dark the night sky is, how many stars, and how warm the lamp inside glows */
export const IGLOO = {
  size: 1.2, trees: 4, backGlow: 0.1, stirAt: 0.12, bright: 1.6, fade: 7, ripple: 1, stirSpeed: 4, topSpeed: 2.5, billow: 0.06,
  glow: uniform(0), phase: uniform(0), night: uniform(0.92), stars: uniform(4), lamp: uniform(1),
}

type Map = (s: number, t: number, r: number, out: THREE.Vector3) => THREE.Vector3
const domeMap: Map = (s, t, r, o) => o.set(r * Math.cos(t) * Math.cos(s), r * Math.sin(t), r * Math.cos(t) * Math.sin(s))
const archMap: Map = (s, t, r, o) => o.set(r * Math.cos(s), r * Math.sin(s), t)

/** cut snow blocks: each a curved slab (pillowed outer face, square-cut sides), merged into one geometry; per vertex a
 *  tint and how far in from the block's edge it is (for the soft worn arrises) */
class Blocks {
  pos: number[] = []; tint: number[] = []; edge: number[] = []; idx: number[] = []
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3()
  private face(map: Map, g: (x: number, y: number) => [number, number, number, number], nx: number, ny: number, tint: number, centre: THREE.Vector3) {
    const base = this.pos.length / 3, v = this.a
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const [s, t, r, e] = g(i / nx, j / ny)
      map(s, t, r, v); this.pos.push(v.x, v.y, v.z); this.tint.push(tint); this.edge.push(e)
    }
    // wind it outward: compare the first quad's normal with the way out from the block's middle
    const P = this.pos, p = (k: number, o: THREE.Vector3) => o.set(P[(base + k) * 3], P[(base + k) * 3 + 1], P[(base + k) * 3 + 2])
    const m = Math.min(Math.floor(nx / 2), nx - 1) + Math.min(Math.floor(ny / 2), ny - 1) * (nx + 1)
    p(m, this.a); p(m + 1, this.b); p(m + nx + 1, this.c)
    const n = this.b.sub(this.a).cross(this.c.sub(this.a))
    p(m, this.c)
    const flip = n.dot(this.c.sub(centre)) < 0
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = base + j * (nx + 1) + i, w = q + 1, x = q + nx + 1, y = x + 1
      if (flip) this.idx.push(q, x, w, w, x, y); else this.idx.push(q, w, x, w, y, x)
    }
  }
  add(map: Map, s0: number, s1: number, t0: number, t1: number, rIn: number, rOut: number, bulge: number, tint = 1, ns = 5, nt = 4) {
    const centre = map((s0 + s1) / 2, (t0 + t1) / 2, (rIn + rOut) / 2, new THREE.Vector3())
    const S = (x: number) => s0 + (s1 - s0) * x, T = (y: number) => t0 + (t1 - t0) * y, Rr = (y: number) => rIn + (rOut - rIn) * y
    this.face(map, (x, y) => [S(x), T(y), rOut + bulge * Math.sin(Math.PI * x) ** 0.6 * Math.sin(Math.PI * y) ** 0.6, Math.min(x, 1 - x, y, 1 - y)], ns, nt, tint, centre)
    this.face(map, (x, y) => [S(x), t0, Rr(y), 0], ns, 1, tint, centre)
    this.face(map, (x, y) => [S(x), t1, Rr(y), 0], ns, 1, tint, centre)
    this.face(map, (x, y) => [s0, T(x), Rr(y), 0], nt, 1, tint, centre)
    this.face(map, (x, y) => [s1, T(x), Rr(y), 0], nt, 1, tint, centre)
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 1))
    g.setAttribute('edge', new THREE.Float32BufferAttribute(this.edge, 1))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    return g
  }
}

/**
 * An igloo of cut snow blocks — courses laid round and up, each block offset from the one below, a low arched tunnel
 * of blocks for a door, lamplight inside spilling out over the snow. Behind it, the back of the glass is a night sky
 * full of stars, the northern lights hanging in it: still, they drift and shimmer; shake the globe and they flare up
 * and ripple across the sky, catching the rims of the blocks, then slowly fade back.
 */
export function igloo(r: Rand) {
  const g = new THREE.Group()
  const S = IGLOO
  const y0 = groundHeight(0, 0)
  const R = 0.3, thick = 0.038, gap = 0.0055, bulge = 0.007
  const B = new Blocks()
  // the dome: courses of blocks, fewer and smaller toward the top, every other course offset by half a block
  const rows = 7, top = Math.PI * 0.43, dE = top / rows, door = Math.PI / 2
  for (let i = 0; i < rows; i++) {
    const t0 = i * dE, t1 = (i + 1) * dE, tm = (t0 + t1) / 2
    const n = Math.max(6, Math.round((Math.PI * 2 * R * Math.cos(tm)) / 0.105)), step = (Math.PI * 2) / n
    const off = (i % 2) * step * 0.5 + (r() - 0.5) * step * 0.2, gs = gap / (R * Math.cos(tm)) / 2, gt = gap / R / 2
    for (let k = 0; k < n; k++) {
      const s0 = off + k * step, s1 = s0 + step
      const mid = ((s0 + s1) / 2) % (Math.PI * 2)
      if (t0 < 0.3 && Math.abs(mid - door) < 0.45) continue // (the way in, behind the tunnel)
      const rr = R + (r() - 0.5) * 0.004
      B.add(domeMap, s0 + gs, s1 - gs, t0 + gt, t1 - gt, rr - thick, rr, bulge, 0.94 + r() * 0.08)
    }
  }
  B.add(domeMap, 0, Math.PI * 2, top + gap / R, Math.PI / 2, R - thick, R, bulge * 0.6, 1, 16, 3) // (the key block on top)
  // the tunnel: two courses of arched blocks out to the front, staggered
  const tR = 0.125, tz = [0.19, 0.305, 0.42]
  for (let c = 0; c < 2; c++) {
    const cuts = c ? [0, 0.5, 1.5, 2.5, 3.5, 4] : [0, 1, 2, 3, 4]
    for (let k = 0; k < cuts.length - 1; k++) {
      const s0 = (cuts[k] / 4) * Math.PI, s1 = (cuts[k + 1] / 4) * Math.PI, gs = gap / tR / 2
      B.add(archMap, s0 + (k ? gs : 0), s1 - (k < cuts.length - 2 ? gs : 0), tz[c] + gap / 2, tz[c + 1] - gap / 2, tR - 0.032, tR + (r() - 0.5) * 0.003, bulge, 0.94 + r() * 0.08, 4, 3)
    }
  }
  // (the lamp dims while eyes look out of the tunnel)
  const lampK = uniform(1), eyes = new IglooEyes()
  const glow = S.glow, lamp = S.lamp.mul(lampK)
  // the blocks: packed snow, soft light from the key, the arrises worn round, darker low down; the rims lit cold by
  // the northern lights behind
  const snowMat = new THREE.MeshBasicNodeMaterial()
  {
    const n = normalWorld, tint = attribute('tint', 'float'), edge = attribute('edge', 'float')
    const ndl = n.dot(LIGHT.keyDir).mul(0.5).add(0.5)
    const key = smoothstep(0.25, 0.9, ndl)
    const sky = n.y.mul(0.5).add(0.5)
    const worn = smoothstep(0, 0.14, edge).mul(0.22).add(0.78)
    const low = smoothstep(0, 0.2, positionWorld.y.sub(LIGHT.groundY)).mul(0.35).add(0.65)
    const grain = sin(positionWorld.x.mul(410)).mul(sin(positionWorld.y.mul(377).add(positionWorld.z.mul(290)))).mul(0.025).add(1)
    const v = cameraPosition.sub(positionWorld).normalize()
    const back = float(1).sub(n.dot(v).clamp(0, 1)).pow(2.5).mul(n.dot(vec3(0, 0.45, -0.89)).add(0.35).clamp(0, 1))
    const snow = vec3(0.9, 0.93, 0.98).mul(key.mul(0.62).add(sky.mul(0.22)).add(0.16)).mul(worn).mul(low).mul(grain).mul(tint.min(1.06))
    const rim = vec3(0.55, 0.9, 0.78).mul(back).mul(0.4)
    snowMat.colorNode = snow.add(rim)
  }
  const house = new THREE.Group()
  house.position.y = y0 - 0.015
  house.scale.setScalar(S.size)
  house.add(new THREE.Mesh(B.geometry(), snowMat))
  // inside: the shadowed core the seams open onto, the tunnel's dark lining, and the lit doorway deep in it
  const shadow = new THREE.MeshBasicNodeMaterial({ color: '#2a2c33' })
  house.add(new THREE.Mesh(new THREE.SphereGeometry(R - thick - 0.001, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), shadow))
  const lining = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide })
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(tR - 0.033, tR - 0.033, 0.24, 24, 1, true, Math.PI / 2, Math.PI), lining)
  tube.rotation.x = Math.PI / 2; tube.position.z = 0.31
  // (the cylinder's local y runs along the tunnel once turned: deep inside is warm, the mouth dark)
  lining.colorNode = mix(vec3(1, 0.8, 0.55).mul(lamp.mul(0.6)), vec3(0.04, 0.04, 0.05), smoothstep(-0.12, 0.1, positionLocal.y.negate()))
  house.add(tube)
  const doorway = new THREE.MeshBasicNodeMaterial()
  doorway.colorNode = vec3(1, 0.85, 0.6).mul(lamp.mul(1.1)).mul(smoothstep(0.1, 0.0, length(uv().sub(vec2(0.5, 0.1)))).mul(0.5).add(0.5))
  const lit = new THREE.Mesh(new THREE.CircleGeometry(tR - 0.033, 24, 0, Math.PI), doorway)
  lit.position.z = 0.2
  house.add(lit)
  lit.onBeforeRender = (_r, _s, cam) => eyes.seen(cam)
  house.add(eyes.group)
  // lamplight spilling out of the tunnel over the snow
  const spillMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  spillMat.colorNode = vec3(1, 0.88, 0.7)
  spillMat.opacityNode = smoothstep(0.5, 0.0, length(uv().sub(0.5))).pow(2).mul(lamp).mul(0.45)
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5), spillMat)
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.006, 0.56)
  house.add(spill)
  g.add(house)
  // drifts of snow banked against it
  for (const [x, z, s] of [[-0.33, 0.1, 0.08], [0.35, 0.02, 0.07], [0.2, 0.42, 0.05], [-0.18, 0.45, 0.045]] as const) g.add(mesh(GEO.sphere, toon('#f2f3f7', { ao: true }), [s * 1.8, s * 0.45, s], [x, groundHeight(x, z) - 0.01, z]))
  ring(g, r, S.trees, 0.62, [0.12, 0.2], true)

  // the sky: the whole glass is night all round — stars, and the northern lights hanging in it, drawn behind everything.
  // (all of it follows the angle round the globe, so it meets itself seamlessly whichever way the globe is turned)
  // (solid, not see-through: see-through things are left out of what the stirred water refracts, so a shake would
  // flash the pale room through the sky)
  const skyMat = new THREE.MeshBasicNodeMaterial({ depthWrite: false, side: THREE.BackSide })
  {
    const Rs = 0.9, a = uv().x.mul(Math.PI * 2), ca = cos(a), sa = sin(a), e = positionLocal.y.div(Rs), ph = S.phase
    const ring3 = (k: number, z: THREE.Node<'float'>) => vec3(ca.mul(k), sa.mul(k), z)
    // the fine vertical rays, shimmering along, and where along the sky the curtains are lit (slowly changing)
    const rayN = noiseAny(ring3(42, time.mul(0.25))) // (their shimmer keeps its own calm pace: no flicker when shaken)
    const litN = noiseAny(ring3(1.1, ph.mul(0.05).add(11)))
    let aur = vec3(0, 0, 0) as unknown as THREE.Node<'vec3'>
    let lum = float(0) as unknown as THREE.Node<'float'>
    // [foot height, how tall, sideways wave, where it is lit]
    const bands = [[0.1, 0.62, 3, 0.1], [0.26, 0.52, 4, 0.4], [0.44, 0.42, 5, -0.15]] as const
    bands.forEach(([foot, tall, k, lit], i) => {
      // the curtain's path folds and swirls slowly; a shake sends ripples running along it
      const fold = noiseAny(ring3(1.7, ph.mul(0.11).add(i * 7.3)))
      const path = fold.mul(0.13).add(sin(a.mul(k).add(ph.mul(0.5 + i * 0.17)).add(i * 2)).mul(0.035))
        .add(sin(a.mul(7).sub(ph.mul(0.9)).add(i)).mul(glow.min(1.5).mul(S.billow)))
      const d = e.sub(path.add(foot))
      const edge = smoothstep(-0.014, 0.004, d) // (a sharp bright lower hem)
      const body = float(1).sub(smoothstep(0, tall, d)).pow(1.6)
      const hem = smoothstep(0.06, 0.0, d).mul(1.4)
      // brighter where the drapery turns edge-on to us
      const drape = abs(sin(a.mul(9 + i * 4).add(fold.mul(4)).add(ph.mul(0.3)))).pow(6).mul(0.9).add(0.45)
      const rays = smoothstep(-0.35, 0.7, rayN.add(i * 0.2)).mul(0.75).add(0.25)
      const span = smoothstep(-0.25, 0.35, litN.add(lit))
      const I = edge.mul(body.add(hem)).mul(drape).mul(rays).mul(span)
      const haze = smoothstep(0.3, 0.0, abs(d.sub(0.05))).mul(span).mul(0.12) // (the soft glow round each curtain)
      const hue = mix(mix(vec3(0.3, 1, 0.55), vec3(0.45, 0.95, 0.8), smoothstep(0.0, 0.12, d)), vec3(0.85, 0.35, 0.8), smoothstep(0.15, tall, d))
      aur = aur.add(hue.mul(I.add(haze))) as never
      lum = lum.add(I) as never
    })
    const flare = float(1.3) // (a shake moves them; their brightness never changes)
    // stars all round: one in a few cells, a few big ones, twinkling, dimmed where the lights are bright
    const cell = vec2(uv().x.mul(190), e.mul(30)), id = cell.floor() // (cells about square on the glass)
    const h = fract(sin(id.x.mul(12.9898).add(id.y.mul(78.233))).mul(43758.5453))
    const dist = length(fract(cell).sub(0.5))
    const big = smoothstep(0.993, 0.996, h)
    const dot = smoothstep(mix(float(0.3), float(0.45), big), 0.0, dist).pow(2.5)
    const tw = sin(time.mul(2.3).add(h.mul(80))).mul(0.4).add(0.6)
    const star = smoothstep(0.9, 0.93, h).mul(dot).mul(tw).mul(big.add(1)).mul(S.stars).mul(smoothstep(0.02, 0.2, e)).mul(float(1).sub(lum.mul(0.6).clamp(0, 0.5)))
    // the night: deepest overhead, a faint green airglow along the horizon
    const night = mix(vec3(0.03, 0.045, 0.05), vec3(0.006, 0.01, 0.022), smoothstep(0.0, 0.5, e))
    skyMat.colorNode = mix(vec3(0.3, 0.31, 0.33), night, S.night).add(aur.mul(flare)).add(vec3(star.mul(3)))
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(0.9, 72, 32, 0, Math.PI * 2, 0, Math.PI * 0.62), skyMat)
  sky.renderOrder = -1 // (drawn first: everything else in front of it)
  g.add(sky)

  // a shake stirs them: they flare up quickly and fade back slowly, running faster while they flare
  let k = 0, stir = 0
  const idle = new IdleBeat('igloo', 1.5)
  g.userData.update = (dt: number, f: SceneFrame) => {
    stir += (f.turbulence - stir) * (1 - Math.exp(-dt * 4)) // (any shake, however soft, quickens them)
    const want = Math.min(1, Math.max(0, (f.turbulence - S.stirAt) * 1.5))
    k = want > k ? k + (want - k) * (1 - Math.exp(-dt * 1.5)) : Math.max(0, k - dt / S.fade)
    glow.value = k * S.bright
    S.phase.value += dt * Math.min(S.topSpeed, S.ripple * (0.3 + Math.min(1, stir) * S.stirSpeed + k * 2))
    eyes.update(dt)
    lampK.value = 1 - eyes.amount * IGLOO_EYES.dim
    { // (idle: someone moves past the lamp inside — it dips twice and steadies)
      const ip = eyes.amount > 0.01 ? -1 : idle.step(dt, f)
      if (ip >= 0) lampK.value *= 1 - 0.6 * Math.min(1, IDLE_BUSINESS.amount) * keys(ip, [[0, 0], [0.15, 1], [0.3, 0.2], [0.45, 0.8], [0.7, 0.1], [1, 0]])
    }
  }
  g.userData.backGlow = () => S.backGlow
  g.userData.dispose = () => { glow.value = 0 }
  return g
}
