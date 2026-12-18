/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { mx_noise_vec3, normalize, positionView, reflect, screenUV, cameraPosition, float, mix, normalView, positionLocal, positionWorld, smoothstep, time, uniform, vec2, vec3 } from 'three/tsl'
import { GLOBE, groundHeight } from '../core/dims'
import { LIGHT, glossy, glow, toon } from '../render/materials'
import { texNoise, noiseAny } from '../render/noise'
import { pine } from './props'
import { bakeInto, mergeByMaterial } from '../render/merge-by-material'

export type Rand = () => number

export const MAT = {
  snow: toon('#f4f6fb', { ao: true }),
  coal: toon('#16161a', { gloss: 0.6 }),
  carrot: toon('#ff7a1a', { gloss: 0.3 }),
  wood: toon('#8a4a2a', { ao: true }),
  woodDark: toon('#4a2a1a', { ao: true }),
  lacquer: glossy('#b4121a', { roughness: 0.15 }),
  bus: toon('#d4161e', { gloss: 0.8, ao: true }),
  window: glow('#ffbf5e', 3.2),
}
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 32, 18),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  cone: new THREE.ConeGeometry(1, 1, 16),
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, s: number | [number, number, number], p: [number, number, number]) {
  const m = new THREE.Mesh(geo, mat)
  if (Array.isArray(s)) m.scale.set(...s)
  else m.scale.setScalar(s)
  m.position.set(...p)
  return m
}

export function spot(r: Rand, maxR = GLOBE.groundRadius * 0.82, minR = 0) {
  const a = r() * Math.PI * 2
  const d = minR + Math.sqrt(r()) * (maxR - minR)
  const x = Math.cos(a) * d
  const z = Math.sin(a) * d
  return { x, z, y: groundHeight(x, z) }
}

export function ring(g: THREE.Group, r: Rand, n: number, minR: number, size: [number, number], back = false) {
  // (the trees never move: all of them, crown and trunk, baked into one mesh per material — two draws, not two a tree)
  const forest = new THREE.Group(); forest.name = 'trees'
  for (let i = 0; i < n; i++) {
    let p = spot(r, GLOBE.groundRadius * 0.86, minR)
    if (back && p.z > 0.15) p = { ...p, z: -p.z }
    const t = pine(r, size[0] + r() * (size[1] - size[0]))
    t.position.set(p.x, p.y - 0.015, p.z)
    forest.add(t); bakeInto(t)
  }
  mergeByMaterial(forest)
  g.add(forest)
}

/** what the scene is told every frame, so things in it can react */
export interface SceneFrame {
  /** the globe in the visitor's hand right now, or let go of it less than a second ago (a shake of theirs, not a stir that came by itself) */
  handled?: boolean
  /** the scene is still arriving: the shake that brought it settling, its own spin round still going */
  arriving?: boolean
  /** how stirred the liquid is: 0 calm … above 1 a hard shake */
  turbulence: number
  /** which side the shake pushes toward: −1 left … 1 right */
  push: number
  /** a point out in front of the globe where the pointer is (world space), or null when it has not moved for a while */
  look: THREE.Vector3 | null
  /** the pointer's line into the picture (world space), or null when it has not moved for a while */
  ray?: THREE.Ray | null
  /** how fast the globe is turning (radians a second, + or −) */
  spin?: number
}

/** A sheet of fog standing across the globe at depth z: thicker low down, with slow drifting holes. */
/** how far behind the middle of the globe this point is, as seen from the camera: −1 at the front of the glass … 1 at the back */
export const behindMiddle = (): any => {
  const center = LIGHT.center as any
  return positionWorld.sub(center).dot(center.sub(cameraPosition).normalize())
}

export function fogSheet(z: number, amount: number, seed: number) {
  const radius = Math.sqrt(Math.max(0.01, GLOBE.innerRadius ** 2 - z ** 2))
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const p = positionLocal
  const d = p.xy.length().div(radius) // 0 centre … 1 where the sheet meets the glass
  const low = smoothstep(0.75, -0.55, p.y.div(radius)) // denser toward the ground
  const wisp = texNoise(vec3(p.x.mul(2.4).add(time.mul(0.035)), p.y.mul(3.6), seed * 7.3)).mul(0.35).add(0.65)
  mat.colorNode = vec3(LIGHT.flake as unknown as THREE.Node<'vec3'>).mul(0.5)
  // (a sheet that the turning of the globe has brought round to the front thins away: fog belongs behind)
  mat.opacityNode = low.mul(wisp).mul(smoothstep(1.0, 0.8, d)).mul(amount).mul(smoothstep(-0.1, 0.45, behindMiddle()))
  mat.fog = false
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), mat)
  m.position.z = z
  m.renderOrder = 0
  return m
}

