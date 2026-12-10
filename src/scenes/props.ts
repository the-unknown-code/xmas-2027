import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { glossy, glow, toon } from '../render/materials'

type Rand = () => number

/**
 * Stylized pine: stacked open cones with scalloped, drooping hems
 * (reads like layered branches in the reference painting).
 */
export function pineGeometry(r: Rand, tiers = 6, scallops = 9) {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers
    const radius = 0.5 * (1 - k * 0.82)
    const h = 0.34 * (1 - k * 0.35)
    const y = 0.14 + k * 0.78
    const g = new THREE.ConeGeometry(radius, h, 56, 5, true)
    const pos = g.attributes.position as THREE.BufferAttribute
    const phase = r() * 6.28
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v)
      const z = pos.getZ(v)
      const vy = pos.getY(v)
      const t = (h / 2 - vy) / h // 0 top → 1 hem
      const a = Math.atan2(z, x)
      const s = Math.sin(a * scallops + phase)
      const grow = 1 + 0.13 * t * s + 0.05 * t
      pos.setXYZ(v, x * grow, vy - 0.07 * t * t * (0.55 + 0.45 * s) + y, z * grow)
    }
    g.computeVertexNormals()
    parts.push(g)
  }
  const merged = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())
  return merged
}

const pineGeoCache = new Map<number, THREE.BufferGeometry>()
function cachedPine(variant: number) {
  if (!pineGeoCache.has(variant)) {
    let s = variant * 9301 + 49297
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    pineGeoCache.set(variant, pineGeometry(r, 5 + (variant % 3), 8 + variant))
    PROP_SHARED.add(pineGeoCache.get(variant))
  }
  return pineGeoCache.get(variant)!
}

export const PINE_MAT = {
  inside: toon('#1d6b45', { snow: 0.14, snowMode: 'hem', ao: true }),
  hero: toon('#1f7449', { snow: 0.04, snowMode: 'hem', ao: true }),
  outside: toon('#2a5a4a', { snow: 0.55, snowMode: 'hem' }),
}
const TRUNK = toon('#5a3523', { ao: true })
const TRUNK_GEO = new THREE.CylinderGeometry(0.05, 0.07, 0.22, 10)
/** geometry/materials reused across scenes — never dispose */
export const PROP_SHARED = new Set<unknown>([TRUNK, TRUNK_GEO])

export function pine(r: Rand, height: number, mat: THREE.Material = PINE_MAT.inside) {
  const g = new THREE.Group()
  const body = new THREE.Mesh(cachedPine(Math.floor(r() * 4)), mat)
  body.rotation.y = r() * 6.28
  g.add(body)
  const trunk = new THREE.Mesh(TRUNK_GEO, TRUNK)
  trunk.position.y = 0.06
  g.add(trunk)
  g.scale.setScalar(height)
  return g
}

// ---------- ornaments ----------
const BAUBLE_GEO = new THREE.SphereGeometry(1, 24, 16)
PROP_SHARED.add(BAUBLE_GEO)
export const BAUBLES = [
  glossy('#d0141c'), glossy('#c3121a'), glossy('#1f5fd6'), glossy('#e0a42a', { metal: true, roughness: 0.22 }),
]

/** Hang baubles + fairy lights on a pine (in its local, unscaled space). */
export function decorate(tree: THREE.Group, r: Rand, baubles = 16, bulbs = 0) {
  const tiers = 6
  for (let i = 0; i < baubles; i++) {
    const k = Math.floor(r() * (tiers - 1)) / tiers
    const radius = 0.5 * (1 - k * 0.82) * 1.06
    const y = 0.14 + k * 0.78 - 0.15
    const a = r() * Math.PI * 2
    const m = new THREE.Mesh(BAUBLE_GEO, BAUBLES[Math.floor(r() * BAUBLES.length)])
    m.scale.setScalar(0.035 + r() * 0.012)
    m.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius)
    tree.add(m)
  }
  const cols = ['#ffd27a', '#ff6b5a', '#ffe9b0']
  for (let i = 0; i < bulbs; i++) {
    const t = r()
    const radius = 0.5 * (1 - t * 0.82) * 1.0
    const a = t * 28 + r() * 0.3
    const m = new THREE.Mesh(BAUBLE_GEO, glow(cols[i % 3], 5))
    m.scale.setScalar(0.012)
    m.position.set(Math.cos(a) * radius, 0.1 + t * 0.75, Math.sin(a) * radius)
    tree.add(m)
  }
}

