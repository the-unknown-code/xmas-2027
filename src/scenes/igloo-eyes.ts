import * as THREE from 'three/webgpu'
import { float, uniform, vec3 } from 'three/tsl'

/** eyes in the igloo's tunnel: once the door has faced the camera (within `range`°) for `wait` s, three pairs open one by
 *  one (`gap` s apart), deep in the tunnel; turn the igloo away and they shut. Their size, how bright, how much the lamp
 *  inside dims while they are there (0 = not at all) */
export const IGLOO_EYES = { range: 10, wait: 3, gap: 0.8, size: 1, bright: uniform(1.8), dim: 0.85, onAppear: null as null | (() => void) }

/** where each pair looks out from, in the igloo's own space (the tunnel runs out along +z, its floor at y 0) */
const PAIRS: [number, number, number][] = [[-0.042, 0.048, 0.27], [0.045, 0.03, 0.29], [0.004, 0.074, 0.25]]

export class IglooEyes {
  readonly group = new THREE.Group()
  private pairs: THREE.Group[] = []
  private open: number[] = []
  private facing = 0
  private blinkAt: number[] = []
  private dir = new THREE.Vector3()
  private at = new THREE.Vector3()
  private cam = new THREE.Vector3()
  /** how open the eyes are on the whole (0 … 1): the igloo dims its lamp by it */
  amount = 0
  private told = false

  constructor() {
    const mat = new THREE.MeshBasicNodeMaterial()
    mat.colorNode = vec3(0.95, 1, 0.8).mul(IGLOO_EYES.bright).mul(float(1))
    mat.fog = false
    const geo = new THREE.CircleGeometry(0.0075, 14)
    for (const [x, y, z] of PAIRS) {
      const p = new THREE.Group()
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(geo, mat)
        e.position.x = s * 0.0105
        e.rotation.z = s * 0.25 // (a little slanted: they look sly)
        e.scale.set(1.25, 0.8, 1)
        p.add(e)
      }
      p.position.set(x, y, z)
      p.visible = false
      this.group.add(p)
      this.pairs.push(p)
      this.open.push(0)
      this.blinkAt.push(2 + Math.random() * 4)
    }
  }

  /** the camera, as the igloo is drawn (the eyes only know where it is from this) */
  seen(camera: THREE.Camera) { this.cam.copy(camera.position) }

  update(dt: number) {
    const E = IGLOO_EYES
    // the door looks out along the igloo's +z: is the camera within range of it (round the vertical)?
    const host = this.group.parent
    if (!host) return
    host.getWorldDirection(this.dir)
    host.getWorldPosition(this.at)
    const toCam = this.cam.clone().sub(this.at)
    const off = Math.abs(Math.atan2(this.dir.x * toCam.z - this.dir.z * toCam.x, this.dir.x * toCam.x + this.dir.z * toCam.z))
    const inRange = (off * 180) / Math.PI <= E.range
    this.facing = inRange ? this.facing + dt : 0
    // (the first pair opening: once each time they come)
    if (inRange && this.facing >= E.wait && this.open[0] === 0 && !this.told) { this.told = true; E.onAppear?.() }
    if (!inRange && this.open.every((o) => o === 0)) this.told = false
    let sum = 0
    this.pairs.forEach((p, i) => {
      const want = inRange && this.facing >= E.wait + i * E.gap ? 1 : 0
      // they open slowly, as if waking; they shut fast
      this.open[i] = want ? Math.min(1, this.open[i] + dt / 0.35) : Math.max(0, this.open[i] - dt / 0.12)
      // now and then a blink
      this.blinkAt[i] -= dt
      let lid = 1
      if (this.blinkAt[i] < 0.14 && this.open[i] >= 1) { lid = Math.abs(this.blinkAt[i] - 0.07) / 0.07; if (this.blinkAt[i] < 0) this.blinkAt[i] = 2.5 + Math.random() * 4 }
      const o = this.open[i] * this.open[i] * (3 - 2 * this.open[i]) * lid
      p.visible = o > 0.01
      p.scale.set(E.size, Math.max(0.001, o) * E.size, E.size)
      sum += this.open[i]
    })
    this.amount = sum / this.pairs.length
  }
}
