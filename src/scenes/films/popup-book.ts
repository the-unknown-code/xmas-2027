import * as THREE from 'three/webgpu'
import { abs, color, dot, float, floor, fract, fwidth, max, mix, positionLocal, uniform, instancedBufferAttribute, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl'
import { NeverBook } from './never-book'
import { groundHeight } from '../../core/dims'
import { PaperDragon } from './paper-dragon'

/** the pop-up book in the NeverEnding Story scene: its size in the globe, how far it is turned toward us (degrees), the
 *  wait before it opens once the scene has come (s), how long it takes to open (s) (stand: kept for the panel; the cards
 *  are made to fold away inside the book at their own size) */
/** (pages: the colour of the book's pages; paper: the colour of the card its world is cut from — each a tint over
 *  the card's own shading) */
export const POPUP = { pages: uniform(color('#ffffff')), paper: uniform(color('#ffffff')), size: 1.5, lean: 10, turn: 0, x: 0, z: 0.05, delay: 1.2, open: 6, stand: 1 }
/** the word rising out of the open book, a letter at a time, in order, left to right (the hint: what to type): the word,
 *  seconds between its letters, how fast they rise, their size, and the rest (s) before it comes again */
export const POPUP_WORD = { word: 'JINGLEBELLS', scramble: true, gap: 0.3, speed: 0.06, size: 0.034, rest: 2 }
/** the book printed as an old illustrated book: its pages and paper world engraved in fine lines, thicker where darker,
 *  crossed in the deepest shade — how much (0 = off), lines per unit of the book (more = finer), ink darkness */
export const POPUP_PRINT = { amount: uniform(0.75), lines: uniform(110), ink: uniform(0.3) }

/** a colour engraved: diagonal lines in the book's own space (they ride with the paper as it folds), each as thick as
 *  the colour is dark, a second set across them in the darkest parts; the paper between a touch lighter, so it reads as
 *  the same tone on average */
function printed(c: any) {
  const P = POPUP_PRINT, p = positionLocal.mul(P.lines)
  const dark = float(1).sub(dot(c, vec3(0.3, 0.59, 0.11))).clamp(0, 1)
  const lineAt = (u: any, cover: any) => { const d = abs(fract(u).sub(0.5)).mul(2), aa = max(fwidth(u).mul(2), 0.02); return float(1).sub(smoothstep(cover.sub(aa), cover.add(aa), d)) }
  const ink = max(lineAt(p.x.add(p.y).add(p.z), dark.mul(0.9)), lineAt(p.x.sub(p.y).sub(p.z.mul(0.5)), dark.sub(0.55).mul(1.6).clamp(0, 1)))
  return mix(c, mix(c.mul(1.12), c.mul(P.ink), ink), P.amount)
}

const W = 0.33 // (a page: from the spine to its edge)
const D = 0.5 // (a page: from its top edge to its bottom one, along the spine)
const BOARD = 0.012
const PAGE_Y = 0.034 // (the top of the pages, above the ground)
// every card's V-fold, as the paper engineer sets it: its base lines glued on the pages at ALPHA from the spine (past a
// right angle, so they run back a hair — no further than the gap to the next card, and the card folds forward into the gutter as the book closes), and its crease
// standing at PSI_OPEN from the spine when the book lies flat open (a hair back from upright)
const ALPHA = (97 * Math.PI) / 180
const PSI_OPEN = (80 * Math.PI) / 180
const COS_G = Math.cos(ALPHA) * Math.cos(PSI_OPEN) // (the fixed angle in the card between base line and crease)
type V2 = [number, number]
type Cut = { polys: V2[][]; holes: V2[][] }

// ── drawing the cards ──
const circle = (cx: number, cy: number, r: number, n = 24, a0 = 0, a1 = Math.PI * 2): V2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as V2 })
const rect = (x: number, y: number, w: number, h: number): V2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const star = (cx: number, cy: number, r: number): V2[] =>
  Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 2, k = i % 2 ? 0.32 : 1; return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k] as V2 })
