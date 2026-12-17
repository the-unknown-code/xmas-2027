import * as THREE from 'three/webgpu'
import { Fn, If, float, fract, mix, screenCoordinate, screenUV, smoothstep, time, uniform, vec2, vec3 } from 'three/tsl'
import { texNoise } from './noise'

/**
 * Méliès' hand-coloured print (secret E35): some copies of his films were coloured by hand, frame by frame, with
 * brushes and stencils. Found, the globe is washed for a while in faint watercolour (ochre, rose, a blue-green),
 * laid a little off the shapes as a hand would lay it, its wet edges darker, the blots creeping: the only colour in
 * all of Snowreel. Applied in the post, only to what lies inside the glass (by the picture's depth: nothing in front
 * of it, nothing behind it) and the base it stands on; and the moon in the sky goes yellow (painted in the backdrop,
 * so whatever stands before it stays grey: see `moonYellow`).
 *  strength: how much colour (0 … 1) · fadeIn / hold / fadeOut: (s) · blots: how big the colour blots are (more = smaller)
 *  moon: how much yellow the moon takes (0 … 1) · creep: how fast the blots move · edge: the wet edges' darkening
 *  dots: the colour laid as a coarse printer's halftone, as in the period's printed colour posters (0 = a smooth wash … 1 = all dots)
 *  dotSize: a dot's cell (px) · dotAngle: the screen's angle (degrees)
 */
export const HAND_COLOUR = { strength: 0.75, fadeIn: 1.2, hold: 4, fadeOut: 2.5, blots: 2.4, moon: 0.8, creep: 0.03, edge: 0.6, dots: 1, dotSize: 7, dotAngle: 15 }

export class HandColour {
  readonly k = uniform(0)
  private blotsU = uniform(HAND_COLOUR.blots)
  /** the globe in the camera's space (centre x, y, z, radius) and the view's half width and height at 1 away */
  private moonK = uniform(HAND_COLOUR.moon)
  private amt = uniform(0)
  private globe = uniform(new THREE.Vector4(0, 0, -6, 1))
  private tan = uniform(new THREE.Vector2(1, 1))
  private creepU = uniform(HAND_COLOUR.creep)
  private edgeU = uniform(HAND_COLOUR.edge)
  private dotsU = uniform(HAND_COLOUR.dots)
  private dotSizeU = uniform(HAND_COLOUR.dotSize)
  private dotRot = uniform(new THREE.Vector2(1, 0))
  private t = -1

  play() { this.t = 0 }
  get playing() { return this.t >= 0 }

  update(dt: number) {
    const H = HAND_COLOUR
    this.blotsU.value = H.blots; this.creepU.value = H.creep; this.edgeU.value = H.edge
    this.moonK.value = H.moon
    this.dotsU.value = H.dots; this.dotSizeU.value = Math.max(2, H.dotSize)
    { const a = (H.dotAngle * Math.PI) / 180; this.dotRot.value.set(Math.cos(a), Math.sin(a)) }
    if (this.t < 0) { this.k.value = 0; this.amt.value = 0; return }
    const t = (this.t += dt), end = H.fadeIn + H.hold + H.fadeOut
    const s = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
    const a = t < H.fadeIn ? s(t / Math.max(0.05, H.fadeIn)) : 1 - s((t - H.fadeIn - H.hold) / Math.max(0.05, H.fadeOut))
    this.k.value = a * H.strength; this.amt.value = a
    if (t > end) { this.t = -1; this.k.value = 0; this.amt.value = 0 }
  }

  private v = new THREE.Vector3()
  /** where the globe is, each frame */
  place(camera: THREE.PerspectiveCamera, centre: THREE.Vector3, radius: number) {
    const c = this.v.copy(centre).applyMatrix4(camera.matrixWorldInverse)
    this.globe.value.set(c.x, c.y, c.z, radius)
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom
    this.tan.value.set(ty * camera.aspect, ty)
  }

