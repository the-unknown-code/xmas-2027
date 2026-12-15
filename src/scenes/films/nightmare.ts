import * as THREE from 'three/webgpu'
import { abs, atan, attribute, cameraPosition, float, fract, max, min, mix, normalWorld, positionLocal, positionWorld, sin, smoothstep, step, time, uniform, vec2, vec3 } from 'three/tsl'
import { noiseAny } from '../../render/noise'
import { groundHeight } from '../../core/dims'
import { LIGHT } from '../../render/materials'
import type { Rand, SceneFrame } from '../shared'
import { WindupBats } from './windup-bats'
import { CoffinGift } from './coffin-gift'
import { FLOOR } from '../../physics/baubles'

/** the Halloween-town globe — the glass grown into a carved pumpkin: the candle's brightness and how much it flickers,
 *  how much light it throws through the skin itself, how often it gutters (nearly out, then back, times a minute), how
 *  hard it flares when the globe is shaken, the waxy shine, the skin's colours (deep, and on the lobes' crowns), how
 *  thick its walls are, how it slowly breathes in and out, how crooked it sits (degrees), and how far the room around
 *  it sinks into the dark */
export const NIGHTMARE = {
  glow: uniform(1.4), flicker: uniform(0.35), through: uniform(0.35), gutter: 3, flare: 1.5, sheen: uniform(0.5),
  deep: uniform(new THREE.Color('#c74d0d')), crown: uniform(new THREE.Color('#fa9429')), wall: 0.16,
  breathe: 0.012, dark: 0.55, fps: 12, smoothSwarm: false,
  /** (the candle's state, worked out each frame: guttering and flaring) */
  flame: uniform(1),
}

/** only the part of a shell round the carved face (its triangles there): the wall layers show only at the cuts, so
 *  the rest of each — hidden behind the skin, but paid for in full (cut by alpha, so nothing is skipped early) — is
 *  not drawn at all */
function faceOnly(geo: THREE.BufferGeometry) {
  const idx = geo.index!, pa = geo.attributes.position, keep: number[] = [], c = new THREE.Vector3(), t = new THREE.Vector3()
  for (let i = 0; i < idx.count; i += 3) {
    c.set(0, 0, 0)
    for (let k = 0; k < 3; k++) c.add(t.fromBufferAttribute(pa, idx.getX(i + k)))
    c.normalize()
    if (c.z > 0.05 && Math.abs(Math.atan2(c.x, c.z)) < 0.95 && c.y > -0.62 && c.y < 0.58) keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2))
  }
  geo.setIndex(keep)
  return geo
}

/** a pumpkin's shape: squat, in uneven lobes with deep grooves between, a little lopsided, dimpled at the top where the
 *  stem grows and at the bottom; `groove` per vertex: how deep in a groove it lies (for the shading) */
function pumpkinShape(rad: number, seg: number, lobes: number, squash = 0.78, dimple = 1) {
  const geo = new THREE.SphereGeometry(rad, seg, Math.round(seg * 0.6)), pa = geo.attributes.position, w = new THREE.Vector3()
  const groove = new Float32Array(pa.count)
  const widths = Array.from({ length: lobes }, (_, i) => 1 + 0.18 * Math.sin(i * 2.3 + 1.1)) // (lobes of uneven width)
  const total = widths.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pa.count; i++) {
    w.fromBufferAttribute(pa, i)
    const a = (Math.atan2(w.x, w.z) + Math.PI * 2) % (Math.PI * 2)
    // where in its lobe this angle falls (0 … 1 across the lobe)
    let acc = 0, f = 0
    for (const wd of widths) { const span = (wd / total) * Math.PI * 2; if (a < acc + span) { f = (a - acc) / span; break } acc += span }
    const g = Math.pow(1 - Math.sin(Math.PI * f), 7) // (1 in the groove, falling off fast across the lobe)
    const lobe = Math.sin(Math.PI * f) ** 0.5
    const y = w.y / rad
    const swell = 1 - 0.12 * g + 0.03 * lobe * (1 - y * y) // (each lobe a slice of its own, the grooves cut deep)
    const bump = 1 + 0.008 * Math.sin(w.x * 61 + w.y * 37) * Math.sin(w.z * 53 - w.y * 29) // (small knobbles)
    w.x *= swell * bump * 1.04; w.z *= swell * bump
    w.y *= squash
    const pole = Math.abs(y)
    if (pole > 0.7) w.y *= 1 - Math.pow((pole - 0.7) / 0.3, 2) * (y > 0 ? 0.32 : 0.2) * dimple // (sunk in at the top and the bottom)
    w.y += 0.012 * rad * Math.sin(a * 1 + 0.6) // (a touch lopsided)
    pa.setXYZ(i, w.x, w.y, w.z)
    groove[i] = g
  }
  geo.setAttribute('groove', new THREE.BufferAttribute(groove, 1))
  geo.computeVertexNormals()
  return geo
}

