import * as THREE from 'three/webgpu'

/** the nutcracker's walnuts: how many cracks bring out the gold bell, how hard the shell bursts, how much the pieces and
 *  the bell bounce, and the bell's size */
export const WALNUTS = { cracks: 3, burst: 1, bounce: 0.45, bellSize: 1 }

type Piece = { m: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; age: number; life: number; r: number }

/**
 * A walnut held in the nutcracker's mouth. Cracked, its shell bursts into pieces that tumble and bounce across the
 * floor and fade; a new one is put in its place. The third holds a tiny gold bell: it drops out, bounces, ringing, and
 * comes to rest on its side. Everything here is in the nutcracker's own space (its feet on the floor at y = 0).
 */
export class Walnuts {
  readonly group = new THREE.Group()
  private nut: THREE.Mesh
  private shard: THREE.BufferGeometry
  private pieces: Piece[] = []
  private free: THREE.Mesh[] = []
  private bell: THREE.Group
  private bellV = new THREE.Vector3()
  private bellOn = false
  private bellRest = 0
  private cracked = 0
  private nutBack = -1
  /** the walnut's place, between the jaws */
  private at = new THREE.Vector3(0, 0.6115, 0.082)
  /** sounds: the crunch, and the bell striking the floor (0 … 1) */
  onCrunch: (() => void) | null = null
  onBell: ((level: number) => void) | null = null
  /** the gold bell has come out of the last walnut */
  onFound: (() => void) | null = null

