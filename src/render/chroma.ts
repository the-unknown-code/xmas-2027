import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { SH } from './shockwave'

/**
 * Chromatic aberration: the picture split into two colours (`colA` one way, `colB` the other), as an old lens does at its
 * edge. Along the menu's shockwave ring as it opens (the click: for `menuOver` s), outward from the globe while it is
 * shaken, and up and down while it is lifted.
 * menu: split along the ring (screen heights) · shake: at the screen's edge, at full speed · lift: up and down, at full
 * speed (screen heights) · shakeFrom / shakeFull, liftFrom / liftFull: the speeds it starts and is full at · rise / fall:
 * how fast it comes and goes (1/s) · only: on the globe alone (its edge softened by `soft`, of its radius), full at its rim. Costs three reads of the picture, only while it shows.
 */
export const CHROMA = { on: true, menu: 0.006, menuOver: 1.2, shake: 0.025, lift: 0.02, shakeFrom: 1, shakeFull: 4, liftFrom: 0.2, liftFull: 1.5, rise: 10, fall: 3, colA: '#ff2020', colB: '#2040ff', only: true, soft: 0.08 }

export const CA = { k: uniform(0), v: uniform(0), ring: uniform(0), at: uniform(new THREE.Vector2(0.5, 0.5)), rad: uniform(0.3), only: uniform(1), soft: uniform(0.08), colA: uniform(new THREE.Color(1, 0, 0)), colB: uniform(new THREE.Color(0, 0, 1)) }

const ramp = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / Math.max(0.001, b - a)))

export class Chroma {
  private k = 0
  private v = 0
  private menuT = -1
  private pulseT = -1
  private pulseK = 0
  private pulseOver = 0.4
  /** a short split all round the globe's middle, dying away over `over` s (a secret found) */
  pulse(k: number, over: number) { this.pulseT = 0; this.pulseK = k; this.pulseOver = Math.max(0.05, over) }
  /** the menu opened (its shockwave fired): the split runs along its ring for CHROMA.menuOver s */
  menu() { this.menuT = 0 }
  /** each frame: the globe's speed sideways and up (units/s), and where its middle is (uv: 0 … 1, y down) */
  update(dt: number, speed: number, up: number, at: { x: number; y: number; r?: number } | null, allowed: boolean) {
    const C = CHROMA, ok = C.on && allowed
    const ease = (x: number, want: number) => x + (want - x) * (1 - Math.exp(-dt * (want > x ? C.rise : C.fall)))
    this.k = ease(this.k, ok ? C.shake * ramp(speed, C.shakeFrom, C.shakeFull) : 0)
    this.v = ease(this.v, ok ? C.lift * ramp(up, C.liftFrom, C.liftFull) : 0)
    if (this.pulseT >= 0) { this.pulseT += dt; const u = this.pulseT / this.pulseOver; if (u >= 1) this.pulseT = -1; else if (C.on) this.k = Math.max(this.k, this.pulseK * Math.pow(1 - u, 2)) }
    if (this.k < 1e-5) this.k = 0
    if (this.v < 1e-5) this.v = 0
    CA.k.value = this.k; CA.v.value = this.v
    let ring = 0
    if (this.menuT >= 0) { this.menuT += dt; const u = this.menuT / Math.max(0.05, C.menuOver); if (u >= 1) this.menuT = -1; else ring = C.on ? C.menu * Math.pow(1 - u, 1.5) * Math.min(1, SH.k.value * 20) : 0 }
    CA.ring.value = ring
    CA.colA.value.set(C.colA); CA.colB.value.set(C.colB)
    if (at) { CA.at.value.set(at.x, at.y); if (at.r) CA.rad.value = at.r }
    CA.only.value = C.only ? 1 : 0; CA.soft.value = C.soft
  }
}
