import * as THREE from 'three/webgpu'
import { FLOOR } from '../../physics/baubles'
import { toon } from '../../render/materials'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the Home Alone feathers and the desk fan beside the globe: how many feathers, how long after the scene comes they
 *  start to fall (s), the smallest and biggest of them (each somewhere between, at random), how fast they drift down (units a second), how much they sway as they fall; where the fan stands
 *  (to the side of the globe, and forward), its size, how far its head swings each way while it runs (degrees), how
 *  hard it blows and how far its wind reaches */
export const FEATHERS = { count: 55, delay: 2.5, sizeMin: 1.6, sizeMax: 3.2, fall: 0.32, flutter: 1, fanX: -1.25, fanZ: 0.45, fanSize: 2.6, sweep: 25, blow: 2.4, reach: 2.4 }

type Feather = { p: THREE.Vector3; v: THREE.Vector3; yaw: number; spin: number; ph: number; at: number; down: boolean; tilt: number; size: number }

/**
 * A desk fan of the old kind standing on the floor beside the globe — a round brass cage, four dark blades, a domed
 * motor on a stem — and, a while after the scene comes, feathers drifting down out of the dark: swaying, turning, tipping
 * as they fall, and settling flat on the floor. Click the fan and it starts (click again, it stops): its wind lifts the
 * feathers in front of it and blows them away across the floor. The tornado takes them up and round as it does the rest.
 * The feathers are one instanced mesh, moved by a few lines of their own (no physics engine): one draw.
 */
export class FeatherFan {
  readonly group = new THREE.Group()
  readonly globe = new THREE.Vector3()
  twister = 0
  twistDir = 1
  /** the fan's running (clicked on) */
  on = false
  private fan = new THREE.Group()
  private blades = new THREE.Group()
  private head = new THREE.Group()
  private swing = 0
  private bladeSpeed = 0
  private feathers: Feather[] = []
  private mesh: THREE.InstancedMesh
  private anchor = new THREE.Vector3()
  private last = -1e9
  private t = 0
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private sc = new THREE.Vector3()
  /** where the fan blows from, which way, and how hard now (for things on the floor) */
  private air = { ox: 0, oz: 0, fx: 0, fz: 1, wind: 0 }
  /** the fan's wind on the floor at x, z: a push along it (units a second²), stronger near the fan and in the middle of
   *  its stream, nothing outside it or while it is off */
  windAt(x: number, z: number, out: { x: number; z: number }) {
    const A = this.air, C = FEATHERS
    out.x = out.z = 0
    if (!this.group.visible || A.wind < 0.02) return out
    const rx = x - A.ox, rz = z - A.oz, along = rx * A.fx + rz * A.fz
    if (along <= 0 || along >= C.reach) return out
    const side = Math.abs(rx * A.fz - rz * A.fx), width = 0.25 + along * 0.35
    if (side >= width) return out
    const k = C.blow * A.wind * (1 - along / C.reach) * (1 - side / width)
    out.x = A.fx * k; out.z = A.fz * k
    return out
  }
  /** how fast the fan runs now (0 still … 1 full): for its sound */
  get level() { return this.bladeSpeed / 28 }
  private ray = new THREE.Raycaster()

  constructor() {
    this.buildFan()
    this.group.add(this.fan)
    // a feather: a long soft blade, rounded at the tip, a little narrower at the quill
    const s = new THREE.Shape()
    s.moveTo(0, -0.05)
    s.quadraticCurveTo(0.02, -0.02, 0.016, 0.03)
    s.quadraticCurveTo(0.008, 0.055, 0, 0.06)
    s.quadraticCurveTo(-0.012, 0.045, -0.015, 0.02)
    s.quadraticCurveTo(-0.014, -0.02, 0, -0.05)
    const geo = new THREE.ShapeGeometry(s, 4)
    geo.rotateX(-Math.PI / 2) // (lying flat when it lies still)
    const mat = new THREE.MeshBasicNodeMaterial({ color: '#ece8e0', side: THREE.DoubleSide }) // (unlit: a feather is white from either side)
    this.mesh = new THREE.InstancedMesh(geo, mat, 120)
    this.mesh.count = 1 // (one, until the scene first comes: so its shader is built with the rest, at load)
    this.mesh.frustumCulled = false
    this.group.add(this.mesh)
    this.group.name = 'feather-fan'
    // (the fan is always drawn while the scene is up: it moves the feathers — an instanced mesh with none showing yet is not)
    let first: THREE.Mesh | null = null
    this.fan.traverse((o) => { if (!first && (o as THREE.Mesh).isMesh) first = o as THREE.Mesh })
    first!.frustumCulled = false
    first!.onBeforeRender = () => this.tick(performance.now() / 1000)
  }

