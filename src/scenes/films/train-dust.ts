import * as THREE from 'three/webgpu'
import { float, instancedBufferAttribute, smoothstep, uv, vec2, vec3 } from 'three/tsl'

/** Polar Express: the dust the passing train throws up, in the air between us and the globe. Real particles at real
 *  depths in front of the camera (the picture's depth of field turns the near ones into big soft discs, the far ones stay
 *  fine points). Carried on its gusts — a push for every carriage going by — swirling in the turbulence it leaves,
 *  each mote turning so it glints now and then, streaked by its own speed.
 *  amount · wind (how fast the gust carries them) · swirl · size · streak (how long its speed draws it) · glint · near / far (the depths, world units from the lens) */
export const TRAIN_DUST = { amount: 1, wind: 1, swirl: 1, size: 1.8, streak: 1, glint: 1, near: 0.25, far: 3.2, bright: 0.7 }

const N = 520

export class TrainDust {
  readonly group = new THREE.Group()
  private at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4) // x y z, size
  private info = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4) // alpha, turn (rad), stretch, glint
  private p = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seed: Math.random(), s: 0.5 + Math.random(), life: 0 }))
  private t = 0
  private live = false

  constructor() {
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const a = instancedBufferAttribute(this.at) as any, inf = instancedBufferAttribute(this.info) as any
    m.positionNode = a.xyz
    m.scaleNode = vec2(a.w.mul(inf.z), a.w)
    m.rotationNode = inf.y
    const q = uv().sub(0.5).mul(2)
    const disc = smoothstep(1, 0.25, q.length()).mul(smoothstep(1, 0.7, q.length()).mul(0.35).add(0.65)) // (a bokeh disc: a slightly brighter rim) // (a soft round mote; the depth of field does the rest)
    m.colorNode = vec3(float(1))
    m.opacityNode = disc.mul(inf.x).mul(inf.w)
    m.fog = false
    const s = new THREE.Sprite(m)
    s.count = N; s.frustumCulled = false; s.renderOrder = 20
    this.group.add(s)
    this.group.visible = false
  }

  /** a spot in front of the lens, in camera space (x right, y up, z toward us: in front is negative), somewhere across the view */
  private place(d: (typeof this.p)[number], cam: THREE.PerspectiveCamera, fromLeft: boolean) {
    const D = TRAIN_DUST, z = -(D.near + Math.pow(Math.random(), 1.6) * (D.far - D.near)) // (more of them near: they are the ones seen)
    const h = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * -z, w = h * cam.aspect
    d.z = z; d.y = (Math.random() * 2 - 1) * h * 1.1
    d.x = fromLeft ? -w * (1.1 + Math.random() * 0.4) : (Math.random() * 2 - 1) * w * 1.1
    d.vx = d.vy = d.vz = 0; d.life = 0
  }

  /** k: how much the train is passing (0 … 1); dt; the camera */
  update(k: number, dt: number, cam: THREE.PerspectiveCamera) {
    const D = TRAIN_DUST
    if (k <= 0.001 || D.amount <= 0) { if (this.live) { this.live = false; this.group.visible = false } return }
    if (!this.live) { this.live = true; this.group.visible = true; this.t = 0; for (const d of this.p) this.place(d, cam, false) }
    dt = Math.min(dt, 1 / 30); this.t += dt
    // the camera's own frame: the motes live in it (in front of the lens, wherever it looks)
    cam.updateMatrixWorld(); this.group.position.setFromMatrixPosition(cam.matrixWorld); this.group.quaternion.setFromRotationMatrix(cam.matrixWorld)
    const t = this.t
    // the gusts: a push as each carriage goes by, on a steady wind the way the train runs
    const gust = k * (0.75 + 0.25 * Math.sin(t * 7.1)) * (1 + 0.35 * Math.sin(t * 2.3 + 1)) * 2.4 * D.wind
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const A = this.at.array as Float32Array, I = this.info.array as Float32Array
    const shown = Math.round(N * Math.min(1, D.amount))
    for (let i = 0; i < N; i++) {
      const d = this.p[i]
      if (i >= shown) { A[i * 4 + 3] = 0; I[i * 4] = 0; continue }
      // the air: the gust, eased in by drag (light motes take it at once, heavier ones lag), and the turbulence it leaves
      // — a slow curl, different at every place and moment — so no two move alike
      const sw = D.swirl * k
      const tx = Math.sin(d.y * 2.1 + t * 1.7 + d.seed * 6) * 0.9 + Math.sin(d.z * 3.3 - t * 2.9) * 0.4
      const ty = Math.sin(d.x * 1.7 - t * 2.2 + d.seed * 9) * 0.8 + Math.cos(d.z * 2.7 + t * 1.3) * 0.4
      const drag = 2.2 + d.s * 2
      d.vx += ((gust * (0.8 + d.seed * 0.4) + tx * sw * 0.6) - d.vx) * Math.min(1, drag * dt)
      d.vy += ((ty * sw * 0.55 - 0.05) - d.vy) * Math.min(1, drag * dt)
      d.vz += ((Math.sin(t * 1.1 + d.seed * 20) * 0.15 * sw) - d.vz) * Math.min(1, drag * dt)
      d.x += d.vx * dt; d.y += d.vy * dt; d.z = Math.min(-D.near * 0.7, Math.max(-D.far * 1.2, d.z + d.vz * dt))
      d.life += dt
      const h = tanH * -d.z, w = h * cam.aspect
      if (d.x > w * 1.5 || Math.abs(d.y) > h * 1.4) this.place(d, cam, true) // (out of the frame: back in from the side it blows from)
      // its look: a little world-size mote; streaked along its speed (on the screen, its speed against its distance)
      const near = Math.max(0, 1 - (-d.z - D.near) / 0.9) // (the nearest: out of focus — big, soft and faint, as a lens sees them)
      const size = 0.0035 * d.s * D.size * (1 + -d.z * 0.35) * (1 + near * near * 5)
      const speed = Math.hypot(d.vx, d.vy) / Math.max(0.2, -d.z)
      const stretch = 1 + speed * 0.09 * D.streak / Math.max(0.0005, size * 60)
      // glint: turning, it catches the light now and then
      const g = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * (2 + d.seed * 5) + d.seed * 40)), 6) * D.glint
      A[i * 4] = d.x; A[i * 4 + 1] = d.y; A[i * 4 + 2] = d.z; A[i * 4 + 3] = size
      I[i * 4] = k * Math.min(1, d.life * 2) * D.bright * (0.35 + 0.65 * d.s / 1.5) * (1 - near * 0.75) // (fading in as it comes; the near, big ones softer — the depth of field spreads them)
      I[i * 4 + 1] = Math.atan2(d.vy, d.vx); I[i * 4 + 2] = Math.min(12, stretch); I[i * 4 + 3] = g
    }
    this.at.needsUpdate = true; this.info.needsUpdate = true
  }
}
