import * as THREE from 'three/webgpu'
import { Fn, If, asin, atan, clamp, dot, float, length, mix, normalize, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'
import { noise3 } from './noise'

/**
 * Breath on the glass: the globe mists over as if breathed on, a film's title is written in the mist with a fingertip,
 * and the mist dries away. Drawn on the glass itself, so it wraps round the ball and stays inside it.
 * As real breath fog does: it spreads from the middle out in a moment, thickest in the middle; the letters are wiped
 * clear (the scene seen sharp through them); it dries from its edges inward — the thin edge first, the thick middle
 * last — along a ragged front, and the title goes with it. The fog itself is milky (fine droplets scattering the
 * light), a little grainy, thicker-looking where the glass is seen at a slant.
 * The timeline is FilmTitle's (style 'glass'); this only draws it. Costs nothing while no breath is on the glass.
 */
export class GlassMist {
  /** how far the breath has spread (0 … 1), how far it has dried (0 … 1), and how far the title is written (0 … 1) */
  readonly form = uniform(0)
  readonly dry = uniform(1)
  readonly write = uniform(0)
  /** the breath's own colour, and how much of what is behind shows through it (the films' titles: pale and milky; the
   *  lesson's: black) — and the letters: clear (0), or drawn in `inkCol` (1: the lesson's, white on the black breath) */
  readonly tint = uniform(new THREE.Color(0.66, 0.67, 0.69))
  readonly through = uniform(0.3)
  readonly inkCol = uniform(new THREE.Color(1, 1, 1))
  readonly ink = uniform(0)
  readonly opacity = uniform(0.85)
  readonly clear = uniform(0.9)
  /** how much thicker (whiter) the middle is than the edge, and how patchy the mist is (0 even … 1 blotchy) */
  readonly centre = uniform(0.7)
  readonly patchy = uniform(0.5)
  /** the mist's size on the ball (half-angles, rad: across, up) and the title's (half-angle across; its middle's height, rad) */
  readonly size = uniform(new THREE.Vector2(1.4, 1.1))
  readonly text = uniform(new THREE.Vector3(0.8, 0.05, 4))
  /** which way the camera is, in the glass's own coordinates (the breath's middle faces it) */
  private toCam = uniform(new THREE.Vector3(0, 0, 1))
  // (one texture of its own, bound once: what is set is copied into it — swapping the bound texture for another after
  //  the glass's shader is made did not reach it, and the letters never showed)
  private own = new THREE.Texture()
  private tex = texture(this.own)
  private src: THREE.Texture | null = null
  private srcVer = -1
  /** the glass mesh (to find the camera in its coordinates) */
  mesh: THREE.Object3D | null = null
  private v = new THREE.Vector3()
  get on() { return this.form.value > 0.001 && this.dry.value < 0.999 }

  /** the lettering's picture (r: the letters, g: when each comes), and the picture's width / height */
  setText(t: THREE.Texture, aspect: number) {
    this.text.value.z = aspect
    if (t === this.src && t.version === this.srcVer) return
    this.src = t; this.srcVer = t.version
    const o = this.own, im = t.image as { width: number; height: number }, was = o.image as { width: number; height: number } | null
    // (a picture of another size — a film's title after the lesson's words: the old one let go first, or the new one is
    //  squeezed into the old one's size and comes out stretched)
    if (was && (was.width !== im.width || was.height !== im.height)) o.dispose()
    o.image = t.image; o.colorSpace = t.colorSpace; o.flipY = t.flipY; o.needsUpdate = true
  }

  /** where on screen (NDC, into `out`) the lettering's point (u, v) is: the same mapping as node() */
  screenOf(u: number, v: number, camera: THREE.Camera, radius: number, out: THREE.Vector3) {
    if (!this.mesh) return null
    const T = this.text.value, F = this.toCam.value, R = this.r.set(0, 1, 0).cross(F).normalize(), U = this.u.copy(F).cross(R)
    const lon = (u - 0.5) * 2 * T.x, lat = T.y + (v - 0.5) * (2 * T.x) / T.z, cl = Math.cos(lat)
    out.copy(F).multiplyScalar(cl * Math.cos(lon)).addScaledVector(R, cl * Math.sin(lon)).addScaledVector(U, Math.sin(lat)).multiplyScalar(radius)
    this.mesh.updateWorldMatrix(true, false)
    return this.mesh.localToWorld(out).project(camera)
  }
  private r = new THREE.Vector3()
  private u = new THREE.Vector3()

  private live = uniform(0)
  update(camera: THREE.Camera) {
    this.live.value = this.on ? 1 : 0
    if (!this.mesh || !this.on) return
    this.mesh.updateWorldMatrix(true, false)
    this.toCam.value.copy(this.mesh.worldToLocal(this.v.copy(camera.position))).normalize()
  }

  /** how misted the glass is at `p` (its own coordinates), 0 … 1, the title wiped out of it — and the letters (y) */
  node(p: any): any {
    const n: any = normalize(p), F: any = this.toCam
    const R: any = normalize(vec3(0, 1, 0).cross(F)), U: any = F.cross(R)
    // where on the ball, as angles from the point facing the camera: across and up (so all of it curves with the glass)
    const lon = atan(dot(n, R), dot(n, F)), lat = asin(clamp(dot(n, U), -1, 1))
    const S = this.size
    const d = length(vec2(lon.div(S.x), lat.div(S.y)))
    // the breath's thickness: most in the middle, uneven — and the fine grain of its droplets
    const lump = noise3(n.mul(2.2).add(vec3(3.1, 0, 0))).mul(0.28).add(noise3(n.mul(7).add(vec3(0, 5.3, 0))).mul(0.09))
    const thick = float(1).sub(d).add(lump)
    const grain = noise3(n.mul(40)).mul(0.15).add(0.85)
    // spreading from the middle out as it comes; drying from the thin edge inward as it goes (a ragged front, then gone)
    const came = smoothstep(0, 0.12, thick.sub(this.form.oneMinus().mul(1.3)).add(0.15))
    const left = smoothstep(0, 0.22, thick.sub(this.dry.mul(1.45)).add(0.1))
    const slant = float(1).sub(dot(n, F).max(0)).mul(0.5).add(1) // (seen at a slant, a thicker film)
    // (not even: densest in the middle, where the breath landed, thinning out; and in blotches, as a breath leaves it)
    const dense = mix(float(1), smoothstep(-0.1, 0.85, thick).mul(1.5).add(0.25), this.centre)
    const blotch = mix(float(1), noise3(n.mul(4.5).add(vec3(7.7, 1.3, 0))).mul(0.9).add(0.95).clamp(0.35, 1.5), this.patchy)
    const fog = came.mul(left).mul(grain).mul(slant).mul(dense).mul(blotch).mul(this.opacity).min(1)
    // the title, written on the ball in the same angles: its letters wiped clean of the mist, in the order they come
    const T = this.text
    const tu = lon.div(T.x.mul(2)).add(0.5), tv = lat.sub(T.y).div(T.x.mul(2).div(T.z)).add(0.5)
    const inside = smoothstep(0, 0.01, tu).mul(smoothstep(1, 0.99, tu)).mul(smoothstep(0, 0.01, tv)).mul(smoothstep(1, 0.99, tv))
    const ink = this.tex.sample(vec2(tu, tv).clamp(0, 1))
    const shape = smoothstep(0.42, 0.58, ink.r)
    const shown = smoothstep(0, 0.08, this.write.mul(1.12).sub(ink.g))
    const letter = shape.mul(shown).mul(inside).mul(this.write.greaterThan(0.001).select(1, 0))
    return vec2(fog.mul(float(1).sub(letter.mul(this.clear))) as any, letter as any)
  }

  /** the glass's colour `col` at `p`, misted over: milky, lit, what is behind softened (worked out only while the
   *  breath is on the glass) */
  applyTo(col: any, p: any): any {
    return Fn(() => {
      const out = vec3(col).toVar()
      If(this.live.greaterThan(0.5), () => { const f = this.node(p).toVar(); out.assign(mix(out, out.mul(this.through).add(vec3(this.tint as any)), f.x)); out.assign(mix(out, vec3(this.inkCol as any), f.y.mul(this.ink))) })
      return out
    })()
  }
}
