import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the sword: where it lands on the floor beside the globe (x, z, from the globe's middle), its size, how deep its point
 *  goes in, how it is turned (degrees), how high it falls from, the wait before it falls (s), gravity, how much it
 *  tumbles as it falls, how much it quivers after it strikes */
export const SWORD = { x: 1.45, z: 0.35, size: 1.6, sink: 0.04, turn: 35, height: 3, delay: 1.2, gravity: 9.8, tumble: 1, quiver: 1 }

/**
 * An old sword (a design of its own: a long straight blade with a ridge down it, a guard whose arms sweep down
 * towards the blade, a wrapped grip, a round pommel) that drops out of the sky beside the globe when the NeverEnding
 * scene comes, falls under gravity — tumbling at first, the air turning its point down as it gathers speed — and
 * strikes point-first into the floor, where it quivers and stands at whatever slant it struck at. Built point down,
 * from the point (the origin) up, so it pivots about the point.
 */
export class FallingSword {
  static all = new Set<FallingSword>()
  // blade length, width, thickness; guard span; grip length; pommel size
  static BL = 0.36; static BW = 0.034; static BT = 0.009; static GS = 0.13; static GL = 0.085; static PR = 0.019

  group = new THREE.Group()
  /** where the globe stands (its middle), set each frame by the experience */
  readonly globe = new THREE.Vector3()
  private start = -1
  private last = -1e9
  private phase: 'wait' | 'fall' | 'stuck' = 'wait'
  private p = new THREE.Vector3()
  /** where the globe stood when the sword was dropped: it lands by that spot and stays there when the globe is dragged */
  private anchor = new THREE.Vector3()
  private vy = 0
  private tilt = 0
  private spin = 0
  private yaw = 0
  private struck = 0

  constructor() {
    const steel = NeverBook.look(0.75, 0.3, 0)
    const iron = NeverBook.look(0.45, 0.25, 0)
    const wrap = NeverBook.look(0.18, 0.1, 0.03)
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat)
      m.castShadow = true
      m.frustumCulled = false // (its tick runs from its draw: it must be drawn even while waiting out of sight)
      this.group.add(m)
      return m
    }
    add(FallingSword.blade(), steel)
    add(FallingSword.guard(), iron)
    add(FallingSword.grip(), wrap)
    add(FallingSword.pommel(), iron)
    // (one mesh a material; one of them, always drawn, runs its fall)
    const made = mergeByMaterial(this.group)
    made[0].frustumCulled = false
    made[0].onBeforeRender = () => this.tick(performance.now() / 1000)
    this.group.name = 'sword'
    FallingSword.all.add(this)
    this.group.frustumCulled = false
  }

  /** the blade: point, straight edges, a ridge down its middle (a diamond section), widening a touch to the guard */
  static blade() {
    const { BL, BW, BT } = FallingSword
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(BW * 0.5, BL * 0.12)
    s.lineTo(BW * 0.5, BL * 0.9)
    s.lineTo(BW * 0.56, BL)
    s.lineTo(-BW * 0.56, BL)
    s.lineTo(-BW * 0.5, BL * 0.9)
    s.lineTo(-BW * 0.5, BL * 0.12)
    s.lineTo(0, 0)
    // a thin plate, its faces bevelled right in to a ridge: the diamond section of a blade
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: true, bevelThickness: BT / 2, bevelSize: BW * 0.45, bevelSegments: 1 })
    geo.translate(0, 0, -0.0004)
    return geo
  }

  /** the guard: a bar across, its two arms sweeping down towards the blade, thickening at the ends */
  static guard() {
    const { BL, GS } = FallingSword
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 16; i++) {
      const u = -1 + (2 * i) / 16
      pts.push(new THREE.Vector3(u * GS / 2, BL + 0.012 - 0.03 * u * u * u * u, 0))
    }
    const bar = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0075, 6, false)
    const ends = [-1, 1].map((sd) => new THREE.IcosahedronGeometry(0.011, 0).translate(sd * GS / 2, BL + 0.012 - 0.03, 0))
    const block = new THREE.BoxGeometry(0.03, 0.022, 0.018).translate(0, BL + 0.011, 0)
    return mergeGeometries([bar.toNonIndexed(), ...ends, block.toNonIndexed()])!
  }

  /** the grip: a cylinder wound with cord (rings), a little waisted */
  static grip() {
    const { BL, GL } = FallingSword
    const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.0085, 0.0095, GL, 8).translate(0, BL + 0.022 + GL / 2, 0).toNonIndexed()]
    for (let k = 0; k < 7; k++) {
      parts.push(new THREE.TorusGeometry(0.0095, 0.0022, 4, 10).rotateX(Math.PI / 2).translate(0, BL + 0.028 + (k * (GL - 0.012)) / 6, 0).toNonIndexed())
    }
    return mergeGeometries(parts)!
  }

  /** the pommel: a faceted ball with a cap */
  static pommel() {
    const { BL, GL, PR } = FallingSword
    const y = BL + 0.022 + GL + PR * 0.8
    return mergeGeometries([
      new THREE.IcosahedronGeometry(PR, 1).translate(0, y, 0),
      new THREE.ConeGeometry(PR * 0.45, PR * 0.7, 6).translate(0, y + PR * 1.1, 0).toNonIndexed(),
    ])!
  }

  /** drop it again (from the debug panel) */
  static replay() {
    for (const s of FallingSword.all) s.start = -1
  }

  /** a step of its fall at time t: waiting, falling (gravity; the air righting it point-down), struck and quivering */
  tick(t: number) {
    const dt = Math.min(0.05, Math.max(0, t - this.last))
    // each time the scene comes back (it was not drawn for a while) the sword falls again
    if (t - this.last > 1) this.start = -1
    this.last = t
    const C = SWORD, d = Math.PI / 180, g = this.group
    const floor = FLOOR
    if (this.start < 0) {
      this.start = t
      this.phase = 'wait'
      this.anchor.copy(this.globe)
      this.p.set(this.anchor.x + C.x, floor + C.height, this.anchor.z + C.z)
      this.vy = 0
      this.tilt = (Math.random() < 0.5 ? -1 : 1) * C.tumble * (0.7 + 0.5 * Math.random()) // (it starts off askew)
      this.spin = 0
      this.yaw = (C.turn + 140) * d
    }
    g.scale.setScalar(C.size)
    if (this.phase === 'wait') {
      g.position.copy(this.p).y += 50 // (out of sight above)
      if (t - this.start >= C.delay) { this.phase = 'fall'; this.onFall?.(Math.sqrt((2 * C.height) / C.gravity)) }
      return
    }
    if (this.phase === 'fall') {
      this.vy -= C.gravity * dt
      this.p.y += this.vy * dt
      // the air on the long blade turns the point into the fall, harder the faster it goes; it swings past and back, damped
      const airK = 30 * Math.min(1, Math.abs(this.vy) / 3)
      this.spin += (-airK * this.tilt - 2.5 * this.spin) * dt
      this.tilt += this.spin * dt
      this.yaw += ((C.turn * d) - this.yaw) * Math.min(1, dt * 1.6)
      if (this.p.y <= floor) {
        this.phase = 'stuck'
        this.struck = t
        this.p.y = floor - C.sink
        this.tilt = THREE.MathUtils.clamp(this.tilt, -35 * d, 35 * d)
        this.onStrike?.(Math.min(1, -this.vy / 6))
      }
    }
    let quiver = 0
    if (this.phase === 'stuck') {
      const q = t - this.struck
      quiver = C.quiver * 4 * d * Math.exp(-q * 3.2) * Math.sin(q * 38)
      this.p.set(this.anchor.x + C.x, floor - C.sink, this.anchor.z + C.z) // (follows the debug sliders once it stands, not the globe)
    }
    g.position.copy(this.p)
    g.rotation.set(0.5 * quiver, this.yaw, this.tilt + quiver)
  }

  /** called when it starts to fall, with how long the fall will take (s) */
  onFall?: (secs: number) => void
  /** called when it strikes the floor, with how hard (0 … 1) */
  onStrike?: (hard: number) => void
}
