import * as THREE from 'three/webgpu'
import { float, instancedBufferAttribute, texture, uv, vec2, vec3 } from 'three/tsl'
import { batSheet } from './windup-bats'

/** Midnight in the crooked clock's room: as the dark comes down, a flock of bats breaks out of it — from behind the
 *  globe and off the sides — and swoops past us, one after another, close, wings snapping (stop-motion, as the wind-up
 *  ones). count · size (× the globe's radius) · speed · over (s: they come out over this long) · tone (how dark) */
export const MIDNIGHT_BATS = { on: true, count: 26, size: 0.42, speed: 1, over: 1.8, flap: 12 }

const MAX = 64

export class MidnightBats {
  readonly group = new THREE.Group()
  private mesh: THREE.InstancedMesh
  private frame = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1)
  private b = Array.from({ length: MAX }, () => ({ a: new THREE.Vector3(), c: new THREE.Vector3(), e: new THREE.Vector3(), at: 0, dur: 1, s: 1, ph: 0 }))
  private t = -1
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private p = new THREE.Vector3()
  private prev = new THREE.Vector3()
  private sc = new THREE.Vector3()
  private n = 0

  constructor() {
    const { tex, aspect } = batSheet()
    const geo = new THREE.PlaneGeometry(aspect / 1.6, 1 / 1.6)
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    const fr = instancedBufferAttribute(this.frame) as any
    const sheet = texture(tex, vec2(uv().x.add(fr).div(3), uv().y))
    mat.colorNode = vec3(float(0.02))
    mat.opacityNode = sheet.r
    mat.alphaTest = 0.4
    mat.fog = false
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.geometry.setAttribute('frameIdx', this.frame)
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 15
    this.group.add(this.mesh)
    this.mesh.count = 0 // (none drawn until midnight — but never hidden: hidden, its shader was first made at midnight itself, a stall)
  }

  get active() { return this.t >= 0 }

  /** the flock comes: worked out from where the globe is and where we look from */
  start(globe: THREE.Vector3, radius: number, camera: THREE.Camera) {
    const B = MIDNIGHT_BATS
    if (!B.on) return
    this.n = Math.min(MAX, Math.round(B.count))
    const cam = camera.position
    for (let i = 0; i < this.n; i++) {
      const d = this.b[i], side = Math.random() < 0.5 ? -1 : 1, behind = Math.random() < 0.55
      // out of the dark: behind the globe (far, small) or off the side of the frame
      if (behind) d.a.set(globe.x + (Math.random() - 0.5) * 3 * radius, globe.y + (0.3 + Math.random() * 1.4) * radius, globe.z - (2 + Math.random() * 3) * radius)
      else d.a.set(globe.x + side * (3 + Math.random() * 2) * radius, globe.y + (Math.random() * 2 - 0.3) * radius, globe.z + (Math.random() - 0.3) * 2 * radius)
      // past us: close to the lens, out of the far side of the frame (or over our heads)
      const toward = cam.clone().lerp(globe, 0.25 + Math.random() * 0.25)
      d.e.set(toward.x - side * (1.2 + Math.random() * 1.8) * radius, toward.y + (Math.random() * 1.6 - 0.2) * radius, toward.z + (Math.random() - 0.2) * radius)
      // and a swoop on the way: round near the globe, dipping
      d.c.set((d.a.x + d.e.x) / 2 + side * (Math.random() - 0.2) * 1.5 * radius, Math.min(d.a.y, d.e.y) - Math.random() * 0.6 * radius, (d.a.z + d.e.z) / 2)
      d.at = Math.pow(Math.random(), 1.3) * B.over
      d.dur = (0.9 + Math.random() * 0.8) / Math.max(0.1, B.speed)
      d.s = B.size * radius * (0.7 + Math.random() * 0.6)
      d.ph = Math.random() * 10
    }
    this.mesh.count = this.n
    this.t = 0; this.group.visible = true
  }

  update(dt: number, camera: THREE.Camera) {
    if (this.t < 0) return
    this.t += Math.min(dt, 1 / 30)
    const B = MIDNIGHT_BATS
    let alive = false
    const bez = (d: (typeof this.b)[number], u: number, out: THREE.Vector3) => { const v = 1 - u; return out.set(0, 0, 0).addScaledVector(d.a, v * v).addScaledVector(d.c, 2 * v * u).addScaledVector(d.e, u * u) }
    for (let i = 0; i < this.n; i++) {
      const d = this.b[i], u = (this.t - d.at) / d.dur
      if (u < 0 || u > 1) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); if (u < 0) alive = true; continue }
      alive = true
      const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65 // (a beat slower as it turns, then away)
      bez(d, e, this.p); bez(d, Math.min(1, e + 0.02), this.prev)
      // facing us, rolled along where it is going on the screen, banking into the swoop
      this.q.copy(camera.quaternion)
      const dir = this.prev.sub(this.p).applyQuaternion(this.q.clone().invert())
      const roll = Math.atan2(dir.y, dir.x)
      this.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll * 0.35 + Math.sin(this.t * 3 + d.ph) * 0.15))
      this.sc.setScalar(d.s * Math.min(1, u * 8) * Math.min(1, (1 - u) * 10))
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.sc))
      this.frame.setX(i, [0, 1, 2, 1][Math.floor((this.t + d.ph) * B.flap) % 4])
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.frame.needsUpdate = true
    if (!alive) { this.t = -1; this.mesh.count = 0 }
  }

  stop() { this.t = -1; this.mesh.count = 0 }
}
