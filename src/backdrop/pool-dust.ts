import * as THREE from 'three/webgpu'
import { float, instancedBufferAttribute, smoothstep, uv, vec2, vec3 } from 'three/tsl'

/** Dust in the light pool behind the globe: a few motes hanging in the lamplight, drifting slowly, catching the light
 *  only where the pool is. A shake pushes the air: they are blown out from round the globe, tumbling, and settle again.
 *  count · size · bright · drift (how fast they wander) · swirl (how hard a shake stirs them) ·
 *  at: the pool's middle (x, y, z: behind the globe) · reach: how far round it the light falls (world units) ·
 *  clear: the ring they keep out of round the middle — the globe hides it anyway (world units) */
export const POOL_DUST = { on: true, count: 24, size: 0.03, bright: 0.9, drift: 0.04, swirl: 1, at: { x: 0, y: 0.25, z: -1.4 }, reach: 1.1, clear: 1.05 }

const N = 48

export class PoolDust {
  readonly group = new THREE.Group()
  private at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4) // x y z, size
  private alpha = new THREE.InstancedBufferAttribute(new Float32Array(N), 1)
  private p = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seed: Math.random() * 100, s: 0.5 + Math.random() }))
  private sprite: THREE.Sprite
  private t = 0
  private stir = 0

  constructor() {
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const a = instancedBufferAttribute(this.at) as any, al = instancedBufferAttribute(this.alpha) as any
    m.positionNode = a.xyz
    m.scaleNode = vec2(a.w, a.w)
    const q = uv().sub(0.5).mul(2)
    m.colorNode = vec3(float(1))
    m.opacityNode = smoothstep(1, 0.2, q.length()).mul(al)
    m.fog = false
    this.sprite = new THREE.Sprite(m)
    this.sprite.count = 0; this.sprite.frustumCulled = false; this.sprite.renderOrder = 2
    this.group.add(this.sprite)
    for (const d of this.p) this.place(d)
  }

  /** somewhere in the pool of light round the back of the globe */
  private place(d: (typeof this.p)[number]) {
    // (round the globe's outline, where the pool shows: never behind it, where none would be seen)
    const P = POOL_DUST, r = P.clear + P.reach * Math.sqrt(Math.random()), a = (Math.random() < 0.8 ? Math.random() * Math.PI : Math.PI + Math.random() * Math.PI)
    d.x = P.at.x + Math.cos(a) * r * 1.2; d.y = P.at.y + Math.abs(Math.sin(a)) * r * (a < Math.PI ? 0.8 : 0.15); d.z = P.at.z + (Math.random() - 0.5) * 0.8
    d.vx = d.vy = d.vz = 0
  }

  /** turbulence: how stirred the globe is (0 calm … above 1 a hard shake); push: which way (−1 left … 1 right) */
  update(dt: number, turbulence: number, _push: number) {
    const P = POOL_DUST
    const n = P.on ? Math.min(N, Math.max(0, Math.round(P.count))) : 0
    this.sprite.count = n; this.group.visible = n > 0
    if (!n) return
    dt = Math.min(dt, 1 / 30); this.t += dt
    // (the air takes the shake up quickly and lets it go slowly)
    const want = Math.min(1.5, turbulence) * P.swirl
    this.stir += (want - this.stir) * (1 - Math.exp(-dt * (want > this.stir ? 6 : 0.8)))
    const A = this.at.array as Float32Array, L = this.alpha.array as Float32Array, t = this.t
    for (let i = 0; i < n; i++) {
      const d = this.p[i], s = d.seed
      // drifting: a slow wander of its own, a little sinking, a little lifting in the lamp's warmth
      const tx = Math.sin(t * 0.23 + s) + 0.5 * Math.sin(t * 0.61 + s * 2), ty = Math.sin(t * 0.19 + s * 3) * 0.6 + 0.15, tz = Math.sin(t * 0.17 + s * 5)
      let vx = tx * P.drift, vy = ty * P.drift * 0.6, vz = tz * P.drift * 0.5
      // stirred: the shaken globe pushes the air out round it — the motes are blown outward from it, tumbling,
      // then drift back to hanging still (never all off to one side)
      if (this.stir > 0.01) {
        const k = this.stir * 0.9, cx = d.x - P.at.x, cy = d.y - P.at.y, r = Math.max(0.2, Math.hypot(cx, cy))
        vx += cx / r * k * 0.45 + Math.sin(t * 3 + s) * k * 0.3
        vy += cy / r * k * 0.45 + Math.sin(t * 2.3 + s * 4) * k * 0.3
      }
      d.vx += (vx - d.vx) * Math.min(1, dt * 2); d.vy += (vy - d.vy) * Math.min(1, dt * 2); d.vz += (vz - d.vz) * Math.min(1, dt * 2)
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt
      // (kept round the pool: one that wanders far comes back in somewhere else)
      const ox = d.x - P.at.x, oy = d.y - P.at.y, oz = d.z - P.at.z
      const R = P.clear + P.reach
      if (ox * ox / 1.44 + oy * oy / 0.64 > R * R * 1.3 || Math.abs(oz) > 0.9 || d.z > -0.5) this.place(d)
      // lit only in the pool: bright in its middle, nothing outside it; and each twinkles a little as it turns
      const rr = Math.max(0, Math.hypot((d.x - P.at.x) / 1.2, (d.y - P.at.y) / 0.8) - P.clear) / P.reach
      const lit = Math.max(0, 1 - rr * rr) ** 1.5 * (0.6 + 0.4 * Math.sin(t * (1.3 + d.s) + s * 7) ** 2)
      A[i * 4] = d.x; A[i * 4 + 1] = d.y; A[i * 4 + 2] = d.z; A[i * 4 + 3] = P.size * d.s
      L[i] = lit * P.bright
    }
    this.at.needsUpdate = true; this.alpha.needsUpdate = true
  }
}
