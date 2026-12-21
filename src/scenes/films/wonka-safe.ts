import * as THREE from 'three/webgpu'
import { smoothstep, texture, uniform, uv, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the safe-door beside the globe (Wonka): where it stands (× the globe's radius: across, in front), its size, how it
 *  is turned toward us (radians), how far a scroll or a drag goes for one number (px), how long the dial must rest on a
 *  number for it to count (s), and the combination */
export const SAFE = { on: true, across: 1.3, front: 0.6, size: 0.9, turn: -0.4, pxPerNumber: 28, dragPerNumber: 7, settle: 0.6, wait: 0.35, stay: 8 }
/** the combination, kept only as one-way codes (step:number hashed), so the numbers are nowhere in the code; isCode() tests a number against its step */
const CODE = ['1b2tv28', '1561inz', 'u27p9l']
const isCode = (step: number, v: number) => { const s = `${step}:${v}:snowreel-safe`; let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0 } return x.toString(36) === CODE[step] }
/** its colours (tints over its own light and shade): the door's boards, the iron of its frame, straps and curls, the
 *  brass (rivets, rays, swirl, handle), the steps, the dial's face, its marks, the number in its middle, and the light */
/** his silhouette in the doorway: its height (the doorway is 0.86 tall), across and up from the doorway's foot, and how soft its edge is */
export const SAFE_FIGURE = { size: uniform(0.7), x: uniform(0), y: uniform(0.005), blur: uniform(0) }
export const SAFE_LOOK = {
  wood: uniform(new THREE.Color('#ffffff')), iron: uniform(new THREE.Color('#ffffff')), brass: uniform(new THREE.Color('#ffffff')), stone: uniform(new THREE.Color('#ffffff')),
  face: uniform(new THREE.Color('#ffffff')), figure: uniform(new THREE.Color('#050505')), marks: uniform(new THREE.Color('#ffffff')), number: uniform(new THREE.Color('#f4efe4')), light: uniform(new THREE.Color('#fff0d0')),
}
const TITLE_FONT = (px: number) => `500 ${px}px Didot, "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif` // (the film titles' face)

/** the dial's face: 101 marks round it (0 … 100), every tenth long and numbered; its middle left clear for the number */
function dialFace() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!, m = 256
  // (the dial's face lands on its disc turned a quarter clockwise — the cylinder's own mapping — so it is drawn turned a
  //  quarter back: 0 at the top under the index, the numbers upright, so the mark at the index is the number in the middle)
  g.translate(m, m); g.rotate(-Math.PI / 2); g.translate(-m, -m)
  g.fillStyle = '#d9d3c4'; g.beginPath(); g.arc(m, m, 250, 0, Math.PI * 2); g.fill()
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 10; g.beginPath(); g.arc(m, m, 244, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#1e1e1e'; g.strokeStyle = '#1e1e1e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = TITLE_FONT(38)
  for (let i = 0; i < 101; i++) {
    const a = (i / 101) * Math.PI * 2, long = i % 10 === 0, r0 = 236, r1 = long ? 196 : i % 5 === 0 ? 210 : 220
    g.lineWidth = long ? 5 : 2.5
    g.beginPath(); g.moveTo(m + Math.sin(a) * r0, m - Math.cos(a) * r0); g.lineTo(m + Math.sin(a) * r1, m - Math.cos(a) * r1); g.stroke()
    if (long) g.fillText(String(i), m + Math.sin(a) * 166, m - Math.cos(a) * 166)
  }
  g.fillStyle = '#262626'; g.beginPath(); g.arc(m, m, 122, 0, Math.PI * 2); g.fill()
  g.strokeStyle = '#8a8478'; g.lineWidth = 4; g.beginPath(); g.arc(m, m, 122, 0, Math.PI * 2); g.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** the doorway: straight sides, a pointed arch (`grow` > 0: bigger all round, for the frame) */
function doorShape(grow = 0) {
  const w = 0.34 + grow * 2, h = 0.86 + grow * 1.5, sh = 0.58 + grow
  const s = new THREE.Shape()
  s.moveTo(-w / 2, -grow)
  s.lineTo(-w / 2, sh)
  s.bezierCurveTo(-w / 2, sh + 0.17, -0.05, h - 0.06, 0, h)
  s.bezierCurveTo(0.05, h - 0.06, w / 2, sh + 0.17, w / 2, sh)
  s.lineTo(w / 2, -grow)
  s.lineTo(-w / 2, -grow)
  return s
}
/** a flat spiral of iron or brass: `turns` round, from `r0` out to `r1`, as a tube */
function spiral(r0: number, r1: number, turns: number, thick: number, start = 0, dir = 1) {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = start + dir * t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)) }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, thick, 5)
}

