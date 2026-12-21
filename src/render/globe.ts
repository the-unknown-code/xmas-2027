import * as THREE from 'three/webgpu'
import {
  abs, atan, cos, floor, step, screenSize, screenUV, sin, time, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, color, float, max, mix, normalView, normalWorld,
  pmremTexture, positionLocal, positionViewDirection, positionWorld, reflect, reflectVector, refract, smoothstep, uniform, vec2, vec3,
  fwidth, texture, transformNormalToView, uv, vec4, viewportTexture, viewportDepthTexture, Fn, If, Discard, fract, materialColor,
} from 'three/tsl'
import { fineEnough, noise3, texNoise } from './noise'
import { GlassScratches } from './glass-scratches'
import { GlassPrints } from './glass-prints'
import { GlassMist } from './glass-mist'
import { QUALITY } from '../core/quality'
import type { BaseId, GlassId } from '../core/config'
import { GLOBE } from '../core/dims'
import { LIGHT, glossy, snowSurface, DRAWN_LOOK } from './materials'
import { LITE } from '../core/lite'
import { TEST } from '../core/test-switches'

const GLASS: Record<GlassId, { tint: string; refract: number; env: number; paint: number; frost: number }> = {
  clear: { tint: '#ffffff', refract: 0.035, env: 2.64, paint: 0.25, frost: 0 },
  frosted: { tint: '#f3f7ff', refract: 0.33, env: 0.8, paint: 0.3, frost: 1 },
  tinted: { tint: '#cfe6ff', refract: 0.4, env: 1.1, paint: 0.25, frost: 0 },
}

const BASE: Record<BaseId, { color: string; roughness: number; metal: boolean; ink: string; inkGlow: number }> = {
  lacquer: { color: '#a50f17', roughness: 0.16, metal: false, ink: '#f6cf7a', inkGlow: 0.6 },
  gold: { color: '#d6a24a', roughness: 0.24, metal: true, ink: '#fff2c8', inkGlow: 1.4 },
  wood: { color: '#5b3420', roughness: 0.45, metal: false, ink: '#f3d9ad', inkGlow: 0.3 },
  onyx: { color: '#0e0e10', roughness: 0.1, metal: false, ink: '#e8c27a', inkGlow: 0.9 },
}

const facing = abs(normalView.dot(positionViewDirection))

/** Spheres are cut where they disappear into the base, so nothing has to be depth-sorted against it. */
const CUT_Y = -0.66 // the glass ends where it sits in the base
const SHOW_BASE = true
/**
 * How much of a painted reflection is really there at a point, 0…1.
 * `along` is a 2-D position that moves in the direction the brush travelled, `across` a number that
 * changes across the stroke, `scale` sizes the pattern, `amount` is how rough (0 = solid paint).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function roughPaint(along: any, across: any, scale: number, amount: any): any {
  // bristle streaks: long in the direction of the stroke, fine across it
  const fineCoord = across.mul(120 * scale)
  const streaks = mix(float(0), noise3(vec3(along.x.mul(5), fineCoord, along.y.mul(5).add(3.0))), fineEnough(fineCoord))
  // broad patches where the paint is thin
  const patches = noise3(vec3(along.x.mul(2.6), across.mul(11 * scale), along.y.mul(2.6).add(17.0)))
  const cover = smoothstep(-0.42, 0.22, streaks.mul(0.6).add(patches.mul(0.65)))
  // specks: small holes scattered through it
  const speckCoord = across.mul(150 * scale)
  const specks = smoothstep(0.38, 0.52, noise3(vec3(along.x.mul(55), speckCoord, along.y.mul(55).add(29.0)))).mul(fineEnough(speckCoord))
  return mix(float(1), cover.mul(specks.mul(-0.85).add(1)).mul(1.12), amount.min(1))
}

/**
 * The drawn reflections of a dark varnished object — the base of the globe, and the Christmas balls
 * on the floor. How bright a spot is comes from which way the surface is turned there (`t`: 0 facing
 * us … 1 facing up; `turn`: −1 left … 1 right), so the light stays put while the object turns; what
 * the marks look like belongs to the surface (`ring`: height on the object, `rim2`: place round it).
 */
export function drawnReflection(ring: any, rim2: any, t: any, turn: any, grime: any): any {
  const n = (k: number, across: number, seed: number) => noise3(vec3(rim2.x.mul(k), ring.mul(across), rim2.y.mul(k).add(seed)))
  // the light: a broad source a little left of the viewer, a narrow hot core inside it, and the
  // bright snow far out to either side
  const key = smoothstep(0.8, 0.0, turn.add(0.2).abs()).pow(1.6)
  const core = turn.add(0.2).div(0.2).pow(2).negate().exp()
  const sides = turn.abs().pow(3.5)
  // 1. a soft, uneven sheen over the shoulder of each ring — barely there
  const baseHaze = smoothstep(0.2, 0.6, t).mul(smoothstep(1.0, 0.72, t)).mul(n(1.3, 3.1, 2.0).mul(0.5).add(0.5)).mul(key.mul(0.8).add(0.2)).mul(0.06)
  // 2. long strokes that follow the rings: wandering, of changing width, broken into runs
  const path = n(1.9, 5.0, 5.0).mul(0.17).add(0.56)
  const width = n(3.4, 7.0, 9.0).mul(0.045).add(0.06)
  const ragged = n(12, 26, 4.0).mul(0.012) // the edge of the paint is not clean
  const runs = smoothstep(-0.05, 0.4, n(2.7, 8.5, 12.0)) // where the varnish still shines
  const baseStrokes = smoothstep(width, width.mul(0.3), t.sub(path).abs().add(ragged)).mul(runs).mul(key).mul(0.22)
  // …and a second, finer set over them
  const path2 = n(2.6, 6.5, 31.0).mul(0.22).add(0.42)
  const width2 = n(4.6, 9.0, 37.0).mul(0.02).add(0.03)
  const runs2 = smoothstep(0.05, 0.45, n(3.6, 11, 41.0))
  const fine = smoothstep(width2, width2.mul(0.3), t.sub(path2).abs().add(ragged)).mul(runs2).mul(key.mul(0.85).add(0.15)).mul(0.13)
  // 3. the glint: on the face (or two) turned squarely at the light, the shoulders flash — a
  //    short fat highlight whose outline is shaped by the wear of the surface
  const worn = smoothstep(-0.1, 0.45, n(3.1, 14, 51.0))
  const dabs = core.mul(smoothstep(0.34, 0.5, t)).mul(smoothstep(0.74, 0.6, t)).mul(worn).mul(0.34)
  // 4. the faces turned far aside pick up the bright snow beside the base
  const ends = sides.mul(smoothstep(-0.3, 0.5, t)).mul(n(2.2, 6, 21.0).mul(0.4).add(0.6)).mul(0.06)
  const collar = baseStrokes.add(fine).add(dabs).add(ends)
  // the same half-dry, speckled paint as on the glass, fixed to the surface: the dirt turns with it
  return baseHaze.add(collar).mul(roughPaint(rim2.mul(1.1), ring, 0.75, grime))
}