/** the stem: a thick woody stalk, ridged all round, flaring where it grows from the pumpkin, bent over and cut off */
function stemShape(R: number) {
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0.004, 0.05, 0), new THREE.Vector3(0.02, 0.1, -0.006), new THREE.Vector3(0.05, 0.13, -0.014)].map((p) => p.multiplyScalar(R / 0.27)))
  const tube = new THREE.TubeGeometry(curve, 24, 1, 20, false), pa = tube.attributes.position, c = new THREE.Vector3(), w = new THREE.Vector3()
  for (let i = 0; i < pa.count; i++) {
    const ring = Math.floor(i / 21), t = ring / 24, k = i % 21
    curve.getPoint(t, c)
    w.fromBufferAttribute(pa, i).sub(c)
    const ridge = 1 + 0.16 * Math.abs(Math.sin((k / 20) * Math.PI * 5)) // (five ridges)
    const r = (R / 0.27) * (0.02 + 0.03 * Math.pow(1 - t, 6)) * (1 - 0.15 * t) * ridge // (flared at its foot)
    w.normalize().multiplyScalar(r).add(c)
    pa.setXYZ(i, w.x, w.y, w.z)
  }
  tube.computeVertexNormals()
  return tube
}

/**
 * The carved pumpkin: skin, the thick flesh of its walls (seen in the cut edges) and the scraped-out hollow, all cut by
 * the same face; a candle burning inside. `R` its radius, `squash` how squat. Its face is worked out from the direction
 * round its middle (so every layer of it is cut the same): u across the face (0 = straight at us), v up it.
 */