/**
 * The little door beside the globe: a tall arched door, straight and true, in a heavy iron frame studded with brass
 * rivets; iron curls off its shoulders and its point, two long strap-hinges ending in spirals, a brass swirl high on it
 * and, in the middle, a big combination dial in a sunburst of brass rays, the number it is on shown in its centre. With
 * the pointer on the dial, scrolling — or dragging — up and down turns it a number at a time; rest on one and it is
 * taken. The three in turn and it holds its breath, then swings wide and warm light pours out across the floor, motes
 * of sugar dust drifting up in it.
 */
export class WonkaSafe {
  readonly group = new THREE.Group()
  private door = new THREE.Group()
  private dial: THREE.Mesh
  private hover = uniform(0)
  private light = uniform(0)
  /** a number taken: its figure flares, then fades back */
  private flash = uniform(0)
  /** his silhouette in the doorway, once it is open (0 … 1) */
  private figure = new THREE.Group()
  private figureOn = uniform(0)
  private figAspect = 1080 / 1350
  private figEl: HTMLDivElement | null = null
  private figCorner = [new THREE.Vector3(), new THREE.Vector3()]
  /** the page element, made the first time it is needed: his shape (dark in the picture) as a mask over a fill of his colour */
  private figureEl() {
    if (this.figEl) return this.figEl
    const d = document.createElement('div')
    d.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;opacity:0;z-index:1;-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;will-change:transform,opacity'
    document.body.appendChild(d); this.figEl = d
    const img = new Image()
    img.onload = () => {
      this.figAspect = img.width / img.height
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      const g = c.getContext('2d')!; g.drawImage(img, 0, 0)
      const px = g.getImageData(0, 0, c.width, c.height), a = px.data
      for (let k = 0; k < a.length; k += 4) { const ink = (a[k + 3] / 255) * (255 - (a[k] * 0.3 + a[k + 1] * 0.59 + a[k + 2] * 0.11)); /* (dark and solid = him: black on white, or black on clear) */; a[k] = a[k + 1] = a[k + 2] = 255; a[k + 3] = ink }
      g.putImageData(px, 0, 0)
      const url = `url(${c.toDataURL('image/png')})`
      d.style.setProperty('-webkit-mask-image', url); d.style.setProperty('mask-image', url)
    }
    img.src = new URL('../../assets/textures/wonka-silhouette.webp', import.meta.url).href
    return d
  }
  /** each frame: keep the overlay on the doorway (or hide it) */
  overlay(camera: THREE.Camera, shown: boolean) {
    const on = shown && this.figure.visible && this.figureOn.value > 0.002
    if (!on) { if (this.figEl) this.figEl.style.opacity = '0'; return }
    const d = this.figureEl(), F = SAFE_FIGURE, H = F.size.value, W = H * this.figAspect
    this.figure.updateWorldMatrix(true, false)
    const [a, b] = this.figCorner
    a.set(F.x.value - W / 2, F.y.value, 0).applyMatrix4(this.figure.matrixWorld).project(camera)
    b.set(F.x.value + W / 2, F.y.value + H, 0).applyMatrix4(this.figure.matrixWorld).project(camera)
    const x0 = (Math.min(a.x, b.x) + 1) / 2 * innerWidth, x1 = (Math.max(a.x, b.x) + 1) / 2 * innerWidth
    const y0 = (1 - b.y) / 2 * innerHeight, y1 = (1 - a.y) / 2 * innerHeight
    const hPx = y1 - y0
    d.style.width = `${x1 - x0}px`; d.style.height = `${hPx}px`; d.style.transform = `translate(${x0}px, ${y0}px)`
    d.style.background = '#' + (SAFE_LOOK.figure.value as THREE.Color).getHexString()
    d.style.filter = F.blur.value > 0 ? `blur(${(F.blur.value / H) * hPx}px)` : ''
    d.style.opacity = String(this.figureOn.value)
  }
  private numCanvas = document.createElement('canvas')
  private numTex: THREE.CanvasTexture
  private drawn = -1
  private motes: THREE.InstancedMesh
  private mote = [...Array(36)].map(() => ({ x: 0, y: 0, z: 0, v: 0, life: 0, s: 0 }))
  private value = 0
  private shown = 0
  private acc = 0
  private still = 0
  private judged = -1
  private got = 0
  private openT = -1
  private dialAt = new THREE.Vector3()
  private sphere = new THREE.Sphere()
  private ray = new THREE.Raycaster()
  private hot = false
  /** the dial ticked (one number), a number was taken (`step` 1 … 3), it started over, the door opened */
  onTick?: () => void
  onSet?: (step: number) => void
  onWrong?: () => void
  onOpen?: () => void
  /** he has stepped into the doorway (Santa greets him), and the door has swung to again */
  onGreet?: () => void
  onClose?: () => void
  private greeted = false
  get number() { return this.value }
  get open() { return this.openT >= 0 }
  get hovered() { return this.hot }