const crescent = (cx: number, cy: number, r: number): V2[] => [
  ...circle(cx, cy, r, 20, Math.PI * 0.35, Math.PI * 1.65),
  ...circle(cx - r * 0.42, cy + r * 0.12, r * 0.8, 20, Math.PI * 1.55, Math.PI * 0.45).slice(1, -1),
]
const ridge = (x0: number, x1: number, peaks: number[]): V2[] => {
  const pts: V2[] = [[x0, 0]]
  peaks.forEach((h, i) => {
    const w = (x1 - x0) / peaks.length, x = x0 + (i + 0.5) * w
    pts.push([x - w * 0.36, h * 0.5], [x - w * 0.12, h * 0.86], [x - w * 0.03, h * 0.97], [x, h], [x + w * 0.1, h * 0.88], [x + w * 0.22, h * 0.74], [x + w * 0.44, h * 0.42])
  })
  pts.push([x1, 0])
  return pts
}
const fir = (x: number, h: number, w: number): V2[] => {
  const t = 5, l: V2[] = [], r: V2[] = []
  for (let i = 0; i < t; i++) {
    const y0 = h * (0.1 + (i / t) * 0.82), y1 = h * (0.1 + ((i + 0.65) / t) * 0.82), ww = w * (1 - i / t)
    l.push([x - ww * 0.5, y0], [x - ww * 0.2, y1]); r.unshift([x + ww * 0.2, y1], [x + ww * 0.5, y0])
  }
  return [[x - w * 0.06, 0], [x - w * 0.06, h * 0.1], ...l, [x, h], ...r, [x + w * 0.06, h * 0.1], [x + w * 0.06, 0]]
}
const limb = (pts: V2[], w0: number, w1: number): V2[] => {
  const L: V2[] = [], R: V2[] = []
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * (i / (pts.length - 1))) / 2
    L.push([p[0] - (dy / n) * w, p[1] + (dx / n) * w]); R.unshift([p[0] + (dy / n) * w, p[1] - (dx / n) * w])
  })
  return [...L, ...R]
}
/** the part of an outline on one side of the crease (x ≤ 0 or x ≥ 0) */
const clipSide = (poly: V2[], side: number): V2[] => {
  const inside = (p: V2) => p[0] * side >= 0
  const out: V2[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    if (inside(a)) out.push(a)
    if (inside(a) !== inside(b)) { const t = a[0] / (a[0] - b[0]); out.push([0, a[1] + (b[1] - a[1]) * t]) }
  }
  return out
}
/** one half of a card, cut at its crease, as a thin board; |x| runs along its base line, y up its crease */
const half = (c: Cut, side: number) => {
  const shapes: THREE.Shape[] = []
  for (const poly of c.polys) {
    const pts = clipSide(poly, side).map(([x, y]) => [Math.abs(x) + 0.0015, y] as V2) // (a hair off the crease: the halves never overlap there)
    if (pts.length < 3) continue
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
    for (const h of c.holes) if (h.every((p) => p[0] * side > 0.004)) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(Math.abs(x) + 0.0015, y))))
    shapes.push(s)
  }
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 0.0025, bevelEnabled: false, curveSegments: 6 })
  g.translate(0, 0, -0.00125)
  return g
}

/**
 * The scenery, every card a V-fold glued across the gutter, at its own point along the spine (`z`, from the middle
 * toward us): back to front, far mountains, the ivory tower on its crag, hills with little bridges, firs each side, an
 * old tree reaching in from the left with rocks on the right, grass. Each card short enough to fold down inside the
 * closed book in front of its point. The far ones greyer, as if further off; the night sky is its own card at the back.
 */
