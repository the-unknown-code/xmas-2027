import * as THREE from 'three/webgpu'
import { abs, dot, float, mix, normalView, positionViewDirection, pow, smoothstep, uniform, vec3 } from 'three/tsl'

/**
 * A present in the shape of a coffin, standing in the Nightmare globe: tall and crooked, narrow at the head, wide at
 * the shoulders, lacquered nearly black, tied with a pale satin ribbon and a great drooping bow whose tails curl down in
 * spirals. Now and then it comes alive — it shudders (anticipation), its lid creaks open a crack, two mismatched eyes
 * blink and glance about inside, and it slams shut: the coffin squashes down and springs back, and the bow and its
 * curls bounce after it (follow-through). Shaken, the lid rattles and the bow flops about.
 *
 * Its height (× the globe's radius), how it leans (°), how it is turned (°), how often it peeks (s, from … to), how far
 * the lid opens (rad), how long the eyes look about (s), how bright the eyes
 */
/** the Nightmare's colours by hand (once the Méliès print has been, E35: the moon's cord pulled in that scene): the
 *  coffin's ribbon washed red, the carved pumpkin its own orange — how much, how long it takes to come (s). `k`: how
 *  far in it is (0 … 1) */
export const NIGHT_COLOUR = { strength: 0.9, fadeIn: 1.5, k: uniform(0) }

export const COFFIN = { height: 0.92, lean: -7, turn: -18, sink: 0.02, every: 6, everyTo: 12, open: 0.85, peek: 1.4, eyes: uniform(1.6), satin: uniform(0.82), edge: uniform(0.35) }
/** (satin: how pale the ribbon; edge: how much backlight catches the lacquer's edges; sink: how far its foot is down in
 *  the snow, × the globe's radius) */

// the coffin's outline, front on (x across, y up; 1 = its height): narrow head, wide shoulders, tapering to the foot,
// and drawn a little crooked
const OUTLINE: [number, number][] = [[-0.16, 1], [0.15, 0.985], [0.29, 0.73], [0.165, 0], [-0.15, 0.012], [-0.3, 0.71]]
const crook = ([x, y]: [number, number]): [number, number] => [x + y * 0.035 + Math.sin(y * 3) * 0.006, y]
const DEPTH = 0.24, LID = 0.05

function outlineShape(inset = 0) {
  const pts = OUTLINE.map(crook)
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => {
    const k = inset ? 1 - inset / Math.hypot(x - cx, y - cy) : 1
    const px = cx + (x - cx) * k, py = cy + (y - cy) * k
    if (i) s.lineTo(px, py); else s.moveTo(px, py)
  })
  s.closePath()
  return s
}

/** the shoulder of the outline on the left: the lid's hinge runs up and down through it */
const HINGE_X = crook(OUTLINE[5])[0] + 0.005

export class CoffinGift {
  readonly group = new THREE.Group()
  private box = new THREE.Group()
  private lid = new THREE.Group()
  private bow = new THREE.Group()
  private curls: THREE.Object3D[] = []
  private loops: THREE.Object3D[] = []
  /** where its foot stands (set by the scene); COFFIN.sink lowers it from there */
  baseY = 0
  private eyes: THREE.Mesh[] = []
  private eyeHolder = new THREE.Group()
  private state: 'rest' | 'shudder' | 'creak' | 'peek' | 'slam' = 'rest'
  private wait = 3
  private st = 0
  private lidA = 0
  private lidV = 0
  private squash = 0
  private squashV = 0
  private bowS = [0, 0]
  private curlS = [0, 0]
  private blink = 0
  private look = 0
  private jitter = 0

