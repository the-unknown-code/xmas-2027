/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import {
  attribute, cross, dFdx, dFdy, fwidth, mix, normalView, normalize, positionLocal, positionView, reflect, transformNormalToView, uniform,
  smoothstep, uv, vec2, vec3, } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { drawnReflection } from '../render/globe'

/** the floor the globe stands on, and how wide the foot of its base is */
export const FLOOR = -1.126
/** balls afloat (the floor turned to sea): depth (how far they settle, × their radius) · bySize (smaller ones deeper) ·
 *  bob (× radius) · bobSpeed (rad/s: slow swell) · rock (radians each way it rolls on the swell) · sway (× radius, drifting to and fro) ·
 *  every (s between the rings that spread from each) */
export const FLOAT = { depth: 0.45, bySize: 0.8, bob: 0.16, bobSpeed: 1.1, rock: 0.22, sway: 0.25, every: 1.6 }
const BASE_R = 0.93
const MAX = 26
const MIN = 16
/** Willy Wonka's Everlasting Gobstoppers: how many rain onto the floor (at most `GOB_MAX`), their size, how hard they fall */
export const GOBS = { count: 26, size: 1, fall: 1 }
const GOB_MAX = 40

/**
 * An Everlasting Gobstopper, as in the film: knobs of hard candy round a core — six pointing out along
 * the axes and eight shorter ones between — each knob a hexagonal prism with a chamfered end, each its
 * own colour (here its own grey). Unit size (its knobs reach out to about 1).
 */
function gobGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const greys = [0.22, 0.85, 0.45, 0.68, 0.32, 0.95, 0.55]
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4()
  let gi = 0
  const knob = (dir: number[], len: number, rad: number) => {
    const k = new THREE.CylinderGeometry(rad * 0.7, rad, len, 6, 1).toNonIndexed()
    k.translate(0, len / 2, 0)
    k.applyMatrix4(m4.makeRotationFromQuaternion(q.setFromUnitVectors(up, new THREE.Vector3(...dir).normalize())))
    k.setAttribute('color', new THREE.BufferAttribute(new Float32Array(k.attributes.position.count * 3).fill(greys[gi++ % greys.length]), 3))
    parts.push(k)
  }
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) knob(d, 0.95, 0.38)
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) knob([sx, sy, sz], 0.78, 0.3)
  const core = new THREE.IcosahedronGeometry(0.45, 1) // (already one triangle per face: no index to undo)
  core.setAttribute('color', new THREE.BufferAttribute(new Float32Array(core.attributes.position.count * 3).fill(0.5), 3))
  parts.push(core)
  const geo = mergeGeometries(parts)!
  geo.computeVertexNormals()
  parts.forEach((p) => p.dispose())
  return geo
}

/** the cuts: all are faceted, like the thirteen-sided base */
const CUTS = 4
/** the globe's own settings for its drawn reflections, shared so the balls always match the base */
type Look = { grime: any; gain: any }

type Ball = {
  body: THREE.Group; shadow: THREE.Mesh; r: number; on: boolean; spin: THREE.Vector3
  /** how high its middle sits when it lies on the floor (more than r when it rests on its cap) */
  rest: number
  /** x, z on the floor; y = height of its middle above the floor */
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  /** a gobstopper (no cap: it lies on its knobs) rather than a Christmas ball */
  gob?: boolean
  /** carried off by the tornado: how long it has been going (s); −1 = not */
  away: number
  /** afloat (the floor turned to sea): how long since (s, < 0: waiting its turn); undefined = not */
  float?: number
  /** (afloat: time to its next ripple, in shares of FLOAT.every) */
  rip?: number
}

/** a ball on the floor, as other things on the floor see it (to knock into it, and shove it) */
export type BallBody = Ball

/**
 * The one finish all the balls share: black varnish over cut faces, treated exactly like the base of
 * the globe. Every face is flat and has its own even tone set by which way it is turned, the edges
 * where faces meet carry a thin pale line, and over that lie the same drawn, worn reflections —
 * strokes on the shoulder, a glint on the faces turned to the light, dirt.
 */
export function finish(look: Look, facet: any, edge: any) {
  const mat = new THREE.MeshBasicNodeMaterial()
  const p = positionLocal.normalize()
  const rim2 = vec2(p.x, p.z).normalize()
  // the true flat direction of the face, and the round form underneath it
  const raw = cross(dFdx(positionView), dFdy(positionView)).normalize()
  const flat = raw.mul(raw.z.sign())
  const ball = transformNormalToView(p)
  // each face: darkest looking at us, a clear step lighter the further it is turned aside or up
  const faceTone = flat.x.abs().pow(1.3).add(flat.x.mul(0.5).add(0.5).mul(flat.x.abs()).mul(0.5)).add(flat.y.max(0).mul(0.55)).mul(facet)
  // the flat direction jumps from one face to the next: that jump is the edge
  const seam = smoothstep(0.04, 0.3, fwidth(flat).length()).mul(edge)
  // like the base, the light is part the flat face (it steps from face to face) and part the round form
  const marks = drawnReflection(p.y.mul(0.3), rim2, mix(flat.y, ball.y, 0.5), mix(flat.x, ball.x, 0.5), look.grime)
    .mul(smoothstep(0.985, 0.86, p.y.abs())) // (the marks would pinch together at the two ends of the ball)
  mat.colorNode = (vec3 as any)(faceTone.add(seam).add(marks.mul(look.gain)).add(0.004))
  mat.fog = false
  return mat
}