const LAYERS: { z: number; tone: number; cut: () => Cut }[] = [
  // the night sky: a dark card, its moon and stars cut out of it so the light behind shines through
  { z: -0.19, tone: 0.28, cut: () => {
    const arch: V2[] = [[-0.3, 0], [0.3, 0], [0.3, 0.22], ...Array.from({ length: 23 }, (_, i) => { const a = (i + 1) / 24 * Math.PI; return [Math.cos(a) * 0.3, 0.22 + Math.sin(a) * 0.17] as V2 }), [-0.3, 0.22]]
    return { polys: [arch], holes: [crescent(0.17, 0.3, 0.04), star(-0.2, 0.28, 0.016), star(-0.1, 0.33, 0.011), star(0.06, 0.34, 0.013), star(-0.24, 0.18, 0.009), star(0.25, 0.17, 0.01), star(-0.05, 0.24, 0.008), star(0.1, 0.21, 0.009)] }
  } },
  { z: -0.135, tone: 0.42, cut: () => ({ polys: [ridge(-0.3, 0.3, [0.22, 0.3, 0.24, 0.34, 0.25, 0.29])], holes: [] }) },
  { z: -0.08, tone: 0.55, cut: () => {
    const crag: V2[] = [[-0.15, 0], [-0.11, 0.06], [-0.06, 0.09], [-0.03, 0.13], [-0.025, 0.13], [-0.025, 0.25], [-0.034, 0.25], [-0.02, 0.28], [-0.009, 0.31], [0, 0.325], [0.009, 0.31], [0.02, 0.28], [0.034, 0.25], [0.025, 0.25], [0.025, 0.13], [0.035, 0.13], [0.065, 0.09], [0.11, 0.05], [0.16, 0]]
    return { polys: [crag], holes: [rect(-0.02, 0.2, 0.012, 0.025), rect(0.008, 0.2, 0.012, 0.025), rect(-0.02, 0.155, 0.012, 0.025), rect(0.008, 0.155, 0.012, 0.025)] }
  } },
  { z: -0.025, tone: 0.64, cut: () => ({
    polys: [[[-0.3, 0], [-0.3, 0.06], [-0.2, 0.1], [-0.1, 0.075], [-0.04, 0.05], [0.04, 0.05], [0.1, 0.08], [0.2, 0.11], [0.3, 0.07], [0.3, 0]]],
    holes: [circle(-0.1, 0.006, 0.03, 10, 0.2, Math.PI - 0.2), circle(0.12, 0.006, 0.026, 10, 0.2, Math.PI - 0.2)],
  }) },
  { z: 0.03, tone: 0.72, cut: () => ({ polys: [fir(-0.27, 0.2, 0.08), fir(-0.2, 0.22, 0.09), fir(-0.13, 0.16, 0.07), fir(0.13, 0.17, 0.07), fir(0.2, 0.21, 0.09), fir(0.27, 0.19, 0.08), rect(-0.3, 0, 0.6, 0.01)], holes: [] }) },
  { z: 0.09, tone: 0.8, cut: () => ({
    polys: [limb([[-0.27, 0], [-0.25, 0.06], [-0.27, 0.11], [-0.23, 0.15]], 0.04, 0.012), limb([[-0.255, 0.1], [-0.18, 0.12], [-0.11, 0.115], [-0.06, 0.135]], 0.016, 0.003), limb([[-0.24, 0.145], [-0.16, 0.15]], 0.01, 0.002),
      [[0.13, 0], [0.15, 0.04], [0.19, 0.06], [0.23, 0.055], [0.26, 0.08], [0.3, 0.05], [0.3, 0]], rect(-0.3, 0, 0.6, 0.008)],
    holes: [],
  }) },
  { z: 0.16, tone: 0.9, cut: () => {
    const blades: V2[][] = []
    for (let i = 0; i < 22; i++) {
      const x = -0.29 + i * 0.0275 + (i % 3) * 0.004, h = 0.025 + ((i * 37) % 11) * 0.0035, lean = ((i * 53) % 7 - 3) * 0.004
      if (Math.abs(x) < 0.05) continue // (an opening in the middle, so the road can be seen)
      blades.push(limb([[x, 0], [x + lean * 0.5, h * 0.6], [x + lean, h]], 0.012, 0.001))
    }
    return { polys: [...blades, rect(-0.3, 0, 0.25, 0.007), rect(0.05, 0, 0.25, 0.007)], holes: [] }
  } },
]

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeInOut = (x: number) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2 }
const easeInOutSine = (x: number) => (1 - Math.cos(Math.PI * clamp01(x))) / 2 // (a hand's even pace: gentle at both ends)

interface Card { halves: [THREE.Mesh, THREE.Mesh]; z: number }

/**
 * The NeverEnding Story: an old leather-bound pop-up book lying shut on the snow in the globe. A moment after the scene
 * comes, it opens: the cover lifts a crack and settles, then swings over on its spine at a hand's pace and comes to lie
 * flat open — and as the pages part, the scenery folded inside unfolds and stands up between them. Every card is a
 * V-fold, as a paper engineer makes it: folded down its middle, its two halves glued to the two pages along base lines
 * that meet the crease on the spine, so the card is moved by nothing but the pages — the crease rises and the halves
 * swing out as the spread opens (its pose worked out from the fold's own geometry, frame by frame: nothing moves on its
 * own, nothing stretches), until the book lies flat and the little world stands across it, layer behind layer, facing
 * us. Letters drift up out of it. A click closes it again (the cards folding back down into the gutter) and reopens it.
 */