export function starMesh(size: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? 0.42 : 1
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr)
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 2 })
  geo.center()
  const m = new THREE.Mesh(geo, glow('#ffc93c', 2.6))
  m.scale.setScalar(size)
  return m
}

/**
 * Tall, narrow, ragged pine in the hand-inked style: many thin tiers whose hems break into
 * uneven drooping spikes, a bare trunk underneath, and a pointed tip. Unit height.
 */
export function raggedPineGeometry(r: Rand, tiers = 11) {
  const parts: THREE.BufferGeometry[] = []
  const bare = 0.26 // trunk visible below the lowest branches
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1)
    const radius = 0.185 * Math.pow(1 - k, 0.8) + 0.018
    const h = 0.2 * (1 - k * 0.45)
    const y = bare + k * (1 - bare - 0.08) + h * 0.45
    const g = new THREE.ConeGeometry(radius, h, 44, 4, true)
    const pos = g.attributes.position as THREE.BufferAttribute
    const spikes = 5 + Math.floor(r() * 4)
    const ph = r() * 6.28
    const ph2 = r() * 6.28
    const sag = (r() - 0.5) * 0.06 // each tier hangs a little lopsided
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v)
      const z = pos.getZ(v)
      const vy = pos.getY(v)
      const t = (h / 2 - vy) / h // 0 at the tip of the tier → 1 at its hem
      const a = Math.atan2(z, x)
      const spike = Math.pow(Math.max(0, Math.sin(a * spikes + ph)), 2.5) + 0.35 * Math.pow(Math.max(0, Math.sin(a * (spikes * 2 + 1) + ph2)), 4)
      const grow = 1 + t * t * (0.75 * spike - 0.12)
      const droop = t * t * (0.05 + 0.1 * spike) + t * sag * Math.cos(a)
      pos.setXYZ(v, x * grow, vy - droop + y, z * grow)
    }
    parts.push(g)
  }
  const tip = new THREE.ConeGeometry(0.02, 0.12, 8)
  tip.translate(0, 1 - 0.03, 0)
  parts.push(tip)
  const trunk = new THREE.CylinderGeometry(0.012, 0.022, bare + 0.12, 8)
  trunk.translate(0, (bare + 0.12) / 2, 0)
  parts.push(trunk)
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!
  merged.computeVertexNormals()
  parts.forEach((g) => g.dispose())
  return merged
}

/**
 * Dead trunk: a tall thin spire, slightly bent, with short broken branch stubs angled downward
 * on both sides (barbs). Unit height.
 */
export function barbedTrunkGeometry(r: Rand) {
  const parts: THREE.BufferGeometry[] = []
  const bend = (r() - 0.5) * 0.16
  const spire = new THREE.ConeGeometry(0.03, 1, 7, 10)
  spire.translate(0, 0.5, 0)
  const sp = spire.attributes.position as THREE.BufferAttribute
  for (let v = 0; v < sp.count; v++) {
    const y = sp.getY(v)
    sp.setX(v, sp.getX(v) + bend * Math.sin(y * Math.PI))
  }
  parts.push(spire)
  const barbs = 6 + Math.floor(r() * 7)
  for (let i = 0; i < barbs; i++) {
    const y = 0.22 + r() * 0.7
    const len = (0.05 + r() * 0.1) * (1.15 - y)
    const barb = new THREE.ConeGeometry(0.008 * (1.2 - y), len, 4)
    barb.translate(0, len / 2, 0)
    const side = r() < 0.5 ? -1 : 1
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(bend * Math.sin(y * Math.PI) + side * 0.03 * (1 - y), y, (r() - 0.5) * 0.02),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -side * (1.75 + r() * 0.7))), // hanging downward
      new THREE.Vector3(1, 1, 1),
    )
    barb.applyMatrix4(m)
    parts.push(barb)
  }
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!
  merged.computeVertexNormals()
  parts.forEach((g) => g.dispose())
  return merged
}