  /** the fan, built once, after the old desk fans: a domed cast base, a stem up to a tilt knuckle, a rounded motor with a
   *  ribbed back, a domed cage of concentric rings and fine radial wires with a badge in the middle, and four broad
   *  pitched blades (kept apart, to spin). The head swings side to side as it runs. */
  private buildFan() {
    const brass = toon('#c4a04a', { gloss: 0.6, ao: true }), dark = toon('#1e1e1e', { gloss: 0.35, ao: true }), blade = toon('#2c2a26', { gloss: 0.5 })
    const base = new THREE.Group(), head = new THREE.Group()
    const add = (to: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m
    }
    // the base: a low dome on a flat foot, the stem rising from it to the knuckle
    add(base, new THREE.CylinderGeometry(0.115, 0.125, 0.012, 32), dark, 0, 0.006, 0)
    const dome = add(base, new THREE.SphereGeometry(0.11, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, 0.012, 0)
    dome.scale.y = 0.32
    add(base, new THREE.CylinderGeometry(0.011, 0.015, 0.17, 12), brass, 0, 0.12, 0)
    add(base, new THREE.SphereGeometry(0.02, 14, 10), brass, 0, 0.205, 0) // (the knuckle)
    mergeByMaterial(base)
    this.fan.add(base)
    // the head, on the knuckle: it swings
    head.position.set(0, 0.215, 0)
    this.fan.add(head)
    this.head = head
    const motor = add(head, new THREE.SphereGeometry(0.06, 24, 16), dark, 0, 0.04, -0.045)
    motor.scale.set(1, 1, 1.25)
    for (let k = 0; k < 4; k++) add(head, new THREE.TorusGeometry(0.05 - k * 0.008, 0.0035, 6, 28), brass, 0, 0.04, -0.11 - k * 0.006) // (its ribbed back)
    add(head, new THREE.CylinderGeometry(0.013, 0.013, 0.05, 10), brass, 0, 0.012, -0.02).rotation.x = Math.PI / 2
    // the cage: concentric rings on a shallow dome in front, a flat ring behind, wires running round from rim to badge
    const R = 0.17, cz = 0.04
    const ringZ = (r: number) => cz + 0.035 * (1 - (r / R) ** 2) // (the dome)
    for (const r of [R, 0.14, 0.11, 0.08, 0.05]) add(head, new THREE.TorusGeometry(r, 0.0028, 5, 56), brass, 0, 0.04, ringZ(r))
    add(head, new THREE.TorusGeometry(R, 0.0045, 6, 56), brass, 0, 0.04, -0.012) // (the back rim)
    const wires = 24
    for (let k = 0; k < wires; k++) {
      const a = (k / wires) * Math.PI * 2, pts: THREE.Vector3[] = []
      for (let i = 0; i <= 6; i++) { const r = 0.03 + ((R - 0.03) * i) / 6; pts.push(new THREE.Vector3(Math.sin(a) * r, 0.04 + Math.cos(a) * r, ringZ(r))) }
      pts.push(new THREE.Vector3(Math.sin(a) * R, 0.04 + Math.cos(a) * R, -0.012)) // (and back over the rim)
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0016, 3, false), brass))
    }
    const badge = add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.006, 24), brass, 0, 0.04, cz + 0.037)
    badge.rotation.x = Math.PI / 2
    mergeByMaterial(head)
    // the blades: four broad paddles round a hub, each pitched to push the air
    const sh = new THREE.Shape()
    sh.moveTo(0, 0.02)
    sh.bezierCurveTo(-0.045, 0.05, -0.06, 0.12, -0.02, 0.15)
    sh.bezierCurveTo(0.02, 0.165, 0.06, 0.13, 0.045, 0.06)
    sh.bezierCurveTo(0.035, 0.035, 0.015, 0.02, 0, 0.02)
    const bladeGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false, curveSegments: 10 })
    for (let k = 0; k < 4; k++) {
      const holder = new THREE.Group()
      holder.rotation.z = (k / 4) * Math.PI * 2
      const b = new THREE.Mesh(bladeGeo, blade)
      b.rotation.y = 0.45 // (the pitch)
      holder.add(b)
      this.blades.add(holder)
    }
    this.blades.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), brass))
    this.blades.position.set(0, 0.04, 0.012)
    head.add(this.blades)
  }

  /** a click: on the fan, it starts or stops (true if it was the fan) */
  tap(x: number, y: number, camera: THREE.Camera) {
    if (!this.group.visible) return false
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera)
    if (!this.ray.intersectObject(this.fan, true).length) return false
    this.on = !this.on
    return true
  }

  private reset() {
    const C = FEATHERS, n = Math.min(120, Math.round(C.count))
    this.feathers = []
    for (let i = 0; i < n; i++) {
      this.feathers.push({
        p: new THREE.Vector3(this.anchor.x + (Math.random() - 0.5) * 4, FLOOR + 2.4 + Math.random() * 1.6, this.anchor.z + (Math.random() - 0.5) * 1.8 - 0.2),
        v: new THREE.Vector3(0, -C.fall, 0), yaw: Math.random() * 6.28, spin: (Math.random() - 0.5) * 2, ph: Math.random() * 6.28,
        at: C.delay + Math.random() * 5, down: false, tilt: 0, size: Math.random(),
      })
    }
    this.mesh.count = 0
    this.t = 0
    this.on = false
  }

  /** each frame it is drawn: the fan in its place and turning, the feathers falling, blown and settling */
  private tick(now: number) {
    const fresh = now - this.last > 0.5 // (the scene has just come (again): its feathers start over, from the sky)
    const dt = fresh ? 0 : Math.min(0.05, now - this.last)
    this.last = now
    const C = FEATHERS
    if (fresh) { this.anchor.copy(this.globe); this.reset() }
    this.t += dt
    // the fan: on the floor to the side, turned toward the globe
    this.fan.position.set(this.anchor.x + C.fanX, FLOOR, this.anchor.z + C.fanZ)
    this.fan.scale.setScalar(C.fanSize)
    this.fan.rotation.y = Math.atan2(this.anchor.x - this.fan.position.x, this.anchor.z - this.fan.position.z)
    this.bladeSpeed += ((this.on ? 28 : 0) - this.bladeSpeed) * (1 - Math.exp(-dt * (this.on ? 1.2 : 0.6))) // (spins up, runs down)
    this.blades.rotation.z -= this.bladeSpeed * dt
    const wind = this.bladeSpeed / 28 // (0 … 1)
    // the head swings slowly from side to side while it runs (and comes to rest where it is when it stops)
    this.swing += dt * 0.6 * wind
    this.head.rotation.y = Math.sin(this.swing) * (C.sweep * Math.PI / 180) * Math.min(1, wind * 2)
    const yaw = this.fan.rotation.y + this.head.rotation.y
    const fx = Math.sin(yaw), fz = Math.cos(yaw)
    const ox = this.fan.position.x, oz = this.fan.position.z, oy = FLOOR + 0.255 * C.fanSize
    this.air = { ox, oz, fx, fz, wind }
    let shown = 0
    const tw = this.twister
    for (const f of this.feathers) {
      if (this.t < f.at) continue
      shown++
      const p = f.p, v = f.v
      // the fan's wind: in a widening cone in front of it, weaker the further it goes
      let pushed = false
      if (wind > 0.02) {
        const rx = p.x - ox, rz = p.z - oz, along = rx * fx + rz * fz
        if (along > 0 && along < C.reach) {
          const side = Math.abs(rx * fz - rz * fx), width = 0.25 + along * 0.35
          if (side < width && p.y < oy + 0.4 + along * 0.3) {
            const k = C.blow * wind * (1 - along / C.reach) * (1 - side / width)
            v.x += fx * k * dt * 3; v.z += fz * k * dt * 3
            v.y += (0.9 * k - v.y * 0.5) * dt * 2
            pushed = k > 0.05
          }
        }
      }
      // the tornado: up and round the globe
      if (tw > 0.01) {
        const dx = p.x - this.globe.x, dz = p.z - this.globe.z, r = Math.hypot(dx, dz) || 0.001, k = 1 - Math.exp(-dt * 2.5 * tw)
        v.x += ((dz / r) * this.twistDir * 3 * tw + (dx / r) * (1.9 - r) * 0.8 - v.x) * k
        v.z += ((-dx / r) * this.twistDir * 3 * tw + (dz / r) * (1.9 - r) * 0.8 - v.z) * k
        const want = FLOOR + 0.6 + 1.3 * tw + 0.4 * Math.sin(r * 9 + f.ph)
        v.y += ((want - p.y) * 5 * tw - v.y * 2) * dt
        pushed = true
      }
      if (f.down && !pushed) continue // (lying on the floor, still)
      f.down = false
      // falling: the air holds it — it drifts down slowly, swaying and turning as it goes
      v.y += (-C.fall - v.y) * (1 - Math.exp(-dt * (pushed ? 0.6 : 2.5)))
      const drag = Math.exp(-dt * 1.4)
      v.x *= drag; v.z *= drag
      p.x += (v.x + Math.sin(this.t * 2.1 + f.ph) * 0.3 * C.flutter) * dt
      p.z += (v.z + Math.cos(this.t * 1.7 + f.ph) * 0.15 * C.flutter) * dt
      p.y += v.y * dt
      f.yaw += (f.spin + v.x * 2) * dt
      f.tilt = Math.sin(this.t * 3 + f.ph) * 0.7 * C.flutter
      if (p.y <= FLOOR + 0.006 && v.y <= 0) { p.y = FLOOR + 0.006; v.set(0, 0, 0); f.down = true; f.tilt = 0 } // (settled, flat)
    }
    // the matrices: only for the ones that have come
    let i = 0
    for (const f of this.feathers) {
      if (this.t < f.at) continue
      this.e.set(f.tilt, f.yaw, f.tilt * 0.5)
      this.q.setFromEuler(this.e)
      this.sc.setScalar(C.sizeMin + (C.sizeMax - C.sizeMin) * f.size)
      this.m.compose(f.p, this.q, this.sc)
      this.mesh.setMatrixAt(i++, this.m)
    }
    this.mesh.count = shown
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