function carvedPumpkin(R: number, squash: number, dimple: number, withCandle: boolean) {
  const S = NIGHTMARE
  const dir = positionLocal.normalize()
  const u = atan(dir.x, dir.z), v = dir.y.mul(1.25)
  const p = vec2(u, v)
  const tri = (a: [number, number], b: [number, number], c: [number, number]) => {
    const e = (q: [number, number], w: [number, number]) => p.x.sub(q[0]).mul(w[1] - q[1]).sub(p.y.sub(q[1]).mul(w[0] - q[0]))
    return step(0, min(min(e(a, b).negate(), e(b, c).negate()), e(c, a).negate()))
  }
  // an original face, lopsided: one eye big and leaning, the other a narrow squint; the nose off to one side; a crooked
  // grin rising to one cheek, its teeth uneven, one missing
  const eyes = tri([-0.56, 0.08], [-0.1, 0.2], [-0.4, 0.54]).add(tri([0.13, 0.24], [0.48, 0.19], [0.33, 0.37]))
  const nose = tri([-0.03, -0.01], [0.13, 0.02], [0.07, 0.14])
  const au = abs(u)
  const lo = u.mul(u).mul(0.75).sub(0.5).add(u.mul(0.09))
  const hi = u.mul(u).mul(0.55).sub(0.19).add(u.mul(0.11))
  const tu = u.mul(3.1).add(sin(u.mul(7)).mul(0.18)).add(0.5) // (teeth spaced a little unevenly)
  const tooth = abs(fract(tu).sub(0.5)).mul(2)
  const gap = step(0.22, abs(u.sub(0.18))) // (a tooth knocked out)
  const top = hi.sub(float(0.11).mul(tooth.oneMinus()).mul(step(u, 0.5)).mul(step(-0.52, u)).mul(gap))
  const bot = lo.add(float(0.09).mul(tooth).mul(step(au, 0.44)).mul(step(0.07, au)))
  const grin = step(bot, v).mul(step(v, top)).mul(step(-0.6, u)).mul(step(u, 0.72))
  const front = step(0, dir.z)
  const cut = max(max(eyes, nose), grin).mul(front).clamp(0, 1)
  // shaved, not cut through: the skin peeled away so the candle glows dimly through the thin flesh
  const band = (k: number, b: number, w: number, u0: number, u1: number) => smoothstep(w, w * 0.4, abs(v.sub(u.mul(k).add(b)))).mul(step(u0, u)).mul(step(u, u1))
  const shave = band(-0.35, 0.47, 0.03, -0.6, -0.12).add(band(0.42, 0.33, 0.022, 0.12, 0.5)).add(band(-1.6, 1.33, 0.02, 0.64, 0.78)).mul(front).clamp(0, 1).mul(cut.oneMinus())

  // the candle: its own restless flicker, and (from the scene's update) the guttering and the flare after a shake
  const flame = S.glow.mul(S.flame).mul(noiseAny(vec3(time.mul(7), 0, 0)).mul(S.flicker).add(1)).mul(noiseAny(vec3(time.mul(23), 3, 0)).mul(S.flicker.mul(0.4)).add(1))
  const lobes = 10
  // the skin: its deep colour going to the crown colour on the lobes, mottled and streaked along the ribs, dark deep in
  // the grooves; soft light wrapping round, a waxy sheen, the snow's light from below
  const skin = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }) // (both sides: never see-through from any angle)
  {
    const n = normalWorld, view = cameraPosition.sub(positionWorld).normalize()
    const gr = attribute('groove', 'float')
    const wrap = n.dot(LIGHT.keyDir).add(0.35).div(1.35).clamp(0, 1)
    const fill = n.y.mul(-0.5).add(0.5).mul(0.18)
    const mottle = noiseAny(positionLocal.mul(18 / R * 0.27)).mul(0.5).add(0.5)
    const streak = noiseAny(vec3(u.mul(40), dir.y.mul(3), 2)).mul(0.5).add(0.5)
    const albedo = mix(mix((S.deep as any), (S.crown as any), mottle.mul(0.6).add(streak.mul(0.4))), (S.deep as any).mul(0.35), gr.mul(0.85))
    const lit = albedo.mul(wrap.mul(0.78).add(0.16).add(fill)).mul(gr.mul(-0.45).add(1))
    const h = LIGHT.keyDir.add(view).normalize()
    const spec = n.dot(h).max(0).pow(28).mul(S.sheen).mul(gr.oneMinus()).mul(0.55)
    const rim = float(1).sub(n.dot(view).clamp(0, 1)).pow(3).mul(0.12)
    // the candle's light glowing through the skin itself — most where it is thinnest, in the grooves, and from below
    const through = vec3(1, 0.42, 0.08).mul(flame).mul(S.through).mul(gr.mul(0.8).add(0.35)).mul(smoothstep(0.9, -0.6, dir.y).mul(0.7).add(0.3))
    skin.colorNode = mix(lit.add(vec3(spec)).add(vec3(1, 0.6, 0.3).mul(rim)).add(through), vec3(1, 0.7, 0.32).mul(flame.mul(0.45).add(0.12)), shave)
    skin.opacityNode = cut.oneMinus()
  }
  // the walls: the flesh between skin and hollow, pale and close-grained, lit by the candle — layered shells, cut the
  // same, so the cut edges show their thickness (the deeper, the warmer and brighter, nearer the flame)
  const walls = new THREE.Group()
  const layers = 4
  for (let i = 1; i <= layers; i++) {
    const k = i / layers
    const m = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5 }) // (front faces only: their backs lie beyond the hollow, hidden)
    const grain = noiseAny(positionLocal.mul(220 / R * 0.27)).mul(0.12).add(0.92)
    m.colorNode = mix(vec3(0.95, 0.74, 0.38), vec3(1, 0.62, 0.22), k).mul(flame.mul(0.35 + 0.25 * k).add(0.18)).mul(grain)
    m.opacityNode = cut.oneMinus()
    // (the same number of segments as the skin: coarser, a layer's surface cut straight across the skin's narrow
    // grooves — and showed through them, a pale strip outside)
    walls.add(new THREE.Mesh(faceOnly(pumpkinShape(R * (1 - S.wall * k * 0.98), 96, lobes, squash, dimple)), m))
  }
  // the hollow: scraped out — stringy fibres hanging down, gouges of the spoon, a few seeds left clinging — filled with
  // the candle's light, brightest low down round the flame
  const inner = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide })
  {
    const P = positionLocal.mul(0.27 / R)
    const strings = noiseAny(vec3(P.x.mul(40), P.y.mul(4), P.z.mul(40))).mul(0.5).add(0.5)
    const gouge = abs(sin(P.y.mul(60).add(noiseAny(P.mul(8)).mul(4)))).pow(4)
    const seedN = noiseAny(P.mul(70))
    const seeds = smoothstep(0.55, 0.62, seedN).mul(smoothstep(-0.1, -0.4, dir.y))
    const base = vec3(1, 0.6, 0.2).mul(strings.mul(0.45).add(0.6)).mul(gouge.mul(-0.25).add(1))
    inner.colorNode = mix(base, vec3(1, 0.95, 0.75), seeds.mul(0.6)).mul(flame).mul(smoothstep(0.35, -0.5, dir.y).mul(0.75).add(0.35))
  }
  const pumpkin = new THREE.Group()
  pumpkin.add(new THREE.Mesh(pumpkinShape(R, 96, lobes, squash, dimple), skin), walls, new THREE.Mesh(pumpkinShape(R * (1 - S.wall), 96, lobes, squash, dimple), inner))
  // the candle: a stub of wax, a flame on it, swaying
  const candle = new THREE.Group()
  const wax = new THREE.MeshBasicNodeMaterial(); wax.colorNode = vec3(1, 0.9, 0.7).mul(flame.mul(0.4).add(0.3))
  const cR = Math.min(R, 0.3)
  candle.add(new THREE.Mesh(new THREE.CylinderGeometry(cR * 0.11, cR * 0.12, cR * 0.2, 14).translate(0, cR * 0.1, 0), wax))
  const fire = new THREE.MeshBasicNodeMaterial(); fire.colorNode = vec3(1, 0.88, 0.55).mul(flame.mul(1.6))
  const tip = new THREE.Mesh(new THREE.SphereGeometry(cR * 0.06, 12, 10).scale(1, 2.3, 1).translate(0, cR * 0.08, 0), fire)
  tip.position.y = cR * 0.24
  candle.add(tip)
  candle.visible = withCandle
  // the stem: thick and ridged
  const stemMat = new THREE.MeshBasicNodeMaterial()
  {
    const n = normalWorld, wrap = n.dot(LIGHT.keyDir).add(0.3).div(1.3).clamp(0, 1)
    const L = positionLocal.mul(0.27 / R)
    const fibre = noiseAny(vec3(L.x.mul(300), L.y.mul(25), L.z.mul(300))).mul(0.5).add(0.5)
    stemMat.colorNode = mix(vec3(0.3, 0.27, 0.15), vec3(0.55, 0.5, 0.33), fibre.mul(0.7).add(L.y.mul(3).clamp(0, 0.3))).mul(wrap.mul(0.75).add(0.2))
  }
  const stem = new THREE.Mesh(stemShape(R), stemMat)
  stem.position.y = R * squash * (1 - 0.32 * dimple) - R * 0.02
  pumpkin.add(stem)
  const sway = () => {
    const t = performance.now() / 1000
    tip.rotation.z = Math.sin(t * 5.3) * 0.12 + Math.sin(t * 11.7) * 0.05
    tip.scale.y = 1 + Math.sin(t * 9.1) * 0.08
  }
  return { pumpkin, candle, sway }
}

