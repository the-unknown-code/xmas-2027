import * as THREE from 'three/webgpu'
import * as CANNON from 'cannon-es'
import { uniform } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLOOR, type BallBody } from '../../physics/baubles'
import { NeverBook } from './never-book'

/** the gifts that fall beside the globe in the Polar Express scene: how many (a random count from min to max), how
 *  big they are and how bright, how far from the globe they land (nearest, farthest), the wait before the first and
 *  between them (s), the height they fall from, gravity, how much they bounce, how much they grip the floor, and how
 *  much a pointer passing over them pushes them, and how heavy a Christmas ball is to them (a ball of radius 0.25) */
export const GIFTS = { min: 4, max: 6, size: 2.4, bright: 0.7, near: 1.6, far: 3.2, delay: 1.5, gap: 0.45, height: 3.5, gravity: 9.8, bounce: 0.3, grip: 0.55, nudge: 1, ballMass: 0.6 }

/** the gift whose body this is */
const gf0 = (gifts: Gift[], b: CANNON.Body) => gifts.find((g) => g.body === b)

/** what a drop of things is set with (the gifts', the emeralds') */
export type DropConfig = typeof GIFTS

export type Gift = { mesh: THREE.Object3D; body: CANNON.Body; at: number; on: boolean; rang: number; size: number }

/**
 * Gift boxes — square, long and round ones, wrapped in their own greys, a ribbon round them and a bow on top —
 * dropping out of the sky one after another at random places round the front of the globe when the Polar Express
 * scene comes. Rigid bodies in a little cannon-es world: they tumble as they fall, strike the floor on a corner or
 * an edge, bounce, roll over and come to rest on whatever side they fall to; they knock into each other, into the
 * globe (dragging the globe shoves them) and into the Christmas balls (and shove those back); and a pointer passing
 * over them on the floor pushes them along, as it does the balls. Each time the scene comes back they fall again,
 * somewhere new.
 */