  constructor() {
    // drawn in the scene's monochrome: the lacquer nearly black, its edges and bevels catching the backlight; the satin
    // pale and self-lit, brightest where it faces us, with a soft sheen running along its folds
    const facing = abs(dot(normalView, positionViewDirection))
    const wood = new THREE.MeshBasicNodeMaterial()
    wood.colorNode = vec3(float(0.018).add(pow(float(1).sub(facing), 3).mul(COFFIN.edge)))
    const inside = new THREE.MeshBasicNodeMaterial(); inside.colorNode = vec3(0.004)
    const satin = new THREE.MeshBasicNodeMaterial()
    const sheen = mix(float(0.32), float(1), smoothstep(0.1, 0.95, facing)).mul(COFFIN.satin), gloss = pow(facing, 24).mul(0.25)
    // (washed red by hand: deep in the folds, brighter where it faces the light, its gloss still pale)
    const red = vec3(0.85, 0.035, 0.05).mul(sheen.mul(1.3)).add(vec3(1, 0.45, 0.45).mul(gloss))
    satin.colorNode = mix(vec3(sheen.add(gloss)), red, NIGHT_COLOUR.k)
    const glow = new THREE.MeshBasicNodeMaterial(); glow.colorNode = vec3(1.0, 0.95, 0.7).mul(COFFIN.eyes)
    const bevel = { bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 1 }
    // the box: its back and sides in wood; its open front (seen when the lid swings) dark inside
    const body = new THREE.ExtrudeGeometry(outlineShape(), { depth: DEPTH, ...bevel })
    this.box.add(new THREE.Mesh(body, [inside, wood]))
    // a moulding round the box's front edge, so the opening reads
    const rim = new THREE.ExtrudeGeometry(outlineShape(), { depth: 0.012, bevelEnabled: false })
    rim.translate(0, 0, DEPTH - 0.006)
    const rimMesh = new THREE.Mesh(rim, wood); rimMesh.scale.set(1.02, 1.01, 1); this.box.add(rimMesh)
    // the eyes, deep inside: one big and round, one a narrow squint
    this.eyeHolder.position.set(0.165, 0.79, DEPTH + 0.016) // (just in front of the box's face — its bevel stands 0.012 out) // (on the dark front, under the lid, toward the side that opens)
    for (const [x, rx, ry] of [[-0.05, 0.034, 0.042], [0.045, 0.027, 0.016]] as const) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(1, 20), glow); e.position.set(x, 0, 0); e.scale.set(rx, ry, 1); e.userData.ry = ry
      this.eyeHolder.add(e); this.eyes.push(e)
    }
    this.box.add(this.eyeHolder)
    // the lid, hinged on the left shoulder: a panel with a raised cross-moulding, the ribbon tied over it
    this.lid.position.set(HINGE_X, 0, DEPTH + 0.026) // (clear of the box's bevelled face, and of the eyes)
    const lidGeo = new THREE.ExtrudeGeometry(outlineShape(0.004), { depth: LID, ...bevel }); lidGeo.translate(-HINGE_X, 0, 0)
    this.lid.add(new THREE.Mesh(lidGeo, wood))
    const panel = new THREE.ExtrudeGeometry(outlineShape(0.06), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 })
    panel.translate(-HINGE_X, 0, LID + 0.004); this.lid.add(new THREE.Mesh(panel, wood))
    // the ribbon: flat satin following curves laid by hand — off-centre and on a slant, a little uneven in width,
    // twisting where it turns, wrapping over the lid's edges; then a lopsided bow on the crossing
    const strip = (pts: number[][], wide: number, twist = 0.35, taper = 0) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal')
      const N = Math.max(24, pts.length * 10), pos: number[] = [], idx: number[] = []
      const fwd = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3()
      for (let i = 0; i <= N; i++) {
        const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t)
        side.crossVectors(tg, fwd)
        if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
        side.normalize().applyAxisAngle(tg, Math.sin(t * Math.PI * 2.3 + pts.length) * twist)
        const w = wide * (1 + 0.14 * Math.sin(t * 11 + pts.length * 1.7)) * (1 - taper * t) / 2
        pos.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w)
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
      return new THREE.Mesh(g, satinTwo)
    }
    const satinTwo = satin.clone() as THREE.MeshBasicNodeMaterial; satinTwo.side = THREE.DoubleSide
    const z = LID + 0.03, X = -HINGE_X // (the lid's own coordinates: across from its hinge)
    // down the lid on a slant, a slight S, over the head and under the foot
    this.lid.add(strip([[X + 0.1, 1.035, LID - 0.03], [X + 0.095, 1.0, z], [X + 0.06, 0.82, z + 0.004], [X + 0.035, 0.63, z + 0.01], [X - 0.005, 0.34, z + 0.004], [X - 0.045, 0.03, z], [X - 0.05, -0.012, LID - 0.03]], 0.05, 0.25))
    // across at the shoulders, sagging to one side, wrapping round the edges
    this.lid.add(strip([[X - 0.335, 0.7, LID - 0.03], [X - 0.3, 0.705, z], [X - 0.12, 0.66, z + 0.006], [X + 0.035, 0.63, z + 0.012], [X + 0.18, 0.615, z + 0.006], [X + 0.29, 0.64, z], [X + 0.31, 0.645, LID - 0.03]], 0.048, 0.3))
    // the bow on the crossing, tilted: one loop big and drooping, the other small and perked up, the knot squashed
    this.bow.position.set(X + 0.035, 0.63, z + 0.012)
    this.bow.rotation.z = -0.38
    const loopL = new THREE.Group(), loopR = new THREE.Group()
    loopL.add(strip([[0, 0, 0.012], [-0.05, 0.045, 0.05], [-0.13, 0.05, 0.055], [-0.185, 0.0, 0.04], [-0.17, -0.055, 0.03], [-0.1, -0.06, 0.045], [-0.03, -0.018, 0.03], [0, 0, 0.012]], 0.052, 0.6))
    loopR.add(strip([[0, 0, 0.012], [0.035, 0.05, 0.045], [0.085, 0.105, 0.05], [0.125, 0.085, 0.04], [0.11, 0.03, 0.05], [0.05, 0.002, 0.04], [0, 0, 0.012]], 0.046, 0.55))
    this.bow.add(loopL, loopR)
    this.loops = [loopL, loopR]
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), satin); knot.scale.set(1.15, 0.75, 0.55); knot.rotation.z = 0.5; knot.position.z = 0.02
    this.bow.add(knot)
    // the tails: one long, trailing past the coffin's edge and coiling loosely at its end; one short, curling up on itself
    const coil = (cx: number, cy: number, r0: number, turns: number, dir: number, from: number) => {
      const out: number[][] = []
      for (let i = 0; i <= 14; i++) { const t = i / 14, a = from + dir * t * turns * Math.PI * 2, r = r0 * (1 - t * 0.7); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.04 + t * 0.02]) }
      return out
    }
    const tailL = new THREE.Group(), tailR = new THREE.Group()
    tailL.add(strip([[0, -0.005, 0.02], [-0.03, -0.07, 0.045], [-0.015, -0.16, 0.035], [-0.06, -0.25, 0.05], [-0.045, -0.33, 0.045], ...coil(-0.09, -0.39, 0.055, 1.25, 1, 0.6)], 0.044, 0.5, 0.5))
    tailR.add(strip([[0.005, -0.005, 0.02], [0.05, -0.05, 0.045], [0.085, -0.1, 0.04], ...coil(0.1, -0.075, 0.035, 1.1, -1, -1.4)], 0.04, 0.5, 0.45))
    this.bow.add(tailL, tailR)
    this.curls.push(tailL, tailR)
    this.lid.add(this.bow)
    this.box.add(this.lid)
    // the box stands on its foot; it leans and turns from there
    this.box.position.set(-0.01, 0, -DEPTH / 2)
    this.group.add(this.box)
    this.group.name = 'coffin-gift'
  }

  /** each frame: `stir` how hard the globe is being shaken */
  private lastT = -1
  update(_dt: number, stir: number) {
    // (real time: the scene's stop-motion only updates it on its drawn frames; split into small steps so the springs
    // that snap the lid and bounce the bow stay steady)
    const now = performance.now() / 1000
    let left = this.lastT < 0 ? 1 / 60 : Math.min(0.25, now - this.lastT)
    this.lastT = now
    while (left > 1e-4) { const h = Math.min(left, 1 / 120); this.step(h, stir); left -= h }
  }
  private step(dt: number, stir: number) {
    const C = COFFIN
    this.st += dt
    // the cycle: rest → a shudder (it gathers itself) → the lid creaks open → eyes look about → slam
    let lidWant = 0
    if (this.state === 'rest' && (this.wait -= dt) <= 0) { this.state = 'shudder'; this.st = 0 }
    if (this.state === 'shudder') { this.jitter = Math.sin(this.st * 70) * 0.02 * (1 - this.st / 0.4); if (this.st > 0.4) { this.state = 'creak'; this.st = 0; this.jitter = 0 } }
    if (this.state === 'creak') { lidWant = C.open * Math.min(1, this.st / 0.9); if (this.st > 0.9) { this.state = 'peek'; this.st = 0 } }
    if (this.state === 'peek') { lidWant = C.open; if (this.st > C.peek) { this.state = 'slam'; this.st = 0 } }
    if (this.state === 'slam') { lidWant = -0.02; if (this.st > 0.5) { this.state = 'rest'; this.st = 0; this.wait = C.every + Math.random() * Math.max(0, C.everyTo - C.every) } }
    // shaken: the lid rattles in its frame
    const rattle = Math.max(0, stir - 0.12)
    if (rattle > 0 && this.state === 'rest') lidWant = Math.abs(Math.sin(this.st * 31)) * 0.12 * Math.min(1, rattle * 2)
    // the lid: creaking open slowly (slow in), slammed shut fast, landing with a knock
    const slamming = this.state === 'slam'
    const k = slamming ? 900 : 60, c = slamming ? 16 : 14
    const was = this.lidA
    this.lidV += ((lidWant - this.lidA) * k - this.lidV * c) * dt
    this.lidA += this.lidV * dt
    if (this.lidA < 0) {
      if (this.lidV < -2) { this.squashV -= Math.min(6, -this.lidV) * 0.9; this.bowS[1] += this.lidV * 0.9; this.curlS[1] -= this.lidV * 1.4 } // (the slam lands)
      this.lidA = 0; this.lidV = Math.abs(this.lidV) * 0.15
    }
    this.lid.rotation.y = -this.lidA
    // squash and stretch on the slam: down and wide, springing back past where it was, settling
    this.squashV += (-this.squash * 260 - this.squashV * 11) * dt
    this.squash += this.squashV * dt
    const sy = 1 + this.squash * 0.09
    this.box.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy))
    // the bow and its curls follow through: they lag the lid and the box, overshoot, and settle (curls looser)
    const lidAcc = (this.lidA - was) / Math.max(dt, 1e-3)
    this.bowS[1] += (-this.bowS[0] * 120 - this.bowS[1] * 8 - lidAcc * 0.4 + (rattle ? (Math.random() - 0.5) * rattle * 40 : 0)) * dt
    this.bowS[0] += this.bowS[1] * dt
    this.curlS[1] += (-this.curlS[0] * 45 - this.curlS[1] * 4 + this.bowS[1] * 2.2) * dt
    this.curlS[0] += this.curlS[1] * dt
    this.bow.rotation.set(this.bowS[0] * 0.5, 0, this.bowS[0])
    this.curls.forEach((p, i) => { p.rotation.z = this.curlS[0] * (i ? -0.7 : 1.1); p.rotation.x = this.curlS[0] * 0.4 })
    this.loops.forEach((p, i) => { p.rotation.z = this.bowS[0] * (i ? 0.6 : -0.9); p.rotation.x = -this.bowS[0] * 0.3 })
    // the eyes: only when the lid is open enough to see in; they blink and glance from side to side
    const open = this.lidA > 0.12
    this.eyeHolder.visible = open
    if (open) {
      this.blink = Math.max(0, this.blink - dt * 7)
      if (Math.random() < dt * 0.9) this.blink = 1
      const lookWant = this.state === 'peek' ? Math.sign(Math.sin(this.st * 1.7)) * 0.035 : 0
      this.look += (lookWant - this.look) * Math.min(1, dt * 9)
      this.eyeHolder.position.x = this.look
      for (const e of this.eyes) e.scale.y = e.userData.ry * (1 - Math.min(1, Math.sin(this.blink * Math.PI) * 1.2))
    }
    // how it stands: leaning, turned, and shuddering when it gathers itself
    this.group.rotation.set(0, (C.turn * Math.PI) / 180, (C.lean * Math.PI) / 180 + this.jitter)
    this.group.scale.setScalar(C.height)
    this.group.position.y = this.baseY - C.sink
  }
}
