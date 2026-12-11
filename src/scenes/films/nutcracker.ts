import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { mergeByMaterial } from '../../render/merge-by-material'
import { Walnuts } from './walnuts'

/** the nutcracker beside the globe in the Polar Express scene: where it stands (from the globe's middle), its
 *  height, how it is turned (degrees), how often it snaps its jaw (times a minute), and how bright it is overall */
/** the top of the chin when the mouth is shut */
const JAW_TOP = 0.618

export const NUTCRACKER = { x: -2, z: 0.2, size: 2.4, turn: 25, snaps: 6, bright: 0.55 }

/**
 * A wooden nutcracker soldier standing on the floor beside the globe (a design of its own, after the traditional
 * turned-wood figures): a square plinth, tall boots, straight legs, a short jacket with a belt and round shoulder
 * boards, arms at its sides holding a tall staff, a big square-jawed face with a long nose, a moustache and a long
 * white beard, white hair at its sides, and a tall hat with a brim and a round badge. Now and then it snaps its jaw.
 * In the scene's greys. Built at unit height, feet at the origin.
 */
export class Nutcracker {
  group = new THREE.Group()
  readonly globe = new THREE.Vector3()
  private anchor = new THREE.Vector3()
  private jaw = new THREE.Group()
  private last = -1e9
  private nextSnap = 0
  private snapAt = -1
  private bright = uniform(NUTCRACKER.bright)
  /** the walnut in its mouth (click the mouth: it cracks it) */
  readonly walnuts: Walnuts
  /** where a click cracks the walnut: round the mouth (not drawn) */
  private mouth: THREE.Mesh
  private ray = new THREE.Raycaster()
  private ndc = new THREE.Vector2()
  private crackAt = -1
  private tickAt = -1