export class GiftDrop {
  group = new THREE.Group()
  readonly globe = new THREE.Vector3()
  /** the pointer on the floor (null when not over it), set each frame by the experience */
  pointer: THREE.Vector3 | null = null
  /** the Christmas balls on the floor (set each frame by the experience): they and the gifts knock into each other */
  balls: BallBody[] = []
  /** the camera's z: the gifts are kept from coming under it (set by the experience) */
  cameraZ = 10
  /** the tornado, as the balls feel it (0 … 1), the way it turns, and how hard things fall after it (× gravity) */
  twister = 0
  twistDir = 1
  heavy = 1
  /** the gift being carried by the pointer, and where the pointer pulls it to */
  /** its settings (the gifts' by default; a kind of drop of its own passes its own) */
  protected C: DropConfig = GIFTS
  protected held: Gift | null = null
  private pull = new THREE.Vector3()
  private dragPlane = new THREE.Plane()
  private ray = new THREE.Raycaster()
  private pointerWas: THREE.Vector3 | null = null
  private pointerAt = new THREE.Vector3()
  /** (scratch vectors, kept: nothing is made fresh each frame) */
  private tmp = { n: new CANNON.Vec3(), r: new CANNON.Vec3(), vg: new CANNON.Vec3(), j: new CANNON.Vec3() }
  protected world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.8, 0) })
  protected giftMat = new CANNON.Material('gift')
  protected floorMat = new CANNON.Material('floor')
  private touch: CANNON.ContactMaterial
  private globeBody: CANNON.Body
  private ballBodies: CANNON.Body[] = []
  protected gifts: Gift[] = []
  private last = -1e9
  protected bright = uniform(GIFTS.bright)
  protected mats: { box: THREE.Material[]; ribbon: THREE.Material[] }
  /** called when a gift strikes something, with how hard (0 … 1) and where across (−1 … 1) */
  onLand?: (hard: number, pan: number) => void

  constructor() {
    const tone = (t: number, facet = 0.35) => { return NeverBook.look(facet, 0.14, 0.01, t, this.bright) }
    this.mats = { box: [tone(0.1), tone(0.3), tone(0.55), tone(0.75, 0.2)], ribbon: [tone(0.8, 0.2), tone(0.05, 0.3), tone(0.45, 0.6)] }
    const W = this.world
    W.broadphase = new CANNON.SAPBroadphase(W)
    W.allowSleep = true
    ;(W.solver as CANNON.GSSolver).iterations = 12
    this.touch = new CANNON.ContactMaterial(this.giftMat, this.floorMat, { friction: 0.55, restitution: 0.3 })
    W.addContactMaterial(this.touch)
    W.addContactMaterial(new CANNON.ContactMaterial(this.giftMat, this.giftMat, { friction: 0.4, restitution: 0.2 }))
    // the floor, the globe (moved by the drag: kinematic, so it shoves) — the balls are added as they come
    const floor = new CANNON.Body({ type: CANNON.Body.STATIC, material: this.floorMat, shape: new CANNON.Plane() })
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
    floor.position.set(0, FLOOR, 0)
    W.addBody(floor)
    this.globeBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, material: this.floorMat, shape: new CANNON.Sphere(1) })
    W.addBody(this.globeBody)
    // (an empty mesh that is always drawn, to run the physics from the frame)
    const tick = new THREE.Mesh(new THREE.BufferGeometry(), this.mats.box[0])
    tick.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3))
    tick.frustumCulled = false
    tick.onBeforeRender = () => this.tick(performance.now() / 1000)
    this.group.add(tick)
    this.group.name = 'gifts'
  }

  /** take hold of the gift under the pointer (as the balls are picked up); says whether there was one */
  grab(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.group.visible) return false
    this.ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1), camera)
    const live = this.gifts.filter((g) => g.on)
    this.held = this.pick(this.ray, this.prefer(live)) ?? this.pick(this.ray, live) // (one it would rather take, if one is under the pointer)
    if (!this.held) return false
    this.dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), this.pull.copy(this.held.mesh.position))
    this.held.body.wakeUp()
    return true
  }
  /** the ones lying in sight, on screen: where (px) and how big round (px) — for the ribbon to hop from one to the next */
  onScreen(camera: THREE.PerspectiveCamera) {
    if (!this.group.visible) return []
    const out: { x: number; y: number; r: number }[] = [], v = new THREE.Vector3()
    const k = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    for (const g of this.gifts) {
      if (!g.on) continue
      g.mesh.getWorldPosition(v)
      const d = v.distanceTo(camera.position)
      v.project(camera)
      if (v.z > 1 || Math.abs(v.x) > 0.92 || Math.abs(v.y) > 0.92) continue
      out.push({ x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, r: Math.max(6, g.size * k / Math.max(0.1, d)) })
    }
    return out
  }
  /** is one under the pointer? (without taking hold) */
  over(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.group.visible) return false
    this.ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1), camera)
    return !!this.pick(this.ray, this.gifts.filter((g) => g.on))
  }
  /** the thing under the pointer's ray, if any */
  protected pick(ray: THREE.Raycaster, live: Gift[]): Gift | null {
    const hit = ray.intersectObjects(live.map((g) => g.mesh), true)[0]
    if (!hit) return null
    return live.find((g) => { let o: THREE.Object3D | null = hit.object; while (o && o !== g.mesh) o = o.parent; return o === g.mesh }) ?? null
  }

  get holding() { return !!this.held }
  /** the held gift follows the pointer, in the plane facing the camera through where it was picked up */
  dragTo(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.held) return
    this.ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1), camera)
    const p = new THREE.Vector3()
    if (this.ray.ray.intersectPlane(this.dragPlane, p)) this.pull.copy(p)
  }
  /** let go: it keeps the speed it had */
  release() { this.held = null }

  /** drop them all again (from the debug panel) */
  replay() { this.last = -1e9 }

  /** a gift's look: a box (w × h × d) or a round box (radius w/2, height h), ribbons crossing over it, a bow on top */
  private make(kind: 'box' | 'cyl', w: number, h: number, d: number) {
    const g = new THREE.Group(), r = Math.random
    const boxMat = this.mats.box[Math.floor(r() * this.mats.box.length)]
    let ribbonMat = this.mats.ribbon[Math.floor(r() * this.mats.ribbon.length)]
    if (ribbonMat === boxMat) ribbonMat = this.mats.ribbon[0]
    const rw = Math.min(w, d) * 0.16, e = 0.004
    const body = kind === 'box' ? new THREE.BoxGeometry(w, h, d) : new THREE.CylinderGeometry(w / 2, w / 2, h, 28)
    const parts: THREE.BufferGeometry[] = [
      new THREE.BoxGeometry(rw, h + e, d + e).toNonIndexed(),
      new THREE.BoxGeometry(w + e, h + e, rw).toNonIndexed(),
    ]
    if (kind === 'cyl') parts.push(new THREE.CylinderGeometry(w / 2 + e, w / 2 + e, rw, 28).toNonIndexed()) // (a band round it)
    for (const s of [-1, 1]) {
      parts.push(new THREE.TorusGeometry(rw * 1.3, rw * 0.35, 5, 12).scale(1, 0.8, 1).rotateY(s * 0.6).translate(s * rw * 1.1, h / 2 + rw * 0.9, 0).toNonIndexed())
    }
    for (const [geo, mat] of [[body, boxMat], [mergeGeometries(parts)!, ribbonMat]] as const) {
      const m = new THREE.Mesh(geo, mat)
      m.castShadow = true
      g.add(m)
    }
    g.visible = false
    return g
  }

  /** one thing to drop: what it looks like, its body's shape, its mass and its size (a gift: a box, long or square, or a round one) */
  protected spawn(): { mesh: THREE.Object3D; shape: CANNON.Shape; mass: number; size: number } {
    const C = this.C, r = Math.random
      const s = (0.14 + r() * 0.14) * C.size, pick = r()
      const kind: 'box' | 'cyl' = pick < 0.3 ? 'cyl' : 'box'
      const long = kind === 'box' && pick > 0.65
      const w = long ? s * (1.4 + r() * 0.6) : s, d = kind === 'cyl' ? s : long ? s * (0.6 + r() * 0.2) : s
      const h = s * (kind === 'cyl' ? 0.7 + r() * 0.6 : 0.55 + r() * 0.5)
      const shape = kind === 'box' ? new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) : new CANNON.Cylinder(w / 2, w / 2, h, 16)
      const vol = kind === 'box' ? w * h * d : Math.PI * (w / 2) ** 2 * h
      return { mesh: this.make(kind, w, h, d), shape, mass: vol * 40, size: Math.max(w, h, d) }
  }

  private drop(t: number) {
    for (const gf of this.gifts) { this.group.remove(gf.mesh); gf.mesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.world.removeBody(gf.body) }
    this.gifts = []
    this.onReset()
    this.addGifts(Math.round(this.C.min + Math.random() * (this.C.max - this.C.min)), t, this.C.delay, this.C.gap)
  }
  /** the ones a click would rather take, when several lie under the pointer (none: the nearest) */
  protected prefer(_live: Gift[]): Gift[] { return [] }
  /** the drop starts over (the scene has come again) */
  protected onReset() {}
  /** `n` more to fall round the globe, the first `delay` s from `t`, one every `gap` s or so after it */
  protected addGifts(n: number, t: number, delay: number, gap: number) {
    const C = this.C, r = Math.random
    const spots: THREE.Vector2[] = []
    for (let i = 0; i < n; i++) {
      const it = this.spawn()
      let spot = new THREE.Vector2()
      for (let k = 0; k < 30; k++) {
        const a = (r() - 0.5) * Math.PI * 1.3, rad = C.near + r() * (C.far - C.near)
        spot = new THREE.Vector2(Math.sin(a) * rad, Math.cos(a) * rad * 0.8)
        if (spots.every((o) => o.distanceTo(spot) > 0.38 * C.size)) break
      }
      spots.push(spot)
      const body = new CANNON.Body({ mass: it.mass, material: this.giftMat, shape: it.shape, linearDamping: 0.05, angularDamping: 0.12, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.35 })
      body.position.set(this.globe.x + spot.x, FLOOR + C.height + r() * 0.8, this.globe.z + spot.y)
      body.quaternion.setFromEuler(r() * 6.28, r() * 6.28, r() * 6.28)
      body.angularVelocity.set((r() - 0.5) * 7, (r() - 0.5) * 7, (r() - 0.5) * 7)
      const gf: Gift = { mesh: it.mesh, body, at: t + delay + i * gap * (0.6 + 0.8 * r()), on: false, rang: 0, size: it.size }
      // a knock: as loud as it is hard
      body.addEventListener('collide', (e: any) => {
        const v = Math.abs(e.contact.getImpactVelocityAlongNormal())
        if (v > 0.8 && gf.rang <= 0) { gf.rang = 0.12; this.onLand?.(Math.min(1, v / 7), THREE.MathUtils.clamp((body.position.x - this.globe.x) / 2.5, -1, 1)) }
      })
      this.group.add(gf.mesh)
      this.gifts.push(gf)
    }
  }

  /** each thing's look moved to its body */
  protected sync() {
    for (const gf of this.gifts) {
      const b = gf.body
      gf.mesh.position.set(b.position.x, b.position.y, b.position.z)
      gf.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)
    }
  }

  /** the balls on the floor, as kinematic spheres moved to where they are (one for each, made as needed) */
  private syncBalls(dt: number) {
    while (this.ballBodies.length < this.balls.length) {
      const b = new CANNON.Body({ type: CANNON.Body.KINEMATIC, material: this.floorMat, shape: new CANNON.Sphere(0.1) })
      this.world.addBody(b)
      this.ballBodies.push(b)
    }
    this.ballBodies.forEach((bb, i) => {
      const b = this.balls[i]
      if (!b) { bb.position.set(0, -100, 0); bb.collisionResponse = false; return }
      bb.collisionResponse = false // (found touching, but the knock between them is worked out by their masses below)
      const s = bb.shapes[0] as CANNON.Sphere
      if (Math.abs(s.radius - b.r) > 1e-4) { s.radius = b.r; s.updateBoundingSphereRadius(); bb.updateBoundingRadius() }
      bb.velocity.set(b.vx, b.vy, b.vz)
      bb.position.set(b.x, FLOOR + b.y, b.z)
      void dt
    })
  }

  tick(t: number) {
    const dt = Math.min(1 / 30, Math.max(0, t - this.last))
    if (t - this.last > 1) this.drop(t)
    this.last = t
    const C = this.C
    this.bright.value = C.bright
    this.world.gravity.set(0, -C.gravity * this.heavy, 0)
    this.touch.friction = C.grip
    this.touch.restitution = C.bounce
    // the globe, where it is now and how fast it is being moved
    const gb = this.globeBody
    if (dt > 0) gb.velocity.set((this.globe.x - gb.position.x) / dt, (this.globe.y - gb.position.y) / dt, (this.globe.z - gb.position.z) / dt)
    gb.position.set(this.globe.x, this.globe.y, this.globe.z)
    this.syncBalls(dt)
    for (const gf of this.gifts) {
      if (!gf.on && t >= gf.at) { gf.on = true; gf.mesh.visible = true; this.world.addBody(gf.body) }
      if (gf.rang > 0) gf.rang -= dt
    }
    // the pointer passing over a gift on the floor pushes it along with it, as it does the balls
    if (this.pointer && this.pointerWas && dt > 0 && C.nudge > 0) {
      const px = (this.pointer.x - this.pointerWas.x) / dt, pz = (this.pointer.z - this.pointerWas.z) / dt, sp = Math.hypot(px, pz)
      if (sp > 0.02) {
        const top = Math.min(sp, 2.2) / sp
        for (const gf of this.gifts) {
          const b = gf.body
          if (!gf.on || b.position.y > FLOOR + gf.size) continue
          const dx = b.position.x - this.pointer.x, dz = b.position.z - this.pointer.z, d = Math.hypot(dx, dz)
          if (d > gf.size * 0.6 + 0.12) continue
          const k = (1 - Math.exp(-dt * 10)) * C.nudge
          b.wakeUp()
          b.velocity.x += (px * top * 0.4 + (dx / (d || 1)) * 0.3 - b.velocity.x) * k
          b.velocity.z += (pz * top * 0.4 + (dz / (d || 1)) * 0.3 - b.velocity.z) * k
        }
      }
    }
    this.pointerWas = this.pointer ? this.pointerAt.copy(this.pointer) : null
    // carried: it hurries after the pointer, turning slowly
    if (this.held) {
      const b = this.held.body, p = b.position
      b.wakeUp()
      b.velocity.set(
        THREE.MathUtils.clamp((this.pull.x - p.x) * 14, -7, 7),
        THREE.MathUtils.clamp((this.pull.y - p.y) * 14, -7, 7) + C.gravity * this.heavy * dt,
        THREE.MathUtils.clamp((this.pull.z - p.z) * 14, -7, 7))
      b.angularVelocity.scale(Math.exp(-dt * 4), b.angularVelocity)
    }
    // the tornado: taken up off the floor and swept round the globe, higher the stronger it blows, tumbling as they
    // go (as the balls are); when it drops, they fall back
    if (this.twister > 0.01) {
      const tw = this.twister, k = 1 - Math.exp(-dt * 2.5 * tw)
      for (const gf of this.gifts) {
        if (!gf.on || gf === this.held) continue
        const b = gf.body, dx = b.position.x - this.globe.x, dz = b.position.z - this.globe.z, r = Math.hypot(dx, dz) || 0.001
        b.wakeUp()
        b.velocity.x += ((dz / r) * this.twistDir * 3.2 * tw + (dx / r) * (1.9 - r) * 0.8 - b.velocity.x) * k
        b.velocity.z += ((-dx / r) * this.twistDir * 3.2 * tw + (dz / r) * (1.9 - r) * 0.8 - b.velocity.z) * k
        const want = FLOOR + 0.5 + 1.1 * tw + 0.3 * Math.sin(r * 9 + gf.size * 30)
        b.velocity.y += (C.gravity * this.heavy * tw + (want - b.position.y) * 7 * tw - b.velocity.y * 2.5) * dt
        b.angularVelocity.x += ((Math.random() - 0.5) * 6 * tw - b.angularVelocity.x * 0.02)
        b.angularVelocity.y += (this.twistDir * (3 + 5 * tw) - b.angularVelocity.y) * k
        b.angularVelocity.z += ((Math.random() - 0.5) * 6 * tw - b.angularVelocity.z * 0.02)
      }
    }
    if (dt > 0) this.world.step(1 / 90, dt, 3) // (at most three steps a frame: never more work when a frame runs long)
    // a ball and a gift that meet knock each other by their masses: a light glass ball bounces off a heavy box
    // and barely moves it; a gift that runs into a ball sends it rolling (the balls are moved by their own physics)
    const { n, r, vg, j } = this.tmp
    for (const c of this.world.contacts) {
      const bi = this.ballBodies.indexOf(c.bi), bj = this.ballBodies.indexOf(c.bj)
      const k = bi >= 0 ? bi : bj, g = bi >= 0 ? c.bj : bj >= 0 ? c.bi : null
      const ball = k >= 0 ? this.balls[k] : null
      if (!ball || !g || g.type !== CANNON.Body.DYNAMIC) continue
      // the normal from the gift to the ball, and the point on the gift
      if (g === c.bi) { n.copy(c.ni); r.copy(c.ri) } else { c.ni.negate(n); r.copy(c.rj) }
      const depth = -c.bj.position.vadd(c.rj).vsub(c.bi.position.vadd(c.ri)).dot(c.ni)
      g.angularVelocity.cross(r, vg); vg.vadd(g.velocity, vg)
      const vrel = (ball.vx - vg.x) * n.x + (ball.vy - vg.y) * n.y + (ball.vz - vg.z) * n.z
      const mb = C.ballMass * (ball.r / 0.25) ** 3
      if (vrel < 0) {
        const imp = (-(1 + 0.3) * vrel) / (1 / mb + 1 / g.mass)
        ball.vx += (n.x * imp) / mb; ball.vy += (n.y * imp) / mb; ball.vz += (n.z * imp) / mb
        n.scale(-imp, j)
        g.wakeUp()
        g.applyImpulse(j, r)
        // (a knock only when the ball really comes at it: a ball pressed against a gift — following the pointer —
        // touches it every frame, and knocked on and on)
        if (-vrel > 0.9 && imp / mb > 1.2 && gf0(this.gifts, g)?.rang !== undefined) { const gf = gf0(this.gifts, g)!; if (gf.rang <= 0) { gf.rang = 0.3; this.onLand?.(Math.min(1, imp / mb / 7), THREE.MathUtils.clamp((g.position.x - this.globe.x) / 2.5, -1, 1)) } }
      }
      // and apart: the ball moved out (the lighter one gives way)
      if (depth > 0) { ball.x += n.x * depth * 0.8; ball.y += Math.max(0, n.y) * depth * 0.8; ball.z += n.z * depth * 0.8 }
    }
    // free to go off either side of the picture, as the balls are; only kept from coming under the camera or going too far back
    for (const gf of this.gifts) {
      if (!gf.on || gf === this.held) continue
      const p = gf.body.position, v = gf.body.velocity
      const near = Math.min(2.5, this.cameraZ - 4.2)
      if (p.z > near) { p.z = near; v.z *= -0.4 }
      if (p.z < -1.6) { p.z = -1.6; v.z *= -0.4 }
    }
    this.sync()
  }
}