  constructor() {
    const L = SAFE_LOOK
    const tint = (m: THREE.MeshBasicNodeMaterial, c: any) => { m.colorNode = (m.colorNode as any).mul(c); m.side = THREE.DoubleSide; return m }
    const wood = tint(NeverBook.look(0.45, 0.55, 0.06, 0.02), L.wood), iron = tint(NeverBook.look(0.5, 0.7, 0.03, 0.06), L.iron)
    const stone = tint(NeverBook.look(0.4, 0.5, 0.08, 0.16), L.stone), brass = tint(NeverBook.look(0.55, 0.8, 0.01, 0.42), L.brass)
    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = rz; to.add(o); return o }
    // two steps
    // (no two faces in one plane, or they flicker: the upper step a little wider than the frame's foot, which runs down
    // into it, and sunk a hair into the lower; the lower lifted a hair off the floor)
    add(this.group, new THREE.BoxGeometry(0.6, 0.05, 0.3), stone, 0, 0.026, 0.05)
    add(this.group, new THREE.BoxGeometry(0.5, 0.054, 0.2), stone, 0, 0.073, 0.01)
    const Y = 0.1
    // the frame: the outline grown all round with the doorway cut out of it, bevelled; rivets round it
    const fs = doorShape(0.06); fs.holes.push(new THREE.Path(doorShape(0).getPoints(48)))
    add(this.group, new THREE.ExtrudeGeometry(fs, { depth: 0.09, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 }), iron, 0, Y, -0.05)
    { const pts = doorShape(0.03).getSpacedPoints(28); for (const p of pts.slice(0, -1)) if (p.y > 0.01) add(this.group, new THREE.SphereGeometry(0.009, 8, 6), brass, p.x, Y + p.y, 0.05) }
    // iron curls: one off each shoulder (mirrored), one off the point
    add(this.group, spiral(0.008, 0.06, 1.5, 0.007, 0, 1), iron, -0.3, Y + 0.6, 0)
    add(this.group, spiral(0.008, 0.06, 1.5, 0.007, Math.PI, -1), iron, 0.3, Y + 0.6, 0)
    add(this.group, spiral(0.006, 0.04, 1.6, 0.006, -Math.PI / 2, 1), iron, 0, Y + 0.97, 0)
    // the light behind the door, through the open doorway
    const glow = new THREE.MeshBasicNodeMaterial(); glow.colorNode = (L.light as any).mul(this.light.mul(2.2)).add(0.015); (glow as any).fog = false
    add(this.group, new THREE.ShapeGeometry(doorShape(0.004), 24), glow, 0, Y, -0.02)
    // the shaft of light pouring out, and its pool on the floor
    const beamM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); (beamM as any).fog = false
    beamM.colorNode = L.light; beamM.opacityNode = smoothstep(1, 0.1, uv().y).mul(smoothstep(0.5, 0.15, uv().x.sub(0.5).abs())).mul(this.light).mul(0.28)
    for (const k of [-1, 0, 1]) { const b = add(this.group, new THREE.PlaneGeometry(0.5 + Math.abs(k) * 0.1, 1.3).translate(0, -0.65, 0), beamM, k * 0.07, Y + 0.45, 0.05); b.rotation.x = -1.15 - Math.abs(k) * 0.08; b.rotation.y = k * 0.35 }
    const pool = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); (pool as any).fog = false
    pool.colorNode = L.light; pool.opacityNode = smoothstep(0.5, 0.05, uv().sub(vec3(0.5, 0.8, 0).xy).mul(vec3(1.3, 0.8, 0).xy).length()).mul(this.light).mul(0.5)
    add(this.group, new THREE.PlaneGeometry(0.9, 1.4).rotateX(-Math.PI / 2), pool, 0, 0.003, 0.75)
    // the door, hung on its left edge; everything on it centred on its middle line
    const HX = -0.17
    this.door.position.set(HX, Y, 0); this.group.add(this.door)
    const D = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rz = 0) => add(this.door, g, m, x - HX, y, z, rz)
    D(new THREE.ExtrudeGeometry(doorShape(-0.008), { depth: 0.035, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 24 }), wood, 0, 0, -0.005)
    // its boards: grooves, evenly spaced and straight
    for (const x of [-0.105, -0.035, 0.035, 0.105]) D(new THREE.BoxGeometry(0.005, 0.56, 0.004), iron, x, 0.3, 0.038)
    // two strap-hinges from the hinge side, each ending in a spiral at the same place
    for (const y of [0.15, 0.6]) { D(new THREE.BoxGeometry(0.17, 0.022, 0.008), iron, -0.085, y, 0.042); D(spiral(0.006, 0.026, 1.4, 0.005, Math.PI, -1), iron, 0.026, y, 0.044) }
    // the brass swirl, centred high in the arch
    D(spiral(0.004, 0.04, 2.6, 0.0045, 0), brass, 0, 0.74, 0.045)
    // the dial, centred, in a sunburst of rays
    const dy = 0.38
    D(new THREE.CylinderGeometry(0.1, 0.105, 0.014, 48).rotateX(Math.PI / 2), iron, 0, dy, 0.04)
    const face = new THREE.MeshBasicNodeMaterial(); (face as any).fog = false
    { const tx = texture(dialFace()).rgb, ink = smoothstep(0.5, 0.2, tx.r) // (the marks: where the face is dark)
      face.colorNode = tx.mul(L.face as any).mul(ink.oneMinus()).add(tx.mul(L.marks as any).mul(ink)).mul(this.hover.mul(0.4).add(0.95)) }
    this.dial = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.022, 56).rotateX(Math.PI / 2), [iron, face, iron] as any)
    this.dial.position.set(-HX, dy, 0.055); this.door.add(this.dial)
    D(new THREE.ConeGeometry(0.012, 0.026, 3).rotateZ(Math.PI), brass, 0, dy + 0.105, 0.06) // (the index, over the dial)
    // the number it is on, in the middle of the dial (it does not turn with it), in the titles' face
    this.numCanvas.width = this.numCanvas.height = 128
    this.numTex = new THREE.CanvasTexture(this.numCanvas); this.numTex.colorSpace = THREE.SRGBColorSpace
    const nm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); (nm as any).fog = false
    { const t = texture(this.numTex); nm.colorNode = (L.number as any).mul(this.hover.mul(0.25).add(0.9).add(this.flash.mul(1.4))); nm.opacityNode = t.a }
    D(new THREE.CircleGeometry(0.04, 32), nm, 0, dy, 0.068)
    // the handle: a curled lever, low on the latch side
    D(spiral(0.004, 0.028, 1.2, 0.006, -Math.PI / 2), brass, 0.12, 0.24, 0.05)
    // his silhouette in the doorway: not drawn into the scene (that is rendered at a fraction of the screen's resolution,
    // and a sharp black figure against white light shows every pixel) but laid over the picture as a page element, at
    // the screen's full resolution — your picture itself (assets/textures/wonka-silhouette.webp), made a mask once — kept
    // on the doorway each frame. Here only where he stands (the group the overlay follows).
    this.figure.position.set(0, Y, -0.012); this.figure.visible = false; this.group.add(this.figure)
    // sugar dust drifting up in the light once it is open
    const mm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); (mm as any).fog = false
    mm.colorNode = L.light; mm.opacityNode = smoothstep(0.5, 0.1, uv().sub(0.5).length()).mul(this.light).mul(0.9)
    this.motes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mm, this.mote.length); this.motes.frustumCulled = false; this.group.add(this.motes)
    // (fewer draws: the frame, its rivets and curls, and the door's straps, bolts and swirls — one mesh per material; the dial kept)
    mergeByMaterial(this.group); mergeByMaterial(this.door, new Set<THREE.Object3D>([this.dial]))
    this.drawNumber()
    this.group.name = 'wonka-safe'
    this.group.visible = false
  }

  private drawNumber() {
    if (this.drawn === this.value) return
    this.drawn = this.value
    const g = this.numCanvas.getContext('2d')!
    g.clearRect(0, 0, 128, 128)
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const s = String(this.value).padStart(2, '0')
    g.font = TITLE_FONT(s.length > 2 ? 74 : 96)
    g.fillText(s, 64, 70)
    this.numTex.needsUpdate = true
  }

  private placed = false
  /** stood again where the globe is now (a setting changed) */
  unplace() { this.placed = false }
  /** where it stands: beside the globe, on the floor — set once as the scene comes, then it stays put (dragging the
   *  globe about does not carry it along) */
  place(globe: THREE.Vector3, radius: number) {
    if (this.placed) return
    this.placed = true
    const S = SAFE
    this.group.position.set(globe.x + S.across * radius, FLOOR, globe.z + S.front * radius)
    this.group.rotation.y = S.turn
    this.group.scale.setScalar(S.size * radius * 1.1)
  }

  /** is the pointer over the dial (generously)? */
  /** where its dial is and how big round (world), for the hint ribbon; null once it is open */
  dialSpot(out: THREE.Vector3) {
    if (!this.group.visible || !SAFE.on || this.openT >= 0) return null
    return { at: this.dial.getWorldPosition(out), size: 0.06 * this.group.scale.x } // (the dial itself; its click is more forgiving)
  }
  over(clientX: number, clientY: number, camera: THREE.Camera) {
    if (!this.group.visible || !SAFE.on || this.openT >= 0) return false
    this.dial.getWorldPosition(this.dialAt)
    this.sphere.set(this.dialAt, 0.16 * this.group.scale.x)
    this.ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1), camera)
    return this.ray.ray.intersectsSphere(this.sphere)
  }
  point(on: boolean) { this.hot = on }

  /** turned by `px`: up (negative, as a scroll up or a drag up) on, down back */
  scroll(px: number, per = SAFE.pxPerNumber) {
    if (this.openT >= 0) return
    this.acc += px
    const P = Math.max(2, per)
    while (Math.abs(this.acc) >= P) {
      const s = this.acc > 0 ? -1 : 1
      this.acc += s * P
      this.value = (this.value + s + 101) % 101
      this.still = 0
      this.onTick?.()
    }
  }

  private drift(dt: number, on: boolean) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3()
    this.mote.forEach((o, i) => {
      if (o.life <= 0 && on && Math.random() < dt * 3) Object.assign(o, { x: (Math.random() - 0.5) * 0.25, y: 0.12 + Math.random() * 0.5, z: 0.05 + Math.random() * 0.5, v: 0.03 + Math.random() * 0.06, life: 1, s: 0.006 + Math.random() * 0.01 })
      if (o.life > 0) { o.life -= dt * 0.3; o.y += o.v * dt; o.x += Math.sin(o.y * 9 + i) * 0.02 * dt; o.z += 0.02 * dt }
      const s = o.life > 0 ? o.s * Math.sin(Math.PI * Math.min(1, o.life)) : 0
      this.motes.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q, sc.set(s, s, s)))
    })
    this.motes.instanceMatrix.needsUpdate = true
  }

  screen(camera: THREE.Camera) { this.dial.getWorldPosition(this.dialAt); const v = this.dialAt.clone().project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight } }

  reset() { this.placed = false; this.greeted = false; this.value = 0; this.shown = 0; this.acc = 0; this.still = 0; this.judged = -1; this.got = 0; this.openT = -1; this.door.rotation.y = 0; this.light.value = 0; this.dial.rotation.z = 0; this.figure.visible = false; this.figureOn.value = 0; this.flash.value = 0; if (this.figEl) this.figEl.style.opacity = '0'; for (const o of this.mote) o.life = 0; this.drift(0, false); this.drawNumber() }
  openNow() { if (this.openT < 0) { this.got = 3; this.openT = 0; this.onOpen?.() } }

  update(dt: number) {
    this.hover.value += ((this.hot ? 1 : 0) - this.hover.value) * (1 - Math.exp(-dt * 10))
    this.flash.value = Math.max(0, this.flash.value - dt * 1.5)
    this.drawNumber()
    let diff = this.value - this.shown
    if (diff > 50) diff -= 101; if (diff < -50) diff += 101
    this.shown += diff * (1 - Math.exp(-dt * 18))
    this.dial.rotation.z = (this.shown / 101) * Math.PI * 2
    if (this.openT >= 0) {
      // the combination right: a breath (`wait`), it swings wide (overshooting, settling) and the light pours out; he steps
      // into the doorway; it stays open `stay` s — then he fades, the light goes down, the door swings to, and the dial
      // spins back to 0, ready to be opened again
      this.openT += dt
      const S = SAFE, t = this.openT, W = S.wait, close = W + 1.4 + S.stay
      const sw = Math.max(0, t - W), k = sw <= 0 ? 0 : 1 - Math.exp(-sw * 3.2) * Math.cos(sw * 5.5)
      const c = Math.max(0, t - close), ck = Math.min(1, c / 1.4), shut = ck * ck * (3 - 2 * ck)
      this.door.rotation.y = -1.75 * k * (1 - shut) + (t < W ? Math.sin(t * 60) * 0.004 : 0)
      const up = Math.min(1, Math.min(1, t / Math.max(0.05, W)) * 0.35 + Math.min(1, sw / 0.7) * 0.65)
      this.light.value = up * (1 - Math.min(1, c / 1.1))
      this.drift(dt, sw > 0 && c <= 0)
      this.figure.visible = true
      const f = Math.min(1, Math.max(0, (t - W - 0.4) / 1.2)), fe = f * f * (3 - 2 * f)
      if (f > 0 && !this.greeted) { this.greeted = true; this.onGreet?.() }
      this.figureOn.value = fe * (1 - Math.min(1, c / 0.7))
      this.figure.scale.setScalar(1); this.figure.rotation.z = 0 // (he only fades in: no step, no sway)
      if (c >= 1.5) { this.onClose?.(); this.reset(); this.placed = true }
      return
    }
    this.still += dt
    if (this.still >= SAFE.settle && this.judged !== this.value) {
      this.judged = this.value
      // the next number of the code, rested on, is taken (the number flashes); any other is passed over, not held against it
      // (turning from 99 to 44 the dial rests on others on the way). Back to the first one starts it over.
      if (isCode(this.got, this.value)) { this.got++; this.flash.value = 1; this.onSet?.(this.got); if (this.got >= CODE.length) { this.openT = 0; this.onOpen?.() } }
      else if (this.got > 0 && isCode(0, this.value)) { this.got = 1; this.flash.value = 1; this.onWrong?.() }
    }
  }
}
