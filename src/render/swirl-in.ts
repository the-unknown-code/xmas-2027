import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'

/** Wonka's world coming in, as the film's dream: for its first seconds the picture swirls round the globe in waves —
 *  rings of it twisting one way and the next the other, the ripples flowing outward — then it calms and is still.
 *  amount: how far a ring twists (radians) · waves: rings across its reach · flow: how fast they run outward ·
 *  reach: how far out it goes (screen heights) · over: how long it lasts (s) · zoom: how much closer it starts */
export const SWIRL_IN = { on: true, amount: 0.55, waves: 5, flow: 1.6, reach: 1.1, over: 2, zoom: 0.08 }

export const SI = { k: uniform(0), at: uniform(new THREE.Vector2(0.5, 0.5)), reach: uniform(1.1), zoom: uniform(0), waves: uniform(5), phase: uniform(0) }

export class SwirlIn {
  private t = -1
  /** the swirl gathering before a change (0 … 1 of its strength), turning on its own clock (set from outside; 0 = none) */
  pre = 0
  private preT = 0
  start() { if (SWIRL_IN.on) this.t = 0 }
  /** each frame; at: the globe's middle on screen (uv) */
  update(dt: number, at: { x: number; y: number } | null) {
    if (this.t < 0) {
      // (the gathering twirl, before the change: the same waves, coming on as `pre` rises)
      if (this.pre > 0.001) {
        this.preT += dt
        SI.k.value = SWIRL_IN.amount * this.pre; SI.zoom.value = 0; SI.reach.value = SWIRL_IN.reach; SI.waves.value = SWIRL_IN.waves
        SI.phase.value = this.preT * SWIRL_IN.flow * Math.PI * 2
        if (at) SI.at.value.set(at.x, at.y)
      } else { this.preT = 0; SI.k.value = 0; SI.zoom.value = 0 }
      return
    }
    this.t += dt
    const u = Math.min(1, this.t / Math.max(0.1, SWIRL_IN.over))
    // (full from the first frame, holding through most of it, then calming: gone by the end)
    const e = 1 - Math.pow(Math.max(0, (u - 0.45) / 0.55), 2) * (3 - 2 * Math.max(0, (u - 0.45) / 0.55))
    SI.k.value = SWIRL_IN.amount * e
    SI.zoom.value = SWIRL_IN.zoom * e
    SI.reach.value = SWIRL_IN.reach; SI.waves.value = SWIRL_IN.waves
    SI.phase.value = this.t * SWIRL_IN.flow * Math.PI * 2
    if (at) SI.at.value.set(at.x, at.y)
    if (u >= 1) this.t = -1
  }
}
