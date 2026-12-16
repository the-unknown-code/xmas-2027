import * as THREE from 'three/webgpu'
import { color, float, fract, instanceIndex, instancedBufferAttribute, hash, normalView, positionLocal, positionViewDirection, screenUV, sin, smoothstep, step, time, uniform, vec3, viewportSharedTexture } from 'three/tsl'
import { NeverBook } from './never-book'
import { mix as mixN } from 'three/tsl'

/** the NeverEnding Story's colours by hand (once the Méliès print has been, E35: the moon's cord pulled there): the
 *  hourglass's wood a warm brown and its sand gold, the candles' wax a warm ivory and their flames orange, the paper frog green — how much, how
 *  long it takes to come (s). `k`: how far in */
export const NEVER_COLOUR = { strength: 0.9, fadeIn: 1.5, k: uniform(0) }
/** a grey turned to a colour, its brightness kept, by NEVER_COLOUR */
export const neverTint = (grey: any, rgb: [number, number, number]) => {
  const l = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  return mixN(grey, vec3(grey.dot ? grey.dot(vec3(0.2126, 0.7152, 0.0722)) : grey).mul(vec3(rgb[0] / l, rgb[1] / l, rgb[2] / l)), NEVER_COLOUR.k)
}
import { LIGHT } from '../../render/materials'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the hourglass on the library floor: where it stands and how big it is (× the globe's radius), how long its sand
 *  takes to run through (s; it runs once, and stays run out), and its glass's shine and clarity */
export const HOURGLASS = {
  x: 0.95, z: 0.8, size: 0.55, run: 150,
  // its materials: the glass (as the globe's: how much it bends what is behind it, its tint, the rim's brightness and
  // the frost at its edges), the wood's tone, the sand's tone
  shine: uniform(1), clear: uniform(0.08), bend: uniform(0.035), tint: uniform(color('#ffffff')), frost: uniform(0.25),
  wood: uniform(1), sand: uniform(1),
  // the wood's polish: how much it reflects (a highlight of the key light and a sheen where it turns away) and how sharp
  woodShine: uniform(0.3), woodGloss: uniform(30),
}

const NECK = 0.5 // (the waist, up the glass)
const TOP = 0.92, BOT = 0.08 // (where the glass meets the wooden ends)
const R = 0.228 // (the bulbs' widest)
/** the glass's outline: radius at height y — two rounded bulbs, pinched to a thin waist */
const glassR = (y: number) => {
  // (each bulb as in the old glass: from the thin waist a long flaring taper, full and round at its widest a little
  // past half-way, then drawing in to a rounded shoulder and a short collar into the wood)
  const u = y >= NECK ? (y - NECK) / (TOP - NECK) : (NECK - y) / (NECK - BOT)
  const neck = 0.02
  if (u < 0.58) return neck + (R - neck) * Math.pow(Math.sin((Math.PI / 2) * (u / 0.58)), 1.6)
  if (u < 0.93) return R - (R - 0.168) * Math.pow((u - 0.58) / 0.35, 2.2)
  return 0.168 - (u - 0.93) * 0.6 // (the collar)
}
/** how much of a bulb the sand fills when it is all on one side: not to the top, as in a real glass */
const FILL = 0.6
const N = 48
const SLOPE = 0.72 // (the pile's sides: height per width — the angle a heap of sand rests at)
const ri = (y: number) => Math.max(0.004, glassR(y) - 0.008) // (inside the glass)
/** a bulb's whole volume (without π), for the sand's share of it */
const BULB = (() => { let v = 0; for (let i = 0; i < 200; i++) { const y = NECK + ((i + 0.5) / 200) * (TOP - NECK); v += ri(y) ** 2 * ((TOP - NECK) / 200) } return v })()
/** sand heaped in the bottom bulb up to a cone of apex `ya`: how much it holds (without π) */
const pileVolume = (ya: number) => {
  let v = 0
  const n = 60, dy = (ya - BOT) / n
  for (let i = 0; i < n; i++) { const y = BOT + (i + 0.5) * dy, r = Math.min(ri(y), (ya - y) / SLOPE); v += r * r * dy }
  return v
}
/** the apex of the cone that holds this much sand (found by halving) */
const apexFor = (vol: number) => {
  let lo = BOT, hi = NECK - 0.02
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (pileVolume(m) < vol) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** where a cone of apex `ya` meets the glass (or the floor): its base's radius */
const pileFoot = (ya: number) => {
  if ((ya - BOT) / SLOPE <= ri(BOT + 0.001)) return (ya - BOT) / SLOPE
  let lo = BOT, hi = ya
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if ((ya - m) / SLOPE > ri(m)) lo = m; else hi = m }
  return (ya - (lo + hi) / 2) / SLOPE
}
/** the sand's volume (a share of a bulb) from the waist up to height y, inside the glass — to find the level that holds
 *  a given amount of sand, as a real one fills and empties (fast through the narrow parts, slow through the wide) */
const table = (() => {
  const v: number[] = [0]
  for (let i = 1; i <= N; i++) { const y0 = NECK + ((i - 1) / N) * (TOP - NECK), y1 = NECK + (i / N) * (TOP - NECK), r = glassR((y0 + y1) / 2) - 0.008; v.push(v[i - 1] + r * r * (y1 - y0)) }
  return v.map((x) => x / v[N])
})()
/** how far from the waist (0 … 1 of a bulb's height) sand of this share of the bulb comes up to */
const levelFor = (share: number) => {
  for (let i = 1; i <= N; i++) if (table[i] >= share) { const a = table[i - 1], b = table[i]; return (i - 1 + (share - a) / Math.max(1e-6, b - a)) / N }
  return 1
}

/**
 * A real hourglass, turned and blown as an old one is: two bulbs of thin clear glass, full and round, pinched to a narrow
 * waist, held between two thick turned wooden ends with a raised band round each, by three baluster spindles. Its
 * sand fills a bulb three-fifths of the way, as in a real glass. The sand runs slowly — a thin thread through the
 * waist, flickering grain by grain; above, its surface sinks with a little funnel at the middle where it drains; below,
 * a cone heaps up at the angle sand rests at and spreads as it grows. The levels follow the bulbs' real volume, so the
 * sand drops slowly while the bulb is wide and quickly near the waist. Once it has run out, it rests; it is not turned.
 * The glass is drawn as the globe's own: nearly clear face-on, bright where it turns away at the edges, with a long
 * highlight from the key light down each bulb.
 */
export class Hourglass {
  readonly group = new THREE.Group()
  private left = 1 // (sand still in the top bulb: 1 … 0)
  private topLevel = uniform(0.4)
  private apex = uniform(BOT) // (the tip of the heap below)
  private topCap: THREE.Mesh // (the top surface: sinking at the middle, where it drains)
  private pileCap: THREE.Mesh // (the heap's surface: a cone)
  private grains!: THREE.Sprite
  private grainAt = new THREE.InstancedBufferAttribute(new Float32Array(24 * 4), 4)
  private grainT = Array.from({ length: 24 }, (_, i) => i / 24)
  private done = false
  /** the last grain has fallen */
  onDone: (() => void) | null = null
  private stream: THREE.Mesh
  private at = new THREE.Vector3()
  private radius = 1

  constructor() {
    const wood = NeverBook.look(0.5, 0.55, 0.05, 0.06)
    wood.side = THREE.DoubleSide // (turned shapes: drawn from both sides, so no face goes missing)
    { // polished: the key light caught in a highlight, and a sheen at the edges where the wood turns away
      const n = normalView, v = positionViewDirection
      const hl = n.dot(v.add(LIGHT.keyDir as any).normalize()).max(0).pow(HOURGLASS.woodGloss)
      const sheen = float(1).sub(n.dot(v).abs()).pow(3)
      wood.colorNode = neverTint((wood.colorNode as any).mul(HOURGLASS.wood), [0.5, 0.28, 0.13]).add(hl.add(sheen.mul(0.35)).mul(HOURGLASS.woodShine))
    }
    // the ends: turned, with a bead and a cove
    const endProf = [[0.001, 0], [0.34, 0], [0.352, 0.008], [0.352, 0.03], [0.34, 0.036], [0.345, 0.042], [0.345, 0.052], [0.33, 0.058], [0.3, 0.062], [0.29, 0.07], [0.25, 0.074], [0.205, 0.08], [0.001, 0.08]] // (a thick rim with a raised band round it, stepping in to the glass)
    const end = new THREE.LatheGeometry(endProf.map(([a, b]) => new THREE.Vector2(a, b)), 40)
    const bottom = new THREE.Mesh(end, wood), top = new THREE.Mesh(end, wood)
    top.rotation.x = Math.PI; top.position.y = 1
    this.group.add(bottom, top)
    // the spindles: turned, a bulb and rings along each
    const spProf = [[0.001, 0], [0.03, 0], [0.03, 0.025], [0.02, 0.035], [0.026, 0.05], [0.016, 0.07], [0.022, 0.13], [0.036, 0.22], [0.03, 0.3], [0.017, 0.36], [0.026, 0.395], [0.017, 0.405], [0.03, 0.42], [0.017, 0.435], [0.026, 0.445], [0.017, 0.48], [0.03, 0.54], [0.036, 0.62], [0.022, 0.71], [0.016, 0.77], [0.026, 0.79], [0.02, 0.805], [0.03, 0.815], [0.03, 0.84], [0.001, 0.84]]
    const spindle = new THREE.LatheGeometry(spProf.map(([a, b]) => new THREE.Vector2(a, b)), 10)
    for (let i = 0; i < 4; i++) { // (four, square to the room: two seen either side of the glass, as in an old one)
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, m = new THREE.Mesh(spindle, wood)
      m.position.set(Math.cos(a) * 0.29, BOT, Math.sin(a) * 0.29); this.group.add(m)
    }
    // the sand: the inside of each bulb, cut off at its level — the top with a funnel at its middle, the bottom a cone at
    // the angle sand rests at (what lies above the cut is not drawn; the inside walls show as the body of the sand)
    const sandProf = (from: number, to: number) => Array.from({ length: 33 }, (_, i) => { const y = from + ((to - from) * i) / 32; return new THREE.Vector2(Math.max(0.001, glassR(y) - 0.008), y) })
    const sandMat = (top: boolean) => {
      const m = NeverBook.look(0.25, 0.1, 0.12, 0.42)
      m.side = THREE.DoubleSide
      m.colorNode = neverTint((m.colorNode as any).mul(HOURGLASS.sand), [0.88, 0.58, 0.2]).mul(mixN(float(1), float(0.8), NEVER_COLOUR.k))
      const r = positionLocal.xz.length(), y = positionLocal.y
      const cut = top
        ? float(NECK).add(this.topLevel.mul(TOP - NECK)).sub(smoothstep(0.09, 0, r).mul(0.035).mul(this.topLevel.greaterThan(0.02).select(1, 0))) // (sinking at the middle, where it drains)
        : this.apex.sub(r.mul(SLOPE)) // (a cone, at the angle sand rests)
      m.opacityNode = step(y, cut) // (above its level, not drawn)
      m.alphaTest = 0.5
      return m
    }
    const topSand = new THREE.Mesh(new THREE.LatheGeometry(sandProf(NECK + 0.004, TOP - 0.01), 40), sandMat(true))
    const botSand = new THREE.Mesh(new THREE.LatheGeometry(sandProf(BOT + 0.01, NECK - 0.004).reverse(), 40), sandMat(false))
    // the thread through the waist: thin, flickering grain by grain as it falls
    const sm = NeverBook.look(0.2, 0, 0.1, 0.42)
    sm.colorNode = neverTint(sm.colorNode as any, [0.9, 0.5, 0.08]) // (the thread a deeper gold: so thin, it blends with what is behind it)
    const grain = fract(sin(positionLocal.y.mul(173).add(time.mul(-31))).mul(4375.5))
    sm.opacityNode = mixN(smoothstep(0.25, 0.7, grain).mul(0.6).add(0.4), smoothstep(0.25, 0.7, grain).mul(0.25).add(0.75), NEVER_COLOUR.k)
    sm.transparent = true
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6, 1, true), sm)
    // the glass, made as the globe's is: what is behind it seen through it — bent more toward its edges, where the glass
    // turns away — tinted, frosted a little at the edges; mirror-bright by Fresnel where it turns away; a fine bright
    // rim where it is seen edge-on; and the key light's highlight
    const g = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    const facing = normalView.dot(positionViewDirection).abs(), edge = float(1).sub(facing)
    const fres = float(0.04).add(edge.pow(5).mul(0.96))
    const behind = viewportSharedTexture(screenUV.add(normalView.xy.mul(HOURGLASS.bend).mul(edge.pow(1.5)))).rgb
    const frosted = behind.mul(HOURGLASS.tint).mul(float(1).sub(HOURGLASS.frost.mul(edge.pow(1.5)))).add(HOURGLASS.frost.mul(edge.pow(1.5)).mul(0.12))
    const rimLine = smoothstep(0.12, 0.0, facing).mul(0.35)
    const hl = (LIGHT.keyDir as any)
    const spec = normalView.dot(positionViewDirection.add(hl).normalize()).abs().pow(80)
    g.colorNode = frosted.mul(float(1).sub(fres)).add(vec3(fres.add(rimLine).add(spec.mul(1.2)).mul(HOURGLASS.shine))).add(HOURGLASS.clear.mul(0.2))
    g.opacityNode = float(1)
    const glassProf = Array.from({ length: 65 }, (_, i) => { const y = BOT + ((TOP - BOT) * i) / 64; return new THREE.Vector2(glassR(y), y) })
    const glass = new THREE.Mesh(new THREE.LatheGeometry(glassProf, 48), g)
    glass.renderOrder = 6
    // the surfaces of the sand: the top's a shallow funnel, the heap's a cone — closed, so the sand reads solid
    const capMat = NeverBook.look(0.25, 0.1, 0.12, 0.42); capMat.side = THREE.DoubleSide
    capMat.colorNode = neverTint((capMat.colorNode as any).mul(HOURGLASS.sand).mul(1.08), [0.88, 0.58, 0.2]).mul(mixN(float(1), float(0.8), NEVER_COLOUR.k)) // (its top catches a little more light)
    this.topCap = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), capMat); this.topCap.rotation.x = Math.PI
    this.pileCap = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), capMat)
    // the falling grains: a few at a time, quickening as they fall
    const gm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const ga = instancedBufferAttribute(this.grainAt) as any
    gm.positionNode = ga.xyz
    gm.scaleNode = ga.w.mul(hash(float(instanceIndex).mul(3.3)).mul(0.5).add(0.6)).mul(0.011)
    gm.colorNode = neverTint(vec3(0.55).mul(HOURGLASS.sand), [0.9, 0.5, 0.08])
    gm.opacityNode = float(0.95)
    this.grains = new THREE.Sprite(gm); this.grains.count = 24; this.grains.frustumCulled = false
    this.group.add(topSand, botSand, this.topCap, this.pileCap, this.stream, this.grains, glass)
    mergeByMaterial(this.group, new Set(this.group.children.filter((c) => (c as THREE.Mesh).material !== wood))) // (its two ends and four spindles: one draw)
    this.group.name = 'hourglass'
    this.pose()
  }

  /** stood where the room is (its floor point); the sand starts again from the top */
  place(floor: THREE.Vector3, radius: number) { this.at.copy(floor); this.radius = radius; this.left = 1; this.done = false }

  update(dt: number) {
    const C = HOURGLASS
    if (this.left > 0) this.left = Math.max(0, this.left - dt / Math.max(5, C.run))
    else if (!this.done) { this.done = true; this.onDone?.() }
    this.fall(dt)
    this.pose()
    this.group.position.set(this.at.x + C.x * this.radius, this.at.y, this.at.z + C.z * this.radius)
    this.group.scale.setScalar(C.size * this.radius)
  }

  /** the sand where the time says: each level found from the bulb's real volume */
  private pose() {
    const has = this.left > 0.0005
    this.topLevel.value = has ? levelFor(this.left * FILL) : -0.1
    const ya = apexFor((1 - this.left) * FILL * BULB)
    this.apex.value = ya
    // the top's surface: a shallow funnel across the sand, sinking at the middle where it drains
    const yt = NECK + this.topLevel.value * (TOP - NECK), rt = ri(yt)
    this.topCap.visible = has && this.topLevel.value > 0.01
    this.topCap.scale.set(rt, Math.min(0.035, rt * 0.3), rt)
    this.topCap.position.y = yt - Math.min(0.035, rt * 0.3) / 2
    // the heap's surface: a cone from its tip down to where it meets the glass
    const rf = pileFoot(ya)
    this.pileCap.visible = ya > BOT + 0.004
    this.pileCap.scale.set(rf, rf * SLOPE, rf)
    this.pileCap.position.y = ya - (rf * SLOPE) / 2
    // the thread through the waist, down to the tip of the heap
    this.stream.visible = has
    const from = NECK + 0.01, to = ya
    this.stream.position.y = (from + to) / 2
    this.stream.scale.y = Math.max(0.001, from - to)
    { const w = 1 + 0.6 * NEVER_COLOUR.k.value; this.stream.scale.x = this.stream.scale.z = w } // (a touch fuller in colour, so its gold reads)
  }

  /** the grains: each falls from the waist to the heap, faster and faster, and starts again */
  private fall(dt: number) {
    const a = this.grainAt.array as Float32Array, has = this.left > 0.0005, drop = Math.max(0.01, NECK - this.apex.value)
    this.grainT.forEach((t, i) => {
      t = (t + dt * (1.3 + (i % 5) * 0.08)) % 1
      this.grainT[i] = t
      const y = NECK - drop * t * t, wob = (((i * 37) % 7) - 3) * 0.0012
      a[i * 4] = wob; a[i * 4 + 1] = y; a[i * 4 + 2] = wob * 0.7; a[i * 4 + 3] = has ? 1 : 0
    })
    this.grainAt.needsUpdate = true
  }
}
