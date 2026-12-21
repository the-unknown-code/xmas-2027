/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { normalize, positionView, reflect, attribute, float, normalView, positionLocal, step, texture, uniform, uv, vec2, vec3, sin, atan, mix, smoothstep } from 'three/tsl'
import { noiseAny, texNoise } from '../../render/noise'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ktx } from '../../assets/ktx'
import { type Rand, tinMaterial, felt } from '../shared'

/**
 * Willy Wonka's top hat, dropped onto the globe in his scene: a tall crown, a little wider at the top,
 * a satin band round its foot, and a brim curling up at the sides. (Red in the film; here one mid grey,
 * the band paler and with a sheen.)
 */
/** Willy Wonka's colours by hand (once the Méliès print has been, E35: the moon's cord pulled there): the Wonka bar's
 *  wrapper in its own colours (brown, a pink and red border, WONKA cream, BAR and the hat yellow), the chocolate milk
 *  brown, the golden ticket gold, and the hat rust-red — how much, how long it takes to come (s). `k`: how far in */
export const WONKA_COLOUR = { strength: 0.9, fadeIn: 1.5, k: uniform(0) }
/** the wrapper in colour (the same picture as wonka-bar.ktx2, coloured as the real one): loaded with the scene */
let barTex: THREE.Texture | null = null
const barColour = () => (barTex ??= ktx('wonka-bar-colour'))
const milk = (v: any) => vec3(0.4, 0.21, 0.11).div(0.25).mul(v) // (milk chocolate, its grey's brightness kept)

export function wonkaHat() {
  const g = new THREE.Group()
  const cloth = felt(0.09)
  // (in colour: rust-red felt, its own shading kept)
  cloth.colorNode = mix(cloth.colorNode as any, vec3(0.74, 0.27, 0.17).mul((cloth.colorNode as any).x.div(0.09).mul(0.42)), WONKA_COLOUR.k)
  const Rb = 0.2, Rt = 0.215, H = 0.4
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(Rt, Rb, H, 64, 6, true).translate(0, H / 2 + 0.012, 0), cloth))
  g.add(new THREE.Mesh(new THREE.CircleGeometry(Rt, 64).rotateX(-Math.PI / 2).translate(0, H + 0.012, 0), cloth))
  g.add(new THREE.Mesh(new THREE.TorusGeometry(Rt - 0.006, 0.01, 8, 64).rotateX(Math.PI / 2).translate(0, H + 0.008, 0), cloth))
  // the brim: flat in front and behind, curling up at the sides, its edge rolled
  const Ro = 0.36
  const brim = new THREE.RingGeometry(Rb - 0.01, Ro, 72, 4).rotateX(-Math.PI / 2)
  const curl = (x: number, r: number) => 0.075 * (x / Ro) ** 2 * Math.max(0, (r - Rb) / (Ro - Rb)) ** 1.6
  const bp = brim.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), z = bp.getZ(i)
    bp.setY(i, 0.012 + curl(x, Math.hypot(x, z)))
  }
  brim.computeVertexNormals()
  g.add(new THREE.Mesh(brim, cloth))
  const edge: THREE.Vector3[] = []
  for (let k = 0; k <= 96; k++) {
    const a = (k / 96) * Math.PI * 2, x = Math.cos(a) * Ro, z = Math.sin(a) * Ro
    edge.push(new THREE.Vector3(x, 0.012 + curl(x, Ro), z))
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 96, 0.009, 6, true), cloth))
  // the band: satin, paler, catching the light along it
  const satin = new THREE.MeshBasicNodeMaterial()
  {
    const n = normalView, v = normalize(positionView)
    const sheen = n.dot(normalize(vec3(-0.3, 0.2, 1))).max(0).pow(6)
    const grey = vec3(0.42).add(vec3(0.5).mul(sheen)).mul(n.dot(v.negate()).abs().mul(0.4).add(0.6))
    satin.colorNode = mix(grey, vec3(0.5, 0.13, 0.08).mul(grey.x.mul(1.1)).add(vec3(0.9, 0.5, 0.4).mul(sheen).mul(0.3)), WONKA_COLOUR.k) // (in colour: a deep rust ribbon, its sheen warm)
    satin.fog = false
  }
  const bandH = 0.075
  const lerpR = (f: number) => Rb + (Rt - Rb) * f
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(lerpR((0.012 + bandH) / H) + 0.004, lerpR(0.012 / H) + 0.004, bandH, 64, 1, true).translate(0, 0.012 + bandH / 2, 0), satin))
  return g
}

/** the Willy Wonka scene: a Wonka bar, half out of its wrapper, floating (the gobstoppers rain outside, on the floor) */
export function wonka(r: Rand) {
  const g = new THREE.Group()
  g.add(wonkaBar())
  const spiral = wonkaFall()
  g.add(spiral)
  const oompas = oompaLoompas(r)
  g.add(oompas)
  g.userData.update = (dt: number) => { oompas.userData.update(dt); spiral.userData.update(dt) }
  return g
}