  constructor() {
    const tone = (t: number, facet = 0.35) => { return NeverBook.look(facet, 0.12, 0.01, t, this.bright) }
    const black = tone(0.02, 0.25), dark = tone(0.12), coat = tone(0.3), trousers = tone(0.5), skin = tone(0.62), white = tone(0.78, 0.2), gold = tone(0.45, 0.6)
    const g = this.group
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.castShadow = true
      m.frustumCulled = false
      parent.add(m)
      return m
    }
    const cyl = (r0: number, r1: number, h: number, seg = 12) => new THREE.CylinderGeometry(r1, r0, h, seg)
    // plinth
    put(new THREE.BoxGeometry(0.3, 0.05, 0.24), dark, 0, 0.025, 0)
    put(new THREE.BoxGeometry(0.31, 0.008, 0.25), gold, 0, 0.05, 0)
    // boots and legs
    for (const s of [-1, 1]) {
      put(cyl(0.042, 0.038, 0.16), black, s * 0.05, 0.135, 0.005)
      put(new THREE.SphereGeometry(0.042, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1.5), black, s * 0.05, 0.055, 0.025)
      put(cyl(0.036, 0.036, 0.17), trousers, s * 0.05, 0.3, 0)
      put(cyl(0.04, 0.04, 0.012), gold, s * 0.05, 0.215, 0)
    }
    // jacket, belt, shoulders
    put(cyl(0.11, 0.095, 0.2, 16), coat, 0, 0.47, 0)
    put(cyl(0.118, 0.112, 0.06, 16), coat, 0, 0.385, 0)
    put(cyl(0.112, 0.112, 0.022, 16), black, 0, 0.42, 0)
    put(new THREE.BoxGeometry(0.035, 0.026, 0.01), gold, 0, 0.42, 0.11)
    for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.11, 0.006, 0.006), gold, 0, 0.47 + i * 0.03, 0.098)
    for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.036, 10, 6).scale(1.2, 0.55, 1.1), gold, s * 0.105, 0.57, 0)
    // arms, hands; a staff in the right hand
    for (const s of [-1, 1]) {
      const arm = put(cyl(0.03, 0.028, 0.2), coat, s * 0.13, 0.46, 0)
      arm.rotation.z = s * 0.08
      put(cyl(0.034, 0.034, 0.025), dark, s * 0.137, 0.37, 0)
      put(new THREE.SphereGeometry(0.03, 10, 8), skin, s * 0.14, 0.34, 0.01)
    }
    put(cyl(0.008, 0.008, 0.62, 8), gold, 0.14, 0.36, 0.035)
    put(new THREE.SphereGeometry(0.02, 10, 8), gold, 0.14, 0.675, 0.035)
    put(new THREE.SphereGeometry(0.014, 8, 6), gold, 0.14, 0.05, 0.035)
    // head: a big face, ears hidden in white hair
    put(cyl(0.075, 0.075, 0.15, 16), skin, 0, 0.67, 0)
    put(new THREE.BoxGeometry(0.026, 0.05, 0.05).translate(0, 0, 0.03), skin, 0, 0.685, 0.06) // nose
    for (const s of [-1, 1]) {
      put(new THREE.SphereGeometry(0.012, 8, 6).scale(1, 0.7, 0.5), black, s * 0.032, 0.71, 0.07) // eyes
      put(new THREE.BoxGeometry(0.035, 0.006, 0.01).rotateZ(s * 0.15), black, s * 0.034, 0.732, 0.072) // brows
      const tash = put(new THREE.SphereGeometry(0.03, 10, 6).scale(1, 0.38, 0.5), dark, s * 0.03, 0.648, 0.074)
      tash.rotation.z = -s * 0.3
      put(new THREE.SphereGeometry(0.05, 10, 8).scale(0.6, 1.3, 0.8), white, s * 0.07, 0.66, -0.01) // hair
    }
    // the jaw: as on a real nutcracker, a thin lip block that slides straight down and up in a slot in the face (never
    // swinging through the head, and never down as far as the chest)
    this.jaw.position.set(0, JAW_TOP, 0.078)
    g.add(this.jaw)
    put(new THREE.BoxGeometry(0.074, 0.012, 0.022), skin, 0, -0.006, 0, this.jaw)
    put(new THREE.BoxGeometry(0.06, 0.005, 0.006), white, 0, -0.001, 0.011, this.jaw) // teeth
    // the beard: flat on the chest, below the mouth, clear of the coat
    put(new THREE.ConeGeometry(0.036, 0.09, 10).rotateX(Math.PI).scale(1, 1, 0.3), white, 0, 0.528, 0.116)
    // hat: a tall drum, a brim, a band and a round badge with a little plume on top
    put(cyl(0.07, 0.078, 0.17, 16), black, 0, 0.83, 0)
    put(cyl(0.095, 0.095, 0.014, 16), black, 0, 0.75, 0.01)
    put(cyl(0.072, 0.072, 0.014, 16), gold, 0, 0.765, 0)
    put(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 14).rotateX(Math.PI / 2), gold, 0, 0.84, 0.075)
    put(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 1.6, 1), white, 0, 0.935, 0)
    // (some forty parts, one mesh a material: 7 draw calls for the figure, 3 for its jaw)
    const made = mergeByMaterial(g)
    mergeByMaterial(this.jaw)
    made[0].frustumCulled = false
    made[0].onBeforeRender = () => this.tick(performance.now() / 1000)
    g.name = 'nutcracker'
    this.walnuts = new Walnuts(tone(0.5, 0.5), tone(0.75, 0.3), tone(0.85, 0.7))
    g.add(this.walnuts.group)
    this.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicNodeMaterial({ visible: false }))
    this.mouth.position.set(0, 0.61, 0.08)
    g.add(this.mouth)
    // the dark inside of the mouth, seen when the jaw drops
    const inside = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.004), black)
    inside.position.set(0, 0.61, 0.0765) // (on the face: the slot the chin slides in, the walnut sits in)
    g.add(inside)
  }

  /** placed beside where the globe stood when the scene came (it does not follow the globe when dragged); the jaw snaps now and then */
  /** the pointer on its mouth? */
  overMouth(x: number, y: number, camera: THREE.Camera) {
    if (!this.group.visible) return false
    this.ray.setFromCamera(this.ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    return this.ray.intersectObject(this.mouth, false).length > 0
  }
  /** clicked on the mouth: the jaw comes down hard on the walnut */
  bite() {
    if (!this.walnuts.ready || this.crackAt >= 0) return
    this.crackAt = performance.now() / 1000
  }
  tick(t: number) {
    const C = NUTCRACKER
    if (t - this.last > 1) { this.anchor.copy(this.globe); this.nextSnap = t + 2 + Math.random() * 2; this.walnuts.reset(); this.crackAt = -1 } // (come back to: a fresh walnut)
    const dt = this.tickAt < 0 ? 0 : Math.min(0.05, t - this.tickAt)
    this.tickAt = t
    this.last = t
    this.group.position.set(this.anchor.x + C.x, FLOOR, this.anchor.z + C.z)
    this.group.rotation.y = (C.turn * Math.PI) / 180
    this.group.scale.setScalar(C.size)
    this.bright.value = C.bright
    if (C.snaps > 0 && t > this.nextSnap) { this.snapAt = t; this.nextSnap = t + (60 / C.snaps) * (0.6 + 0.8 * Math.random()) }
    // holding a walnut, the jaw rests a little open round it; now and then it works it (opens a touch more)
    const hold = 0.03, wide = 0.036 // (how far the chin is down: holding the walnut, and drawn right down to bite)
    const k = this.snapAt < 0 ? 1 : (t - this.snapAt) / 0.45
    let jaw = hold + (k < 1 ? 0.006 * Math.sin(Math.PI * k) : 0)
    // the crack: open wide, then slammed shut on it — the shell bursts — and back open for the next
    if (this.crackAt >= 0) {
      const c = t - this.crackAt
      if (c < 0.12) jaw = hold + (wide - hold) * (c / 0.12)
      else if (c < 0.17) { jaw = wide * (1 - (c - 0.12) / 0.05); if (this.walnuts.ready && jaw < hold - 0.002) this.walnuts.crack() } // (cracked as the chin meets it)
      else if (c < 0.6) { const e = (c - 0.17) / 0.43; jaw = hold * e * e * (3 - 2 * e) }
      else this.crackAt = -1
    }
    this.jaw.position.y = JAW_TOP - jaw
    this.walnuts.update(dt, C.size)
  }
}