// What polished tin reflects: the picture around it (the backdrop, as the glass sees it). Set by the
// experience once the backdrop exists.
export let reflectFrom: ((uv: any) => any) | null = null
export function setReflections(f: (uv: any) => any) { reflectFrom = f }
/** the Tin Man's metal (see ?debug): how much it mirrors, the dull grey under the mirror, overall brightness, highlights, dents, brushed streaks, tarnish */
export const TIN = { reflect: uniform(0.5), base: uniform(0.1), brightness: uniform(0.85), shine: uniform(0.7), dents: uniform(1), brushed: uniform(1), tarnish: uniform(0.6) }

/**
 * Polished tin. No lights: what it shows is what is around it. A mirror's colour is its
 * reflection: the view bounced off the surface (dented a little, as tin is) reads the backdrop at
 * that point of the picture, pushed the way the bounce goes; where it bounces back toward the
 * viewer it sees only the dark room. Fresnel makes the grazing edges brighter; the strong light
 * behind the globe gives a hot streak of highlight; the metal is brushed (fine streaks down it),
 * and dull in its seams.
 */
export function tinMaterial(dull = 0) {
  const m = new THREE.MeshBasicNodeMaterial()
  const pl = positionLocal
  const dent = mx_noise_vec3(pl.mul(11)).mul(0.11).add(mx_noise_vec3(pl.mul(37)).mul(0.035)).mul(TIN.dents)
  const n = normalize(normalView.add(dent))
  const v = normalize(positionView)
  const r = reflect(v, n)
  const cosT = n.dot(v.negate()).max(0)
  const fres = float(0.62).add(float(0.38).mul(cosT.oneMinus().pow(5)))
  // What it sees: the picture around the globe, read where the bounce points — straight through for
  // what is behind (into the picture), and, for what faces us, the same world seen the other way
  // round (the room in front is unseen, but lit like the rest: brighter overhead, dark underfoot)
  const env = reflectFrom
    ? (reflectFrom(screenUV.add(vec2(r.x, r.y.negate()).mul(0.42)).clamp(0.002, 0.998)) as any)
    : vec3(0.5)
  const front = smoothstep(-0.2, 0.5, r.z)
  const sky = smoothstep(-0.35, 0.6, r.y)
  // (how much of that it mirrors; the rest is the tin's own dull grey)
  let col: any = mix(vec3(TIN.base), env.mul(mix(float(1.4), sky.mul(0.9).add(0.25), front)), TIN.reflect)
  // a soft key light high on the left in front, so a face turned toward us still shows its shape
  const K = normalize(vec3(-0.55, 0.6, 0.6))
  col = col.add(vec3(0.9).mul(r.dot(K).max(0).pow(6)).mul(TIN.shine)).add(vec3(1.6).mul(r.dot(K).max(0).pow(80)).mul(TIN.shine))
  // the light behind the globe, high: a hot, tight highlight where the bounce points at it
  const L = normalize(vec3(0.15, 0.45, -1))
  col = col.add(vec3(2.2).mul(r.dot(L).max(0).pow(90)).mul(TIN.shine)).add(vec3(0.35).mul(r.dot(L).max(0).pow(12)).mul(TIN.shine))
  // brushed: fine streaks running down the metal; and tarnish, dull in patches
  const streak = noiseAny(vec3(pl.x.mul(5), pl.y.mul(260), pl.z.mul(5))).mul(0.5).add(0.5)
  const tarnish = noiseAny(pl.mul(6.5)).mul(0.5).add(0.5)
  col = col.mul(fres).mul(mix(float(1), streak.mul(0.35).add(0.8), TIN.brushed)).mul(mix(float(1), tarnish.mul(0.35).add(0.65), TIN.tarnish)).mul(1 - dull).mul(TIN.brightness)
  m.colorNode = col
  m.fog = false
  return m
}

/** felt, in one grey: soft light round its edges, a fine nap */
export function felt(tone: number) {
  const m = new THREE.MeshBasicNodeMaterial()
  const n = normalView, v = normalize(positionView)
  const rim = float(1).sub(n.dot(v.negate()).abs()).pow(2)
  const nap = noiseAny(positionLocal.mul(150)).mul(0.5).add(0.5)
  const lit = n.dot(normalize(vec3(-0.4, 0.7, 0.6))).mul(0.5).add(0.5)
  m.colorNode = vec3(tone).mul(lit.mul(0.7).add(0.45)).add(vec3(0.1).mul(rim)).mul(nap.mul(0.25).add(0.88))
  m.side = THREE.DoubleSide
  m.fog = false
  return m
}