/** the chocolate waterfall at the back of the globe in Willy Wonka's scene: how fast it pours · how wide the fall (of the
 *  glass) · where its lip is and where it lands (−1 bottom … 1 top) · its greys: the chocolate, the light running in it,
 *  the foam where it lands, the dark rock behind · how many streaks · how much its edges wander · how much faster in the
 *  Oompa tornado */
export const WONKA_FALL = { speed: 0.45, width: 2.2, lip: 1.05, land: -0.42, body: 0.55, light: 1.5, foam: 1.9, back: 0.12, streaks: 1, wander: 1, storm: 5 }

/**
 * The back of the globe in Willy Wonka's scene, behind everything in it: a wall of chocolate pouring down the whole
 * of it, a waterfall (stylised, as in a cel-shaded game: noise scrolled down the fall, stretched long, cut into hard bands
 * of light; the lip catching the light as the river tips over it; churning foam where it lands, rings spreading from
 * it). Monochrome. Painted on the back of the glass itself (the far half of a shell just inside it), so nothing in the
 * globe passes through it; seen from the front as a flat picture, however the globe is turned.
 */
function wonkaFall() {
  const F = WONKA_FALL
  const flowU = uniform(0)
  const U = { width: uniform(F.width), lip: uniform(F.lip), land: uniform(F.land), body: uniform(F.body), light: uniform(F.light), foam: uniform(F.foam), back: uniform(F.back), streaks: uniform(F.streaks), wander: uniform(F.wander) }
  const mat = new THREE.MeshBasicNodeMaterial()
  mat.fog = false
  const RS = 0.985
  const q = vec2(positionLocal.x, positionLocal.y).div(RS) as any // (the shell seen straight on: x across, y up, −1 … 1)
  const r = q.length(), x = q.x, y = q.y, T = flowU
  const N = (p: any) => texNoise(p).mul(0.5).add(0.5) // (noise 0 … 1)
  // the rock behind: dark, a little uneven
  const rock = U.back.add(N(vec3(x.mul(3), y.mul(3), 2.0)).sub(0.5).mul(0.05))
  // the fall: its edges wander as it pours, and it spreads a little as it falls
  const drop = U.lip.sub(y).max(0) // (how far below the lip)
  const half = U.width.mul(0.5).mul(drop.mul(0.25).add(1)).add(N(vec3(y.sub(T).mul(3), 1.5, 7.0)).sub(0.5).mul(0.06).mul(U.wander))
  const inFall = smoothstep(half.add(0.012), half.sub(0.012), x.abs()).mul(step(y, U.lip)).mul(smoothstep(U.land.sub(0.08), U.land, y))
  // streaks: noise stretched long down the fall, scrolled down it — faster lower down (it falls), cut into hard bands
  const v = drop.pow(0.7).sub(T) // (falling: slower at the lip, gathering speed)
  const n1 = N(vec3(x.mul(9).mul(U.streaks), v.mul(1.4), 11.0))
  const n2 = N(vec3(x.mul(23).mul(U.streaks), v.mul(3.2), 13.0))
  const flow = n1.mul(0.65).add(n2.mul(0.35))
  const lit = smoothstep(0.53, 0.56, flow).mul(0.55).add(smoothstep(0.64, 0.67, flow).mul(0.45))
  const dark = smoothstep(0.4, 0.36, flow).mul(U.body.mul(0.35))
  const edge = smoothstep(half.sub(0.05), half, x.abs()).mul(0.35) // (its edges catch the light: thinner there)
  const fall = U.body.add(lit.add(edge).mul(U.light.sub(U.body))).sub(dark)
  // the lip: a bright curl of chocolate as it tips over
  const lipBand = smoothstep(0.035, 0.0, y.sub(U.lip).abs()).mul(smoothstep(half.add(0.03), half.mul(0.7), x.abs()))
  // the landing: churning foam, and rings running out from it across the pool
  const atLand = y.sub(U.land)
  const churn = N(vec3(x.mul(10), atLand.mul(10).add(T.mul(1.7)), 17.0)).add(N(vec3(x.mul(20), atLand.mul(20).sub(T.mul(2.3)), 19.0)).mul(0.5))
  const foamZone = smoothstep(0.16, 0.0, atLand.abs()).mul(smoothstep(half.mul(1.8), half.mul(0.6), x.abs()))
  const foam = smoothstep(0.75, 0.9, churn.mul(foamZone.add(0.35)))
  const pool = smoothstep(U.land.add(0.02), U.land.sub(0.02), y)
  const rings = smoothstep(0.85, 1.0, x.mul(x).mul(4).add(atLand.mul(atLand).mul(60)).sqrt().mul(6).sub(T.mul(3)).fract()).mul(pool).mul(smoothstep(1.2, 0.2, x.abs())).mul(0.06)
  let c: any = rock
  c = mix(c, U.body.add(rings), pool)
  c = mix(c, fall, inFall)
  c = mix(c, U.light, lipBand.mul(0.8))
  c = mix(c, U.foam, foam)
  mat.colorNode = vec3(c.mul(smoothstep(0.99, 0.88, r)))
  mat.side = THREE.BackSide // (we see the inside of the far half)
  const disc = new THREE.Mesh(new THREE.SphereGeometry(RS, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), mat)
  disc.renderOrder = -1
  disc.frustumCulled = false
  const camQ = new THREE.Quaternion(), parQ = new THREE.Quaternion()
  disc.onBeforeRender = (_r, _s, cam) => {
    cam.getWorldQuaternion(camQ)
    disc.parent?.getWorldQuaternion(parQ)
    disc.quaternion.copy(parQ.invert()).multiply(camQ)
    disc.updateMatrixWorld()
  }
  // (in the Oompa tornado it pours `storm` times as fast at its height)
  disc.userData.update = (dt: number) => {
    flowU.value += dt * F.speed * (1 + (F.storm - 1) * OOMPA_TWIST.k)
    for (const k of Object.keys(U) as (keyof typeof U)[]) U[k].value = F[k]
  }
  return disc
}