  /** the picture (linear light) washed in the colour; viewZ: the picture's depth (camera space) */
  node(rgb: any, viewZ: any, moonSeen: any) {
    // (worked out only while it is up: otherwise one check a pixel)
    return Fn(() => {
      const out = vec3(rgb).toVar()
      If(this.amt.greaterThan(0.0005), () => {
        const k = this.k
        const uv = screenUV.mul(vec2(this.tan.x.div(this.tan.y), 1)).mul(this.blotsU)
        const drift = time.mul(this.creepU)
        // where the brush went: only what is drawn inside the glass — the point the pixel shows, put back in space from
        // the depth, lies within the globe (so a flake or anything else in front of it, and the room behind, stay grey)
        const ndc = vec2(screenUV.x.mul(2).sub(1), screenUV.y.mul(-2).add(1))
        const seen = (vec3 as any)(ndc.mul(this.tan).mul(viewZ.negate()), viewZ)
        const d = seen.sub(this.globe.xyz).length().div(this.globe.w)
        const inGlass = smoothstep(1.1, 1.04, d) // (the glass itself is drawn into the depth: its surface counts as inside)
        // …and the base it stands on: a drum below the glass (down to just above the floor, out to the base's edge)
        const rel = seen.sub(this.globe.xyz).div(this.globe.w)
        const inBase = smoothstep(1.08, 1.0, vec2(rel.x, rel.z).length()).mul(smoothstep(-1.12, -1.08, rel.y)).mul(smoothstep(-0.3, -0.4, rel.y))
        const brushed = inGlass.max(inBase)
        // which colour: two slow fields between three pigments, each blot with a darker wet rim where it dried
        const n1 = texNoise(vec3(uv.x.add(drift), uv.y, 5.0))
        const n2 = texNoise(vec3(uv.x.mul(1.3), uv.y.mul(1.3).sub(drift), 9.0))
        const ochre = vec3(1.0, 0.8, 0.48), rose = vec3(0.98, 0.58, 0.6), teal = vec3(0.5, 0.8, 0.82)
        const c = mix(mix(ochre, rose, smoothstep(-0.12, 0.12, n1)), teal, smoothstep(0.05, 0.3, n2))
        const lum = c.dot(vec3(0.2126, 0.7152, 0.0722))
        const tint = c.div(lum) // (colour only: the light stays as it was)
        const rim = smoothstep(0.1, 0.0, n1.abs()).add(smoothstep(0.1, 0.0, n2.sub(0.18).abs())).min(1).mul(this.edgeU).mul(0.35)
        const wash = k.mul(brushed)
        // (as a halftone: the same colour, but in dots on a turned grid, each dot as big as the wash is strong — so it
        //  averages to the same, and reads as printed colour; the dots stay put on the screen, the blots move under them)
        const R = this.dotRot, sc = screenCoordinate.xy
        const g = vec2(sc.x.mul(R.x).sub(sc.y.mul(R.y)), sc.x.mul(R.y).add(sc.y.mul(R.x))).div(this.dotSizeU)
        const dist = fract(g).sub(0.5).length().mul(2)
        const r = wash.sqrt().mul(1.13), aa = float(1.2).div(this.dotSizeU)
        const dot = smoothstep(r.add(aa), r.sub(aa), dist).mul(smoothstep(0.0, 0.02, wash))
        const w = mix(wash, dot, this.dotsU)
        const washed = mix(rgb, rgb.mul(tint).mul(float(1).sub(rim)), w)
        // the moon, yellow: only where it is seen (the backdrop marks it), nothing nearer standing before it
        const yellow = vec3(1.0, 0.86, 0.42), yl = yellow.dot(vec3(0.2126, 0.7152, 0.0722))
          out.assign(mix(washed, washed.mul(yellow.div(yl)), moonSeen.mul(this.amt).mul(this.moonK)))
      })
      return out
    })()
  }
}
