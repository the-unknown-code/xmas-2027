import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'

/** The tornado's camera: as it rises the camera pushes in on the globe (`zoom`: how much closer at its height), shakes —
 *  smooth, hand-held, growing with the wind (`shake` / `roll`: radians at its height, `speed`: how fast it shakes) — and
 *  the picture smears with that movement (`blur`: one frame's travel × this) and rushes toward the globe (`rush`). */
export const TWIST_CAM = { on: true, zoom: 0.12, shake: 0.006, roll: 0.01, speed: 5, blur: 1.5, rush: 0.025 }

/** what the picture reads (render/post.ts): the smear this frame (uv), the rush toward the globe, and where the globe is (uv) */
export const TU = { dir: uniform(new THREE.Vector2()), rush: uniform(0), at: uniform(new THREE.Vector2(0.5, 0.5)) }

const ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }

export class TwistCam {
  private was = { yaw: 0, pitch: 0 }
  /** after the camera is placed each frame. t: the tornado's clock (s, < 0 = none); at: the globe on screen (uv) */
  apply(camera: THREE.PerspectiveCamera, t: number, at: { x: number; y: number } | null) {
    // up over the first 2.2 s, held through the white, let go as the new scene comes (the swap is at 4.25 s)
    const k = t < 0 || !TWIST_CAM.on ? 0 : ease(t / 2.2) * (1 - ease((t - 4.3) / 0.9))
    const s = k * k, T = Math.max(0, t) * TWIST_CAM.speed
    const yaw = (Math.sin(T) + Math.sin(T * 2.3 + 1) * 0.5 + Math.sin(T * 5.1 + 2) * 0.25) * TWIST_CAM.shake * s
    const pitch = (Math.sin(T * 1.3 + 3) + Math.sin(T * 2.9 + 0.4) * 0.5 + Math.sin(T * 4.7 + 5) * 0.25) * TWIST_CAM.shake * s
    const roll = (Math.sin(T * 0.8 + 2) + Math.sin(T * 3.1) * 0.4) * TWIST_CAM.roll * s
    if (s > 0) { camera.rotateY(yaw); camera.rotateX(pitch); camera.rotateZ(roll) }
    const z = 1 + TWIST_CAM.zoom * ease(k)
    if (Math.abs(camera.zoom - z) > 1e-5) { camera.zoom = z; camera.updateProjectionMatrix() }
    // the smear: how far the picture travelled this frame, on screen
    const fovT = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.zoom
    TU.dir.value.set(((yaw - this.was.yaw) / (2 * fovT * camera.aspect)) * TWIST_CAM.blur, (-(pitch - this.was.pitch) / (2 * fovT)) * TWIST_CAM.blur)
    TU.rush.value = TWIST_CAM.rush * s
    if (at) TU.at.value.set(at.x, at.y)
    this.was.yaw = yaw; this.was.pitch = pitch
  }
}