/** debug: the Wonka bar */
export const WONKA_BAR = { size: 1, grow: 0.8, early: 0.5 }
/** (set by the experience each frame: true while the film's title is up — the bar waits, so its WONKA does not cross the title) */
export const WONKA_BAR_HOLD = { held: false }

/**
 * A Wonka bar, opened as in the picture given for it: the wrapper (the picture given for it, in greys)
 * slid back from its right end, a neat fold of silver foil at its mouth — and there, lying on the
 * chocolate, half out from under the paper, the golden ticket. When the scene comes the wrapper slides
 * back and the ticket is found. A bite is gone from the top right corner of the chocolate (never the ticket).
 */
export function wonkaBar() {
  const bar = new THREE.Group()
  const tex = ktx('wonka-bar')
  const W = 0.7, D = W * (504 / 1408) * 1.12, LABEL = 965 / 1400 // (the wrapper's own part of the picture)
  const lit = (base: any) => base.mul(normalView.dot(normalize(vec3(-0.3, 0.4, 1))).mul(0.3).add(0.78))
  const plain = (tone: number) => { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = lit(vec3(tone)); m.fog = false; return m }
  const Z0 = -0.02, ZC = 0.012, ZT = 0.0145, ZW = 0.024 // (back of the chocolate, tops of its squares, the ticket, the paper)
  // ---- the tear: a ragged line from top to bottom; `open` runs it in from the right edge ----
  const open = uniform(1) // (opened already: the wrapper is found slid back)
  const tx = (_y: number) => 0.02 // (where the wrapper's open end is, once slid back: a clean straight edge)
  const tearAt = (_y: any) => float(0.02)
  const shift = open.oneMinus().mul(W / 2 + 0.1) // (how far right of its place the tear still is)
  // ---- the bite: from the top right corner ----
  const C = new THREE.Vector2(W / 2, D / 2), RB = 0.095
  const biteR = (th: number) => RB * (1 - 0.09 * Math.abs(Math.sin(th * 6)))
  const unbitten = () => {
    const q = vec2(positionLocal.x, positionLocal.y).sub(vec2(C.x, C.y))
    return step(float(RB).mul(sin(atan(q.y, q.x).mul(6)).abs().mul(-0.09).add(1)), q.length())
  }
  // ---- the chocolate: a slab, and on it rows of small squares, each bevelled ----
  const choc = new THREE.MeshBasicNodeMaterial()
  {
    const n = normalView, v = normalize(positionView)
    const sheen = reflect(v, n).dot(normalize(vec3(-0.3, 0.6, 0.7))).max(0).pow(12)
    const shade = n.dot(normalize(vec3(-0.35, 0.6, 0.75))).mul(0.5).add(0.5).mul(0.9).add(0.35)
    choc.colorNode = mix(vec3(0.17).mul(shade).add(vec3(sheen.mul(0.3))), milk(float(0.17).mul(shade)).add(vec3(0.9, 0.62, 0.42).mul(sheen.mul(0.14))), WONKA_COLOUR.k) // (in colour its gloss is warm and softer: a white sheen would read as grey chocolate)
    choc.opacityNode = unbitten()
    choc.alphaTest = 0.5
    choc.fog = false
  }
  const first = new THREE.Group() // (the thing whose drawing drives the animation)
  bar.add(first)
  {
    const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(W, D, 0.018).translate(0, 0, Z0 + 0.009).toNonIndexed()]
    const cols = 6, rows = 3, cw = W / cols - 0.01, ch = D / rows - 0.01, h = ZC - (Z0 + 0.018)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const b = new THREE.BoxGeometry(cw, ch, h, 1, 1, 1)
      const p = b.attributes.position as THREE.BufferAttribute
      for (let k = 0; k < p.count; k++) if (p.getZ(k) > 0) { p.setX(k, p.getX(k) * 0.82); p.setY(k, p.getY(k) * 0.82) }
      b.computeVertexNormals()
      b.translate(-W / 2 + (i + 0.5) * (W / cols), -D / 2 + (j + 0.5) * (D / rows), Z0 + 0.018 + h / 2)
      parts.push(b.toNonIndexed())
    }
    const chocMesh = new THREE.Mesh(mergeGeometries(parts), choc)
    first.add(chocMesh)
    parts.forEach((b) => b.dispose())
    // the bitten wall: the broken chocolate where the teeth went through
    const Nn = 36, pos: number[] = []
    const at = (i: number) => { const th = Math.PI + (i / Nn) * (Math.PI / 2), r = biteR(th); return [C.x + Math.cos(th) * r, C.y + Math.sin(th) * r] }
    for (let i = 0; i < Nn; i++) {
      const [ax, ay] = at(i), [bx, by] = at(i + 1)
      pos.push(ax, ay, Z0, bx, by, Z0, bx, by, ZC, ax, ay, Z0, bx, by, ZC, ax, ay, ZC)
    }
    const wall = new THREE.BufferGeometry()
    wall.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    wall.computeVertexNormals()
    const inner = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
    const crumb = float(0.15).mul(noiseAny(positionLocal.mul(260)).mul(0.5).add(0.5).mul(0.35).add(0.8))
    inner.colorNode = mix(vec3(crumb), milk(crumb), WONKA_COLOUR.k)
    inner.fog = false
    bar.add(new THREE.Mesh(wall, inner))
  }
  // ---- the golden ticket, lying on the chocolate: scalloped all round, Wonka, GOLDEN TICKET, its words ----
  {
    const c = document.createElement('canvas')
    c.width = 600; c.height = 340
    const x = c.getContext('2d')!
    x.beginPath()
    const sc = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n
        const ax = x0 + (x1 - x0) * u0, ay = y0 + (y1 - y0) * u0, bx = x0 + (x1 - x0) * u1, by = y0 + (y1 - y0) * u1
        const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = -(by - ay), ny = bx - ax, l = Math.hypot(nx, ny)
        x.quadraticCurveTo(mx - (nx / l) * 9, my - (ny / l) * 9, bx, by)
      }
    }
    x.moveTo(12, 12); sc(12, 12, 588, 12, 22); sc(588, 12, 588, 328, 12); sc(588, 328, 12, 328, 22); sc(12, 328, 12, 12, 12)
    x.closePath(); x.fillStyle = '#d6d6d6'; x.fill()
    x.save(); x.clip()
    const sh = x.createLinearGradient(0, 0, 600, 340)
    sh.addColorStop(0, 'rgba(255,255,255,0.3)'); sh.addColorStop(0.5, 'rgba(0,0,0,0.12)'); sh.addColorStop(1, 'rgba(255,255,255,0.22)')
    x.fillStyle = sh; x.fillRect(0, 0, 600, 340)
    x.strokeStyle = '#5a5a5a'; x.lineWidth = 3; x.strokeRect(34, 34, 532, 272)
    x.fillStyle = '#2a2a2a'; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.font = 'italic bold 34px Georgia, serif'; x.fillText('Wonka', 300, 74)
    x.font = 'bold 58px Georgia, "Times New Roman", serif'; x.fillText('GOLDEN TICKET', 300, 134, 500)
    x.font = 'italic 19px Georgia, serif'
    ;['Greetings to you, the lucky finder of this Golden Ticket,', 'from Mr. Willy Wonka! I shake you warmly by the hand!', 'Present this ticket at the factory gates'].forEach((l, i) => x.fillText(l, 300, 190 + i * 30, 500))
    x.font = 'bold 18px Georgia, serif'; x.fillText('FEB. 1  ·  10 A.M.  ·  FRONT GATES', 300, 282, 480)
    x.restore()
    const tt = new THREE.CanvasTexture(c)
    bar.userData.textures = [tt]
    tt.colorSpace = THREE.NoColorSpace
    tt.anisotropy = 4
    const gold = new THREE.MeshBasicNodeMaterial()
    {
      const n = normalView, v = normalize(positionView), px = (texture as any)(tt, uv())
      const sheen = reflect(v, n).dot(normalize(vec3(-0.2, 0.5, 0.85))).max(0).pow(8)
      const paperGold = mix(vec3(0.22, 0.12, 0.04), vec3(1, 0.86, 0.38), px.r) // (in colour: pale gold paper, its print a dark brown)
      gold.colorNode = mix(vec3(px.r).mul(0.95), paperGold.mul(0.95), WONKA_COLOUR.k).add(vec3(1, 0.9, 0.6).mul(sheen.mul(0.6)).mul(px.r))
      gold.opacityNode = px.a
      gold.alphaTest = 0.5
      gold.fog = false
    }
    const TW = W * 0.4, TH = D * 0.74 // (well inside: half under the wrapper still, and clear of the bite)
    bar.add(new THREE.Mesh(new THREE.PlaneGeometry(TW, TH).translate(0.09, -D * 0.06, ZT), gold))
  }
  // ---- the wrapper: the paper over it all, torn away to the right of the tear ----
  {
    const g = new THREE.PlaneGeometry(W, D).translate(0, 0, ZW)
    const uvA = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uvA.count; i++) uvA.setX(i, uvA.getX(i) * LABEL)
    const paper = new THREE.MeshBasicNodeMaterial()
    paper.colorNode = mix(lit((texture as any)(tex, uv()).rgb), lit((texture as any)(barColour(), uv()).rgb), WONKA_COLOUR.k)
    paper.opacityNode = step(positionLocal.x, tearAt(positionLocal.y).add(shift))
    paper.alphaTest = 0.5
    paper.fog = false
    bar.add(new THREE.Mesh(g, paper))
    // its edges round the sides of the bar (silver: the foil shows there), and its plain back
    const sides = tinMaterial(0)
    sides.colorNode = (sides.colorNode as any).mul(1.1)
    const hide = new THREE.MeshBasicNodeMaterial({ visible: false })
    const back = plain(0.14); back.colorNode = mix(back.colorNode as any, milk((back.colorNode as any).x), WONKA_COLOUR.k) // (its back, chocolate brown in colour too)
    bar.add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.006, D + 0.006, ZW - Z0 + 0.004).translate(0, 0, (ZW + Z0) / 2), [sides, sides, sides, sides, hide, back]))
  }
  // ---- the foil, torn with the paper and curling back along the tear: a ragged silver strip ----
  {
    const Nn = 2, wid = (_i: number) => 0.03
    const pos: number[] = []
    const P = (i: number, side: number) => {
      const y = -D / 2 + (i / Nn) * D, w = wid(i) * side
      const crinkle = 0
      // (from the tear it rises off the chocolate, toward us, curling back)
      return [tx(y) - 0.004 + w, y + crinkle, ZW - 0.002 - side * 0.006] // (a neat band of foil folded back at the wrapper's mouth)
    }
    for (let i = 0; i < Nn; i++) {
      const a0 = P(i, 0), a1 = P(i, 1), b0 = P(i + 1, 0), b1 = P(i + 1, 1)
      pos.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.computeVertexNormals()
    const silver = tinMaterial(0)
    silver.colorNode = (silver.colorNode as any).mul(1.5).add(0.12)
    silver.side = THREE.DoubleSide
    // (it goes with the tear, and is not seen past the bar's right edge while the tear has not yet run in)
    silver.opacityNode = step(positionLocal.x.add(shift), float(W / 2 + 0.01))
    silver.alphaTest = 0.5
    const strip = new THREE.Mesh(geo, silver)
    strip.onBeforeRender = () => { strip.position.x = (1 - open.value) * (W / 2 + 0.1) }
    bar.add(strip)
  }
  // floating, tipped toward us, turning slowly to and fro
  bar.position.set(0, 0.08, 0)
  const t0 = performance.now()
  let k = 0, last = t0
  ;(first.children[0] as THREE.Mesh).onBeforeRender = () => {
    const now = performance.now(), t = (now - t0) / 1000
    // (it comes in, grown from nothing, once the title has gone; hidden again while one is up)
    k = Math.min(1, Math.max(0, k + (WONKA_BAR_HOLD.held ? -1 : 1) * Math.min(0.1, (now - last) / 1000) / Math.max(0.05, WONKA_BAR.grow))); last = now
    bar.rotation.set(-0.25 + Math.sin(t * 0.37) * 0.1, -0.25 + Math.sin(t * 0.43) * 0.4, Math.sin(t * 0.29) * 0.06)
    bar.position.y = 0.08 + Math.sin(t * 0.6) * 0.04
    bar.scale.setScalar(WONKA_BAR.size * Math.max(1e-3, 1 - Math.pow(1 - k, 3)))
  }
  return bar
}

