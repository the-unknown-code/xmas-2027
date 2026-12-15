import * as THREE from 'three/webgpu'
import { float, instancedBufferAttribute, uv, smoothstep, uniform, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'

/** Rain on the floor: drops land here and there round the globe and each opens a ring on the wet table that spreads and
 *  fades — the more it rains, the more of them. rate (drops a second, at full rain) · size (how wide a ring spreads,
 *  × the globe's radius) · life (s each lasts) · bright · near / far (how close to the lens and how far behind the
 *  globe they land, × its radius) · wide (how far out to each side) */
export const RAIN_RIPPLES = { on: true, rate: 40, size: 0.3, life: 0.8, bright: uniform(1.6), near: 2.6, far: 1.6, wide: 3.4 }

const MAX = 96

export class RainRipples {
  readonly mesh: THREE.InstancedMesh
  private life = new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(1), 1)
  private drops = Array.from({ length: MAX }, () => ({ t: 1, x: 0, z: 0, s: 1, dur: 1 }))
  private next = 0
  private owed = 0
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
  private v = new THREE.Vector3()
  private sc = new THREE.Vector3()

  constructor() {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const life = instancedBufferAttribute(this.life) as any
    // a thin ring (and a fainter one inside it), thinning as it spreads, fading out
    const r = uv().sub(0.5).length().mul(2)
    const ring = smoothstep(0.78, 0.9, r).mul(smoothstep(1, 0.92, r)).add(smoothstep(0.42, 0.5, r).mul(smoothstep(0.58, 0.5, r)).mul(0.45))
    const fade = float(1).sub(life).pow(1.6)
    mat.colorNode = vec3(1, 1, 1).mul(ring).mul(fade).mul(RAIN_RIPPLES.bright)
    mat.fog = false
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), mat, MAX)
    this.mesh.geometry.setAttribute('ripLife', this.life)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    this.mesh.count = 0
    const lm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const lr = uv().sub(0.5).length().mul(2)
    lm.colorNode = vec3(1, 1, 1).mul(smoothstep(0.8, 0.93, lr).mul(smoothstep(1, 0.95, lr))).mul(RAIN_RIPPLES.bright).mul(0.8)
    lm.fog = false
    this.lines = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), lm, 32)
    this.lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.lines.frustumCulled = false; this.lines.renderOrder = 2; this.lines.count = 0
  }

  /** a ring spreading from one spot (a ball afloat there): where on the table, how big the thing */
  splash(x: number, z: number, r: number) {
    const d = this.drops[this.next]; this.next = (this.next + 1) % MAX; d.t = 0; d.dur = 1.4; d.s = r * 3; d.x = x; d.z = z
  }
  /** the water lines: a bright thin ring where each floating thing meets the water (set each frame) */
  readonly lines: THREE.InstancedMesh
  setLines(list: { x: number; z: number; r: number }[]) {
    const n = Math.min(list.length, 32)
    for (let i = 0; i < n; i++) { const l = list[i]; this.m.compose(this.v.set(l.x, FLOOR + 0.003, l.z), this.q, this.sc.setScalar(l.r * 1.06)); this.lines.setMatrixAt(i, this.m) }
    this.lines.count = n; this.lines.visible = n > 0
    if (n) this.lines.instanceMatrix.needsUpdate = true
  }
  /** each frame: how hard it is raining (0 … 1), and where the globe stands and how big it is */
  update(dt: number, rain: number, globe: THREE.Vector3, radius: number) {
    const C = RAIN_RIPPLES
    const on = C.on && rain > 0.01
    if (on) {
      this.owed += dt * C.rate * rain
      while (this.owed >= 1) {
        this.owed -= 1
        const d = this.drops[this.next]; this.next = (this.next + 1) % MAX
        d.t = 0; d.dur = C.life * (0.75 + Math.random() * 0.5); d.s = C.size * radius * (0.6 + Math.random() * 0.8)
        // anywhere on the table in sight, but not on the globe's own foot
        for (let k = 0; k < 6; k++) {
          d.x = globe.x + (Math.random() * 2 - 1) * C.wide * radius; d.z = globe.z + (-C.far + Math.random() * (C.far + C.near)) * radius
          if (Math.hypot(d.x - globe.x, d.z - globe.z) > radius * 1.15) break
        }
      }
    }
    let n = 0, live = false
    for (const d of this.drops) {
      if (d.t >= 1) continue
      d.t = Math.min(1, d.t + dt / d.dur)
      live = true
      if (d.t < 0) continue // (waiting a beat: the second ring of a splash)
      const grow = 0.15 + 0.85 * (1 - (1 - d.t) ** 2) // (opens fast, slows as it spreads)
      this.m.compose(this.v.set(d.x, FLOOR + 0.002, d.z), this.q, this.sc.setScalar(d.s * grow))
      this.mesh.setMatrixAt(n, this.m); this.life.setX(n, d.t); n++
    }
    this.mesh.count = n
    this.mesh.visible = live
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.life.needsUpdate = true }
  }
}
