import * as THREE from 'three/webgpu'
import { normalView, uv, smoothstep, time, uniform, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the NeverEnding rock spires either side of the globe and the shaft of light falling on it from above: how far out
 *  to each side, forward/back, the spires' height and width, how far they lean in (degrees), the stone's tone; the
 *  light's strength, its width, how high it starts and how far above the globe's middle it fades out */
export const SPIRES = { stones: false, side: 1.8, z: -0.5, height: 3.2, width: 0.45, lean: 7, tone: 0.1, beam: 2.2, beamWidth: 0.5, beamTop: 7, beamFrom: 0.55 }

/**
 * Two jagged stone spires rising from the floor either side of the globe, leaning in as though holding it between
 * them, and a soft shaft of light falling from high above onto the globe. Each spire is a tall main crag, a lower one
 * behind it and a stub at its foot, on a rough mound: one merged mesh. The light is one open cone, additive, brightest
 * along its middle and fading at both ends. Three draws. Placed by the globe where it stood when the scene came.
 */
export class StoneSpires {
  readonly group = new THREE.Group()
  readonly globe = new THREE.Vector3()
  private anchor = new THREE.Vector3()
  private last = -1e9
  private spires: THREE.Group[] = []
  private beam: THREE.Mesh
  private lift: { value: number }
  private strength = uniform(SPIRES.beam)

  constructor() {
    const stone = NeverBook.look(0.42, 0.14, 0.05, SPIRES.tone)
    this.lift = stone.userData.lift
    for (const s of [-1, 1]) {
      const sp = StoneSpires.spire(stone, s)
      sp.userData.side = s
      this.spires.push(sp)
      this.group.add(sp)
    }
    // the light: an open cone, wider below, seen as a soft shaft (bright along its middle, its edges and ends fading)
    const geo = new THREE.CylinderGeometry(0.4, 1, 1, 24, 1, true)
    geo.translate(0, 0.5, 0)
    const mat = new THREE.MeshBasicNodeMaterial()
    const y = uv().y
    const core = normalView.z.abs().pow(2.5)
    const ends = smoothstep(0, 0.3, y).mul(smoothstep(1, 0.7, y))
    const shimmer = time.mul(1.7).add(y.mul(9)).sin().mul(0.12).add(0.88)
    mat.colorNode = vec3(1, 1, 1)
    mat.opacityNode = core.mul(ends).mul(shimmer).mul(this.strength)
    mat.transparent = true
    mat.depthWrite = false
    mat.blending = THREE.AdditiveBlending
    mat.fog = false
    this.beam = new THREE.Mesh(geo, mat)
    this.beam.frustumCulled = false
    this.beam.renderOrder = 5
    this.beam.onBeforeRender = () => this.tick(performance.now() / 1000)
    this.group.add(this.beam)
    this.group.name = 'stone-spires'
  }

  /** one spire group, unit size (a unit tall, base radius about one), its feet at the origin; side −1 left, +1 right */
  static spire(stone: THREE.Material, side: number) {
    const g = new THREE.Group()
    const seedOf = side > 0 ? 7.1 : 3.3
    const hash = (x: number, y: number, z: number, k: number) => {
      const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 11.13 + seedOf) * 43758.5453
      return v - Math.floor(v)
    }
    // a crag: a tapering many-sided column, every ring pushed in and out (the same at its seam), bent a little
    const crag = (h: number, w: number, k: number, x: number, z: number) => {
      const geo = new THREE.CylinderGeometry(w * 0.06, w, h, 7, 10, false)
      geo.translate(0, h / 2, 0)
      const p = geo.attributes.position
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i), py = p.getY(i), pz = p.getZ(i)
        const t = py / h
        const r = 1 + (hash(Math.round(px * 1e3), Math.round(py * 1e3), Math.round(pz * 1e3), k) - 0.5) * 0.45
        const bend = Math.sin(t * 2.4 + k) * 0.05 * t
        const dy = t > 0.02 && t < 0.98 ? (hash(py, k, 1, k) - 0.5) * 0.04 * h : 0
        p.setXYZ(i, px * r + bend + x, py + dy, pz * r + z)
      }
      geo.computeVertexNormals()
      const m = new THREE.Mesh(geo, stone)
      m.castShadow = true
      g.add(m)
    }
    crag(1, 0.32, 1, 0, 0) // the main crag
    crag(0.62, 0.26, 2, side * 0.2, -0.16) // a lower one behind and outside it
    crag(0.28, 0.24, 3, -side * 0.12, 0.16) // a stub at its foot, toward the globe
    // the rough mound they rise from
    const mound = new THREE.IcosahedronGeometry(1, 1)
    const p = mound.attributes.position
    for (let i = 0; i < p.count; i++) {
      const r = 1 + (hash(Math.round(p.getX(i) * 1e3), Math.round(p.getY(i) * 1e3), Math.round(p.getZ(i) * 1e3), 4) - 0.5) * 0.35
      p.setXYZ(i, p.getX(i) * r * 0.5, Math.max(p.getY(i), -0.2) * r * 0.12, p.getZ(i) * r * 0.42)
    }
    mound.computeVertexNormals()
    g.add(new THREE.Mesh(mound, stone))
    mergeByMaterial(g)
    const holder = new THREE.Group()
    holder.add(g)
    return holder
  }

  /** placed by the globe where it stood when the scene came; sizes, lean, tone and the light from SPIRES */
  tick(t: number) {
    if (t - this.last > 1) this.anchor.copy(this.globe)
    this.last = t
    const C = SPIRES
    for (const h of this.spires) {
      const s = h.userData.side as number
      h.position.set(this.anchor.x + s * C.side, FLOOR, this.anchor.z + C.z)
      h.scale.set(C.width / 0.32, C.height, C.width / 0.32)
      h.rotation.z = (s * C.lean * Math.PI) / 180 // (the tops lean in toward the globe)
      h.visible = C.stones // (the stones themselves are put away; the light stays)
    }
    // (the spires stay where they stood; the light follows the globe wherever it is moved)
    const from = this.globe.y + C.beamFrom
    this.beam.position.set(this.globe.x, from, this.globe.z)
    this.beam.scale.set(C.beamWidth, Math.max(0.1, C.beamTop - from), C.beamWidth)
    this.beam.visible = C.beam > 0
    this.strength.value = C.beam
    this.lift.value = C.tone
  }
}
