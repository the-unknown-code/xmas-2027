import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { NeverBook } from './never-book'

/** the paper cloud hanging inside the globe from its top (units: the globe's radius = 1): its size (a unit of it is
 *  about its width), where the threads are tied under the glass (height), how far across and in front, how long the
 *  threads are, and how much it sways and turns */
export const PAPER_CLOUD = { on: true, size: 0.5, top: 0.9, across: -0.18, front: 0.05, thread: 0.3, sway: 1, turn: 1 }

/**
 * A cloud cut from paper, in three layers a hair apart, each a little smaller and paler than the one behind, so as it turns
 * on its threads the layers slide over each other (the cut-paper depth of a pop-up book). It hangs from two threads that
 * go up out of the picture, over the top of the globe, with three little paper drops hanging under it on threads of
 * their own, each swaying in its own time.
 */
export class PaperCloud {
  readonly group = new THREE.Group()
  private swing = new THREE.Group() // (hung from far above: it swings about this)
  private cloud = new THREE.Group() // (the cloud and its drops: turns about its own threads)
  private drops: THREE.Group[] = []
  private threads: THREE.Mesh[] = []
  private t = Math.random() * 10

  constructor() {
    const disc = (x: number, y: number, r: number) => new THREE.CircleGeometry(r, 32).translate(x, y, 0)
    // one cloud: round bumps along the top, a flat belly, scalloped along the bottom
    const bumps: [number, number, number][] = [[-0.5, 0, 0.2], [-0.25, 0.04, 0.24], [0, 0.0, 0.2], [0.26, 0.04, 0.24], [0.5, 0, 0.2], [-0.32, 0.2, 0.26], [0.02, 0.3, 0.34], [0.38, 0.2, 0.26], [-0.08, 0.12, 0.3]]
    const body = () => {
      const parts: THREE.BufferGeometry[] = bumps.map(([x, y, r]) => disc(x, y, r).toNonIndexed())
      parts.push(new THREE.PlaneGeometry(1, 0.28).translate(0, -0.02, 0).toNonIndexed())
      const g = mergeGeometries(parts)!
      g.deleteAttribute('uv'); return g
    }
    const layers: [number, number, number, number, number][] = [[1, 0, 0, 0, 0.08], [0.86, 0.03, 0.03, 0.03, 0.32], [0.66, -0.04, 0.07, 0.06, 0.62]] // (scale, x, y, z, lift)
    for (const [s, x, y, z, lift] of layers) {
      const mat = NeverBook.look(0.3, 0.55, 0.02, lift); mat.side = THREE.DoubleSide
      const m = new THREE.Mesh(body(), mat); m.scale.setScalar(s); m.position.set(x, y, z); this.cloud.add(m)
    }
    // the drops: a circle with a point, hung on a thread each
    const dropGeo = () => {
      const sh = new THREE.Shape(); sh.moveTo(0, 0.1); sh.bezierCurveTo(0.07, 0.01, 0.075, -0.07, 0, -0.07); sh.bezierCurveTo(-0.075, -0.07, -0.07, 0.01, 0, 0.1)
      const g = new THREE.ShapeGeometry(sh, 12); g.deleteAttribute('uv'); return g
    }
    const thin = new THREE.MeshBasicNodeMaterial({ color: '#d4d4d4' }); (thin as any).fog = false
    for (const [x, len, scale] of [[-0.3, 0.55, 1], [0.05, 0.85, 0.8], [0.36, 0.45, 0.9]] as const) {
      const d = new THREE.Group(); d.position.set(x, -0.1, 0.02)
      const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, len, 4).translate(0, -len / 2, 0), thin)
      const mat = NeverBook.look(0.3, 0.55, 0.02, 0.5); mat.side = THREE.DoubleSide
      const drop = new THREE.Mesh(dropGeo(), mat); drop.position.y = -len - 0.06; drop.scale.setScalar(scale)
      d.add(thread, drop); this.cloud.add(d); this.drops.push(d)
    }
    // its two threads, tied under the glass: each runs from the cloud's top straight up to the knot
    const rope = new THREE.MeshBasicNodeMaterial({ color: '#d4d4d4' }); (rope as any).fog = false
    for (const x of [-0.32, 0.3]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4).translate(0, 0.5, 0), rope)
      m.position.set(x, 0.18, 0.04); this.cloud.add(m); this.threads.push(m)
    }
    this.group.add(this.swing); this.swing.add(this.cloud)
    this.group.name = 'paper-cloud'
    this.group.visible = true
  }

  /** where it hangs: tied under the glass at the top, the cloud a thread's length below (cheap: every frame) */
  private apply() {
    const C = PAPER_CLOUD, s = C.size, L = C.thread / s
    this.swing.scale.setScalar(s)
    this.swing.position.set(C.across, C.top, C.front)
    this.cloud.position.y = -L
    for (const t of this.threads) t.scale.y = L
  }

  update(dt: number) {
    const C = PAPER_CLOUD
    this.group.visible = C.on
    if (!C.on) return
    this.apply()
    this.t += dt
    const t = this.t
    this.swing.rotation.z = (Math.sin(t * 0.55) * 0.035 + Math.sin(t * 1.3 + 1) * 0.008) * C.sway
    this.cloud.rotation.y = Math.sin(t * 0.42) * 0.38 * C.turn
    this.cloud.rotation.z = Math.sin(t * 0.55 - 0.4) * 0.02 * C.sway
    this.drops.forEach((d, i) => { d.rotation.z = Math.sin(t * (1.1 + i * 0.35) + i * 2) * 0.12 * C.sway; d.rotation.y = Math.sin(t * (0.8 + i * 0.2)) * 0.6 })
  }
}
