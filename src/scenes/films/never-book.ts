/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { cross, dFdx, dFdy, fwidth, positionLocal, positionView, sin, smoothstep, uniform, vec3 } from 'three/tsl'
import { noiseAny } from '../../render/noise'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { groundHeight } from '../../core/dims'
import { Ouroboros, OUROBOROS } from './ouroboros'
import { mergeByMaterial } from '../../render/merge-by-material'
import { EmbossedTitle, BOOK_TITLE } from './embossed-title'

/** the old book floating in the globe: size, height above the snow, turn and lean back (degrees), bob (height) and sway (degrees) */
export const NEVER_BOOK = { size: 1.3, lift: 0.5, turn: -18, lean: 12, bob: 0.03, sway: 8 }

/**
 * An old leather-bound book floating closed in the middle of the globe, slowly bobbing and swaying, built like a real hardcover: one cover shell (two boards
 * and a rounded spine, with the hinge grooves pressed in by the binder), boards a little larger than the pages
 * ("squares"), a page block whose spine is rounded and whose fore-edge is hollowed to match, raised bands across
 * the spine, a tooled frame, metal corners and an ouroboros and a pressed-in title on the front board, and a ribbon marker trailing
 * onto the snow. Built at unit size; NEVER_BOOK places and scales it (live, from the debug panel).
 */
export class NeverBook {
  static all = new Set<THREE.Group>()
  /** (a shared brightness of 1, for looks that are not dimmed) */
  static one = uniform(1)

  // unit book: width, height, thickness, board, squares, hinge groove, spine bulge, fore-edge hollow
  static W = 0.42; static H = 0.58; static T = 0.11; static BT = 0.012; static SQ = 0.01; static HG = 0.03
  static RX = 0.03; static CAVE = 0.008

