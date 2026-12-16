import * as THREE from 'three/webgpu'
import { abs, float, max, normalView, positionViewDirection, smoothstep, vec3, dot, normalize, uniform } from 'three/tsl'
import { GLOBE } from '../core/dims'
import type { GlobePhysics } from '../physics/physics'
import { LITE } from '../core/lite'

/** Air caught on the inside of the glass, as in a real glycerine globe: a few small bubbles clinging to it, a set of
 *  their own for every scene (the same each time it comes) — mostly up high, where air gathers. A shake makes them
 *  tremble; a hard one may tear one free, and it climbs slowly through the thick liquid, wobbling, and is gone.
 *  min, max: how many to a scene · size: the biggest (globe radius = 1) · bright: how much they shine ·
 *  free: chance a hard shake tears one free · rise: how fast a freed one climbs (radii a second) */
export const STUCK_BUBBLES = { on: true, min: 4, max: 8, size: 0.03, bright: 1.3, free: 0.35, rise: 0.22 }

const N = 12

/** a number from a string and an index, always the same (0 … 1) */
function rnd(key: string, i: number) {
  let h = 2166136261 ^ i * 16777619
  for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13
  return ((h >>> 0) % 100000) / 100000
}

export class StuckBubbles {
  readonly object: THREE.InstancedMesh
  private home: THREE.Vector3[] = []
  private pos: THREE.Vector3[] = []
  private size: number[] = []
  private state: number[] = [] // 0 none · 1 stuck · 2 rising
  private t: number[] = []
  private scene = ''
  private count = 0
  private quake = 0
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private s = new THREE.Vector3()
  private n = new THREE.Vector3()
  private z = new THREE.Vector3(0, 0, 1)
  private bright = uniform(1)

  constructor() {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    // clear in the middle, a bright ring where it turns away, and one pin-point of light up and to the left
    const edge = float(1).sub(abs(normalView.dot(positionViewDirection)))
    const ring = edge.pow(2.2).mul(0.75).add(smoothstep(0.5, 0.7, edge).mul(smoothstep(0.95, 0.8, edge)).mul(0.3))
    const glint = max(dot(normalView, normalize(vec3(-0.45, 0.6, 0.65))), 0).pow(60).mul(1.6)
    mat.colorNode = vec3(ring.add(glint)).mul(this.bright)
    this.object = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), mat, N)
    this.object.frustumCulled = false
    this.object.renderOrder = 3
    for (let i = 0; i < N; i++) {
      this.home.push(new THREE.Vector3()); this.pos.push(new THREE.Vector3())
      this.size.push(0); this.state.push(0); this.t.push(0)
      this.object.setMatrixAt(i, this.m.makeScale(0, 0, 0))
    }
    this.object.count = 0
  }
  /** a new scene: its own bubbles, in their places */
  place(scene = this.scene) {
    this.scene = scene
    const R = GLOBE.innerRadius
    const lo = Math.round(Math.min(STUCK_BUBBLES.min, STUCK_BUBBLES.max)), hi = Math.round(Math.max(STUCK_BUBBLES.min, STUCK_BUBBLES.max))
    this.count = STUCK_BUBBLES.on ? Math.min(N, lo + Math.floor(rnd(scene, 99) * (hi - lo + 1))) : 0
    for (let i = 0; i < N; i++) {
      if (i >= this.count) { this.state[i] = 0; continue }
      // mostly up high (air gathers there), a few round the middle; all round the glass
      const up = rnd(scene, i * 3) < 0.75
      const y = up ? 0.35 + rnd(scene, i * 3 + 1) * 0.55 : -0.15 + rnd(scene, i * 3 + 1) * 0.45
      const a = rnd(scene, i * 3 + 2) * Math.PI * 2
      const ring = Math.sqrt(1 - y * y)
      // mostly small, now and then a bigger one
      const r = STUCK_BUBBLES.size * (0.3 + 0.7 * Math.pow(rnd(scene, i + 50), 3))
      this.size[i] = r
      this.home[i].set(Math.cos(a) * ring, y, Math.sin(a) * ring).multiplyScalar(R - r * 0.6)
      this.pos[i].copy(this.home[i]); this.state[i] = 1; this.t[i] = 0
    }
    this.object.count = this.count
  }

  update(dt: number, ph: GlobePhysics, scene: string) {
    if (scene !== this.scene) this.place(scene)
    this.bright.value = STUCK_BUBBLES.bright
    const R = GLOBE.innerRadius
    const beat = Math.min(1.5, ph.slosh.length() * 0.4 + ph.surfaceSpeed * 0.09)
    this.quake += (beat - this.quake) * Math.min(1, dt * 10)
    // a hard shake: maybe one is torn free (never on a phone)
    if (!LITE && beat > 0.9 && Math.random() < STUCK_BUBBLES.free * dt * 2) {
      const i = this.state.findIndex((s, k) => s === 1 && k < this.count)
      if (i >= 0) { this.state[i] = 2; this.t[i] = 0 }
    }
    for (let i = 0; i < this.count; i++) {
      const r = this.size[i], p = this.pos[i]
      let k = 1
      if (this.state[i] === 1) {
        // clinging: it trembles with the shaking, squashed a little against the glass
        const j = this.quake * r * 0.35
        p.copy(this.home[i]).add(this.n.set(Math.sin(this.t[i] * 41 + i), Math.sin(this.t[i] * 37 + i * 2), Math.sin(this.t[i] * 43 + i * 3)).multiplyScalar(j))
        this.t[i] += dt
      } else if (this.state[i] === 2) {
        // freed: it climbs slowly through the glycerine, wobbling, hugging the glass, and is gone at the top
        this.t[i] += dt
        p.y += STUCK_BUBBLES.rise * R * dt
        p.x += Math.sin(this.t[i] * 5 + i) * r * 0.6 * dt * 5
        if (p.length() > R - r * 0.6) p.setLength(R - r * 0.6)
        k = Math.min(1, Math.max(0, (R * 0.97 - p.y) / (R * 0.1)))
        if (k <= 0) { this.state[i] = 0 }
      }
      if (this.state[i] === 0) { this.object.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue }
      // flattened against the glass: thinner along the way out from the middle
      this.n.copy(p).normalize()
      this.q.setFromUnitVectors(this.z, this.n)
      this.s.set(r * k, r * k, r * k * (this.state[i] === 1 ? 0.6 : 0.9))
      this.object.setMatrixAt(i, this.m.compose(p, this.q, this.s))
    }
    this.object.instanceMatrix.needsUpdate = true
  }
}
