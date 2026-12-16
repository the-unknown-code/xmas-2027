import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'

/** The menu opening: a shockwave runs out from the globe — a ring that pushes the picture outward as it passes and
 *  smears it along the way it is going (a radial blur), fading as it spreads.
 *  push: how far the ring shoves the picture (screen heights) · blur: how long the smear behind it is (screen heights) ·
 *  width: how thick the ring is (screen heights) · reach: how far out it goes (screen heights) · over: how long (s) ·
 *  zoom: the whole picture's radial blur toward the globe at the first instant, dying away (screen heights) */
export const SHOCKWAVE = { on: true, push: 0.007, blur: 0.036, width: 0.31, reach: 1.1, over: 2.3, zoom: 0.054 }

export const SH = { k: uniform(0), at: uniform(new THREE.Vector2(0.5, 0.5)), R: uniform(0), width: uniform(0.12), push: uniform(0), blur: uniform(0), zoom: uniform(0) }

export class Shockwave {
  private t = -1
  /** fire it from a point of the screen (uv: 0 … 1, y down) */
  start(at: { x: number; y: number } | null) {
    if (!SHOCKWAVE.on) return
    this.t = 0
    if (at) SH.at.value.set(at.x, at.y)
  }
  update(dt: number) {
    if (this.t < 0) return
    this.t += dt
    const u = Math.min(1, this.t / Math.max(0.1, SHOCKWAVE.over))
    const out = 1 - Math.pow(1 - u, 3) // (fast off the mark, slowing as it spreads)
    const fade = Math.pow(1 - u, 1.5)
    SH.R.value = out * SHOCKWAVE.reach
    SH.width.value = SHOCKWAVE.width * (0.5 + out) // (it widens as it goes)
    SH.push.value = SHOCKWAVE.push * fade
    SH.blur.value = SHOCKWAVE.blur * fade
    SH.zoom.value = SHOCKWAVE.zoom * Math.pow(1 - u, 4)
    SH.k.value = fade
    if (u >= 1) { this.t = -1; SH.k.value = 0 }
  }
}