export class PopupBook {
  readonly group = new THREE.Group()
  private book = new THREE.Group()
  private cover = new THREE.Group() // (the left half: the front board and its pages, swinging on the spine)
  private stage = new THREE.Group() // (the cards, in the frame where both pages open evenly)
  private cards: Card[] = []
  private hitters: THREE.Object3D[] = []
  private state: 'wait' | 'opening' | 'open' | 'closing' = 'wait'
  private stateT = 0
  private t = 0
  private openK = 0 // (how open: 0 shut … 1 flat open)
  private m = new THREE.Matrix4()
  private dragon = new PaperDragon()
  private dragonAt = new THREE.Vector3()
  private letterAt!: THREE.InstancedBufferAttribute
  private letters!: THREE.Sprite

  constructor() {
    // (self-lit, in the book's own look: each flat face a step lighter as it turns, a pale line where faces meet)
    const leather = NeverBook.look(0.45, 0.4, 0.04, 0.035)
    const tooled = NeverBook.look(0.5, 0.7, 0, 0.12)
    const block = NeverBook.look(0.15, 0.3, 0, 0.78)
    const edge = NeverBook.look(0.1, 0.25, 0.03, 0.6)
    for (const m of [block, edge]) m.colorNode = printed((m.colorNode as any).mul(POPUP.pages))
    const halfBook = (s: number) => {
      const g = new THREE.Group()
      const b = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, BOARD, D + 0.024), leather)
      b.position.set(s * (W / 2 + 0.006), BOARD / 2, 0)
      const sh = new THREE.Shape()
      sh.moveTo(0.004, BOARD)
      sh.quadraticCurveTo(0.02, BOARD, 0.05, PAGE_Y - 0.004)
      sh.quadraticCurveTo(0.12, PAGE_Y + 0.003, W - 0.004, PAGE_Y - 0.002)
      sh.lineTo(W - 0.004, BOARD)
      sh.lineTo(0.004, BOARD)
      const pg = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 8 })
      pg.translate(0, 0, -D / 2)
      const p = new THREE.Mesh(pg, [edge, block]) // (its ends show the page edges; its top, the page)
      if (s < 0) p.scale.x = -1 // (mirrored on the mesh, not in the geometry: mirroring the geometry turned its faces inside out — the glitch on the left page)
      g.add(b, p)
      this.hitters.push(b, p)
      return g
    }
    this.book.add(halfBook(1))
    // the front: shut, it lies face down on the other half; it swings on the spine at the height of the pages' top
    const front = halfBook(-1)
    front.position.y = -PAGE_Y
    // tooled on its outside (the underside while it lies open): a fine frame and an oval panel
    const tool = new THREE.Group()
    const fw = W - 0.05, fd = D - 0.05
    for (const [w, d, x, z] of [[fw, 0.004, 0, -fd / 2], [fw, 0.004, 0, fd / 2], [0.004, fd, -fw / 2, 0], [0.004, fd, fw / 2, 0]] as const) {
      const mm = new THREE.Mesh(new THREE.BoxGeometry(w, 0.002, d), tooled); mm.position.set(x, -0.001, z); tool.add(mm)
    }
    const oval = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.0025, 4, 40), tooled)
    oval.rotation.x = Math.PI / 2; oval.scale.set(1, 1.4, 1); oval.position.y = -0.001
    tool.add(oval)
    tool.position.set(-(W / 2 + 0.006), 0, 0)
    front.add(tool)
    this.cover.position.y = PAGE_Y
    this.cover.add(front)
    this.book.add(this.cover)
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, D + 0.024, 14, 1, false, Math.PI / 2, Math.PI), leather)
    spine.rotation.x = Math.PI / 2
    spine.position.y = 0.006
    this.book.add(spine)
    // the cards: each half placed every frame by the fold's geometry
    this.stage.position.y = PAGE_Y
    this.book.add(this.stage)
    LAYERS.forEach((L) => {
      const mat = NeverBook.look(0.22, 0.6, 0, L.tone)
      mat.colorNode = printed((mat.colorNode as any).mul(POPUP.paper))
      mat.side = THREE.DoubleSide
      const c = L.cut()
      const halves = [-1, 1].map((s) => { const h = new THREE.Mesh(half(c, s), mat); h.matrixAutoUpdate = false; this.stage.add(h); return h }) as unknown as [THREE.Mesh, THREE.Mesh]
      this.cards.push({ halves, z: L.z })
    })
    this.book.scale.setScalar(POPUP.size)
    this.group.add(this.book)
    this.group.position.set(0, groundHeight(0, 0.05) + 0.035, 0.05) // (on the snow, not sunk in its bed)
    this.group.rotation.x = (POPUP.lean * Math.PI) / 180
    this.group.add(this.dragon.group)
    this.buildLetters()
    this.pose()
    this.group.name = 'popup-book'
  }

  /** a click: shut it and open it again (once it has finished opening) */
  turn() { if (this.state === 'open') { this.state = 'closing'; this.stateT = 0 } }

  /** does the pointer's ray land on the book? */
  hit(ray: THREE.Raycaster) { return ray.intersectObjects(this.hitters, false).length > 0 || ray.intersectObjects(this.cards.flatMap((c) => c.halves), false).length > 0 }

  update(dt: number) {
    dt = Math.min(dt, 1 / 20)
    this.t += dt
    this.stateT += dt
    const O = POPUP.open
    if (this.state === 'wait' && this.stateT > POPUP.delay) { this.state = 'opening'; this.stateT = 0 }
    if (this.state === 'opening') {
      const t = this.stateT
      // anticipation: the cover lifts a crack and settles back; then it swings over at a hand's pace, gentle at both
      // ends, and comes to lie open with the least settle of board on snow
      const crack = t < 0.7 ? 0.025 * Math.sin((t / 0.7) * Math.PI) : 0
      const swing = easeInOutSine((t - 0.7) / (O * 0.85))
      const land = t - 0.7 - O * 0.85
      const settle = land > 0 ? 0.008 * Math.exp(-land * 5) * Math.sin(land * 12) : 0
      this.openK = clamp01(crack + swing) - settle
      if (land > 1.4) { this.state = 'open'; this.stateT = 0 }
    } else if (this.state === 'closing') {
      this.openK = 1 - easeInOut(this.stateT / (O * 0.5))
      if (this.stateT > O * 0.5 + 0.6) { this.state = 'wait'; this.stateT = POPUP.delay - 0.2 }
    } else if (this.state === 'wait') this.openK = 0
    else this.openK = 1
    this.pose()
    this.updateLetters(dt)
    this.dragon.update(dt, this.openK, this.dragonAt.set(0, PAGE_Y * POPUP.size, 0))
  }

  /** the book and every card where the cover's angle puts them */
  private pose() {
    // (where the panel puts it: its size, how it is turned and leaned, where it lies on the snow)
    this.book.scale.setScalar(POPUP.size)
    this.group.position.set(POPUP.x, groundHeight(POPUP.x, POPUP.z) + 0.035, POPUP.z)
    this.group.rotation.set((POPUP.lean * Math.PI) / 180, (POPUP.turn * Math.PI) / 180, 0, 'YXZ')
    const Phi = Math.PI * (1 - Math.min(1, this.openK)) // (the cover's turn up from lying open)
    this.cover.rotation.z = -Phi
    // the cards, in the frame where both pages rise evenly (each by phi), turned back so the right page lies flat
    const phi = Phi / 2
    this.stage.rotation.z = -phi
    const sa = Math.sin(ALPHA), ca = Math.cos(ALPHA)
    const uR = new THREE.Vector3(sa * Math.cos(phi), sa * Math.sin(phi), ca)
    const uL = new THREE.Vector3(-sa * Math.cos(phi), sa * Math.sin(phi), ca)
    // the crease, in the plane between the pages: the one direction making the card's own angle with both base lines
    // (A sin psi + B cos psi = C, on the branch that stands it up when the book lies open)
    const A = sa * Math.sin(phi), B = ca, R = Math.hypot(A, B)
    const psi = Math.atan2(A, B) - Math.acos(Math.max(-1, Math.min(1, COS_G / R)))
    const cr = new THREE.Vector3(0, Math.sin(psi), Math.cos(psi))
    const show = this.openK > 0.04
    const n = new THREE.Vector3(), X = new THREE.Vector3()
    for (const c of this.cards) {
      c.halves.forEach((h, k) => {
        X.copy(k === 0 ? uL : uR)
        n.crossVectors(X, cr).normalize()
        this.m.makeBasis(X, cr, n).setPosition(0, 0, c.z)
        h.matrix.copy(this.m)
        h.visible = show
      })
    }
  }

  /** the word's letters: one sprite each, its glyph from a sheet drawn from the word itself (redrawn if the word changes) */
  private glyphs = new Map<string, number>()
  private sheet!: HTMLCanvasElement
  private sheetTex!: THREE.CanvasTexture
  private word = ''
  private wordT = 0
  private buildLetters() {
    this.sheet = document.createElement('canvas'); this.sheet.width = this.sheet.height = 512
    this.sheet.getContext('2d') // (a 2D context from the start: a canvas without one is not a picture the GPU can take, and WebGPU skips the upload with a warning)
    this.sheetTex = new THREE.CanvasTexture(this.sheet)
    this.sheetTex.colorSpace = THREE.NoColorSpace
    this.group.userData.textures = [...(((this.group.userData.textures as THREE.Texture[] | undefined) ?? [])), this.sheetTex] // (freed with the scene: see disposeScene)
    const N = 64
    this.letterAt = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const at = instancedBufferAttribute(this.letterAt) as any
    m.positionNode = at.xyz
    const gi = floor(at.w), col = gi.mod(8), row = floor(gi.div(8))
    const cuv = vec2(col.add(uv().x).div(8), float(1).sub(row.add(float(1).sub(uv().y)).div(8)))
    const ink = texture(this.sheetTex, cuv).r
    m.colorNode = vec3(0.12, 0.11, 0.1)
    m.opacityNode = ink.mul(smoothstep(0.0, 0.06, at.y)).mul(smoothstep(0.62, 0.42, at.y)).mul(0.9) // (comes up out of the pages, fades high above)
    m.scaleNode = vec2(this.letterSize)
    this.letters = new THREE.Sprite(m)
    this.letters.count = 0
    this.letters.frustumCulled = false
    this.letters.renderOrder = 2
    this.book.add(this.letters)
  }
  private letterSize = uniform(0.034)
  /** the sheet of glyphs: each different letter of the word once, serif capitals, white on clear */
  private drawSheet(word: string) {
    const c = this.sheet.getContext('2d')!
    c.clearRect(0, 0, 512, 512)
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '400 50px Didot, "Bodoni 72", "Playfair Display", Georgia, serif'
    this.glyphs.clear()
    for (const ch of word) if (ch.trim() && !this.glyphs.has(ch) && this.glyphs.size < 64) { const k = this.glyphs.size; this.glyphs.set(ch, k); c.fillText(ch, (k % 8) * 64 + 32, Math.floor(k / 8) * 64 + 34) }
    this.sheetTex.needsUpdate = true
  }
  /** the word rises out of the open book a letter at a time, in order — each from its own place along the page, left
   *  to right — so the letters stand in a rising line that reads as the word; when the last has gone, a rest, and again */
  /** the word's letters in an order of their own (never the word itself): a riddle to unscramble */
  private order: string[] = []
  private shuffled(word: string) {
    const a = [...word]
    for (let tries = 0; tries < 6; tries++) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } if (a.join('') !== word) break }
    return a
  }
  private updateLetters(dt: number) {
    const W8 = POPUP_WORD, word = (W8.word || '').toUpperCase().slice(0, 64)
    if (word !== this.word) { this.word = word; this.drawSheet(word); this.wordT = 0; this.order = this.shuffled(word) }
    this.letterSize.value = W8.size
    const open = this.state === 'open' || (this.state === 'opening' && this.openK > 0.7) // (none out of a shut book)
    const chars = W8.scramble ? this.order : [...word], n = chars.length
    if (!open || !n) { this.letters.count = 0; this.wordT = 0; return }
    const speed = Math.max(0.005, W8.speed), rise = 0.62 / speed, cycle = W8.gap * (n - 1) + rise + Math.max(0, W8.rest)
    const before = this.wordT
    this.wordT = (this.wordT + dt) % cycle
    if (this.wordT < before && W8.scramble) this.order = this.shuffled(word) // (each time round, its letters in a new order)
    const a = this.letterAt.array as Float32Array, step = Math.min(W8.size * 1.25, (W * 1.8) / Math.max(1, n - 1))
    let k = 0
    chars.forEach((ch, i) => {
      const g = this.glyphs.get(ch)
      const age = this.wordT - i * W8.gap
      if (g === undefined || age < 0 || age > rise) return
      const x = (i - (n - 1) / 2) * step + Math.sin(this.t * 1.3 + i) * 0.002, y = PAGE_Y + age * speed
      a[k * 4] = x; a[k * 4 + 1] = y; a[k * 4 + 2] = 0.02 * Math.sin(this.t * 0.8 + i * 0.7); a[k * 4 + 3] = g
      k++
    })
    this.letters.count = k
    this.letterAt.needsUpdate = true
  }
}