/** the words spelt round the base, one letter to a side; • is a circle, cut in by itself once the word before it is typed */
const WORD = 'jingle•bells•'
/** the base is a prism with this many sides */
const BASE_SIDES = WORD.length
/** widened so the flat faces, not just the corners, reach the round glass */
const BASE_FIT = 1 / Math.cos(Math.PI / BASE_SIDES)
const cutSphere = (r: number, w: number, h: number) =>
  new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.acos(Math.max(-1, CUT_Y / r)))

export class Globe {
  /** the fine scratches the pointer leaves on the glass (see glass-scratches.ts) */
  readonly scratches = new GlassScratches()
  /** the prints a hand leaves on the glass where it takes hold (see glass-prints.ts) */
  readonly prints = new GlassPrints()
  /** breath on the glass, a film's title written in it (see glass-mist.ts) */
  readonly mist = new GlassMist()
  readonly group = new THREE.Group()
  readonly contents = new THREE.Group()
  readonly storm = uniform(0)
  /** the glass broken: everything above this jagged line is gone (height × radius; 9 = whole) and how jagged (× radius) */
  readonly cut = uniform(9)
  readonly cutJag = uniform(0)
  /** the globe's size in the room (its group's scale), for cutting things inside it by the room's coordinates */
  readonly scaleU = uniform(1)
  /** a scene's own backdrop inside the glass (a dome, a painted sky) cut along the same jagged line, by where it is in
   *  the room — and put back as it was (`uncut`) when the glass is whole again */
  cutWorld(mat: THREE.Material) {
    const m = mat as any
    if (!m.isNodeMaterial || m.userData.cutBody !== undefined) return
    m.userData.cutBody = m.colorNode ?? null
    const body = m.colorNode ?? materialColor
    m.colorNode = Fn(() => {
      const p = positionWorld.sub(this.center).div(this.scaleU)
      const s = atan(p.z, p.x).div(Math.PI * 2).add(0.5)
      const tri = (x: any) => fract(x).sub(0.5).abs().mul(2)
      const j = tri(s.mul(7).add(0.13)).mul(0.55).add(tri(s.mul(17).add(0.71)).mul(0.3)).add(tri(s.mul(41).add(0.37)).mul(0.15))
      If(p.y.greaterThan(this.cut.add(this.cutJag.mul(j.sub(0.5))).mul(GLOBE.radius)), () => { Discard() })
      return body
    })()
    m.needsUpdate = true
  }
  uncut(mat: THREE.Material) {
    const m = mat as any
    if (m.userData.cutBody === undefined) return
    m.colorNode = m.userData.cutBody; delete m.userData.cutBody; m.needsUpdate = true
  }
  /** a layer of the globe made to stop at the break's jagged line (the line as in glass-break.ts, rimAt) */
  private cutAbove(mat: THREE.MeshBasicNodeMaterial) {
    const body = mat.colorNode as any
    mat.colorNode = Fn(() => {
      const s = atan(positionLocal.z, positionLocal.x).div(Math.PI * 2).add(0.5)
      const tri = (x: any) => fract(x).sub(0.5).abs().mul(2)
      const j = tri(s.mul(7).add(0.13)).mul(0.55).add(tri(s.mul(17).add(0.71)).mul(0.3)).add(tri(s.mul(41).add(0.37)).mul(0.15))
      If(positionLocal.y.greaterThan(this.cut.add(this.cutJag.mul(j.sub(0.5))).mul(GLOBE.radius)), () => { Discard() })
      return body
    })()
  }

