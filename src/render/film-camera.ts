import type * as THREE from 'three/webgpu'

/** Each film's own camera: a small, steady way of looking that tells you which picture you are in — eased in as its
 *  scene comes, eased out as it goes. Applied after the camera is placed each frame, so it never adds up.
 *  amount: all of it (× ) · ease: in / out (s) · dutch: Nightmare's tilt (rad) · float: Wonka's and NeverEnding's drift (rad) ·
 *  push: Polar's push toward the train (0.12 = 12% closer) over `pushOver` s · low: Oz looking up (rad) · rise: Oz's crane
 *  shot — it starts this much lower and closer (rad) and rises to its view over `riseOver` s · iris: Méliès, the frame
 *  closing in round the picture (darker edges) */
export const FILM_CAM = { on: true, amount: 1, ease: 1.5, dutch: 0.04, float: 0.03, push: 0.12, pushOver: 10, low: 0.025, rise: 0.07, riseOver: 6, iris: 0.6 }

export class FilmCamera {
  private scene = ''
  private k = 0
  private t = 0
  /** how much darker the edges should go now (Méliès' iris), for the picture's vignette */
  vig = 0
  /** how far the camera is rolled now (rad): the backdrop is drawn to the screen, so it is turned with it */
  roll = 0

  /** each frame, after the camera is placed: scene = the scene now ('' when none of a film's) */
  apply(camera: THREE.PerspectiveCamera, scene: string, dt: number) {
    const C = FILM_CAM
    const want = C.on && scene ? 1 : 0
    if (scene && scene !== this.scene) { this.scene = scene; this.t = 0 } // (a film comes: its own look, from its start)
    this.k += (want - this.k) * Math.min(1, dt / Math.max(0.1, C.ease) * 2.5)
    this.t += dt
    this.vig = 0; this.roll = 0
    if (this.k < 0.001) return
    const k = this.k * C.amount, t = this.t
    let roll = 0, yaw = 0, pitch = 0, zoom = 1
    switch (this.scene) {
      case 'nightmare': roll = C.dutch + Math.sin(t * 0.21) * C.dutch * 0.2; break // (the world askew, leaning a little more and less)
      case 'wonka': yaw = Math.sin(t * 0.31) * C.float; pitch = Math.sin(t * 0.23 + 1) * C.float * 0.6; roll = Math.sin(t * 0.19 + 2) * C.float * 0.7; zoom = 1 + Math.sin(t * 0.17) * C.float; break // (floating, as in a dream of sugar)
      case 'neverending': roll = Math.sin(t * 0.07) * C.float * 0.8; zoom = 1 + Math.sin(t * 0.06 + 1) * 0.015; break // (slow, like turning pages)
      case 'polar': zoom = 1 + C.push * Math.min(1, t / Math.max(1, C.pushOver)) ** 0.8; break // (the slow push in, toward the night train)
      case 'emerald': { const e = Math.min(1, t / Math.max(0.5, C.riseOver)), u = 1 - (1 - e) ** 3; pitch = C.low + C.rise * (1 - u); zoom = 1.02 + C.rise * 0.8 * (1 - u); break } // (a crane shot: from low and close, rising to look up at the Emerald City)
      case 'rocket': this.vig = C.iris; break // (locked off, still, the frame closing round it like an old iris)
    }
    if (roll || yaw || pitch) { camera.rotateY(yaw * k); camera.rotateX(pitch * k); camera.rotateZ(roll * k) }
    if (zoom !== 1) { camera.zoom *= 1 + (zoom - 1) * k; camera.updateProjectionMatrix() }
    this.vig *= k; this.roll = roll * k
  }
}