/**
 * Halloween come to Christmas, the way Tim Burton might have it: the glass itself has grown into a great carved
 * pumpkin, crooked on its base, slowly breathing; a candle gutters and flares inside, its light glowing through the
 * skin and pouring out of the lopsided face; the room around sinks into the dark. Shake it and the flame leaps.
 */
export function nightmare(_r: Rand) {
  const g = new THREE.Group()
  const S = NIGHTMARE
  const y0 = groundHeight(0, 0)
  // in the globe: the coffin-shaped present (the carved pumpkin now sits outside, by the dead tree: OutsidePumpkin)
  const coffin = new CoffinGift()
  coffin.group.position.set(0, y0 - 0.005, 0.02)
  coffin.baseY = y0 - 0.005
  g.add(coffin.group)
  g.userData.coffin = coffin
  // wind-up bats flying round the globe
  const bats = new WindupBats()
  g.add(bats.group)
  let gutterT = -1, flare = 0
  g.userData.update = (dt: number, f: SceneFrame) => {
    const t = performance.now() / 1000
    bats.update(dt)
    coffin.update(dt, f.turbulence)
    void t
    // now and then the flame gutters: it shrinks nearly to nothing, hangs there, and catches again
    if (gutterT < 0 && Math.random() < (S.gutter / 60) * dt) gutterT = 0
    let k = 1
    if (gutterT >= 0) {
      gutterT += dt
      k = gutterT < 0.25 ? 1 - 0.85 * (gutterT / 0.25) : gutterT < 0.7 ? 0.15 + Math.random() * 0.1 : Math.min(1, 0.15 + (gutterT - 0.7) * 1.6)
      if (gutterT > 1.3) gutterT = -1
    }
    // shaken: the flame leaps up, then settles
    flare = Math.max(flare * Math.exp(-dt * 1.5), Math.min(1, f.turbulence))
    S.flame.value = k * (1 + flare * S.flare * (0.8 + Math.random() * 0.4))
  }
  g.userData.backdropDark = () => S.dark
  g.userData.dispose = () => { S.flame.value = 1 }
  return g
}