/**
 * Christmas balls on the floor around the globe — the prize of the pull-cord easter egg. The first
 * time the cord is pulled they drop in from above the picture, bounce and settle, and from then on
 * they stay. They roll when the pointer passes, knock into each other and into the globe, and are
 * pushed along when the globe itself is moved.
 */
export class Baubles {
  /** the snow tornado (0 … 1) and which way round it turns: while it blows, the balls are lifted and carried round the globe, turning over */
  twister = 0
  twistDir = 1
  /** after the tornado: hanging in the air a moment (rising a touch), then falling hard — gravity times `heavy` */
  hang = false
  heavy = 1
  /** a ball strikes something (for its sound): how hard (0 … 1), its size (1 = an ordinary ball), where across the picture (−1 … 1), and what */
  onClink?: (strength: number, size: number, pan: number, on: 'floor' | 'ball' | 'glass', key: string, size2?: number) => void
  readonly group = new THREE.Group()
  private balls: Ball[] = []
  /** have they been let loose yet? */
  dropped = false
  /** the floor is sea (the pirates are here): a ball coming down lands in the water and floats, no bounce */
  sea = false
  /** a ball fell into the sea */
  onSea: (() => void) | null = null
  /** a ring spreads from a floating ball (where, how big) */
  onRipple: ((x: number, z: number, r: number) => void) | null = null
  /** the floor has turned to water: every ball lying on it settles into it and floats, one after another; says how many */
  /** how many balls are on the floor (gobstoppers not counted) */
  get count() { let n = 0; for (const b of this.balls) if (b.on && !b.gob) n++; return n }
  floatAll() {
    let n = 0
    for (const b of this.balls) if (b.on && !b.gob && b.float === undefined && b.away < 0 && b !== this.held) { b.float = -Math.random() * 1.2; n++ }
    return n
  }
  /** the water lines: where each floating ball meets the water, and how wide that circle is (world) */
  waterlines(out: { x: number; z: number; r: number }[]) {
    out.length = 0
    for (const b of this.balls) if (b.on && b.float !== undefined && b.float > 0) { const h = b.y; if (Math.abs(h) < b.r) out.push({ x: b.x, z: b.z, r: Math.sqrt(b.r * b.r - h * h) }) }
    return out
  }
  /** back on dry land (another scene): every ball afloat lies on the floor again */
  unfloat() { for (const b of this.balls) if (b.float !== undefined) { b.float = undefined; b.vy = 0 } }
  private warm = 30 // first frames: everything is drawn once, out of sight, so nothing has to be built later
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(FLOOR + 0.25))
  private hit = new THREE.Vector3()
  private at: THREE.Vector3 | null = null
  /** where the pointer is over the floor (null when it is not): other things on the floor are pushed by it too */
  get pointer() { return this.at }
  /** the balls lying out on the floor now */
  get onFloor(): BallBody[] { return this.dropped ? this.balls.filter((b) => b.on) : [] }
  private was: THREE.Vector3 | null = null
  private globeWas = new THREE.Vector3(NaN, 0, 0)
  private axis = new THREE.Vector3()
  private side3 = new THREE.Vector3()
  private turn = new THREE.Quaternion()
  /** the ball being dragged (or null), and where the pointer wants it */
  private held: Ball | null = null
  private pull = new THREE.Vector3()
  private dragPlane = new THREE.Plane()
  private sphere = new THREE.Sphere()
  /** how readily the balls follow the pointer (0 = they ignore it) */
  nudge = 1
  /** how quickly a rolling ball comes to rest */
  drag = 1.3
  /** how much the cut faces differ in tone, and how strong the pale line on their edges is */
  readonly facet = uniform(0.09)
  readonly edge = uniform(0.05)
  /** how hard they fall */
  gravity = 13
  /** solid drums standing on the floor (world x, z; radius; height above the floor) — the scene's own things the
   *  balls knock against and can come to rest on (the book stacks in the NeverEnding room) */
  solids: { x: number; z: number; r: number; h: number }[] = []
  /** how much a ball keeps of its speed when it hits one of them (0 … 1) */
  solidBounce = 0.45

  constructor(scene: THREE.Scene, look: Look) {
    const cuts = [
      new THREE.IcosahedronGeometry(1, 1), // many small triangles
      new THREE.SphereGeometry(1, 13, 7), // thirteen sides round, like the base
      new THREE.DodecahedronGeometry(1, 0), // twelve big faces
      new THREE.OctahedronGeometry(1, 2), // fine diamond cut
    ]
    const capGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.2, 16)
    const loopGeo = new THREE.TorusGeometry(0.1, 0.022, 6, 16)
    const capMat = new THREE.MeshBasicNodeMaterial()
    const capN = transformNormalToView(vec3(positionLocal.x, 0, positionLocal.z).normalize())
    capMat.colorNode = (vec3 as any)(drawnReflection(positionLocal.y.mul(0.3), vec2(positionLocal.x, positionLocal.z).normalize(), capN.y, capN.x, look.grime).mul(look.gain).mul(1.6).add(0.02))
    capMat.fog = false
    const mat = finish(look, this.facet, this.edge)
    const shadowMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    shadowMat.colorNode = vec3(0)
    shadowMat.opacityNode = smoothstep(0.5, 0.08, uv().sub(0.5).length()).mul(0.6)
    shadowMat.fog = false
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    for (let i = 0; i < MAX; i++) {
      const cut = cuts[i < CUTS ? i : Math.floor(Math.random() * CUTS)] // at least one of each
      const body = new THREE.Group()
      body.add(new THREE.Mesh(cut, mat))
      const cap = new THREE.Mesh(capGeo, capMat)
      cap.position.y = 1.04
      const loop = new THREE.Mesh(loopGeo, capMat)
      loop.position.y = 1.2
      body.add(cap, loop)
      const shadow = new THREE.Mesh(flat, shadowMat)
      shadow.renderOrder = -2 // on the snow, under everything else
      body.traverse((o) => (o.frustumCulled = false))
      shadow.frustumCulled = false
      // parked far overhead until they are needed
      body.position.set(0, 60, 0)
      shadow.position.set(0, 60, 0)
      body.scale.setScalar(0.2)
      this.group.add(body, shadow)
      this.balls.push({ body, shadow, r: 0.2, rest: 0.2, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: new THREE.Vector3(), on: false, away: -1 })
    }
    // the gobstoppers: the same kind of thing on the floor — they fall, bounce, roll, are pushed and
    // blown and shaken the same — only another shape
    const gobGeo = gobGeometry()
    const gobMat = new THREE.MeshBasicNodeMaterial()
    {
      // hard candy: each knob its own grey, lit, with a hard glint
      const n = normalView, v = normalize(positionView)
      const lit = n.dot(normalize(vec3(-0.4, 0.7, 0.6))).mul(0.5).add(0.5)
      const glint = reflect(v, n).dot(normalize(vec3(-0.3, 0.6, 0.7))).max(0).pow(30)
      gobMat.colorNode = (attribute('color', 'vec3') as any).mul(lit.mul(0.75).add(0.3)).add(vec3(glint.mul(0.6)))
      gobMat.fog = false
    }
    for (let i = 0; i < GOB_MAX; i++) {
      const body = new THREE.Group()
      body.add(new THREE.Mesh(gobGeo, gobMat))
      const shadow = new THREE.Mesh(flat, shadowMat)
      shadow.renderOrder = -2
      body.traverse((o) => (o.frustumCulled = false))
      shadow.frustumCulled = false
      body.position.set(0, 60, 0)
      shadow.position.set(0, 60, 0)
      body.scale.setScalar(0.15)
      this.group.add(body, shadow)
      this.balls.push({ body, shadow, r: 0.15, rest: 0.12, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: new THREE.Vector3(), on: false, gob: true, away: -1 })
    }
    // (draw calls: every shadow is one instance of a single mesh, and so is every gobstopper — the bodies and shadows
    // above stay as the objects the physics moves, but are not drawn themselves)
    this.shadowInst = new THREE.InstancedMesh(flat, shadowMat, this.balls.length)
    this.shadowInst.renderOrder = -2
    this.shadowInst.frustumCulled = false
    this.shadowInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.gobInst = new THREE.InstancedMesh(gobGeo, gobMat, GOB_MAX)
    this.gobInst.frustumCulled = false
    this.gobInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    for (const b of this.balls) {
      this.group.remove(b.shadow)
      if (b.gob) this.group.remove(b.body)
    }
    const none = new THREE.Matrix4().makeScale(0, 0, 0)
    for (let i = 0; i < this.balls.length; i++) this.shadowInst.setMatrixAt(i, none)
    for (let i = 0; i < GOB_MAX; i++) this.gobInst.setMatrixAt(i, none)
    this.group.add(this.shadowInst, this.gobInst)
    scene.add(this.group)
  }
  private shadowInst!: THREE.InstancedMesh
  private gobInst!: THREE.InstancedMesh
  private none = new THREE.Matrix4().makeScale(0, 0, 0)


  /** how far to the side the floor can be seen at depth z */
  side(camera: THREE.PerspectiveCamera, z: number) {
    return Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * (camera.position.z - z) * 0.9
  }

  /** Let a random set of balls fall from above the picture onto the floor around the globe. */
  scatter(camera: THREE.PerspectiveCamera, globe: THREE.Vector3) {
    const n = MIN + Math.floor(Math.random() * (MAX - MIN + 1))
    const order = this.balls.map((_, i) => i).filter((i) => !this.balls[i].gob).sort((a, b) => (a < CUTS ? -1 : 0) - (b < CUTS ? -1 : 0) || Math.random() - 0.5)
    for (const b of this.balls) if (!b.gob) b.on = false
    this.drop(order.slice(0, n), camera, globe, () => 0.18 + Math.random() ** 1.5 * 0.2)
  }

  /** Willy Wonka: a shower of Everlasting Gobstoppers onto the floor (any already there are taken first) */
  scatterGobs(camera: THREE.PerspectiveCamera, globe: THREE.Vector3) {
    const ids = this.balls.map((_, i) => i).filter((i) => this.balls[i].gob)
    for (const i of ids) this.balls[i].on = false
    this.drop(ids.slice(0, Math.min(GOB_MAX, GOBS.count)), camera, globe, () => (0.11 + Math.random() * 0.06) * GOBS.size)
  }

  private drop(ids: number[], camera: THREE.PerspectiveCamera, globe: THREE.Vector3, size: () => number) {
    const placed: Ball[] = this.balls.filter((b) => b.on)
    const zFar = -2.4 // (room for the whole shower: some land further back)
    const zNear = Math.min(2.3, camera.position.z - 4.4)
    for (const i of ids) {
      const b = this.balls[i]
      b.r = size()
      for (let tries = 0; tries < 120; tries++) {
        // where it will come down: more of them near the globe than far from it
        const a = Math.random() * Math.PI * 2
        const d = BASE_R + b.r + 0.08 + Math.random() ** 1.4 * 4
        const x = globe.x + Math.sin(a) * d
        const z = globe.z + Math.cos(a) * d
        if (z < zFar || z > zNear || Math.abs(x) > this.side(camera, z) - b.r) continue
        if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + b.r + 0.04)) continue
        b.x = x
        b.z = z
        // above the top of the picture, at different heights so they arrive one after another
        b.y = 4.2 + Math.random() * 6
        b.vx = (Math.random() - 0.5) * 0.5
        b.vz = (Math.random() - 0.5) * 0.5
        b.vy = -Math.random() * 2
        b.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 5)
        b.on = true; b.away = -1
        b.body.quaternion.setFromEuler(new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28))
        placed.push(b)
        break
      }
    }
    this.dropped = true
    this.globeWas.set(NaN, 0, 0)
  }
  /** the gobstoppers gone from the floor (leaving Wonka's scene) */
  clearGobs() {
    for (const b of this.balls) if (b.gob) b.on = false
  }

  private aim(clientX: number, clientY: number, camera: THREE.Camera) {
    this.ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2), camera)
    return this.ray.ray
  }

  /** is there a ball under the pointer? (the nearest one, if several) */
  over(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.dropped) return null
    const ray = this.aim(clientX, clientY, camera)
    let best: Ball | null = null
    let bestD = Infinity
    for (const b of this.balls) {
      if (!b.on) continue
      this.sphere.center.set(b.x, FLOOR + b.y, b.z)
      this.sphere.radius = b.r * 1.08
      if (!ray.intersectSphere(this.sphere, this.hit)) continue
      const d = this.hit.distanceToSquared(ray.origin)
      if (d < bestD) { bestD = d; best = b }
    }
    return best
  }

  /** take hold of the ball under the pointer; says whether there was one */
  grab(clientX: number, clientY: number, camera: THREE.Camera) {
    this.held = this.over(clientX, clientY, camera)
    if (this.held) {
      const b = this.held
      camera.getWorldDirection(this.side3)
      this.dragPlane.setFromNormalAndCoplanarPoint(this.side3, this.pull.set(b.x, FLOOR + b.y, b.z))
      this.dragTo(clientX, clientY, camera)
    }
    return !!this.held
  }

  get holding() {
    return !!this.held
  }

  /**
   * The held ball follows the pointer: sideways and up and down, in the plane that faces the camera
   * through the place where it was picked up (it still cannot pass through anything).
   */
  dragTo(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.held) return
    const ray = this.aim(clientX, clientY, camera)
    if (ray.intersectPlane(this.dragPlane, this.hit)) this.pull.copy(this.hit)
  }

  /** let go: it keeps the speed it had */
  release() {
    this.held = null
  }

  /** the pointer is here on the screen: find where that is on the floor */
  point(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.dropped) return
    this.at = this.aim(clientX, clientY, camera).intersectPlane(this.plane, this.hit) ? this.hit.clone() : null
  }

  /**
   * The picture was jolted (the window, or the phone, was shaken): the balls on the floor are left
   * behind and roll, and a hard jolt upward makes them hop. `acc` is in scene units a second².
   */
  jolt(acc: THREE.Vector3, dt: number) {
    if (!this.dropped || (acc.x === 0 && acc.y === 0)) return
    const h = Math.min(dt, 1 / 30)
    // (friction holds a ball against a gentle sideways acceleration; it leaves the floor only when
    // the floor drops away faster than the ball falls, and then with the excess — each a little differently)
    const slide = Math.sign(acc.x) * Math.max(0, Math.abs(acc.x) - 4)
    const lift = Math.max(0, -acc.y - this.gravity)
    if (slide === 0 && lift === 0) return
    for (const b of this.balls) {
      if (!b.on) continue
      b.vx -= slide * h * 0.6
      if (b.y <= b.rest + 0.05) b.vy += lift * h * (0.8 + 0.5 * ((b.r * 37) % 1))
    }
  }

  /**
   * The ground trembling (0…1, as the train goes by): the balls resting on the floor are bounced up
   * off it, now one, now another, and set down a little aside.
   */
  /** one fright: every ball on the floor leaps at once, each a little differently (heavier ones less), turning as it goes */
  hop(v: number) {
    if (v <= 0) return 0
    let n = 0
    for (const b of this.balls) {
      if (!b.on || b === this.held || b.away >= 0 || b.y > b.rest + 0.05) continue
      b.float = undefined
      b.vy += v * (0.75 + Math.random() * 0.5) * (0.2 / Math.max(0.12, b.r)) ** 0.5
      b.vx += (Math.random() - 0.5) * 0.6; b.vz += (Math.random() - 0.5) * 0.4
      b.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8)
      n++
    }
    return n
  }
  rumble(k: number, dt: number) {
    if (!this.dropped || k <= 0.02) return
    const h = Math.min(dt, 1 / 30)
    for (const b of this.balls) {
      if (!b.on || b === this.held || b.y > b.rest + 0.02) continue
      if (Math.random() > h * 9 * k) continue // (each hops a few times a second at the height of it)
      b.vy += (1.2 + Math.random() * 1.6) * k
      b.vx += (Math.random() - 0.5) * 0.5 * k
      b.vz += (Math.random() - 0.5) * 0.3 * k
    }
  }

  /** how much the squall rolls the balls on the floor */
  windRoll = 1
  /**
   * The squall blowing across the floor (u/s, signed): a ball resting there is rolled along by it
   * once it is strong enough to beat the friction, each a little differently, and the heavy one
   * bowls them along and now and then lifts one off the floor.
   */
  blow(push: number, dt: number) {
    if (!this.dropped || push === 0) return
    const h = Math.min(dt, 1 / 30), f = Math.sign(push) * Math.max(0, Math.abs(push) - 1.8) * this.windRoll
    if (f === 0) return
    for (const b of this.balls) {
      if (!b.on || b === this.held || b.y > b.rest + 0.05) continue
      const each = 0.7 + 0.6 * ((b.r * 53) % 1)
      b.vx += f * 0.06 * each * h
      b.vz += f * 0.02 * Math.sin(b.x * 7 + b.r * 31) * h
      if (Math.abs(push) > 7 && Math.random() < h * 0.6) b.vy += 0.6 + Math.random() * 0.6
    }
  }

  /** how much a leaning film (the Nightmare's tilted world) rolls the balls resting on the floor downhill (× gravity × the lean) */
  lean = 0.4
  private camRight = new THREE.Vector3()
  /** the world leaning by `roll` (rad, the camera's: + = the right side lower): balls resting on the floor roll slowly
   *  down to the right of the screen, and gather at its edge */
  slope(roll: number, camera: THREE.PerspectiveCamera, dt: number) {
    if (!this.dropped || !roll || !this.lean) return
    const h = Math.min(dt, 1 / 30), a = this.gravity * Math.sin(roll) * this.lean * h
    const r = this.camRight.setFromMatrixColumn(camera.matrixWorld, 0).setY(0)
    if (r.lengthSq() < 1e-6) return
    r.normalize()
    for (const b of this.balls) {
      if (!b.on || b === this.held || b.float !== undefined || b.y > b.rest + 0.05) continue
      const edge = this.side(camera, b.z) - b.r * 1.5 // (they gather at the screen's edge: not rolled out of the picture)
      if (Math.sign(a) * b.x > edge) { if (Math.sign(b.vx) === Math.sign(a)) b.vx *= 0.8; continue }
      b.vx += r.x * a; b.vz += r.z * a
    }
  }

  /** warming up (see Experience.warmUp): drawn for a frame or two, everything out of sight, so its shaders are ready */
  peek(on: boolean) { this.group.visible = on || this.dropped }
  update(dt: number, camera: THREE.PerspectiveCamera, globe: THREE.Vector3) {
    if (this.warm > 0 && --this.warm === 0 && !this.dropped) this.group.visible = false
    if (!this.dropped || dt <= 0) return
    this.group.visible = true
    dt = Math.min(dt, 1 / 30)
    const live = this.balls.filter((b) => b.on)

    // the pointer: a ball on the floor that it passes over is drawn along with it, gently
    if (this.at && this.was && this.nudge > 0) {
      let px = (this.at.x - this.was.x) / dt
      let pz = (this.at.z - this.was.z) / dt
      const sp = Math.hypot(px, pz)
      if (sp > 0.02) {
        const top = Math.min(sp, 2.2) / sp
        px *= top
        pz *= top
        for (const b of live) {
          const dx = b.x - this.at.x
          const dz = b.z - this.at.z
          const d = Math.hypot(dx, dz)
          if (d > b.r + 0.12 || b.y > b.rest + 0.05 || b === this.held) continue
          const k = (1 - Math.exp(-dt * 10)) * this.nudge
          b.vx += (px * 0.4 + (dx / (d || 1)) * 0.3 - b.vx) * k
          b.vz += (pz * 0.4 + (dz / (d || 1)) * 0.3 - b.vz) * k
        }
      }
    }
    this.was = this.at ? this.at.clone() : null

    // how fast the globe itself is being moved (dragging it shoves the balls)
    const fresh = Number.isNaN(this.globeWas.x)
    const gvx = fresh ? 0 : (globe.x - this.globeWas.x) / dt
    const gvy = fresh ? 0 : (globe.y - this.globeWas.y) / dt
    const gvz = fresh ? 0 : (globe.z - this.globeWas.z) / dt
    this.globeWas.copy(globe)
    const glassY = globe.y - FLOOR // height of the middle of the glass above the floor

    const slow = Math.exp(-dt * this.drag)
    for (const b of live) {
      // The cap is part of the ball: it cannot sink into the floor. How high the ball must sit
      // depends on where its cap points — rolling over the cap lifts it, like a bump.
      this.axis.set(0, 1, 0).applyQuaternion(b.body.quaternion)
      const ay = b.gob ? 1 : this.axis.y // (a gobstopper has no cap: it lies on its knobs)
      b.rest = b.gob ? b.r * 0.82 : b.r * Math.max(1, -(1.14 * ay - 0.23 * Math.sqrt(Math.max(0, 1 - ay * ay))), -1.33 * ay)
      const down = b.y <= b.rest + 0.003
      if (b === this.held) {
        // dragged: it hurries after the pointer
        b.vx = THREE.MathUtils.clamp((this.pull.x - b.x) * 14, -7, 7)
        b.vz = THREE.MathUtils.clamp((this.pull.z - b.z) * 14, -7, 7)
        b.vy = THREE.MathUtils.clamp((Math.max(b.rest, this.pull.y - FLOOR) - b.y) * 14, -7, 7) + this.gravity * dt // (held up: no falling)
      } else if (down) {
        b.vx *= slow
        b.vz *= slow
        if (Math.hypot(b.vx, b.vz) < 0.004) b.vx = b.vz = 0
      }
      // carried off: once the tornado has them at its height, it takes them away — up and out, spiralling, faster and
      // faster, out of the picture, and gone (a trick of its own: the balls are not seen again)
      // the floor turned to water: each ball settles into it, partway — the smaller ones a little deeper — and floats
      // there, bobbing; now and then a ring spreads from it (see onRipple)
      if (b.float !== undefined && b !== this.held) {
        b.float += dt
        if (b.float < 0) continue
        const k = Math.min(1, b.float / 1.4), e = 1 - (1 - k) ** 3
        const deep = b.r * (FLOAT.depth + (0.25 - b.r) * FLOAT.bySize) // (how far its middle sits below where it lay: by its size)
        const ph = b.r * 40, w = FLOAT.bobSpeed, t = b.float
        b.y = b.rest - e * deep + Math.sin(t * w + ph) * FLOAT.bob * b.r * e // (riding the slow swell up and down)
        b.vx *= Math.exp(-dt * 2); b.vz *= Math.exp(-dt * 2); b.x += b.vx * dt; b.z += b.vz * dt
        // …rolling on it, a little behind the rise and fall (a quarter turn late), and drifting to and fro with it
        const rw = w * 0.8, roll = Math.cos(t * rw + ph + 1.6) * FLOAT.rock * rw * e * dt
        b.body.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis.set(Math.cos(ph), 0, Math.sin(ph)), roll))
        b.x += Math.cos(t * w * 0.5 + ph) * w * 0.5 * FLOAT.sway * b.r * e * dt
        b.vy = 0
        if ((b.rip = (b.rip ?? Math.random()) - dt / FLOAT.every) <= 0) { b.rip = 0.7 + Math.random() * 0.6; this.onRipple?.(b.x, b.z, b.r) }
        continue
      }
      if (b.float !== undefined && b === this.held) b.float = undefined // (lifted out of the water)
      if (b.away >= 0) {
        b.away += dt
        const dx = b.x - globe.x, dz = b.z - globe.z, r = Math.hypot(dx, dz) || 0.001, k = Math.min(1, b.away / 1.2)
        b.vx += ((dz / r) * this.twistDir * 4 + (dx / r) * 2.5 * k) * dt * 3
        b.vz += ((-dx / r) * this.twistDir * 4 + (dz / r) * 1.2 * k) * dt * 3
        b.vy += (3 + 9 * k) * dt
        b.spin.set((Math.random() - 0.5) * 0.6, this.twistDir, (Math.random() - 0.5) * 0.6).normalize().multiplyScalar(9)
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
        if (b.y > 7 || b.away > 4) { b.on = false; b.away = -1 }
        continue
      }
      if (this.twister > 0.85 && b !== this.held && !b.gob && b.y > b.rest + 0.3 && Math.random() < dt * 1.5) b.away = 0 // (one here, one there, once it has them up)
      if (this.twister > 0.01 && b !== this.held) {
        // the tornado: taken up off the floor and swept round the globe, higher the stronger it
        // blows, tumbling as they go; when it drops, they fall back and bounce
        const tw = this.twister, dx = b.x - globe.x, dz = b.z - globe.z, r = Math.hypot(dx, dz) || 0.001
        const k = 1 - Math.exp(-dt * 2.5 * tw)
        // (round the same way as the snow and the globe)
        b.vx += ((dz / r) * this.twistDir * 3.2 * tw + (dx / r) * (1.7 - r) * 0.8 - b.vx) * k
        b.vz += ((-dx / r) * this.twistDir * 3.2 * tw + (dz / r) * (1.7 - r) * 0.8 - b.vz) * k
        b.vy += (this.gravity * tw + ((0.35 + 0.85 * tw + 0.25 * Math.sin(r * 9 + b.r * 50)) - b.y) * 7 * tw - b.vy * 2.5) * dt // (held up round the globe's middle: in sight)
        // each turning on itself the same way too, tipped a little so it tumbles
        b.spin.set((Math.random() - 0.5) * 0.6, this.twistDir, (Math.random() - 0.5) * 0.6).normalize().multiplyScalar(3 + 6 * tw)
      }
      if (this.hang && b !== this.held && b.y > b.rest + 0.02) {
        const k = Math.exp(-dt * 10)
        b.vx *= k
        b.vz *= k
        b.vy = 0.3
      } else b.vy -= this.gravity * this.heavy * (b.gob ? GOBS.fall : 1) * dt
      const sp = Math.hypot(b.vx, b.vz)
      const top = b === this.held ? 7 : 3.5
      if (sp > top) { b.vx *= top / sp; b.vz *= top / sp }
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.z += b.vz * dt
      if (b.y < b.rest && this.sea && !b.gob && b.float === undefined) {
        // the sea: in with a splash, it dips and bobs up to float where it fell
        b.y = b.rest; b.float = 0.45; b.vx = b.vy = b.vz = 0; b.spin.multiplyScalar(0)
        this.onRipple?.(b.x, b.z, b.r * 1.6); this.onRipple?.(b.x, b.z, b.r * 0.9)
        this.onSea?.()
      } else if (b.y < b.rest) {
        // the floor: a couple of bounces, each much lower than the last
        b.y = b.rest
        if (b.vy < -0.9) this.onClink?.(-b.vy / 6, b.r / 0.25, b.x / 3, 'floor', String(this.balls.indexOf(b)))
        b.vy = b.vy < -0.9 ? -b.vy * 0.42 : 0
        b.spin.multiplyScalar(0)
        // a ball cannot stand on its cap: left alone, it topples off it
        if (ay < -0.4 && Math.hypot(b.vx, b.vz) < 0.5) {
          this.side3.set(this.axis.z, 0, -this.axis.x) // turning about this lifts the cap
          if (this.side3.lengthSq() < 1e-6) this.side3.set(1, 0, 0)
          b.body.quaternion.premultiply(this.turn.setFromAxisAngle(this.side3.normalize(), -(0.5 + (-0.4 - ay) * 4) * dt))
        }
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      // ball against ball
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i]
        const b = live[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dz = b.z - a.z
        const d = Math.hypot(dx, dy, dz) || 0.0001
        const min = a.r + b.r
        if (d >= min) continue
        const nx = dx / d
        const ny = dy / d
        const nz = dz / d
        const ma = a.r ** 3
        const mb = b.r ** 3
        const over = min - d
        const sa = mb / (ma + mb)
        const sb = ma / (ma + mb)
        a.x -= nx * over * sa; a.y -= ny * over * sa; a.z -= nz * over * sa
        b.x += nx * over * sb; b.y += ny * over * sb; b.z += nz * over * sb
        const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz
        if (closing < 0) {
          if (closing < -0.25) this.onClink?.(-closing / 4, a.r / 0.25, (a.x + b.x) / 6, 'ball', String(this.balls.indexOf(a)), b.r / 0.25)
          const jolt = (-(1 + 0.6) * closing) / (1 / ma + 1 / mb)
          a.vx -= (jolt / ma) * nx; a.vy -= (jolt / ma) * ny; a.vz -= (jolt / ma) * nz
          b.vx += (jolt / mb) * nx; b.vy += (jolt / mb) * ny; b.vz += (jolt / mb) * nz
        }
      }
      for (const b of live) {
        // against the globe, which does not give way: its round glass above…
        {
          const dx = b.x - globe.x
          const dy = b.y - glassY
          const dz = b.z - globe.z
          const d = Math.hypot(dx, dy, dz) || 0.0001
          const min = 1 + b.r
          if (d < min) {
            const nx = dx / d
            const ny = dy / d
            const nz = dz / d
            b.x = globe.x + nx * min
            b.y = glassY + ny * min
            b.z = globe.z + nz * min
            const closing = (b.vx - gvx) * nx + (b.vy - gvy) * ny + (b.vz - gvz) * nz
            if (closing < 0) {
              if (closing < -0.25) this.onClink?.(-closing / 4, b.r / 0.25, b.x / 3, 'glass', String(this.balls.indexOf(b)))
              b.vx -= (1 + 0.45) * closing * nx
              b.vy -= (1 + 0.45) * closing * ny
              b.vz -= (1 + 0.45) * closing * nz
            }
          }
        }
        // …and the foot of its base below (while the globe stands on the floor)
        if (b.y < 0.55 && glassY < 1.35) {
          const dx = b.x - globe.x
          const dz = b.z - globe.z
          const d = Math.hypot(dx, dz) || 0.0001
          const min = BASE_R + b.r * 0.85
          if (d < min) {
            const nx = dx / d
            const nz = dz / d
            b.x = globe.x + nx * min
            b.z = globe.z + nz * min
            const closing = (b.vx - gvx) * nx + (b.vz - gvz) * nz
            if (closing < 0) {
              b.vx -= (1 + 0.55) * closing * nx
              b.vz -= (1 + 0.55) * closing * nz
            }
          }
        }
        // the scene's solid things on the floor (book stacks): knocked against from the side, landed on from above
        for (const s of this.solids) {
          const dx = b.x - s.x, dz = b.z - s.z, d = Math.hypot(dx, dz) || 0.0001
          const side = s.r + b.r - d, top = s.h + b.r - b.y
          if (side <= 0 || top <= 0) continue
          if (top < side && b.vy <= 0.5) {
            // on top: it lands, and rests there (or rolls off the edge)
            b.y = s.h + b.r
            if (b.vy < 0) {
              if (b.vy < -1) this.onClink?.(Math.min(1, -b.vy / 6), b.r / 0.25, b.x / 3, 'floor', String(this.balls.indexOf(b)))
              b.vy = -b.vy * this.solidBounce * 0.6
              if (b.vy < 0.3) b.vy = 0
            }
            b.vx *= 1 - Math.min(1, dt * this.drag); b.vz *= 1 - Math.min(1, dt * this.drag)
          } else {
            const nx = dx / d, nz = dz / d
            b.x += nx * side; b.z += nz * side
            const closing = b.vx * nx + b.vz * nz
            if (closing < 0) {
              if (closing < -0.25) this.onClink?.(Math.min(1, -closing / 4), b.r / 0.25, b.x / 3, 'floor', String(this.balls.indexOf(b)))
              b.vx -= (1 + this.solidBounce) * closing * nx
              b.vz -= (1 + this.solidBounce) * closing * nz
            }
          }
        }
        if (b.y < b.rest && b.float === undefined) b.y = b.rest // (not one afloat: it sits low in the water)
        // free to roll away off either side of the picture; only kept from coming under the camera or going too far back
        const near = Math.min(2.5, camera.position.z - 4.2)
        if (b.z > near) { b.z = near; b.vz *= -0.4 }
        if (b.z < -1.6) { b.z = -1.6; b.vz *= -0.4 }
      }
    }
    for (const b of this.balls) {
      b.body.visible = b.shadow.visible = b.on
      if (!b.on) continue
      b.body.scale.setScalar(b.r)
      b.body.position.set(b.x, FLOOR + b.y, b.z)
      const h = b.y - b.rest
      if (h > 0.02) {
        // tumbling through the air
        const w = b.spin.length()
        if (w > 0) b.body.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis.copy(b.spin).divideScalar(w), w * dt))
      } else {
        // rolling, not sliding
        const sp = Math.hypot(b.vx, b.vz)
        if (sp > 0) {
          this.axis.set(b.vz, 0, -b.vx).divideScalar(sp)
          b.body.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis, (sp * dt) / b.r))
        }
      }
      // its shadow gathers under it as it comes down
      b.shadow.visible = h < 2.2
      b.shadow.position.set(b.x, FLOOR + 0.004, b.z)
      b.shadow.scale.setScalar(b.r * 3.4 * Math.max(0.05, 1 - h / 2.2))
    }
    // the shadows and the gobstoppers, as instances
    let gi = 0
    this.balls.forEach((b, i) => {
      const shown = b.on && b.shadow.visible
      if (shown) { b.shadow.updateMatrix(); this.shadowInst.setMatrixAt(i, b.shadow.matrix) } else this.shadowInst.setMatrixAt(i, this.none)
      if (b.gob) {
        if (b.on) { b.body.updateMatrix(); this.gobInst.setMatrixAt(gi, b.body.matrix) } else this.gobInst.setMatrixAt(gi, this.none)
        gi++
      }
    })
    this.shadowInst.instanceMatrix.needsUpdate = true
    this.gobInst.instanceMatrix.needsUpdate = true
  }
}