  constructor(private shell: THREE.Material, private kernel: THREE.Material, gold: THREE.Material) {
    // the walnut: a wrinkled ball, its two halves meeting in a ridge
    const g = new THREE.IcosahedronGeometry(0.03, 3), p = g.attributes.position, v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize()
      const wr = Math.sin(v.x * 38 + Math.sin(v.y * 21) * 2) * Math.sin(v.y * 31 + v.z * 17) * 0.07
      const ridge = Math.exp(-((v.x * 9) ** 2)) * 0.08
      v.multiplyScalar(0.0195 * (1 + wr + ridge)).multiply(new THREE.Vector3(0.95, 1.08, 0.95))
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    this.nut = new THREE.Mesh(g, shell)
    this.nut.position.copy(this.at)
    this.group.add(this.nut)
    // a shell piece: a small curved chip
    this.shard = new THREE.SphereGeometry(0.016, 6, 4, 0, Math.PI * 0.7, 0, Math.PI * 0.55)
    // the bell: a little flared lathe, a loop on top, the clapper peeping out
    const B = new THREE.Group()
    const prof = [[0, 0.022], [0.006, 0.022], [0.009, 0.019], [0.011, 0.01], [0.014, 0.003], [0.018, -0.004], [0.019, -0.007], [0.016, -0.007]].map(([x, y]) => new THREE.Vector2(x, y))
    B.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 20), gold))
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.0045, 0.0014, 6, 14), gold)
    loop.position.y = 0.026
    B.add(loop)
    const clap = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), gold)
    clap.position.y = -0.006
    B.add(clap)
    B.visible = false
    this.bell = B
    this.group.add(B)
    this.group.traverse((o) => { o.frustumCulled = false })
  }

  /** a walnut is in the mouth, ready */
  get ready() { return this.nut.visible }
  /** how big the walnut is in the world (its radius), for the hint ribbon */
  get worldRadius() { return 0.03 * this.nut.getWorldScale(new THREE.Vector3()).x }

  /** the jaw has come down on it: crunch, the shell bursts — and the third time, the bell */
  crack() {
    if (!this.nut.visible) return
    this.nut.visible = false
    this.nutBack = 0.75
    this.cracked++
    this.onCrunch?.()
    const W = WALNUTS
    for (let i = 0; i < 11; i++) {
      const kernel = i >= 8
      const m = this.free.pop() ?? new THREE.Mesh(this.shard, this.shell)
      m.material = kernel ? this.kernel : this.shell
      m.frustumCulled = false
      const s = kernel ? 0.45 + Math.random() * 0.3 : 0.7 + Math.random() * 0.6
      m.scale.setScalar(s)
      m.position.copy(this.at).add(new THREE.Vector3((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02, 0.01))
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      m.visible = true
      this.group.add(m)
      const a = Math.random() * Math.PI * 2
      const sp = (0.35 + Math.random() * 0.45) * W.burst
      this.pieces.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, 0.25 + Math.random() * 0.5 * W.burst, 0.35 + Math.abs(Math.sin(a)) * sp), spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(30), age: 0, life: 2.6 + Math.random(), r: 0.006 * s })
    }
    if (this.cracked === W.cracks) {
      // the last one held a bell
      this.bell.visible = true
      this.bellOn = true
      this.bellRest = 0
      this.bell.scale.setScalar(W.bellSize)
      this.bell.position.copy(this.at)
      this.bell.rotation.set(0, 0, 0)
      this.bellV.set((Math.random() - 0.5) * 0.15, 0.35, 0.55)
      this.onFound?.()
    }
  }

  /** back to the start (the scene left): a walnut in the mouth, nothing on the floor */
  reset() {
    for (const p of this.pieces) { p.m.visible = false; this.free.push(p.m) }
    this.pieces = []
    this.nut.visible = true; this.nut.scale.setScalar(1)
    this.nutBack = -1
    this.cracked = 0
    this.bell.visible = this.bellOn = false
  }

  update(dt: number, size: number) {
    dt = Math.min(dt, 1 / 30)
    const gy = 9.8 / size, W = WALNUTS
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i], m = p.m
      p.age += dt
      p.v.y -= gy * dt
      m.position.addScaledVector(p.v, dt)
      m.rotation.x += p.spin.x * dt; m.rotation.y += p.spin.y * dt; m.rotation.z += p.spin.z * dt
      if (m.position.y < p.r) {
        m.position.y = p.r
        if (p.v.y < 0) p.v.y *= -W.bounce
        p.v.x *= 0.7; p.v.z *= 0.7; p.spin.multiplyScalar(0.6)
      }
      const fade = Math.min(1, (p.life - p.age) / 0.5)
      if (fade < 1) m.scale.multiplyScalar(Math.max(0.0001, 1 - dt * 4))
      if (p.age > p.life) { m.visible = false; this.free.push(m); this.pieces.splice(i, 1) }
    }
    // a new walnut, put in its place
    if (this.nutBack >= 0) {
      this.nutBack -= dt
      if (this.nutBack < 0) { this.nut.visible = true; this.nut.scale.setScalar(0.01) }
    }
    if (this.nut.visible && this.nut.scale.x < 1) this.nut.scale.setScalar(Math.min(1, this.nut.scale.x + dt * 5))
    // the bell: falls, bounces ringing, rolls a little and lies down on its side
    if (this.bellOn) {
      const b = this.bell, v = this.bellV, foot = 0.007 * W.bellSize
      v.y -= gy * dt
      b.position.addScaledVector(v, dt)
      if (b.position.y < foot) {
        b.position.y = foot
        if (v.y < -0.2) this.onBell?.(Math.min(1, -v.y / 1.2)) // (the little taps of its last bounces are silent)
        v.y = Math.abs(v.y) < 0.08 ? 0 : -v.y * W.bounce
        v.x *= 0.75; v.z *= 0.75
      }
      if (b.position.y <= foot + 0.0005 && v.y === 0) {
        v.x *= 1 - Math.min(1, dt * 3); v.z *= 1 - Math.min(1, dt * 3)
        this.bellRest = Math.min(1, this.bellRest + dt * 2.5)
        b.rotation.z = this.bellRest * 1.25 // (tipped over onto its side)
        if (this.bellRest >= 1 && v.lengthSq() < 1e-5) this.bellOn = false
      } else b.rotation.x += dt * 6
    }
  }
}