  private tint = uniform(new THREE.Color('#ffffff'))
  /** index of refraction − 1 (water ≈ 0.33) */
  readonly refract = uniform(0.33)
  /** extra bending toward the rim of the glass (0 = none) */
  readonly edgeRefract = uniform(0.06)
  /** the furthest the glass may bend the view (of the screen): any further, and at the top of the glass the lens
   *  showed the snow bed from the bottom, upside down — a ragged dark band that came and went as the water moved */
  readonly refractMax = uniform(0.04)
  /** the reflection of a lamp circling the globe, on the rim of the glass: how bright (0 = none), and how fast it goes round (radians a second) */
  readonly lamp = uniform(1)
  readonly lampSpeed = uniform(0.14)
  /** world position of the globe centre (updated every frame) */
  readonly center = uniform(new THREE.Vector3())
  /** the scene change's wipe: which way across (±1; 0 = none), and whether it is clearing (1) or coming in (0) */
  readonly wipeDir = uniform(0)
  readonly wipeOut = uniform(0)
  /** the change-of-scene glow kept to the rim of the glass (1) or all over it (0) */
  readonly whiteEdge = uniform(1)
  readonly envI = uniform(1)
  /** set by the mood: HDRI strength on the glass, and the fog backlight inside */
  readonly envScale = uniform(1)
  readonly haze = uniform(0.32)
  /** a scene can turn the glow behind it down (1 = as set) */
  readonly hazeScene = uniform(1)
  /** 1 = hand-drawn highlights instead of reflections */
  readonly drawn = uniform(0)
  readonly strokeGain = DRAWN_LOOK.gain
  /** how many times per second the drawn lines re-wobble (0 = still) */
  readonly boil = uniform(0)
  /** dirt on the drawn reflections (0 = clean) */
  /** how rough and dirty the painted reflections are: 0 = clean solid paint, 1 = dry-brushed, patchy and speckled */
  readonly grime = DRAWN_LOOK.grime
  /** backlight spilling into the bottom rim of the glass */
  /** how full the globe is: height of the water line as a fraction of the radius (1 or more = full) */
  readonly fill = uniform(1.2) // (past the brim: no air at the top of the glass, however the liquid bobs — seen through, it was a dark band)
  /** a scene can ask for the glass filled at least this full (Willy Wonka: any air at the top shows its spiral's rim) */
  readonly fillMin = uniform(0)
  get fillNow() { return Math.max(this.fill.value, this.fillMin.value) }
  /** direction of "up" for the liquid, world space (set every frame) */
  readonly liquidUp = uniform(new THREE.Vector3(0, 1, 0))
  /** 0 = liquid at rest … 1 = strongly stirred (set every frame) */
  readonly agitation = uniform(0)
  /** how much the view through the globe ripples while the liquid moves */
  readonly shimmerAmt = uniform(0.36)
  /** rise and fall of the whole water level (set every frame) */
  readonly fillBob = uniform(0)
  /** height of the small waves on the surface when it is rough */
  readonly rippleSize = uniform(0.035)
  /** radius of the air bubble across (0 = the globe is completely full) */
  readonly bubbleSize = uniform(0.42)
  private bubbles: THREE.Mesh[] = []
  private yUp = new THREE.Vector3(0, 1, 0)
  private tmpV = new THREE.Vector3()
  readonly spill = uniform(0.82)
  /** refraction of the backdrop through the ball of liquid: 0 = off, 1 = full; and how far away it is */
  readonly backdropRefract = uniform(0.8)
  readonly backdropDist = uniform(30)
  /** how strong a lens the globe is for the backdrop behind it (n − 1; 0.33 = water) */
  readonly backdropLens = uniform(0.33)
  /** vertical brush strokes in the backlight: strength (0 = even glow) and how many across */
  readonly backStrokes = uniform(0.46)
  readonly backStrokeCount = uniform(4.6)
  /** vertical wipe marks on the glass (0 = clean) */
  readonly wipe = uniform(0.08)
  /** how dark the space inside the globe is, behind the scene (drawn look) */
  readonly inkDark = uniform(0.75)
  private paint = uniform(1)
  private frost = uniform(0)
  private baseMat = glossy('#a50f17')
  /** the base and its letters */
  readonly baseTurn = new THREE.Group()
  private letters: { angle: number; level: { value: number }; want: number; age: number }[] = []
  /** flat shading of the base: how much lighter the faces turned aside are, and how bright the edges between faces */
  readonly facetTone = uniform(0.035)
  readonly facetEdge = uniform(0)
  private lastLit = -1
  /** how long a letter takes to soak in, in seconds */
  letterTime = 2.4
  private engraveMat: THREE.MeshStandardNodeMaterial
  private engraveCanvas = document.createElement('canvas')
  private engraveTex: THREE.CanvasTexture
  private whiteout: THREE.Mesh
  private engraveText = ''
  private baseId: BaseId = 'lacquer'
  private inkGlow = 1
  private inkDim = 1
  private matte = false

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(envMap: THREE.Texture, interiorTint: ReturnType<typeof vec3>, backdropAt?: (uv: any) => any) {
    // ---- interior snow ground: mound + skirt hugging the glass ----
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 24; i++) {
      const r = (i / 24) * GLOBE.groundRadius
      pts.push(new THREE.Vector2(r, GLOBE.groundY + (1 - (r * r) / GLOBE.groundRadius ** 2) * GLOBE.moundHeight))
    }
    const a0 = Math.asin(-GLOBE.groundY / GLOBE.innerRadius)
    for (let i = 1; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2 - a0) // the snow bed fills the bowl down to the very bottom
      pts.push(new THREE.Vector2(Math.cos(a) * GLOBE.innerRadius, -Math.sin(a) * GLOBE.innerRadius))
    }
    // lathe profiles run bottom → top so faces point outward
    const ground = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 96), snowSurface(320))
    this.group.add(ground, this.contents)

    // ---- interior haze: warm glow behind the scene, like the reference ----
    const hazeMat = new THREE.MeshBasicNodeMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    })
    // backlight, brushed on in tall vertical strokes when the drawn look is on
    // backStrokeCount = how many strokes fit across; backStrokes = how strongly they break up the light
    const sxb = positionLocal.x.mul(this.backStrokeCount)
    const brush = noise3(vec3(sxb, positionLocal.y.mul(0.7), 4.0)).mul(0.5).add(0.5)
      .mul(noise3(vec3(sxb.mul(2.9), positionLocal.y.mul(1.5), 8.0)).mul(0.35).add(0.75))
    const strokesBack = mix(float(1), smoothstep(0.15, 0.75, brush).mul(1.5).add(0.12), this.drawn.mul(this.backStrokes))
    // In the drawn look the light is a low, narrow pool behind the tree: bright near the ground in the
    // middle, falling to near-darkness toward the top and the sides.
    const pool = positionLocal.x.mul(positionLocal.x).mul(2.6).add(positionLocal.y.add(0.42).pow(2).mul(1.5)).negate().exp()
    const shape = mix(smoothstep(0.9, -0.35, positionLocal.y).mul(1.6).add(0.15), pool.mul(5.5).add(0.04), this.drawn)
    hazeMat.colorNode = interiorTint.mul(facing.pow(2).mul(this.haze).mul(this.hazeScene)).mul(shape).mul(strokesBack)
    // Drawn look: the inside of the globe is its own dark space, so the pool of light reads against
    // black instead of against whatever is behind the globe.
    const darkMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide })
    darkMat.colorNode = color('#000000')
    darkMat.opacityNode = this.drawn.mul(this.inkDark)
    this.cutAbove(darkMat); this.cutAbove(hazeMat)
    const dark = new THREE.Mesh(cutSphere(GLOBE.innerRadius - 0.012, 48, 24), darkMat)
    dark.renderOrder = -1
    this.group.add(dark)

    const haze = new THREE.Mesh(cutSphere(GLOBE.innerRadius - 0.01, 48, 24), hazeMat)
    haze.renderOrder = 0
    this.group.add(haze)

    // ---- air bubble: the globe is not completely full ----
    // A flattened pocket of air pressed against the inside of the glass, plus a few small bubbles
    // that break away from it while the liquid is turbulent. Drawn as bright outlines: an air
    // bubble under glass is clear in the middle and mirrors light at its edge.
    const bubbleMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const bEdge = float(1).sub(facing)
    bubbleMat.colorNode = vec3(bEdge.pow(3).mul(0.7).add(smoothstep(0.55, 0.75, bEdge).mul(smoothstep(0.98, 0.8, bEdge)).mul(0.5)))
    const bubbleGeo = new THREE.SphereGeometry(1, 20, 14)
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(bubbleGeo, bubbleMat)
      b.renderOrder = 3
      this.bubbles.push(b)
      this.group.add(b)
    }

    // ---- blizzard whiteout used to hide the scene swap ----
    const whiteMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    whiteMat.colorNode = color('#f2f4fa')
    // (on a change of scene it wipes across from the side the hand shook it — `wipeDir` ±1 — and clears the same way;
    // 0 = all over at once, as for the other whiteouts)
    const u = positionWorld.x.sub(this.center.x).mul(this.wipeDir)
    const front = mix(float(-1.35), float(1.35), this.storm)
    const rising = smoothstep(front.add(0.35), front.sub(0.35), u)
    const clearing = smoothstep(front.oneMinus().sub(1).sub(0.35), front.oneMinus().sub(1).add(0.35), u) // (the clear edge following on behind)
    const cover = mix(rising, clearing, this.wipeOut)
    // (a ring: how far out from the globe's middle this point is, as seen from the camera — bright toward the edge of the
    // glass, clear in its middle)
    const relW = positionWorld.sub(this.center), toCam = cameraPosition.sub(this.center).normalize()
    const acrossW = relW.sub(toCam.mul(relW.dot(toCam))).length().div(relW.length().max(1e-5)) // (0 at the middle … 1 at the edge, whatever the globe's size)
    const rim = smoothstep(0.45, 0.95, acrossW)
    whiteMat.opacityNode = mix(this.storm, cover, this.wipeDir.abs()).mul(mix(float(0.55), float(0.97), facing)).mul(mix(float(1), rim, this.whiteEdge))
    this.cutAbove(whiteMat)
    this.whiteout = new THREE.Mesh(cutSphere(GLOBE.innerRadius - 0.005, 48, 24), whiteMat)
    this.whiteout.renderOrder = 2
    this.whiteout.visible = false
    this.group.add(this.whiteout)

    // ---- glass: screen-space refraction + studio reflections + painted highlights ----
    // writes depth so the lens (depth of field) focuses on the globe, not on what is behind it
    const glassMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true })
    // --- physically based glass over a water-filled sphere ---
    // 1. Fresnel (Schlick, F0 = 0.04 for glass): how much is mirror reflection vs. seen-through
    const edge = float(1).sub(facing)
    const fres = float(0.04).add(edge.pow(5).mul(0.96))

    // 2. Refraction: bend the view ray at the surface (Snell, water n ≈ 1.33), follow it to the
    //    middle of its chord through the sphere, and look up what is there on screen. The filled
    //    globe therefore works as a lens: the scene inside is magnified and squeezed at the rim.
    const V = positionWorld.sub(cameraPosition).normalize()
    const N = normalWorld
    const toCenter = this.center.sub(positionWorld)
    // Moving liquid is seen through what it does to the view: while it is stirred, the picture
    // seen through the globe ripples.
    const sw = positionWorld.mul(4.5)
    const shimmer = vec2(
      noise3(vec3(sw.x, sw.y.add(time.mul(1.9)), sw.z)),
      noise3(vec3(sw.x.add(7), sw.y, sw.z.sub(time.mul(1.6)))),
    ).mul(this.agitation).mul(this.shimmerAmt).mul(0.012)
    const lookup = (ior: THREE.Node<'float'>) => {
      // toward the rim the glass is given more bending power than water alone has, so whatever
      // stands near the edge is drawn round with the curve of the ball
      const graze = float(1).sub(N.dot(V.negate()).max(0))
      const T = refract(V, N, float(1).div(ior.add(graze.mul(graze).mul(this.edgeRefract))))
      const Q = positionWorld.add(T.mul(max(toCenter.dot(T), 0)))
      const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(Q, 1))
      const ndc = clip.xy.div(clip.w)
      const d = vec2(ndc.x.mul(0.5).add(0.5), ndc.y.mul(-0.5).add(0.5)).sub(screenUV)
      return screenUV.add(d.mul(this.refractMax.div(d.length().max(this.refractMax)))).add(shimmer)
    }
    const ior = this.refract.add(1)
    // The water line. The globe is filled up to `fill` (as a fraction of its radius above the
    // centre); above it is air, which does not act as a lens. The surface stays level against the
    // effective gravity, so it tilts and sloshes as the globe is moved, and it ripples when stirred.
    const rel = positionWorld.sub(this.center)
    // chop: three trains of small waves crossing the surface at different angles and speeds
    const chop = sin(rel.x.mul(13).sub(time.mul(9.5))).mul(0.5)
      .add(sin(rel.z.mul(10).add(rel.x.mul(4)).add(time.mul(7.3))).mul(0.32))
      .add(sin(rel.x.add(rel.z).mul(24).sub(time.mul(14))).mul(0.18))
    const hs = rel.dot(this.liquidUp).sub(this.fillBob).add(chop.mul(this.agitation).mul(this.rippleSize))
    const depth = this.fill.max(this.fillMin).sub(hs) // positive inside the water
    const inAir = smoothstep(0.004, -0.004, depth)
    const waterLine = smoothstep(0.014, 0.003, depth.abs()).mul(0.55)
      .add(smoothstep(0.05, 0.0, depth.max(0)).mul(float(1).sub(inAir)).mul(0.1)) // meniscus glow just inside the water
    // Two media, two refractions. Below the line you look through a ball of liquid: a strong lens
    // that magnifies. Above it there is only the thin glass shell with air behind, which bends
    // nothing except right at the rim. The picture therefore breaks at the water line, the way a
    // straw looks broken in a glass of water.
    const shell = vec2(normalView.x, normalView.y.negate()).mul(edge.pow(4)).mul(-0.02)
    // (one copy of the picture behind, read twice: two viewportSharedTexture() each copy the screen again — the same
    //  picture, at the same moment — while samples of one viewportTexture share its copy)
    const behindTex = viewportTexture()
    const behind = mix(behindTex.sample(lookup(ior)).rgb, behindTex.sample(screenUV.add(shell)).rgb, inAir)

    // The backdrop is far behind the globe, so it must be refracted twice (in, then out of the liquid)
    // and looked up along the ray that leaves the sphere: a ball of liquid turns what is behind it
    // upside-down and shrinks it. Where nothing solid inside the globe is in the way, swap the
    // straight-through backdrop for that refracted one.
    let seen: any = behind
    if (backdropAt) { // (a phone too: without it the ball reads as an empty shell — one more read of the backdrop, cheap)
      // toward the rim the glass is given more bending power than water alone has, so whatever
      // stands near the edge is drawn round with the curve of the ball
      const graze = float(1).sub(N.dot(V.negate()).max(0))
      // (The backdrop has its own lens strength. How much the things inside the globe are bent is a
      // matter of taste and may be set low; what is far behind a ball of water is always turned
      // over and shrunk, and if it were not, the globe would look like an empty shell.)
      const lens = this.backdropLens.add(1)
      const T = refract(V, N, float(1).div(lens.add(graze.mul(graze).mul(this.edgeRefract))))
      const chord = max(toCenter.dot(T), 0).mul(2)
      const E = positionWorld.add(T.mul(chord))
      const Ne = E.sub(this.center).normalize()
      const D0 = refract(T, Ne.negate(), lens)
      const D = mix(T, D0, step(0.001, D0.length())) // total internal reflection → keep going straight
      const F = E.add(D.mul(this.backdropDist))
      const clipF = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(F, 1))
      const uvFar = vec2(clipF.x.div(clipF.w).mul(0.5).add(0.5), clipF.y.div(clipF.w).mul(-0.5).add(0.5))
      const uvMid = lookup(ior)
      const open = step(0.99999, viewportDepthTexture(uvMid).r) // 1 where nothing solid is behind, only the backdrop (the far plane's depth: the picture's alpha cannot tell — the room's see-through layers write it)
      // (only the liquid acts as a lens on the backdrop; through the air it is seen straight)
      const swap = backdropAt(uvFar).sub(backdropAt(uvMid)).mul(open).mul(this.backdropRefract).mul(float(1).sub(inAir)).mul(float(1).sub(this.drawn.mul(this.inkDark))) // (as dark as the inside's own darkness)
      seen = max(behind.add(swap), 0)
    }
    const frosted = mix(seen, seen.mul(0.85).add(0.12), this.frost.mul(edge.pow(1.5)))

    // 4. Reflection of the real HDRI studio; the thick glass wall adds a second, fainter one
    // (the phone tier skips the studio reflections and the dirt: both are at zero in this look, but
    // would still be worked out for every pixel of the glass)
    const lite = QUALITY.tier === 'low' || LITE // (and a phone)
    const env: any = lite ? vec3(0) : pmremTexture(envMap, reflectVector, float(0.0)).rgb
    const inner: any = lite ? vec3(0) : pmremTexture(envMap, reflect(V, N.mul(-1)).mul(-1), float(0.15)).rgb.mul(0.04)
    const rimLine = smoothstep(0.12, 0.0, facing).mul(0.25)
    const rimGlow = vec3(LIGHT.rim as unknown as THREE.Node<'vec3'>).mul(edge.pow(5).mul(0.9)).mul(this.paint)
    // --- "drawn" glass: highlights painted like dry-brush strokes instead of real reflections ---
    // Disc coordinates of the sphere as the viewer sees it: rr = 0 centre → 1 silhouette, ang = angle.
    const rr0 = float(1).sub(facing.mul(facing)).sqrt()
    const ang = atan(normalView.y, normalView.x)
    // the hand never draws a perfect circle: wobble the radius, and let the line "boil" a few times a second
    const boil = floor(time.mul(this.boil))
    const wob = noise3(vec3(cos(ang).mul(1.6), sin(ang).mul(1.6).add(boil.mul(1.7)), 3.1)).mul(0.016) // a slow wander
    const rr = rr0.add(wob)
    // dry brush: bristles leave streaks along the stroke direction (the angle), broken up by noise
    const bristle = (freq: number, seed: number) =>
      // (the pattern is laid round the circle by direction, not by angle, so it has no join at nine o'clock)
      mix(float(0.45), smoothstep(-0.25, 0.35, noise3(vec3(cos(ang).mul(freq * 0.55), rr.mul(90), sin(ang).mul(freq * 0.55).add(boil.mul(0.9)).add(seed)))), fineEnough(rr.mul(90)))
        .mul(smoothstep(-0.5, 0.1, noise3(vec3(cos(ang).mul(freq * 0.15), rr.mul(7), sin(ang).mul(freq * 0.15).add(seed + 5)))))
    // angular lobe: 1 around `centre` (radians), fading over `width`
    const lobe = (centre: number, width: number) => {
      const d = atan(sin(ang.sub(centre)), cos(ang.sub(centre))).abs()
      return smoothstep(width, width * 0.25, d)
    }

    // The edge of the sphere, as in the reference painting: glass is almost invisible, and what
    // shows it is (1) one thin pale contour all the way round, (2) a short soft glow just inside
    // it, (3) a second fainter line on the right where the wall is seen in thickness, (4) a wide
    // hazy film on the left, and (5) one crisp highlight stroke with a dot, upper right.
    const e = 0.004
    const lvl = (r0: number, r1: number) => smoothstep(r0 - e, r0 + e, rr).mul(smoothstep(r1 + e, r1 - e, rr))
    // a line of half-width w around radius r0, soft on both sides
    const line = (r0: number, w: number) => smoothstep(w, 0, rr.sub(r0).abs())
    const right = lobe(-0.15, 1.5)
    const upLeft = lobe(2.5, 1.1)
    const left = lobe(3.05, 1.0)
    const dry = bristle(9, 1).mul(0.5).add(0.5)
    // 1. contour: never quite gone, a little stronger on the right and upper left
    const laid = (k: number, seed: number) => smoothstep(-0.25, 0.4, noise3(vec3(cos(ang).mul(k), sin(ang).mul(k), seed))) // 0…1 round the rim: where a stroke has paint
    const contour = smoothstep(laid(2.3, 3).mul(0.007).add(0.004), 0, rr.sub(0.994).abs()).mul(laid(3.4, 6).mul(0.7).add(0.3)).mul(float(0.07).add(right.mul(0.04)).add(upLeft.mul(0.05)))
    // 2. glow hugging the inside of the contour, fading out within a few percent of the radius
    const glow = smoothstep(0.8, 0.99, rr).pow(2.5)
      .mul(float(0.03).add(right.mul(0.045)).add(left.mul(0.045))).mul(dry.mul(0.4).add(0.6))
    // 3. the thickness of the glass: a soft band a few percent wide just inside the contour, combed
    //    into fine hair-lines that follow the curve, as a dry brush leaves them
    const hair = mix(float(0.5), noise3(vec3(cos(ang).mul(1.9), rr.mul(85), sin(ang).mul(1.9).add(31.0))).mul(0.5).add(0.5), fineEnough(rr.mul(85)))
      .mul(noise3(vec3(cos(ang).mul(5.5), rr.mul(55), sin(ang).mul(5.5).add(37.0))).mul(0.35).add(0.65))
    // (studied on the reference: the band goes all the way round, a mid-dark grey; it is dimmest
    // over the top, fuller on the left at nine and ten o'clock, and it carries three accents — the
    // hot dab at one o'clock, a long soft streak below it running down to three o'clock,
    // and a few white hair-lines low on the left at eight)
    const overTop = lobe(Math.PI / 2, 0.75)
    const nine = lobe(2.9, 0.75)
    const eight = lobe(-2.68, 0.5)
    const rimBand = smoothstep(0.905, 0.945, rr).mul(smoothstep(1.002, 0.982, rr))
    // the band is laid in several overlapping strokes, so its tone comes and goes round the rim
    const wall = rimBand.mul(hair.mul(0.8).add(0.2)).mul(mix(float(0.55), float(1), smoothstep(0.99, 0.955, rr))) // the outer half of the band is the darker
      .mul(laid(1.5, 14).mul(0.8).add(0.35).mul(noise3(vec3(cos(ang).mul(3.3), rr.mul(9), sin(ang).mul(3.3).add(19))).mul(0.35).add(0.75)))
      .mul(float(0.075).add(right.mul(0.03)).add(nine.mul(0.045)).add(eight.mul(0.05))).mul(overTop.mul(-0.5).add(1))
    const lowRight = lobe(0.28, 0.5) // measured: from just under the dab down to three o'clock, on the inner half of the band
    const streak = smoothstep(float(0.017).mul(lowRight.add(0.25)).mul(laid(4.1, 23).mul(0.6).add(0.45)), 0, rr.sub(0.936).abs().add(noise3(vec3(cos(ang).mul(14), rr.mul(30), sin(ang).mul(14))).mul(0.004))).mul(lowRight).mul(hair.mul(0.65).add(0.35)).mul(0.3)
    const whiteHairs = smoothstep(0.925, 0.94, rr).mul(smoothstep(0.985, 0.965, rr)).mul(hair.pow(3)).mul(eight).mul(0.5)
    // 4. hazy film on the left: wide, very soft, streaked along the curve
    const milk = smoothstep(0.7, 0.975, rr0).mul(left).mul(bristle(5, 6).mul(0.45).add(0.55)).mul(0.04)
    // 4b. a light going round the globe: somewhere out of the picture a lamp circles it slowly, and
    //     its reflection travels along the rim of the glass — a thin bright dry-brushed line right on the edge, and a short, fainter answer on the opposite side where the light comes
    //     out through the glass again. It breathes a little as it goes.
    const lampA = time.mul(this.lampSpeed)
    const toLamp = (offset: number, width: number) => smoothstep(width, 0, atan(sin(ang.sub(lampA).sub(offset)), cos(ang.sub(lampA).sub(offset))).abs())
    const breath = time.mul(0.9).sin().mul(0.2).add(0.8)
    const lampArc = smoothstep(0.013, 0, rr.sub(0.968).abs()).mul(2.0).mul(toLamp(0, 0.5).pow(1.5)).mul(bristle(4.1, 31).mul(0.6).add(0.4))
      .add(smoothstep(0.93, 0.985, rr0).mul(toLamp(0, 0.6)).mul(0.08))
      .add(smoothstep(0.008, 0, rr.sub(0.965).abs()).mul(toLamp(Math.PI, 0.36)).mul(0.6))
    const outer = contour.add(glow).add(wall).add(milk).add(streak).add(whiteHairs).add(lampArc.mul(breath).mul(this.lamp))
    // 5. the highlight: one short hot dab sitting on that band at one o'clock, with a soft halo
    const taper = lobe(0.94, 0.07)
    const glint = smoothstep(float(0.0105).mul(taper.add(0.2)), 0, rr.sub(0.956).abs()).mul(taper).mul(1.15)
      .add(line(0.956, 0.035).mul(lobe(0.94, 0.2)).mul(0.1))
    // a short faint answer to it, lower left
    const crescent = float(0)
    const counter = line(0.94, 0.006).mul(lobe(-2.4, 0.35)).mul(bristle(11, 4)).mul(0.1)
    // a little dirt, on the reflections only: the film is worn through in patches and flecked
    // Painted reflections are never solid. The brush was half dry, so the paint lies in streaks
    // along the stroke with the dark showing through; it is thinner in patches; and it is pocked
    // with specks where it did not take or dirt has settled. (See `roughPaint`.)
    const grimy = roughPaint(vec2(cos(ang), sin(ang)).mul(1.0), rr, 1.0, this.grime)
    // The backlight spills into the thick glass at the bottom of the sphere: a bright line hugging the
    // lower rim (strongest lower-left) with a soft glow rising from it. Bright enough to bloom.
    const low = lobe(-1.95, 1.15)
    const spillLine = lvl(0.978, 0.998).mul(low).mul(0.3)
    const spillGlow = smoothstep(0.6, 0.98, rr0).mul(lobe(-1.75, 1.0)).mul(0.3)
    const spill = spillLine.add(spillGlow).mul(this.spill)
    const strokes = outer.add(crescent).add(glint).add(counter).mul(grimy).add(spill).add(waterLine)

    // the body of the glass: darker toward the edge, with tall vertical smears as if wiped with a rag
    const smear = noise3(vec3(screenUV.x.mul(screenSize.x).div(screenSize.y).mul(34), screenUV.y.mul(1.6), 9.0))
    const wiped = smoothstep(0.0, 0.9, smear).mul(this.wipe).mul(this.drawn).oneMinus()

    // the band at the rim is thick glass seen edge-on: it lets less of the world through, so it
    // reads as a dark grey ring whatever is behind it
    glassMat.colorNode = this.mist.applyTo(frosted, positionLocal).mul(this.tint).mul(mix(float(1).sub(fres), float(1), this.drawn)).mul(wiped).mul(rimBand.mul(-0.5).mul(this.drawn).add(1))
      .add(env.mul(fres).mul(this.envI).mul(this.envScale))
      .add(inner.mul(this.envI).mul(this.envScale))
      .add(vec3(rimLine).mul(this.drawn.oneMinus()))
      .add(rimGlow)
      .add(vec3(strokes).mul(this.drawn).mul(this.strokeGain))
      .add(vec3(this.scratches.node(positionLocal)).mul(edge.mul(0.6).add(0.4))) // (scratches catch the light, most toward the rim)
      .add(vec3(this.prints.node(positionLocal)).mul(edge.mul(0.8).add(0.2))) // (and the fingerprints, toward the rim most)
    glassMat.fog = false
    this.cutAbove(glassMat) // (broken: nothing of it above the jagged line the break left)
    const glass = new THREE.Mesh(cutSphere(GLOBE.radius, 96, 48), glassMat)
    this.mist.mesh = glass
    glass.renderOrder = 4
    glass.visible = !TEST.noglass // (?noglass: timing it on a phone)
    this.group.add(glass)

    // ---- stepped lacquer base ----
    // collar ring → rounded bulging band → foot (top to bottom)
    // (studied on the reference: right under the glass sit two thin rings like stacked beads, then
    // one big rounded body, a tight waist, and a short spreading foot)
    const profile = [
      [0, -0.66], [0.71, -0.66],
      [0.742, -0.667], [0.758, -0.684], [0.742, -0.701], // first bead
      [0.728, -0.706],
      [0.752, -0.713], [0.772, -0.732], [0.752, -0.751], // second bead
      [0.738, -0.757],
      [0.79, -0.772], [0.84, -0.82], [0.862, -0.89], [0.846, -0.96], [0.8, -1.005], // the body
      [0.784, -1.014], // waist
      [0.812, -1.024], [0.868, -1.046], [0.884, -1.08], [0.872, -1.108], [0, -1.12], // foot
    ].map(([x, y]) => new THREE.Vector2(x * BASE_FIT, y)).reverse()
    // the rings are rounded: a smooth curve through the points, keeping the flat top and bottom
    const through = new THREE.CatmullRomCurve3(profile.slice(1, -1).map((p) => new THREE.Vector3(p.x, p.y, 0)), false, 'centripetal') // (this kind does not overshoot into loops)
    const rounded = [profile[0], ...through.getPoints(110).map((p) => new THREE.Vector2(p.x, p.y)), profile[profile.length - 1]]
    // Drawn base lighting: soft grey strokes where each ring turns up toward the glowing globe,
    // dragged horizontally like a dry brush. Not a reflection — it never changes with the surroundings.
    // Reflections on the base, done the way a real varnished, faceted object behaves:
    //  - HOW BRIGHT a face is comes from which way it is turned. The light stays where it is, so
    //    as the globe turns each face brightens as it swings toward the light and dims as it
    //    leaves; nothing slides across the base like a picture projected onto it.
    //  - WHAT THE MARK LOOKS LIKE — where the stroke wanders, where it breaks, how rough it is —
    //    belongs to the surface: it is worn into the varnish and turns with the base.
    const ring = positionLocal.y // which ring we are on
    const t = normalView.y // 0 where a ring faces us, 1 where it faces up: the "shoulder" coordinate
    const rim2 = vec2(positionLocal.x, positionLocal.z).normalize() // a point's place round the base, fixed to the base
    // Which way the surface is turned: −1 left … 0 at us … 1 right. A real base has slightly eased
    // edges, so this is part the flat face (a clear step from face to face) and part the round
    // form underneath (so light also travels across a face instead of switching on and off).
    const roundTurn = transformNormalToView(vec3(rim2.x, 0, rim2.y)).x
    const turn = mix(normalView.x, roundTurn, 0.5)
    // each of the flat sides gets its own faint tone — the ones turned toward the light behind are
    // a touch lighter — so the facets read even though the base is black
    // Flat shading, pushed: every face is one even tone set by which way it is turned — the face
    // looking at us is the darkest, each one further round a clear step lighter, as if lit from
    // behind and to the side — and the upright edges where two faces meet carry a thin pale line.
    const turned = normalView.x.abs()
    const faceTone = turned.pow(1.3).mul(this.facetTone).add(normalView.x.mul(0.5).add(0.5).mul(turned).mul(this.facetTone).mul(0.5))
    const across = atan(positionLocal.x, positionLocal.z).div((Math.PI * 2) / BASE_SIDES).add(0.5).fract() // 0…1 across one face
    const toEdge = across.min(across.oneMinus()) // 0 on an edge, 0.5 mid-face
    const seam = smoothstep(fwidth(across).mul(1.2).add(0.007), 0, toEdge).mul(this.facetEdge)
    const facet = faceTone.add(seam).add(smoothstep(0.6, 1.0, normalView.z).mul(0.006))
    // the same half-dry, speckled paint as on the glass
    this.baseMat.emissiveNode = (vec3 as any)(drawnReflection(ring, rim2, t, turn, this.grime).add(facet)).mul(this.drawn).mul(this.strokeGain)
    // thirteen flat sides instead of a round turning. The faces are given true flat normals in the
    // geometry itself (not worked out per pixel, which leaves ragged seams along the edges).
    const prism = new THREE.LatheGeometry(rounded, BASE_SIDES).toNonIndexed()
    prism.rotateY(-Math.PI / BASE_SIDES) // so that a face, not a corner, looks straight at the viewer
    {
      // Normals: across a face they are flat (every point of a face looks the same way sideways),
      // but up and down they follow the roundness of the rings, so light rolls softly over each
      // bead instead of snapping from strip to strip.
      const pos = prism.getAttribute('position')
      const nor = prism.getAttribute('normal')
      const step = (Math.PI * 2) / BASE_SIDES
      for (let i = 0; i < pos.count; i += 3) {
        const cxm = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
        const czm = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3
        const face = Math.round(Math.atan2(cxm, czm) / step) * step
        for (let k = i; k < i + 3; k++) {
          const out = Math.hypot(nor.getX(k), nor.getZ(k))
          nor.setXYZ(k, Math.sin(face) * out, nor.getY(k), Math.cos(face) * out)
        }
      }
      nor.needsUpdate = true
    }
    const base = new THREE.Mesh(prism, this.baseMat)
    base.visible = SHOW_BASE
    this.baseTurn.add(base)
    this.group.add(this.baseTurn)

    // One letter of the word on each of the thirteen faces, reading left to right round the base
    // with the first letter in front (so the S is cut where it is seen, and the globe then turns one
    // face for each letter after it). They are absent until their key is pressed (see lightLetter).
    {
      const apothem = 0.863 // how far the faces of the wide band are from the axis
      const size = 0.105
      for (let i = 0; i < WORD.length; i++) {
        const cv = document.createElement('canvas')
        cv.width = cv.height = 160
        const ctx = cv.getContext('2d')!
        ctx.font = '500 92px Didot, "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        // Engraved: the letter is cut into the base. Its floor is pale, the wall on the upper left
        // is in shadow, and the far lip on the lower right catches a line of light.
        const glyph = WORD[i].toUpperCase()
        const CUT = 4
        // (a letter, or the circle between the words: a ring the letters' weight)
        const cut = (x: number, y: number) => { if (glyph !== '•') { ctx.fillText(glyph, x, y); return } ctx.beginPath(); ctx.arc(x, y - 4, 19, 0, Math.PI * 2); ctx.arc(x, y - 4, 11, 0, Math.PI * 2, true); ctx.fill() }
        ctx.fillStyle = '#f4f4f4'
        cut(80, 86)
        ctx.globalCompositeOperation = 'source-atop' // from here on, only inside the letter
        ctx.fillStyle = '#1c1c1c'
        ctx.fillRect(0, 0, 160, 160)
        ctx.fillStyle = '#f4f4f4'
        cut(80 + CUT, 86 + CUT) // the floor, leaving the shadowed wall along the upper left
        ctx.globalCompositeOperation = 'destination-over' // and behind it
        ctx.globalAlpha = 0.6
        ctx.fillStyle = '#ffffff'
        cut(80 + CUT * 0.6, 86 + CUT * 0.6) // the lit lip
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
        const tex = new THREE.CanvasTexture(cv)
        tex.colorSpace = THREE.SRGBColorSpace
        const level = uniform(0)
        const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
        const t = texture(tex)
        // Ink: the letter is not faded in, it soaks in. A blot starts in the middle of the face and
        // spreads with a ragged edge, and the letter shows wherever the ink has reached.
        const q = uv().sub(0.5).mul(2)
        const rag = texNoise(vec3(q.x.mul(5).add(i * 3.1), q.y.mul(5), 1.0)).mul(0.3)
          .add(texNoise(vec3(q.x.mul(15), q.y.mul(15).add(i * 1.7), 4.0)).mul(0.14))
        const soaked = smoothstep(0, 0.07, level.mul(2.0).sub(0.45).sub(q.length().add(rag)))
        mat.colorNode = t.rgb
        mat.opacityNode = t.a.mul(soaked)
        mat.fog = false
        const a = (i * Math.PI * 2) / BASE_SIDES
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat)
        m.position.set(Math.sin(a) * (apothem + 0.004), -0.89, Math.cos(a) * (apothem + 0.004))
        m.rotation.y = a
        m.renderOrder = 5
        this.baseTurn.add(m)
        this.letters.push({ angle: a, level, want: 0, age: 0 })
      }
    }

    // engraving band on the tall middle ring
    this.engraveCanvas.width = 2048
    this.engraveCanvas.height = 256
    this.engraveTex = new THREE.CanvasTexture(this.engraveCanvas)
    this.engraveTex.colorSpace = THREE.SRGBColorSpace
    this.engraveTex.anisotropy = 8
    this.engraveMat = new THREE.MeshStandardNodeMaterial({
      map: this.engraveTex, emissiveMap: this.engraveTex, emissive: '#ffffff',
      transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.6,
    })
    const band = [new THREE.Vector2(0.848, -0.93), new THREE.Vector2(0.836, -0.82)]
    const engraving = new THREE.Mesh(new THREE.LatheGeometry(band, 64, -Math.PI * 0.36, Math.PI * 0.72), this.engraveMat)
    engraving.visible = false // the reference base is plain: no lettering
    this.group.add(engraving)
  }

  setGlass(id: GlassId) {
    const g = GLASS[id] ?? GLASS.clear
    this.tint.value.set(g.tint)
    this.refract.value = g.refract
    this.envI.value = g.env
    this.paint.value = g.paint
    this.frost.value = g.frost
  }

  setBase(id: BaseId) {
    this.baseId = BASE[id] ? id : 'lacquer'
    const b = BASE[this.baseId]
    this.baseMat.color.set(b.color)
    this.baseMat.roughness = b.roughness
    this.baseMat.metalness = b.metal ? 1 : 0
    this.baseMat.clearcoat = b.metal ? 0 : 1
    if (this.matte) {
      this.baseMat.color.set('#000000')
      this.baseMat.roughness = 1
      this.baseMat.metalness = 0
      this.baseMat.clearcoat = 0
    }
    this.baseMat.envMapIntensity = this.matte ? 0 : 1
    this.inkGlow = b.inkGlow
    this.engraveMat.emissiveIntensity = b.inkGlow * this.inkDim
    this.drawEngraving()
  }

  setEngraving(text: string) {
    this.engraveText = text.toUpperCase()
    this.drawEngraving()
  }

  /** Mood can fade the engraving so it does not compete with the scene. */
  setInkDim(v: number) {
    this.inkDim = v
    this.engraveMat.emissiveIntensity = this.inkGlow * v
    this.engraveMat.opacity = v
  }

  /** Flat black cut-out base: no reflections, no gloss. */
  setMatte(on: boolean) {
    if (on === this.matte) return
    this.matte = on
    this.setBase(this.baseId)
  }

  /**
   * Place the air bubble. `dir` = where "up" is inside the glass (unit vector, glass frame),
   * `turbulence` = how stirred the liquid is (small bubbles break away while it is high).
   */
  /**
   * A key was pressed: light the next face of the base that carries that letter. Returns the angle
   * round the base at which the (next) one sits, so the globe can be turned to show it, or null if
   * the letter is not in the word.
   */
  lightLetter(key: string) {
    const hits = [...WORD].map((ch, i) => (ch === key ? i : -1)).filter((i) => i >= 0)
    if (!hits.length) return null
    // a letter that comes twice: each press brings its next face round
    const next = hits.find((i) => this.letters[i].want === 0) ?? hits[(hits.indexOf(this.lastLit) + 1) % hits.length]
    // one press, one face: a letter that comes twice has to be typed twice
    if (!this.letters[next].want) this.letters[next].age = 0
    this.letters[next].want = 1
    this.lastLit = next
    this.ringCircles()
    return this.letters[next].angle
  }

  /** each word typed in full: the circles after it cut in by themselves */
  private ringCircles() {
    let from = 0
    for (let i = 0; i < WORD.length; i++) {
      if (WORD[i] !== '•') continue
      const done = i > from ? this.letters.slice(from, i).every((l) => l.want === 1) : this.letters[i - 1]?.want === 1
      if (done && !this.letters[i].want) { this.letters[i].want = 1; this.letters[i].age = 0 }
      if (i > from) from = i + 1; else from++
    }
  }

  /** how many letters are lit (the circles not counted): the tune's next note */
  get typed() { return this.letters.filter((l, i) => l.want === 1 && WORD[i] !== '•').length }

  /** the base wiped clean: every letter gone again, ready to be typed anew */
  clearLetters() { for (const l of this.letters) { l.want = 0; l.age = 0; l.level.value = 0 } this.lastLit = -1 }

  /** has every letter of the word been lit? */
  get wordDone() {
    return this.letters.every((l) => l.want === 1)
  }

  /** letters soaking in (see the ink in their material) */
  updateLetters(dt: number) {
    for (const l of this.letters) {
      if (!l.want) continue
      l.age += dt
      const k = Math.min(1, l.age / Math.max(0.05, this.letterTime))
      l.level.value = 1 - (1 - k) ** 2 // quick at first, creeping into the last corners
    }
  }

  updateBubble(dir: THREE.Vector3, turbulence: number, time: number) {
    const size = this.bubbleSize.value
    const main = this.bubbles[0]
    // with a visible water line the air sits above it; the single bubble is for a full globe
    main.visible = size > 0.001 && this.fillNow >= 0.99
    const R = GLOBE.innerRadius
    // flattened against the glass: wide across, shallow in depth
    const depth = size * 0.42
    main.position.copy(dir).multiplyScalar(R - depth * 0.85)
    main.quaternion.setFromUnitVectors(this.yUp, dir)
    const wob = 1 + Math.sin(time * 9) * 0.05 * Math.min(1, turbulence * 3)
    main.scale.set(size * wob, depth / wob, size * wob)
    // small bubbles: scattered around the main one, shrinking back into it as the liquid calms
    const spread = Math.min(1, turbulence * 2.5)
    for (let i = 1; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]
      b.visible = main.visible && spread > 0.03
      const a = i * 2.4 + time * (0.6 + i * 0.2)
      this.tmpV.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(main.quaternion).multiplyScalar(size * (1.3 + i * 0.5) * spread)
      this.tmpV.add(dir).normalize()
      const s = size * (0.3 - i * 0.045) * spread
      b.position.copy(this.tmpV).multiplyScalar(R - s * 0.9)
      b.scale.setScalar(s)
    }
  }

  setStorm(v: number) {
    this.storm.value = v
    this.whiteout.visible = v > 0.001
  }

  private drawEngraving() {
    const c = this.engraveCanvas
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    if (this.engraveText) {
      let size = 132
      const fit = () => {
        ctx.font = `600 ${size}px "Helvetica Neue", Arial, sans-serif`
        ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${size * 0.16}px`
      }
      fit()
      while (ctx.measureText(this.engraveText).width > c.width * 0.9 && size > 40) {
        size -= 4
        fit()
      }
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = BASE[this.baseId].ink
      ctx.fillText(this.engraveText, c.width / 2, c.height / 2 + 6)
    }
    this.engraveTex.needsUpdate = true
  }
}
