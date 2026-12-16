import * as THREE from 'three/webgpu'
import * as CANNON from 'cannon-es'
import { mix, abs, cameraPosition, cos, dFdx, dFdy, exp, float, floor, hash, instanceIndex, instancedBufferAttribute, max, normalWorld, positionWorld, reflectVector, refract, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { GiftDrop, type DropConfig, type Gift } from './gift-drop'
import { NeverBook } from './never-book'
import { LIGHT } from '../../render/materials'
import { texNoise } from '../../render/noise'

/** the emeralds that fall round the globe when the Tin Man (Oz) scene comes: how many (a random count from min to
 *  max), their size, brightness, how near and far from the globe they land, the wait before the first and between
 *  them (s), the height they fall from, gravity, bounce, grip on the floor, how much the pointer pushes them, and how
 *  heavy a Christmas ball is to them */
export const EMERALDS: DropConfig = { min: 30, max: 40, size: 1, bright: 0.9, near: 1.3, far: 3.0, delay: 0.8, gap: 0.05, height: 4, gravity: 9.8, bounce: 0.35, grip: 0.45, nudge: 1, ballMass: 0.6 }

/** the emeralds coloured by hand (once the Méliès print has been, E35: the moon's cord pulled in Oz): washed green in watercolour, as the
 *  old prints were — how much colour, how long it takes to come (s), how big the blots of green are (more = smaller),
 *  how dark their wet edges dry. `k` is how far in it is now (0 … 1) */
export const GEM_GREEN = { strength: 0.9, fadeIn: 1.5, blots: 3, edge: 0.6, k: uniform(0), blotsU: uniform(3), edgeU: uniform(0.6) }

/** the stones' fire: rainbow light split by the facets (how much), and the star flares when a facet turns the light
 *  straight at us (how bright, how big × the stone, how sharply a facet has to face us for one) */
export const GEM_FIRE = { fire: uniform(1), flare: uniform(0.55), size: 3.5, sharp: 16, inner: uniform(0.7), edges: uniform(0.6), darkShare: uniform(0.4), dark: uniform(0.15) }
/** (inner: the faces seen through a stone — light bounced inside it, a mosaic of facets behind facets; edges: its
 *  facet edges catching the light, fine bright lines; darkShare: how many of the stones are a darker shade, dark: how
 *  much darker) */

type P = [number, number, number]
/** a ring of n points round the y axis, radius rx × rz, at height y, turned by `turn` of a step */
const ring = (n: number, rx: number, rz: number, y: number, turn = 0): P[] =>
  Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * Math.PI * 2; return [Math.cos(a) * rx, y, Math.sin(a) * rz] as P })
/** a ring with its corners cut: a rectangle w × d, corners c, at height y (an emerald cut's outline) */
const octagon = (w: number, d: number, c: number, y: number): P[] =>
  [[-w + c, y, -d], [w - c, y, -d], [w, y, -d + c], [w, y, d - c], [w - c, y, d], [-w + c, y, d], [-w, y, d - c], [-w, y, -d + c]]

/**
 * The cuts, each a set of points whose hull is the stone (so every one is closed, with all its facets facing out):
 * the emerald cut (stepped, corners cut, a keel below), a round brilliant, an oval, a princess (square, a pyramid
 * below), a baguette (long and stepped), and a rough crystal (a six-sided prism, pointed at both ends) — about a unit
 * across. How often each falls: `weight`.
 */
const CUTS: { name: string; weight: number; points: () => P[] }[] = [
  { name: 'emerald', weight: 3, points: () => [...octagon(0.5, 0.36, 0.12, 0), ...octagon(0.31, 0.2, 0.07, 0.2), ...octagon(0.4, 0.27, 0.09, -0.16), [-0.24, -0.3, 0], [0.24, -0.3, 0]] },
  { name: 'round', weight: 2, points: () => [...ring(16, 0.5, 0.5, 0), ...ring(8, 0.3, 0.3, 0.19, 0.5), ...ring(8, 0.42, 0.42, 0.1), ...ring(8, 0.3, 0.3, -0.22, 0.5), [0, -0.43, 0]] },
  { name: 'oval', weight: 2, points: () => [...ring(16, 0.62, 0.42, 0), ...ring(8, 0.38, 0.25, 0.18, 0.5), ...ring(8, 0.52, 0.35, 0.1), ...ring(8, 0.36, 0.24, -0.2, 0.5), [0, -0.38, 0]] },
  { name: 'princess', weight: 2, points: () => [...octagon(0.45, 0.45, 0.02, 0), ...octagon(0.29, 0.29, 0.01, 0.18), ...octagon(0.24, 0.24, 0.01, -0.24), [0, -0.46, 0]] },
  { name: 'baguette', weight: 1, points: () => [...octagon(0.55, 0.2, 0.01, 0), ...octagon(0.42, 0.11, 0.01, 0.15), ...octagon(0.45, 0.12, 0.01, -0.12), [-0.38, -0.22, 0], [0.38, -0.22, 0]] },
  { name: 'crystal', weight: 2, points: () => [...ring(6, 0.22, 0.22, 0.32), ...ring(6, 0.22, 0.22, -0.32), [0, 0.52, 0], [0, -0.5, 0]] },
]