/** the carved pumpkin, out of the globe now: sitting on the floor by the dead tree, its candle still guttering and
 *  flaring inside (the scene works the flame out). Where it sits (left/right and back/front, × the globe's radius),
 *  how it is turned (°), how big it is (× radius), how far it is lifted (+) or sunk (−) into the snow (× radius), and how
 *  crooked it sits (°) — it still breathes (NIGHTMARE.breathe) */
export const PUMPKIN_OUT = { x: 1.95, z: 0.55, turn: -25, size: 0.42, lift: 0, tilt: 5 }

export class OutsidePumpkin {
  readonly group = new THREE.Group()
  private holder = new THREE.Group()
  private made = carvedPumpkin(0.93, 1, 0.35, true)
  private anchor = new THREE.Vector3()
  private placed = false

  constructor() {
    this.made.candle.position.y = groundHeight(0, 0) - 0.01
    this.made.candle.scale.setScalar(1.6)
    this.holder.add(this.made.pumpkin, this.made.candle)
    this.group.add(this.holder)
    this.group.name = 'outside-pumpkin'
    this.group.visible = false
  }

  reset() { this.placed = false }

  /** placed by the globe where it stood when the scene came */
  update(globe: THREE.Vector3, radius: number) {
    if (!this.placed) { this.anchor.copy(globe); this.placed = true }
    const P = PUMPKIN_OUT, t = performance.now() / 1000, s = P.size * radius
    this.made.sway()
    this.group.position.set(this.anchor.x + P.x * radius, FLOOR + 0.93 * s + P.lift * radius, this.anchor.z + P.z * radius)
    this.holder.scale.setScalar(s * (1 + Math.sin(t * 0.9) * NIGHTMARE.breathe))
    this.holder.rotation.set(0, (P.turn * Math.PI) / 180, (P.tilt * Math.PI) / 180)
  }
}
