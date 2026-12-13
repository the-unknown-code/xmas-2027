import * as THREE from 'three/webgpu'
import { texture, uniform, uv, vec3 } from 'three/tsl'
import { SkyRider } from './sky-rider'

/** the paper dragon in the NeverEnding Story's globe: its size (height, in the globe), seconds for a lap round the book,
 *  how wide and how deep its circle is, how high it flies above the pages and how much it rises and dips, how far it
 *  banks into the turn (degrees), its paper's brightness, and how long it takes to rise out of the open book (s) */
export const PAPER_DRAGON = { size: 0.22, lap: 14, wide: 0.62, deep: 0.42, high: 0.6, swell: 0.06, bank: 18, tone: uniform(0.5), rise: 3 }

/**
 * The rider on the long sky dragon, cut from white card like the rest of the book's world: once the book lies open it
 * rises out of the pages, spiralling up and out, and then flies round and round the book inside the globe — a flat
 * paper cut-out held by nothing, its long body along the way it flies, so it is seen side on as it crosses in front
 * and behind and turns edge-on, a thin line of paper, at the ends of its circle; rising and dipping, banking into
 * the turns. (Its outline is the backdrop rider's picture, cut out sharp.)
 */
export class PaperDragon {
  readonly group = new THREE.Group()
  private card: THREE.Mesh
  private t = 0
  private up = 0 // (0 still in the book … 1 out and flying its circle)

  constructor() {
    const tex = SkyRider.texture()
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
    const a = texture(tex, uv()).a
    m.colorNode = vec3(PAPER_DRAGON.tone)
    m.opacityNode = a
    m.alphaTest = 0.5 // (cut sharp, as card is cut: no soft edge)
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(SkyRider.ASPECT, 1), m)
    this.card.castShadow = true
    this.group.add(this.card)
    this.group.name = 'paper-dragon'
  }

  /** each frame: `open` is how open the book is (0 … 1); `at` the middle of the book's spread (in the globe) */
  update(dt: number, open: number, at: THREE.Vector3) {
    const C = PAPER_DRAGON
    this.up = open >= 0.999 ? Math.min(1, this.up + dt / Math.max(0.1, C.rise)) : Math.max(0, this.up - dt * 1.5)
    this.group.visible = this.up > 0.001
    if (!this.group.visible) { this.t = 0; return }
    this.t += dt
    const k = this.up * this.up * (3 - 2 * this.up) // (eased: it lifts out slowly, then sweeps away)
    const s = (this.t / C.lap) * Math.PI * 2
    const rx = C.wide * k, rz = C.deep * k
    const p = new THREE.Vector3(at.x + Math.sin(s) * rx, at.y + C.high * k + Math.sin(s * 2 + 0.6) * C.swell * k, at.z + Math.cos(s) * rz)
    // along its way: the tangent of the circle (the picture's head faces −x, so its x runs back along the way)
    const tx = Math.cos(s) * rx, tz = -Math.sin(s) * rz, ty = Math.cos(s * 2 + 0.6) * 2 * C.swell * k
    const fwd = new THREE.Vector3(tx, ty, tz).normalize()
    const side = new THREE.Vector3(0, 1, 0).cross(fwd).normalize()
    const upv = new THREE.Vector3().crossVectors(fwd, side)
    const basis = new THREE.Matrix4().makeBasis(fwd.clone().negate(), upv, side)
    this.group.position.copy(p)
    this.group.quaternion.setFromRotationMatrix(basis)
    this.card.rotation.x = ((C.bank * Math.PI) / 180) * (0.8 + 0.2 * Math.sin(s * 2)) // (banked into the turn: rolled about its own length, toward the middle)
    this.card.scale.setScalar(C.size * (0.25 + 0.75 * k))
  }
}
