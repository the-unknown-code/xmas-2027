import * as THREE from 'three/webgpu'
import { abs, float, normalView, positionViewDirection, smoothstep, vec3 } from 'three/tsl'
import { GLOBE } from '../core/dims'
import type { GlobePhysics } from '../physics/physics'
import { QUALITY } from '../core/quality'

/**
 * Air bubbles. Shaking a globe that is not quite full beats air into the liquid: small bubbles
 * appear under the surface, get dragged down by the slosh, then wobble their way back up and
 * vanish when they reach the surface (bigger ones rise faster). All positions are in the glass's
 * own frame, so the bubbles travel with the globe.
 */
export class Bubbles {
  readonly object: THREE.InstancedMesh
  /** how many bubbles a shake produces (0 = none) */
  amount = 3.05
  /** smallest and largest bubble radius (world units; the globe's radius is 1) */
  sizeMin = 0.005
  sizeMax = 0.011
  /** how the sizes are spread between the two */
  sizeExp = 2

  private n: number
  private pos: THREE.Vector3[] = []
  private vel: THREE.Vector3[] = []
  private size: number[] = []
  private age: number[] = []
  private seed: number[] = []
  private alive: boolean[] = []
  private debt = 0
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private s = new THREE.Vector3()
  private up = new THREE.Vector3()
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()

  constructor() {
    this.n = QUALITY.tier === 'high' ? 110 : 50
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    // an air bubble in water: clear in the middle, bright where it turns away from the eye
    const edge = float(1).sub(abs(normalView.dot(positionViewDirection)))
    mat.colorNode = vec3(edge.pow(2.5).mul(0.9).add(smoothstep(0.5, 0.7, edge).mul(smoothstep(0.95, 0.8, edge)).mul(0.35)))
    this.object = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), mat, this.n)
    this.object.frustumCulled = false
    this.object.renderOrder = 3
    for (let i = 0; i < this.n; i++) {
      this.pos.push(new THREE.Vector3())
      this.vel.push(new THREE.Vector3())
      this.size.push(0)
      this.age.push(0)
      this.seed.push(Math.random() * 100)
      this.alive.push(false)
      this.object.setMatrixAt(i, this.m.makeScale(0, 0, 0))
    }
  }

  /** `fill` = water line as a fraction of the radius (1 or more = full globe). */
  update(dt: number, ph: GlobePhysics, fill: number) {
    const R = GLOBE.innerRadius
    const full = fill >= 0.99
    const up = this.up.copy(full ? ph.bubbleDir : ph.surfaceUp)
    const level = full ? R : fill * R + ph.surfaceBob

    // how violently the surface is being beaten right now
    // (air is only beaten in while the water is actually being thrown about, not while it settles)
    const beat = Math.min(1.5, ph.slosh.length() * 0.4 + ph.surfaceSpeed * 0.09)
    if (beat > 0.3) this.debt += (beat - 0.3) * 90 * this.amount * dt
    while (this.debt >= 1) {
      this.debt -= 1
      this.spawn(up, level, R, ph)
    }

    for (let i = 0; i < this.n; i++) {
      if (!this.alive[i]) continue
      const p = this.pos[i]
      const v = this.vel[i]
      const r = this.size[i]
      this.age[i] += dt
      // buoyancy: rise speed grows with size; plus a sideways zigzag, as rising bubbles do
      const rise = 0.35 + (r / 0.04) * 1.5
      const wob = Math.sin(this.age[i] * 11 + this.seed[i]) * 0.35
      this.a.set(Math.cos(this.seed[i]), 0, Math.sin(this.seed[i])).multiplyScalar(wob)
      // the liquid around it: the slosh jet and the turning core carry it along
      this.b.copy(ph.coreRelLocal).cross(p).addScaledVector(ph.slosh, 0.6)
      const target = this.a.addScaledVector(up, rise).add(this.b)
      v.lerp(target, 1 - Math.exp(-dt * 7))
      p.addScaledVector(v, dt)

      // glass: slide along it
      const d = p.length()
      if (d > R - r) p.multiplyScalar((R - r) / d)
      // surface (or, in a full globe, the pocket of air at the top): the bubble is gone
      const h = p.dot(up)
      const done = full ? p.distanceTo(this.b.copy(up).multiplyScalar(R)) < 0.2 : h > level - r * 0.6
      if (done || this.age[i] > 8) {
        this.alive[i] = false
        this.object.setMatrixAt(i, this.m.makeScale(0, 0, 0))
        continue
      }
      const grow = Math.min(1, this.age[i] * 6) // pops into view quickly
      this.s.setScalar(r * grow)
      this.object.setMatrixAt(i, this.m.compose(p, this.q, this.s))
    }
    this.object.instanceMatrix.needsUpdate = true
  }

  private spawn(up: THREE.Vector3, level: number, R: number, ph: GlobePhysics) {
    const i = this.alive.indexOf(false)
    if (i < 0) return
    // somewhere under the surface, inside the sphere
    const rimR = Math.sqrt(Math.max(0.05, R * R - level * level))
    const ang = Math.random() * Math.PI * 2
    const rad = Math.sqrt(Math.random()) * rimR * 0.9
    this.a.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad)
    this.q.setFromUnitVectors(this.b.set(0, 1, 0), up)
    this.a.applyQuaternion(this.q)
    this.q.identity()
    const depth = 0.04 + Math.random() * Math.random() * 0.7 // some are carried deep
    this.pos[i].copy(up).multiplyScalar(level - depth).add(this.a)
    if (this.pos[i].length() > R * 0.9) this.pos[i].setLength(R * 0.9)
    // plunged downward by the slosh
    this.vel[i].copy(up).multiplyScalar(-(0.4 + Math.random() * 1.4)).addScaledVector(ph.slosh, 0.5)
    // exponent 1 = even mix of sizes; above 1 = mostly small with a few large; below 1 = mostly large
    this.size[i] = this.sizeMin + Math.pow(Math.random(), this.sizeExp) * Math.max(0, this.sizeMax - this.sizeMin)
    this.age[i] = 0
    this.seed[i] = Math.random() * 100
    this.alive[i] = true
  }
}
