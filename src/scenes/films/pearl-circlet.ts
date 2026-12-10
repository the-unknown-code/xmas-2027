import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { NeverBook } from './never-book'

/** the globe's pearl circlet: pearl size, how high on the globe the band sits (degrees down from the top), how far
 *  it tips down at the front (degrees), how wide apart the two strands over the top end at the back (degrees),
 *  and the drop pearl's length */
export const CIRCLET = { pearl: 0.011, band: 52, tip: 18, strands: 125, drop: 0.07 }

/**
 * A circlet of pearls the globe wears in the NeverEnding scene, like a headdress: a band of pearls round the
 * upper glass, tipped down at the front like a band across a forehead; from a small gold rosette at the front two
 * strands go up and over the top of the glass to the back of the band; under the rosette hangs a pearl drop.
 * Pearls are one instanced mesh. Lives on the globe (moves and shakes with it).
 */
export class PearlCirclet {
  group = new THREE.Group()
  private body = new THREE.Group()
  private pearls: THREE.InstancedMesh
  private gold: THREE.Mesh
  private drop: THREE.Mesh
  static R = 1.0 // (the globe's outer radius)

  constructor() {
    const pearlMat = NeverBook.look(0.45, 0.08, 0, 0.55)
    const goldMat = NeverBook.look(0.6, 0.25, 0, 0.12)
    this.pearls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), pearlMat, 600)
    this.pearls.frustumCulled = false
    this.gold = new THREE.Mesh(PearlCirclet.rosette(), goldMat)
    this.drop = new THREE.Mesh(PearlCirclet.dropGeo(), pearlMat)
    this.body.add(this.pearls, this.gold, this.drop)
    this.group.add(this.body)
    this.group.name = 'pearl-circlet'
    this.rebuild()
  }

  /** a small gold rosette of its own: six petal loops round a centre boss, a ring behind */
  static rosette() {
    const parts: THREE.BufferGeometry[] = []
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      parts.push(new THREE.TorusGeometry(0.011, 0.0028, 4, 10).scale(1, 0.6, 1).translate(0.014, 0, 0).rotateZ(a).toNonIndexed())
    }
    parts.push(new THREE.TorusGeometry(0.029, 0.0025, 4, 24).toNonIndexed())
    parts.push(new THREE.CylinderGeometry(0.008, 0.009, 0.006, 10).rotateX(Math.PI / 2).toNonIndexed())
    return mergeGeometries(parts)!
  }

  /** the drop: a teardrop pearl (round below, drawn to a point above), hung from a little cap */
  static dropGeo() {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, a = u * Math.PI
      const r = Math.sin(a) * (0.55 + 0.45 * Math.sin(a * 0.5 + Math.PI / 2 - 0.2))
      pts.push(new THREE.Vector2(Math.max(0.001, r) * 0.5, -u * 1.4))
    }
    return new THREE.LatheGeometry(pts, 10)
  }

  /** lay the pearls and place the rosette and drop, from CIRCLET */
  rebuild() {
    const C = CIRCLET, d = Math.PI / 180, R = PearlCirclet.R + C.pearl * 0.7
    // the band: a circle round the sphere at C.band from the top, its plane tipped forward by C.tip
    const tipQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), C.tip * d)
    const bandAt = (az: number) => new THREE.Vector3(Math.sin(C.band * d) * Math.sin(az), Math.cos(C.band * d), Math.sin(C.band * d) * Math.cos(az)).applyQuaternion(tipQ).multiplyScalar(R)
    const pts: THREE.Vector3[] = []
    const lay = (f: (u: number) => THREE.Vector3, len: number, skipEnds = false) => {
      const step = C.pearl * 2.15, n = Math.max(2, Math.round(len / step))
      for (let i = skipEnds ? 1 : 0; i < (skipEnds ? n : n); i++) pts.push(f(i / n))
    }
    const bandLen = 2 * Math.PI * R * Math.sin(C.band * d)
    lay((u) => bandAt(u * Math.PI * 2), bandLen)
    // the two strands, from the front up over the top to the back of the band (arcs over the sphere)
    const front = bandAt(0).normalize()
    for (const s of [-1, 1]) {
      const back = bandAt(s * C.strands * d).normalize()
      const ang = front.angleTo(back)
      // over the top: bend the arc up through a point above the middle
      const mid = front.clone().add(back).normalize().lerp(new THREE.Vector3(0, 1, 0), 0.55).normalize()
      const curve = new THREE.CatmullRomCurve3([front, front.clone().lerp(mid, 0.5).normalize(), mid, mid.clone().lerp(back, 0.5).normalize(), back])
      lay((u) => curve.getPointAt(u).normalize().multiplyScalar(R), ang * R * 1.15, true)
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3().setScalar(C.pearl)
    const n = Math.min(pts.length, this.pearls.count)
    for (let i = 0; i < n; i++) this.pearls.setMatrixAt(i, m.compose(pts[i], q, sc))
    this.pearls.count = n
    this.pearls.instanceMatrix.needsUpdate = true
    // the rosette at the front, facing out from the glass
    const fr = bandAt(0)
    this.gold.position.copy(fr.clone().normalize().multiplyScalar(PearlCirclet.R + C.pearl * 1.6))
    this.gold.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fr.clone().normalize())
    // the drop hangs from it, down the glass (and a little off it)
    const out = fr.clone().normalize()
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(out, out.y).normalize() // (down along the sphere)
    this.drop.position.copy(this.gold.position).addScaledVector(down, 0.03).addScaledVector(out, 0.012)
    this.drop.scale.setScalar(C.drop / 1.4)
  }
}
