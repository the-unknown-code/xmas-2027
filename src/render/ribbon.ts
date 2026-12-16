import * as THREE from 'three/webgpu'
import { float, fract, mix, normalView, sin, smoothstep, step, uniform, uv, vec3 } from 'three/tsl'
import { GLOBE } from '../core/dims'

/** the ribbon that spirals round the globe (the music box played well): how many times round, how wide, how far out
 *  from the glass, how long it takes to wind on (s), how long it stays (s), how long to unwind (s), and how fast it
 *  turns while it is there (turns a second) */
export const RIBBON = { stripes: 90, stripeDark: uniform(1), stripeTilt: 0, turns: 3.3, width: 0.14, out: 0.06, wind: 2.4, stay: 6, unwind: 2, spin: 0.08, small: 0.9, smallOut: 0.035, smallShift: 0.5 }
/** (stripes: how many dark diagonal stripes along it, end to end; stripeDark: how dark they are (0 black … 1 none);
 *  stripeTilt: how far a stripe leans across it (1 = about 45°, 0 = straight across)) */
/** (and a second, narrower ribbon winding with it: how wide (× the big one), how much further out, and how far round it
 *  is set from the big one (0 … 1 of a turn)) */

/**
 * A satin ribbon spiralling round the outside of the glass from its foot to its crown, rippling as it goes: it winds
 * on from the bottom, turns slowly round while it stays, then unwinds from the bottom up and is gone.
 */
export class Ribbon {
  readonly object: THREE.Mesh
  private head = uniform(0)
  /** the stripes: how many along, how far they lean (set from RIBBON as it is built) */
  private stripes = uniform(RIBBON.stripes)
  private tilt = uniform(RIBBON.stripeTilt)
  private tail = uniform(0)
  private t = -1
  private built = ''

  constructor() {
    // pale satin: its own light, brightest where it faces us and with a sheen along it, a ripple in the weave
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
    const u = uv().x
    const facing = normalView.z.abs()
    const sheen = smoothstep(0.75, 1, facing).mul(0.35)
    // candy stripes, leaning diagonally across it (soft-edged, so they stay smooth as it turns)
    const st = fract(u.mul(this.stripes).add(uv().y.mul(this.tilt)))
    const band = smoothstep(0.44, 0.5, st).mul(float(1).sub(smoothstep(0.94, 1, st))) // (edges in order: reversed ones are undefined on some GPUs)
    const stripe = mix(float(1), RIBBON.stripeDark, band)
    mat.colorNode = vec3(0.78, 0.76, 0.73).mul(facing.mul(0.45).add(0.6)).add(sheen).mul(sin(u.mul(140)).mul(0.05).add(0.97)).mul(stripe)
    // (only the part between its tail and its head is there)
    mat.opacityNode = step(this.tail, u).mul(step(u, this.head))
    mat.alphaTest = 0.5
    this.object = new THREE.Mesh(new THREE.BufferGeometry(), mat)
    this.object.visible = false
    this.object.frustumCulled = false
    this.build() // (its shape made now, not the moment it is first wanted: that stopped the picture)
  }

  /** a flat strip along a spiral over the sphere (radius `R`), u from the foot (0) to the crown (1), twisting a little */
  private build() {
    const C = RIBBON, key = JSON.stringify(C)
    this.stripes.value = C.stripes; this.tilt.value = C.stripeTilt
    if (key === this.built) return
    this.built = key
    const N = 600, pos: number[] = [], uvs: number[] = [], idx: number[] = []
    const yFrom = -0.78, yTo = 0.92
    // two strips, wound the same way and drawn in the same way (u runs the same along both): the big one, and a narrower
    // one set a little out from it and round from it
    for (const [width, out, shift] of [[C.width, C.out, 0], [C.width * C.small, C.out + C.smallOut, C.smallShift]]) {
      const R = GLOBE.radius + out, base = pos.length / 3
      for (let i = 0; i <= N; i++) {
        const u = i / N, y = yFrom + (yTo - yFrom) * u, r = Math.sqrt(Math.max(0.0004, R * R - y * y))
        const a = (u * C.turns + shift) * Math.PI * 2
        const c = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
        // across the strip: up the sphere (the way it climbs), with a slow twist so it catches the light
        const n = c.clone().normalize(), tan = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
        const across = new THREE.Vector3().crossVectors(n, tan).normalize().applyAxisAngle(tan, Math.sin(u * 18 + shift * 6) * 0.5)
        const w = width * Math.min(1, u * 12, (1 - u) * 12) // (tapering to a point at each end)
        for (const sd of [-0.5, 0.5]) { const p = c.clone().addScaledVector(across, w * sd); pos.push(p.x, p.y, p.z); uvs.push(u, sd + 0.5) }
        if (i < N) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.setIndex(idx); g.computeVertexNormals()
    this.object.geometry.dispose(); this.object.geometry = g
  }

  get busy() { return this.t >= 0 }
  show() { this.build(); this.t = 0; this.object.visible = true; this.head.value = 0; this.tail.value = 0 }
  hide() { this.t = -1; this.object.visible = false }

  update(dt: number) {
    if (this.t < 0) return
    const C = RIBBON, t = (this.t += dt), ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - k, 3) }
    this.head.value = ease(t / C.wind) * 1.001
    this.tail.value = t > C.wind + C.stay ? ease((t - C.wind - C.stay) / C.unwind) * 1.001 : 0
    this.object.rotation.y -= dt * C.spin * Math.PI * 2
    if (t > C.wind + C.stay + C.unwind) this.hide()
  }
}
