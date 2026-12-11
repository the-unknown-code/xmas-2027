import * as THREE from 'three/webgpu'
import { float, smoothstep, uniform, uv, vec3 } from 'three/tsl'

/** the electricity round the globe (88): how many arcs at once, how far they stand off the glass (of its radius), the
 *  core's thickness, how wide the glow round it, how bright, how often they re-strike (a second), how many forks each
 *  throws, and how often the whole of it blinks out (0 never … 1 half the time) */
export const ELECTRIC = { bolts: 6, reach: 0.05, width: 0.006, glow: 6, bright: uniform(2.6), rate: 16, forks: 2, strobe: 0.3 }

type Bolt = THREE.Vector3[]

/**
 * Electricity crawling over the outside of the glass as it charges: arcs that run along the curve of the sphere,
 * jagged, forking, each a hot white core inside a wide soft glow, re-striking many times a second and blinking out
 * now and then. At the end (`strike`), one great bolt comes down out of the sky onto the top of the globe.
 */
export class Electricity {
  readonly object = new THREE.Group()
  private core: THREE.Mesh
  private halo: THREE.Mesh
  private on = uniform(0)
  private pos: Float32Array
  private hpos: Float32Array
  private uvs: Float32Array
  private bolts: Bolt[] = []
  private restrike = 0
  private max = 4000
  // (kept, not made anew every frame: thousands of throwaway vectors a frame meant pauses to clear them away)
  private q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  private view = new THREE.Vector3()
  private side = new THREE.Vector3()
  private static ORDER = [0, 1, 2, 1, 3, 2]

  constructor() {
    const make = (arr: Float32Array, uvArr: Float32Array, soft: boolean) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3))
      g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2))
      g.setDrawRange(0, 0)
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
      const across = uv().x.sub(0.5).abs().mul(2) // (0 on the line, 1 at the strip's edge)
      m.colorNode = soft
        ? vec3(0.55, 0.7, 1).mul(smoothstep(float(1), float(0), across).pow(2.2)).mul(this.on).mul(ELECTRIC.bright).mul(0.35)
        : vec3(0.95, 0.97, 1).mul(smoothstep(float(1), float(0.2), across)).mul(this.on).mul(ELECTRIC.bright)
      const mesh = new THREE.Mesh(g, m)
      mesh.frustumCulled = false
      mesh.renderOrder = soft ? 29 : 30
      return mesh
    }
    this.pos = new Float32Array(this.max * 3); this.hpos = new Float32Array(this.max * 3); this.uvs = new Float32Array(this.max * 2)
    this.halo = make(this.hpos, this.uvs, true)
    this.core = make(this.pos, this.uvs, false)
    this.object.add(this.halo, this.core)
    this.object.visible = false
  }

  /** a jagged line from a to b along the sphere (radius r about c), standing off it a little, with midpoint displacement */
  private arc(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, r: number, off: number): Bolt {
    let pts = [a.clone(), b.clone()]
    let amp = a.distanceTo(b) * 0.22
    for (let it = 0; it < 4; it++, amp *= 0.55) {
      const next: Bolt = [pts[0]]
      for (let i = 0; i < pts.length - 1; i++) {
        const m = pts[i].clone().lerp(pts[i + 1], 0.5).add(new THREE.Vector3().randomDirection().multiplyScalar(amp * Math.random()))
        next.push(m, pts[i + 1])
      }
      pts = next
    }
    // (kept just off the curve of the glass, so they crawl over it rather than through)
    return pts.map((p) => p.sub(c).setLength(r * (1.01 + off * Math.random())).add(c))
  }

  /** `k` 0 … 1 how strong; `strike` 0 … 1 the great bolt from above (its brightness) */
  update(dt: number, k: number, at: THREE.Vector3, radius: number, camera: THREE.Camera, strike = 0) {
    const E = ELECTRIC
    this.object.visible = k > 0.01 || strike > 0.01
    if (!this.object.visible) return
    // it blinks: now and then the whole of it goes out for a frame or two
    this.on.value = Math.random() < E.strobe * (1 - strike) ? 0.15 : Math.max(k, strike) * (0.75 + Math.random() * 0.25)
    if ((this.restrike -= dt) <= 0) {
      this.restrike = 1 / E.rate
      this.bolts = []
      const n = Math.max(1, Math.round(E.bolts * (0.4 + 0.6 * k)))
      for (let i = 0; i < n && k > 0.01; i++) {
        const a = new THREE.Vector3().randomDirection(), d = a.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.5 + Math.random() * 0.6)).normalize()
        const main = this.arc(a.multiplyScalar(radius).add(at), d.multiplyScalar(radius).add(at), at, radius, E.reach)
        this.bolts.push(main)
        for (let f = 0; f < E.forks; f++) { // (forks off it, short, dying away)
          const from = main[Math.floor(Math.random() * (main.length - 2)) + 1]
          const to = from.clone().sub(at).normalize().add(new THREE.Vector3().randomDirection().multiplyScalar(0.25)).normalize().multiplyScalar(radius).add(at)
          this.bolts.push(this.arc(from, to, at, radius, E.reach))
        }
      }
      if (strike > 0.01) { // the great bolt: out of the sky straight down onto the crown of the globe
        const top = at.clone().add(new THREE.Vector3(0, radius * 1.01, 0))
        const sky = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, radius * 4.5, -0.4))
        let pts: Bolt = [sky, top], amp = radius * 0.5
        for (let it = 0; it < 6; it++, amp *= 0.55) { const nx: Bolt = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) nx.push(pts[i].clone().lerp(pts[i + 1], 0.5).add(new THREE.Vector3((Math.random() - 0.5) * amp, 0, (Math.random() - 0.5) * amp * 0.3)), pts[i + 1]); pts = nx }
        this.bolts.push(pts)
      }
    }
    // every segment a camera-facing strip: a thin core, and round it a wide glow
    const view = this.view, side = this.side
    let o = 0, u = 0
    const q = this.q, order = Electricity.ORDER
    const put = (arr: Float32Array, w: number, a: THREE.Vector3, b: THREE.Vector3, base: number) => {
      view.subVectors(camera.position, a); side.subVectors(b, a).cross(view).normalize().multiplyScalar(w)
      q[0].copy(a).add(side); q[1].copy(a).sub(side); q[2].copy(b).add(side); q[3].copy(b).sub(side)
      let i = base
      for (const j of order) { arr[i++] = q[j].x; arr[i++] = q[j].y; arr[i++] = q[j].z }
    }
    for (const pts of this.bolts) {
      const big = pts.length > 40 ? 3 : 1 // (the great bolt drawn heavier)
      for (let i = 0; i < pts.length - 1 && o + 18 <= this.max * 3; i++) {
        const w = E.width * radius * big * (1 - (i / pts.length) * 0.4)
        put(this.pos, w, pts[i], pts[i + 1], o)
        put(this.hpos, w * E.glow, pts[i], pts[i + 1], o)
        for (const j of order) { this.uvs[u++] = j & 1; this.uvs[u++] = 0 }
        o += 18
      }
    }
    for (const m of [this.core, this.halo]) { m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.uv.needsUpdate = true; m.geometry.setDrawRange(0, o / 3) }
  }
}