/** debug: the Oompa Loompas */
/** the Oompa-Loompas in a tornado: how much it has them (0…1, set every frame), which way, how fast they go round,
 *  the funnel's width and height, how fast they are carried up it, how fast they tumble */
export const OOMPA_TWIST = { k: 0, dir: 1, speed: 7, width: 1, height: 1, rise: 1, tumble: 1.6 }
export const OOMPAS = { count: 7, size: 0.28, tempo: 116, inset: 0.16, depth: 0 }

/**
 * Oompa Loompas, small, dancing on the snow at the bottom of the globe — seen mostly as silhouettes,
 * but each plainly one: the round bob of hair flipped out at its ends, the stocky body, and the wide
 * pale overalls with bib and straps and the white gloves that are all that catch the light. They pop up
 * out of the snow round the globe's edge, after the film's top shot (see the pop-up routine below).
 * Jointed at shoulder, elbow, hip and knee; nine instanced meshes for all of them, so ten cost nine draws.
 */
export function oompaLoompas(r: Rand) {
  const N = OOMPAS.count
  const tone = (geo: THREE.BufferGeometry, t: number) => {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(t), 3))
    return g
  }
  const DARK = 0.07, SKIN = 0.16, HAIR = 0.64, BROW = 0.95, PALE = 0.78, GLOVE = 0.92
  // the body: hips and bib of the overalls, the straps, the jumper, the striped collar, the dark face with its
  // white bushy eyebrows, and the rounded bob of hair — paler than the face — with a curl on top. Its origin is
  // at the hips (y 0.42 when standing); one unit is about its height. Three of them, each a little different:
  // the hair fuller or tighter, the curl to one side or the other, the brows raised, level or knitted, the build.
  const bodyGeo = (k: number) => {
    const fluff = [1, 1.07, 0.94][k], wide = [1, 1.06, 0.95][k], curl = [1, -1, 1][k], browTilt = [0.25, -0.15, 0.05][k], browUp = [0.008, 0, -0.004][k]
    const g: THREE.BufferGeometry[] = [
      tone(new THREE.CylinderGeometry(0.2, 0.23, 0.16, 16).scale(wide, 1, 1).translate(0, 0.04, 0), PALE),
      tone(new THREE.SphereGeometry(0.21, 16, 12).scale(wide, 1.05, 0.85).translate(0, 0.22, 0), DARK),
      tone(new THREE.BoxGeometry(0.22, 0.16, 0.04).translate(0, 0.18, 0.165), PALE),
      tone(new THREE.BoxGeometry(0.035, 0.24, 0.03).rotateZ(0.3).translate(-0.08, 0.26, 0.16), PALE),
      tone(new THREE.BoxGeometry(0.035, 0.24, 0.03).rotateZ(-0.3).translate(0.08, 0.26, 0.16), PALE),
      tone(new THREE.CylinderGeometry(0.075, 0.08, 0.05, 12).translate(0, 0.405, 0), PALE),
      tone(new THREE.CylinderGeometry(0.077, 0.077, 0.015, 12).translate(0, 0.41, 0), DARK),
      // the face, dark
      tone(new THREE.SphereGeometry(0.12, 16, 12).scale(1, 1.05, 0.95).translate(0, 0.5, 0.04), SKIN),
    ]
    // the eyebrows: two white bushy bars, set at each one's own angle
    for (const sx of [-1, 1]) {
      g.push(tone(new THREE.CapsuleGeometry(0.014, 0.045, 3, 6).rotateZ(Math.PI / 2 + sx * browTilt).translate(sx * 0.047, 0.555 + browUp, 0.15), BROW))
    }
    // the hair: the smooth rounded bob, flipped out at its ends and open over the face, and the cap over the
    // crown — fuller or tighter for each — with a curl on top swept to one side
    g.push(tone(new THREE.LatheGeometry([
      [0.0, 0.66], [0.07, 0.655], [0.115, 0.62], [0.135, 0.56], [0.14, 0.5], [0.15, 0.45], [0.175, 0.425], [0.18, 0.44], [0.155, 0.46], [0.13, 0.48], [0.115, 0.54],
    ].reverse().map(([x, y]) => new THREE.Vector2(x * 1.3 * fluff, y)), 20, Math.PI * 0.28, Math.PI * 1.44).translate(0, -0.52, 0).scale(1, 1.15, 1).translate(0, 0.52, 0), HAIR))
    g.push(tone(new THREE.SphereGeometry(0.15 * fluff, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(1.05, 1.1, 1.05).translate(0, 0.5, -0.02), HAIR))
    g.push(tone(new THREE.TorusGeometry(0.045 * fluff, 0.024 * fluff, 8, 14, Math.PI * 1.5).rotateY(Math.PI / 2).rotateZ(curl * 0.4).translate(curl * 0.03, 0.66, 0.05), HAIR))
    const out = mergeGeometries(g)!
    out.computeVertexNormals()
    return out
  }
  const THIGH = 0.19, SHIN = 0.17, UPPER = 0.14, FORE = 0.13
  const thigh = tone(new THREE.CylinderGeometry(0.09, 0.095, THIGH, 10).translate(0, -THIGH / 2, 0), PALE)
  const shin = mergeGeometries([
    tone(new THREE.CylinderGeometry(0.095, 0.1, SHIN, 10).translate(0, -SHIN / 2, 0), PALE),
    tone(new THREE.BoxGeometry(0.1, 0.06, 0.16).translate(0, -SHIN - 0.03, 0.03), DARK),
  ])!
  const upper = tone(new THREE.CylinderGeometry(0.048, 0.05, UPPER, 8).translate(0, -UPPER / 2, 0), DARK)
  const fore = mergeGeometries([
    tone(new THREE.CylinderGeometry(0.044, 0.048, FORE, 8).translate(0, -FORE / 2, 0), DARK),
    tone(new THREE.SphereGeometry(0.055, 10, 8).translate(0, -FORE - 0.03, 0), GLOVE),
  ])!
  for (const gm of [thigh, shin, upper, fore]) gm.computeVertexNormals()
  const mat = new THREE.MeshBasicNodeMaterial()
  {
    const lit = normalView.dot(normalize(vec3(-0.4, 0.6, 0.7))).mul(0.3).add(0.85)
    mat.colorNode = (attribute('color', 'vec3') as any).mul(lit)
    mat.fog = false
  }
  // body, thigh L/R, shin L/R, upper arm L/R, forearm L/R
  // the three bodies (each its own instanced mesh, every third figure on each), then the limbs
  const bodies = [0, 1, 2].map((k) => new THREE.InstancedMesh(bodyGeo(k), mat, Math.max(1, Math.ceil(N / 3))))
  const parts = [...bodies, ...[thigh, thigh, shin, shin, upper, upper, fore, fore].map((gm) => new THREE.InstancedMesh(gm, mat, N))]
  { const none = new THREE.Matrix4().makeScale(0, 0, 0); for (const b of bodies) for (let k = 0; k < b.count; k++) b.setMatrixAt(k, none) } // (the slots no figure uses)
  for (const p of parts) { p.frustumCulled = false; p.instanceMatrix.setUsage(THREE.DynamicDrawUsage) }
  const g = new THREE.Group()
  parts.forEach((p, k) => { g.add(p); p.visible = k < 3 || k > 6 }) // (the thighs and shins are out of shot: not drawn, but still disposed with the rest)

  // ---- a pose: the whole body (lean forward, lean to the side, turn, shift sideways) and each limb ----
  // For the left side: shoulder [forward(−)/back, out(−)/in], elbow [bend forward(−), bend in(+)/out(−)],
  // hip [forward(−), out(−)], knee [bend(+)]. The right side is given the same way and mirrored.
  type Side = { sh: [number, number]; el: [number, number]; hip: [number, number]; knee: number }
  type Pose = { lean: number; side: number; turn: number; dx: number; L: Side; R: Side }
  const side = (sh: [number, number], el: [number, number], hip: [number, number] = [0, -0.04], knee = 0): Side => ({ sh, el, hip, knee })
  const both = (s: Side, o: Partial<Pose> = {}): Pose => ({ lean: 0, side: 0, turn: 0, dx: 0, L: s, R: s, ...o })
  const STAND = side([0, -0.1], [-0.15, 0])
  const HIP = side([0.25, -0.8], [0.2, 1.7]) // (hand on the hip)
  const CACTUS = side([0, -1.45], [0, -1.5]) // (elbow out at the shoulder, hand up)
  const s = Math.sin, PI = Math.PI
  // ---- the pop-up routine, after the top shot of the 1971 film (0–15 s): heads pop in from every side
  // of the frame one by one, hold and sway, all duck at once, all pop back, duck one by one, back one by
  // one, and away. Here the globe's round outline is the hole: they pop in from its rim, feet to the glass, heads in. ----
  const LOOP = 15.5
  const order = [0, 3, 5, 1, 6, 2, 4]
  const events = Array.from({ length: N }, (_, i) => {
    const k = order.indexOf(i % 7) + Math.floor(i / 7) * 0.5
    return [
      [[1.5, 1.8, 2.2, 2.6, 3.0, 3.5, 4.0][Math.floor(k) % 7] + (k % 1), 1],
      [7.8 + k * 0.03, 0], [9.0 + k * 0.04, 1], [11.2 + k * 0.12, 0], [12.5 + k * 0.25, 1], [15.0, 0],
    ] as [number, number][]
  })
  const backOut = (x: number) => { const c = 2.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2 }
  const popAt = (i: number, t: number) => {
    let st = 0, at = -10
    for (const [et, v2] of events[i]) if (t >= et) { st = v2; at = et }
    const since = t - at
    if (st) return backOut(Math.min(1, since / 0.38))
    const k = Math.min(1, since / 0.2)
    return Math.max(0, 1 - k * k * (2.2 * k - 1.2)) // (snaps down, a little lift first)
  }
  const ARMS = [
    (b: number) => side([0, -2.5], [0, s(b * PI * 2) * 0.6]), // waving up
    () => HIP,
    (b: number) => ({ ...CACTUS, el: [0, -1.5 + Math.abs(s(b * PI)) * 0.4] as [number, number] }),
  ]
  const heights = Array.from({ length: N }, () => 0.9 + r() * 0.2)
  const M = new THREE.Matrix4(), J = new THREE.Matrix4(), K = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), sv = new THREE.Vector3()
  const joint = (out: THREE.Matrix4, from: THREE.Matrix4, x: number, y: number, rx: number, rz: number) =>
    out.copy(from).multiply(K.compose(v.set(x, y, 0), q.setFromEuler(new THREE.Euler(rx, 0, rz)), one))
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
  let time = 0, beats = 0
  // where on the rim each pops in (0 is the top): top, the sides high and low, low down near the snow
  // (none at the very top: hanging head-down there, half cut off by the top of the glass, it read as a glitch)
  const RIM = [-0.8, 0.8, -1.5, 1.5, -2.2, 2.2, Math.PI]
  const B = new THREE.Matrix4(), q2 = new THREE.Quaternion(), upV = new THREE.Vector3(), fwd = new THREE.Vector3(), rgt = new THREE.Vector3()
  const camW = new THREE.Vector3(0, 0, 10), sR = new THREE.Vector3(), sU = new THREE.Vector3()
  const vT = new THREE.Vector3(), qT = new THREE.Quaternion(), axT = new THREE.Vector3()
  let spin = 0
  const place = (dt: number) => {
    time = (time + dt) % LOOP
    spin += dt * OOMPA_TWIST.speed * OOMPA_TWIST.k * OOMPA_TWIST.dir
    beats += (dt * OOMPAS.tempo) / 60
    const S = OOMPAS.size
    const R = Math.sqrt(Math.max(0, 0.96 ** 2 - OOMPAS.depth ** 2)) - OOMPAS.inset
    // the view's axes in the globe's own space: toward the camera, and its right and up across the picture
    g.worldToLocal(fwd.copy(camW)).normalize()
    sR.set(0, 1, 0).cross(fwd).normalize(); sU.crossVectors(fwd, sR)
    for (let i = 0; i < N; i++) {
      // round the rim of the globe as we see it — the round hole of the film's shot — feet to the glass, heads in
      const a = RIM[i % 7] + Math.floor(i / 7) * 0.4
      const ox = Math.sin(a), oy = Math.cos(a)
      const pop = popAt(i, time) * (1 - OOMPA_TWIST.k) + OOMPA_TWIST.k // (all out in the tornado)
      const sc = S * heights[i]
      const sway = s(beats * PI + i) * 0.14
      const p = both(STAND, { side: sway, lean: 0.25 - Math.abs(sway) * 0.5, L: ARMS[i % 3](beats), R: ARMS[(i + (i % 2)) % 3](beats + 0.5) })
      // (only the top half shows, leaning in past the edge as in the film; the legs are out of shot)
      const r = R + (1 - pop) * 0.7 * sc
      // (the rim and their faces are worked out from where the camera is, however the globe is turned)
      upV.copy(sR).multiplyScalar(-ox).addScaledVector(sU, -oy); rgt.crossVectors(upV, fwd)
      B.makeBasis(rgt, upV, fwd)
      q.setFromRotationMatrix(B).multiply(q2.setFromEuler(e.set(p.lean, 0, p.side)))
      v.copy(sR).multiplyScalar(ox * r).addScaledVector(sU, oy * r).addScaledVector(fwd, OOMPAS.depth)
      if (OOMPA_TWIST.k > 0.001) {
        // caught up in the tornado: whirled round the globe in a funnel — low and tight at the bottom, high and wide
        // at the top — each tumbling over and over as it goes
        const T = OOMPA_TWIST, k = T.k * T.k * (3 - 2 * T.k)
        const h = ((i + 0.5) / N + spin * 0.02 * T.rise) % 1 // (and slowly carried up, round and round)
        const ang = i * 2.39996 + spin * (1.6 - h) // (faster low down)
        const rad = (0.12 + 0.55 * h) * T.width
        vT.set(Math.cos(ang) * rad, -0.55 + h * 1.15 * T.height, Math.sin(ang) * rad)
        v.lerp(vT, k)
        axT.set(Math.sin(i * 1.7), 0.6, Math.cos(i * 2.3)).normalize()
        qT.setFromAxisAngle(axT, spin * T.tumble * (0.7 + (i % 3) * 0.25) + i)
        q.slerp(qT, k)
      }
      M.compose(v, q, sv.setScalar(sc * Math.max(0.001, Math.min(pop * 1.6, 1.12))))
      bodies[i % 3].setMatrixAt(Math.floor(i / 3), M)
      const limb = (sd: Side, m: number, kT: number, kS: number, kU: number, kF: number) => {
        parts[kT].setMatrixAt(i, ZERO)
        parts[kS].setMatrixAt(i, ZERO)
        joint(J, M, 0.22 * m, 0.32, sd.sh[0], -sd.sh[1] * m)
        parts[kU].setMatrixAt(i, J)
        joint(J, J, 0, -UPPER, sd.el[0], -sd.el[1] * m)
        parts[kF].setMatrixAt(i, J)
      }
      limb(p.L, -1, 3, 5, 7, 9)
      limb(p.R, 1, 4, 6, 8, 10)
    }
    for (const pt of parts) pt.instanceMatrix.needsUpdate = true
  }
  parts[0].onBeforeRender = (_r, _s, cam) => { cam.getWorldPosition(camW) }
  place(0)
  g.userData.update = (dt: number) => place(Math.min(dt, 1 / 30))
  return g
}