/**
 * Emeralds of several cuts raining down round the globe when the Tin Man's scene comes, thirty or forty of them, each
 * its own size; they bounce and skitter and come to rest on whatever facet they land, and from then on they are things
 * on the floor like the gifts and the Christmas balls: they knock into each other, the gifts and the balls, the globe
 * shoves them when it is dragged, the pointer pushes them, they can be picked up and thrown, and the tornado sweeps
 * them up. Each catches the light as it turns. One instanced mesh for each cut; the physics the gifts' own, each stone
 * a box body (cheap to test against the others).
 */
/** facets each stone is tried on for a flare (in its own frame): its table, and two slanted crown facets */
const FACETS = [[0, 1, 0], [0.5, 0.75, 0.3], [-0.45, 0.7, -0.5], [0.6, 0.5, -0.6], [-0.6, 0.55, 0.55], [0, -1, 0], [0.8, -0.3, 0.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize())

export class EmeraldDrop extends GiftDrop {
  protected C = EMERALDS
  private cuts: { mesh: THREE.InstancedMesh; half: CANNON.Vec3; order: Gift[] }[] = []
  // the flares: one star per stone, where it catches the light (xyz: where; w: how bright)
  private flareAt = new THREE.InstancedBufferAttribute(new Float32Array(96 * 4), 4) // (EmeraldDrop.MAX stones)
  private flares!: THREE.Sprite
  private cam = new THREE.Vector3()
  static MAX = 96
  /** the stones that have been taken up so far (this time round), and whether the shower has come */
  private touched = new Set<Gift>()
  private rained = false
  /** the second fall: how many different stones taken up bring it, and how many more fall */
  static SHOWER = { after: 10, count: 50, gap: 0.05 }
  /** the shower has come (for Santa's line and a sound) */
  onShower?: () => void
  protected onReset() { this.touched.clear(); this.rained = false }
  /** (a click on the pile takes a stone not yet taken, if there is one under it: every click counts towards the ten) */
  protected prefer(live: Gift[]) { return this.rained ? [] : live.filter((g) => !this.touched.has(g)) }
  grab(clientX: number, clientY: number, camera: THREE.Camera) {
    const ok = super.grab(clientX, clientY, camera)
    const S = EmeraldDrop.SHOWER
    if (ok && this.held && !this.rained) {
      this.touched.add(this.held)
      if (this.touched.size >= S.after) {
        this.rained = true
        this.addGifts(Math.min(S.count, EmeraldDrop.MAX - this.gifts.length), performance.now() / 1000, 0.5, S.gap)
        this.onShower?.()
      }
    }
    return ok
  }

  constructor() {
    super()
    this.group.name = 'emeralds'
    const mat = NeverBook.look(0.9, 0.5, 0, 0.18, this.bright)
    // a glint as a facet turns the light to us, each stone a little its own shade
    const glint = reflectVector.dot(vec3(LIGHT.keyDir as any)).max(0).pow(24).mul(1.8)
    const shade = hash(float(instanceIndex).mul(3.7)).mul(0.3).add(0.85)
    // fire: the facets split the light into its colours — a rainbow edge on each glint, its hue changing with the
    // angle of the facet (so every stone, every turn, shows a different colour)
    const r = reflectVector, L = vec3(LIGHT.keyDir as any)
    const near = r.dot(L).max(0)
    const hue = r.dot(vec3(0.62, 0.35, 0.7)).mul(4.5).add(hash(float(instanceIndex).mul(1.3)).mul(6.28))
    const spectrum = vec3(cos(hue), cos(hue.sub(2.09)), cos(hue.sub(4.19))).mul(0.5).add(0.5)
    const fire = spectrum.mul(near.pow(7).sub(near.pow(30)).max(0)).mul(2.2).mul(GEM_FIRE.fire)
    // the faces inside: looking into the stone, the light is bent and bounced off its far facets, so every facet shows
    // a different patchwork of lit and dark faces behind it (the bent view direction, cut into cells, each its own
    // brightness) — seen most head-on, less at grazing angles where the surface mirrors
    const V = positionWorld.sub(cameraPosition).normalize(), N = normalWorld
    const bent = refract(V, N, 0.62)
    const id = float(instanceIndex).mul(17.31)
    const cell = floor(bent.mul(3.2).add(vec3(id.mul(0.13), id.mul(0.29), id.mul(0.07))))
    const face = hash(cell.x.mul(1.7).add(cell.y.mul(13.1)).add(cell.z.mul(7.3)).add(id)).pow(2.5)
    const facing = N.dot(V.negate()).max(0)
    const inner = face.mul(facing.pow(0.6)).mul(GEM_FIRE.inner)
    // its facet edges: fine bright lines where one flat face meets the next
    const edge = smoothstep(0.08, 0.5, dFdx(N).length().add(dFdy(N).length())).mul(GEM_FIRE.edges)
    const darker = float(1).sub(GEM_FIRE.dark.mul(hash(float(instanceIndex).mul(5.17).add(0.3)).lessThan(GEM_FIRE.darkShare).select(1, 0)))
    const lit = (mat.colorNode as any).mul(shade).add(glint).add(fire).add(inner).add(edge).mul(darker)
    { // washed green by hand: two greens in slow blots laid over the stone (not quite on its shapes), their edges darker where they dried
      const G = GEM_GREEN, at = positionWorld.mul(G.blotsU).add(vec3(id.mul(0.01)))
      const n1 = texNoise(at.add(vec3(0, 0, 3))), n2 = texNoise(at.mul(1.7).add(vec3(5, 0, 0)))
      const green = vec3(0.18, 0.82, 0.36), deep = vec3(0.06, 0.6, 0.32), pale = vec3(0.4, 0.9, 0.45) // (emerald: clear greens, a touch toward blue in the deep)
      const tone = mix(mix(green, deep, smoothstep(-0.15, 0.15, n1)), pale, smoothstep(0.2, 0.45, n2))
      const tint = tone.div(tone.dot(vec3(0.2126, 0.7152, 0.0722)))
      const rim = smoothstep(0.08, 0.0, n1.abs()).mul(G.edgeU).mul(0.35)
      const greyLit = vec3(lit.dot(vec3(0.2126, 0.7152, 0.0722))) // (the stone's rainbow fire goes grey under the paint: no purple in the green)
      mat.colorNode = mix(lit, greyLit.mul(tint).mul(float(1).sub(rim)), G.k)
    }
    for (const cut of CUTS) {
      const geo = new ConvexGeometry(cut.points().map(([x, y, z]) => new THREE.Vector3(x, y, z)))
      geo.computeBoundingBox()
      const c = geo.boundingBox!.getCenter(new THREE.Vector3())
      geo.translate(-c.x, -c.y, -c.z)
      // its body: a box a touch inside its bounds (the stone rests on its broad facets)
      const size = geo.boundingBox!.getSize(new THREE.Vector3()).multiplyScalar(0.46)
      const half = new CANNON.Vec3(size.x, size.y, size.z)
      const mesh = new THREE.InstancedMesh(geo, mat, EmeraldDrop.MAX)
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.castShadow = true
      mesh.name = `emerald-${cut.name}`
      this.group.add(mesh)
      this.cuts.push({ mesh, half, order: [] })
    }
    // the star flares: a bright core, four long thin rays and two short ones, the rays' ends split into colour
    const fm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const at = instancedBufferAttribute(this.flareAt) as any
    fm.positionNode = at.xyz
    fm.scaleNode = vec2(at.w.min(1.6).mul(1))
    const q = uv().sub(0.5).mul(2), ax = abs(q.x), ay = abs(q.y), d = q.length()
    const ray = (a: any, b: any, w: number) => exp(a.mul(-w)).mul(exp(b.mul(-6.5)))
    const d2 = vec2(q.x.add(q.y), q.x.sub(q.y)).mul(0.7071)
    const star = max(ray(ay, ax, 90), ray(ax, ay, 90)).add(max(ray(abs(d2.x), abs(d2.y).mul(2.2), 120), ray(abs(d2.y), abs(d2.x).mul(2.2), 120)).mul(0.45))
    const core = exp(d.mul(-14)).mul(0.6).add(exp(d.mul(-34)))
    const tint = vec3(cos(d.mul(9)), cos(d.mul(9).sub(2.09)), cos(d.mul(9).sub(4.19))).mul(0.5).add(0.5)
    fm.colorNode = vec3(1, 0.98, 0.95).mul(core).add(tint.mul(0.55).add(0.45).mul(star)).mul(GEM_FIRE.flare)
    fm.opacityNode = float(1)
    this.flares = new THREE.Sprite(fm)
    this.flares.count = 0
    this.flares.frustumCulled = false
    this.flares.renderOrder = 3
    this.flares.onBeforeRender = (_r, _s, c) => this.cam.copy(c.position)
    this.group.add(this.flares)
  }

  /** one stone: a cut chosen by weight, its size; an invisible holder (its cut's instanced mesh draws it), a body of its shape */
  protected spawn() {
    const total = CUTS.reduce((a, c) => a + c.weight, 0)
    let pick = Math.random() * total, k = 0
    while (k < CUTS.length - 1 && (pick -= CUTS[k].weight) > 0) k++
    const s = (0.08 + Math.random() * 0.07) * this.C.size
    const cut = this.cuts[k]
    const holder = new THREE.Object3D()
    holder.visible = false
    holder.userData.cut = k
    // (its body a box round it: a hull of many facets costs far more to test against every other stone each step)
    const shape = new CANNON.Box(cut.half.scale(s))
    return { mesh: holder, shape, mass: s * s * s * 0.5 * 260, size: s }
  }

  /** each stone's place written into its cut's instanced mesh */
  protected sync() {
    super.sync()
    const m = new THREE.Matrix4(), sc = new THREE.Vector3()
    for (const c of this.cuts) c.order = []
    for (const gf of this.gifts) if (gf.on) this.cuts[gf.mesh.userData.cut as number].order.push(gf)
    for (const c of this.cuts) {
      const n = Math.min(EmeraldDrop.MAX, c.order.length)
      for (let i = 0; i < n; i++) {
        const gf = c.order[i]
        sc.setScalar(gf.size)
        c.mesh.setMatrixAt(i, m.compose(gf.mesh.position, gf.mesh.quaternion, sc))
      }
      c.mesh.count = n
      c.mesh.instanceMatrix.needsUpdate = true
    }
    this.flare()
  }

  /** where a facet of a stone turns the key light straight at us, a star: each stone tried on a few of its facets
   *  (its top and two slanted ones), the brightest taken; it twinkles a little, and flashes as the stone turns */
  private flare() {
    const L = (LIGHT.keyDir as any).value as THREE.Vector3, a = this.flareAt.array as Float32Array
    const n = new THREE.Vector3(), rf = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3()
    const t = performance.now() / 1000
    let k = 0
    for (const gf of this.gifts) {
      if (!gf.on || k >= EmeraldDrop.MAX) continue
      const p = gf.mesh.position
      v.copy(this.cam).sub(p).normalize()
      let best = 0
      for (const f of FACETS) {
        n.copy(f).applyQuaternion(gf.mesh.quaternion)
        rf.copy(n).multiplyScalar(2 * n.dot(L)).sub(L) // (the light, turned by this facet)
        best = Math.max(best, rf.dot(v))
      }
      const ph = gf.size * 913.7
      const g = Math.pow(Math.max(0, best), GEM_FIRE.sharp) * (0.75 + 0.25 * Math.sin(t * 2.3 + ph))
      if (g < 0.02) continue
      up.copy(v).multiplyScalar(gf.size * 0.6) // (a little toward us, so the stone itself does not hide it)
      a[k * 4] = p.x + up.x; a[k * 4 + 1] = p.y + up.y + gf.size * 0.15; a[k * 4 + 2] = p.z + up.z
      a[k * 4 + 3] = gf.size * GEM_FIRE.size * Math.min(1, g * 1.4)
      k++
    }
    this.flares.count = k
    this.flareAt.needsUpdate = true
  }

  /** the stone under the pointer: the nearest hit on any cut's instanced mesh */
  protected pick(ray: THREE.Raycaster, live: Gift[]) {
    let best: Gift | null = null, near = Infinity
    for (const c of this.cuts) {
      if (!c.mesh.count) continue
      c.mesh.computeBoundingSphere()
      const hit = ray.intersectObject(c.mesh, false)[0]
      if (hit && hit.instanceId !== undefined && hit.distance < near) {
        const gf = c.order[hit.instanceId]
        if (gf && live.includes(gf)) { best = gf; near = hit.distance }
      }
    }
    return best
  }
}
