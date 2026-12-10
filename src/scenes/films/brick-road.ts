import * as THREE from 'three/webgpu'
import { cross, dFdx, dFdy, float, hash, instanceIndex, mix, positionView, positionWorld, screenCoordinate, smoothstep, uniform, vec2, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { LIGHT } from '../../render/materials'

/** the brick road paving the floor in the Tin Man (Oz) scene: a brick's length (across), depth (along) and height, the
 *  gap of mortar between them, how unevenly they are laid (up and down, tipped), how far round the globe's base is left
 *  clear, how warm (yellow) they are (0 grey … 1), how much each brick's tone varies, and how bright they are */
export const BRICKS = { long: 0.34, deep: 0.16, height: 0.06, gap: 0.014, uneven: 0.012, tip: 0.04, clear: 0.98, warm: 0.65, vary: 0.35, bright: 2.6 }

/**
 * The floor of the Tin Man's scene paved edge to edge with real bricks: each a little rounded box with its own height,
 * laid in rows across the floor, every row a half brick on from the last, a gap of mortar (the dark floor) between
 * them, each a hair high or low and tipped, so the light catches their edges unevenly. One instanced mesh: one draw.
 * Lit as the floor is (light from behind: dark toward us), fading away into the distance and at the sides as it does.
 * Left clear round the globe's base. Laid out again when their size changes (rebuild).
 *
 * Kept light: each brick is 10 triangles (its top a little smaller than its foot, so the edges read as bevelled; no
 * bottom, never seen); none is laid where the floor has already faded out; and it is drawn solid — the fade into the
 * distance is a fine dither of whole pixels kept or dropped, not blending — so it is an ordinary opaque draw.
 */
export class BrickRoad {
  readonly mesh: THREE.InstancedMesh
  static MAX = 6000
  private u = { warm: uniform(BRICKS.warm), vary: uniform(BRICKS.vary), bright: uniform(BRICKS.bright) }

  constructor() {
    const U = this.u
    const mat = new THREE.MeshBasicNodeMaterial()
    mat.fog = false
    // each face its own tone by which way it turns (the tops lit, the sides darker), as the rest of the drawn look
    const raw = cross(dFdx(positionView), dFdy(positionView)).normalize()
    const flat = raw.mul(raw.z.sign())
    const face = flat.y.max(0).mul(0.85).add(flat.x.abs().mul(0.2)).add(0.12) // (tops lit, sides falling dark: the edges read)
    // the floor's light: dark round the base and toward us, fading at the sides
    const x = positionWorld.x, z = positionWorld.z
    const clear = smoothstep(0.75, 1.9, vec2(x.mul(0.8), z.sub(0.25)).length())
    const behind = smoothstep(3.2, -0.6, z)
    const sides = smoothstep(9.0, 2.5, x.abs())
    const lit = clear.mul(behind).mul(sides).mul(0.7).add(0.35)
    const tone = hash(float(instanceIndex).mul(1.37)).sub(0.5).mul(U.vary).add(1)
    const yellow = mix(vec3(1), vec3(1.0, 0.82, 0.38), U.warm)
    mat.colorNode = vec3(LIGHT.flake as any).mul(yellow).mul(face.mul(tone).mul(lit).mul(U.bright).mul(0.55))
    // fading out where the floor does: each pixel kept or dropped against a fine dither (solid, no blending)
    mat.opacityNode = smoothstep(-6.0, -3.2, z).mul(smoothstep(13.0, 8.0, x.abs()))
    mat.alphaTestNode = hash(screenCoordinate.x.add(screenCoordinate.y.mul(1931.7))).mul(0.98).add(0.01)
    this.mesh = new THREE.InstancedMesh(BrickRoad.geometry(), mat, BrickRoad.MAX)
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.renderOrder = -2
    this.mesh.name = 'brick-road'
    this.mesh.onBeforeRender = () => { U.warm.value = BRICKS.warm; U.vary.value = BRICKS.vary; U.bright.value = BRICKS.bright }
    this.rebuild()
  }

  /** a brick, unit size: a foot of 1 × 1, a top inset by `b` all round (the bevel), 1 high; top and four sides, 10 triangles */
  static geometry(b = 0.1) {
    const f = 0.5, t = 0.5 - b
    const P = [[-f, -f, -f], [f, -f, -f], [f, -f, f], [-f, -f, f], [-t, f, -t], [t, f, -t], [t, f, t], [-t, f, t]] // (foot 0-3, top 4-7)
    const quads = [[7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]] // (top, front, back, right, left: facing out)
    const pos: number[] = []
    for (const [a, b2, c, d] of quads) for (const i of [a, b2, c, a, c, d]) pos.push(...P[i])
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    return g
  }

  /** lay them: rows across the whole floor, staggered, each a little uneven; none under the globe's base */
  rebuild(center = new THREE.Vector3()) {
    const C = BRICKS, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3()
    const r = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) } // (the same layout every time)
    s.set(C.long - C.gap, C.height, C.deep - C.gap)
    let n = 0
    for (let row = 0, zz = -5.8; zz < 4.5 && n < BrickRoad.MAX; row++, zz += C.deep) { // (from where the floor is still there)
      const off = (row % 2) * C.long * 0.5
      for (let xx = -12.6 - off; xx < 12.6 && n < BrickRoad.MAX; xx += C.long) {
        const cx = xx + C.long / 2, cz = zz + C.deep / 2
        if (Math.hypot(cx - center.x, cz - center.z) < C.clear) continue
        const k = row * 1000 + Math.round(xx * 10)
        p.set(cx, FLOOR + C.height / 2 - C.height * 0.35 + (r(k, 1) - 0.5) * C.uneven, cz)
        e.set((r(k, 2) - 0.5) * C.tip, (r(k, 3) - 0.5) * C.tip * 0.5, (r(k, 4) - 0.5) * C.tip)
        this.mesh.setMatrixAt(n++, m.compose(p, q.setFromEuler(e), s))
      }
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
