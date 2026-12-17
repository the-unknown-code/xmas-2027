import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { card, extrude } from '../scenes/films/melies-cutouts'

/**
 * Méliès' moon, struck: crags of card standing on the floor either side of the globe, three flats deep
 * as in a toy theatre — each layer its own depth, reach and grey, the far ones paler. Broad slabs of
 * rock leaning in toward the globe (our own cut, after the film's jagged lunar rocks). They pop up off
 * the floor, front layer first, once the capsule has struck. One draw a layer; still once up.
 * start (s after the strike) · stagger (s between layers) · rise (s each takes) · edge (grey of the cut edges)
 * each layer: z (depth: + toward you) · inner (how near the globe it starts) · width · height · tone (grey) · seed (its shape)
 */
export const MOON_CRAGS = {
  start: 1.2, stagger: 0.25, rise: 0.55, edge: uniform(0.3),
  layers: [
    { name: 'front', z: 0.45, inner: 1.25, width: 2.6, height: 0.8, tone: uniform(0.02), seed: 3 },
    { name: 'middle', z: -0.9, inner: 1.45, width: 3.2, height: 1.35, tone: uniform(0.11), seed: 7 },
    { name: 'back', z: -2.4, inner: 1.7, width: 4.2, height: 2.0, tone: uniform(0.22), seed: 13 },
  ],
}

const FLOOR_Y = -1.126 // (the world's floor, where the globe's base stands)

/** one side's crag, standing on y = 0 from x = inner outward (sign: which side), slabs leaning in */
function cragShape(sign: number, inner: number, width: number, height: number, seed: number) {
  let q = seed * 9301 + 49297
  const rnd = () => ((q = (q * 9301 + 49297) % 233280) / 233280)
  const pts: THREE.Vector2[] = [new THREE.Vector2(inner * sign, -0.02)]
  const n = Math.max(3, Math.round(width / 0.45))
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = (inner + width * u) * sign
    const peak = height * (0.35 + 0.65 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2)) * (0.6 + rnd() * 0.4) // (rising away from the globe)
    const lean = -sign * (0.06 + rnd() * 0.1) * height
    if (i > 0) pts.push(new THREE.Vector2(x - sign * 0.07, peak * (0.5 + rnd() * 0.25))) // (a gap between slabs)
    pts.push(new THREE.Vector2(x + lean, peak)) // (a slab's tip, leaning in)
    pts.push(new THREE.Vector2(x + lean + sign * 0.08, peak * (0.75 + rnd() * 0.15))) // (its broken shoulder)
  }
  pts.push(new THREE.Vector2((inner + width + 0.2) * sign, -0.02))
  return new THREE.Shape(pts)
}

export class MoonCrags {
  readonly group = new THREE.Group()
  private flats: THREE.Mesh[] = []
  private t = -1

  constructor() {
    this.group.visible = false
    this.layout()
  }

  /** (re)cut the flats from the settings */
  layout() {
    for (const f of this.flats) { f.geometry.dispose(); (f.material as THREE.Material).dispose(); this.group.remove(f) }
    this.flats = MOON_CRAGS.layers.map((L) => {
      const geo = mergeGeometries([-1, 1].map((sign) => extrude(cragShape(sign, L.inner, L.width, L.height, L.seed + (sign > 0 ? 1 : 0)), 0.03)))!
      const m = new THREE.Mesh(geo, card(L.tone, MOON_CRAGS.edge))
      m.position.set(0, FLOOR_Y, L.z)
      m.frustumCulled = false
      this.group.add(m)
      return m
    })
    this.dirty = true // (cut again: shown at once as they stand now)
  }
  /** their entrance again (after a timing change) */
  replay() { if (this.t >= 0) this.t = 0 }
  private dirty = false

  /** struck: seconds since the capsule struck the moon (< 0: not struck — none there) */
  update(dt: number, struck: number) {
    if (struck < 0) { if (this.t !== -1) { this.t = -1; this.group.visible = false } return }
    if (this.t < 0) this.t = 0
    const C = MOON_CRAGS
    const end = C.start + C.stagger * this.flats.length + C.rise + 0.5
    if (this.t > end && !this.dirty) return // (all up: nothing to do)
    this.dirty = false
    this.t = Math.min(this.t + dt, end + 0.01)
    this.group.visible = true
    this.flats.forEach((f, i) => {
      // popped up off the floor like a pop-up book's page: over-shooting, then settling
      const u = Math.max(0, (this.t - C.start - C.stagger * i) / Math.max(0.05, C.rise))
      const k = Math.min(1, u), e = 1 - (1 - k) ** 3
      f.visible = u > 0
      f.scale.set(1, Math.max(0.001, e + Math.sin(k * Math.PI) * 0.12), 1)
    })
  }
}