  static build() {
    const g = new THREE.Group()
    g.name = 'never-book'
    const leather = NeverBook.look(0.2, 0.12, 0.03)
    const metal = NeverBook.look(0.6, 0.25, 0, 0.12)
    const paper = NeverBook.look(0.35, 0.05, 0)
    // the page edges: fine lines of the leaves, as many as reads at this size
    const lines = smoothstep(0.75, 1, sin(positionLocal.y.mul((2 * Math.PI * 34) / NeverBook.T)).abs()).mul(0.07)
    paper.colorNode = (paper.colorNode as any).add(0.5).sub(lines)
    const ribbonMat = NeverBook.look(0.3, 0.1, 0.02)
    ribbonMat.side = THREE.DoubleSide

    // stood up facing us (front board towards the camera), pivoting about its middle
    const stand = new THREE.Group(), body = new THREE.Group()
    stand.rotation.x = Math.PI / 2
    body.position.y = -NeverBook.T / 2
    stand.add(body)
    g.add(stand)
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat)
      m.castShadow = true
      m.receiveShadow = true
      body.add(m)
      return m
    }
    // (the cover moves the whole book each frame: a slow bob and sway)
    add(NeverBook.cover(), leather)
    add(NeverBook.pages(), paper)
    add(NeverBook.bands(), leather)
    add(NeverBook.frame(), leather)
    add(NeverBook.corners(), metal)
    // the ouroboros in the middle of the front board
    const sign = Ouroboros.mesh(metal)
    sign.position.set(NeverBook.HG / 2, NeverBook.T + 0.003, -OUROBOROS.up) // (up the board: -z is the head of the book)
    body.add(sign)
    // the title pressed into the lower half of the board
    const title = new EmbossedTitle()
    title.mesh.position.set(NeverBook.HG / 2, NeverBook.T + 0.0035, BOOK_TITLE.down) // (above the cover's bevel, which stands 0.0025 proud)
    body.add(title.mesh)
    add(NeverBook.ribbon(), ribbonMat)
    // (its static parts, one mesh a material: fewer draw calls; the ouroboros and the title are rebuilt from the panel, so stay apart)
    const made = mergeByMaterial(body, new Set([sign, title.mesh]))
    for (const m of made) m.receiveShadow = true
    // (one of them moves the whole book each frame: a slow bob and sway)
    made[0].onBeforeRender = () => NeverBook.place(g, performance.now() / 1000)
    // (and when the scene is thrown away, it is let go of here too)
    g.userData.dispose = () => { NeverBook.all.delete(g); Ouroboros.all.delete(sign); EmbossedTitle.all.delete(title); title.tex.dispose() }
    NeverBook.all.add(g)
    NeverBook.place(g)
    return g
  }

  /**
   * The book's own drawn look: like the baubles' finish, each flat face a step lighter the more it turns aside or
   * up, a pale line where faces meet — but without the baubles' round reflection, which (made for a ball, read from
   * the direction to the middle) fanned into streaks over the flat boards. Plus a faint grain for the leather.
   */
  static look(facet: number, edge: number, grain: number, lift = 0, bright: any = NeverBook.one) {
    // (every number a uniform, not a constant: all of these materials, whatever their tones, share one shader —
    // compiled once — rather than each building its own)
    const mat = new THREE.MeshBasicNodeMaterial()
    const fU = uniform(facet), eU = uniform(edge), gU = uniform(grain), tU = uniform(lift)
    const raw = cross(dFdx(positionView), dFdy(positionView)).normalize()
    const flat = raw.mul(raw.z.sign())
    const tone = flat.x.abs().pow(1.3).add(flat.x.mul(0.5).add(0.5).mul(flat.x.abs()).mul(0.5)).add(flat.y.max(0).mul(0.55)).mul(fU)
    const seam = smoothstep(0.04, 0.3, fwidth(flat).length()).mul(eU)
    const grit = noiseAny(positionLocal.mul(420)).mul(gU)
    mat.colorNode = vec3(tone.add(seam).add(grit).add(0.03).add(tU).mul(bright))
    mat.fog = false
    mat.userData.lift = tU
    return mat
  }

  static place(g: THREE.Group, t = 0) {
    const C = NEVER_BOOK, d = Math.PI / 180
    g.scale.setScalar(C.size)
    g.position.set(0, groundHeight(0, 0) + C.lift + C.bob * Math.sin(t * 1.1), 0)
    g.rotation.set(-C.lean * d + 0.3 * C.sway * d * Math.sin(t * 0.8 + 1), (C.turn + C.sway * Math.sin(t * 0.45)) * d, 0.4 * C.sway * d * Math.sin(t * 0.6))
  }

  static placeAll() {
    for (const g of NeverBook.all) NeverBook.place(g)
  }

  /** the case: back board, rounded spine, front board, one closed profile run along the book's height */
  static cover() {
    const { W, H, T, BT, HG, RX } = NeverBook
    const hw = W / 2, cy = T / 2, ry = T / 2, N = 14
    const p: THREE.Vector2[] = []
    const v = (x: number, y: number) => p.push(new THREE.Vector2(x, y))
    v(hw, T); v(-hw + HG, T); v(-hw + 0.6 * HG, T - 0.5 * BT); v(-hw + 0.2 * HG, T)
    for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI; v(-hw - RX * Math.sin(a), cy + ry * Math.cos(a)) }
    v(-hw + 0.2 * HG, 0); v(-hw + 0.6 * HG, 0.5 * BT); v(-hw + HG, 0); v(hw, 0); v(hw, BT)
    for (let k = N; k >= 0; k--) { const a = (k / N) * Math.PI; v(-hw - (RX - BT) * Math.sin(a), cy + (ry - BT) * Math.cos(a)) }
    v(hw, T - BT)
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(p), {
      depth: H, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 2, steps: 1,
    })
    geo.translate(0, 0, -H / 2)
    return geo
  }

  /** the text block: rounded at the spine, hollowed at the fore-edge, inside the squares */
  static pages() {
    const { W, H, T, BT, SQ, RX, CAVE } = NeverBook
    const hw = W / 2, cy = T / 2, r = T / 2 - BT - 0.001, N = 12
    const p: THREE.Vector2[] = []
    for (let k = 0; k <= N; k++) { const s = -1 + (2 * k) / N; p.push(new THREE.Vector2(hw - SQ - CAVE * (1 - s * s), cy + r * s)) }
    for (let k = N; k >= 0; k--) { const s = -1 + (2 * k) / N; p.push(new THREE.Vector2(-hw - 0.9 * (RX - BT) * Math.sqrt(1 - s * s), cy + r * s)) }
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(p), { depth: H - 2 * SQ, bevelEnabled: false, steps: 1 })
    geo.translate(0, 0, -(H - 2 * SQ) / 2)
    return geo
  }

  /** four raised bands over the spine (the cords the leaves are sewn on, under the leather) */
  static bands() {
    const { W, H, T, RX } = NeverBook
    const hw = W / 2, cy = T / 2, out: THREE.BufferGeometry[] = []
    for (let k = 1; k <= 4; k++) {
      const z = -H / 2 + (H * k) / 5, pts: THREE.Vector3[] = []
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI
        pts.push(new THREE.Vector3(-hw - (RX + 0.001) * Math.sin(a), cy + (T / 2 + 0.001) * Math.cos(a), z))
      }
      out.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.006, 6, false))
    }
    return mergeGeometries(out)!
  }

  /** a blind-tooled frame pressed round the front board */
  static frame() {
    const { W, H, T, HG } = NeverBook
    const x0 = -W / 2 + HG + 0.03, x1 = W / 2 - 0.035, z0 = -H / 2 + 0.035, z1 = H / 2 - 0.035, d = 0.004, y = T + 0.0035
    const bar = (cx: number, cz: number, sx: number, sz: number) => new THREE.BoxGeometry(sx, 0.002, sz).translate(cx, y, cz)
    return mergeGeometries([
      bar((x0 + x1) / 2, z0, x1 - x0 + d, d), bar((x0 + x1) / 2, z1, x1 - x0 + d, d),
      bar(x0, (z0 + z1) / 2, d, z1 - z0), bar(x1, (z0 + z1) / 2, d, z1 - z0),
    ])!
  }

  /** metal corners: a fan with a hollowed edge, one at each corner of the front board */
  static corners() {
    const { W, H, T, HG } = NeverBook
    const L = 0.075, s = new THREE.Shape()
    s.moveTo(0, 0); s.lineTo(L, 0); s.quadraticCurveTo(L * 0.3, L * 0.3, 0, L); s.lineTo(0, 0)
    const out: THREE.BufferGeometry[] = []
    // the turn that points the fan's two legs back along the board from each corner
    const at: [number, number, number][] = [
      [W / 2, H / 2, Math.PI / 2], [W / 2, -H / 2, Math.PI], [-W / 2 + HG, -H / 2, -Math.PI / 2], [-W / 2 + HG, H / 2, 0],
    ]
    for (const [x, z, th] of at) {
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 8 })
      geo.rotateX(-Math.PI / 2).rotateY(th).translate(x, T + 0.0025, z)
      out.push(geo)
    }
    return mergeGeometries(out)!
  }

  /** a ribbon marker from between the leaves at the foot of the book, hanging straight down */
  static ribbon() {
    const { W, H, T, SQ } = NeverBook
    const x0 = -W / 2 + 0.07
    // (the book stands up: the ribbon hangs straight down from between the leaves at its foot)
    const curve = new THREE.LineCurve3(new THREE.Vector3(x0, T * 0.5, H / 2 - SQ - 0.01), new THREE.Vector3(x0, T * 0.5, H / 2 + 0.075))
    const N = 24, hw = 0.009, pos: number[] = [], idx: number[] = []
    for (let i = 0; i <= N; i++) {
      const c = curve.getPointAt(i / N)
      pos.push(c.x - hw, c.y, c.z, c.x + hw, c.y, c.z)
      if (i < N) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }
}
