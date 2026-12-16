import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { mergeByMaterial } from '../../render/merge-by-material'
import { Walnuts } from './walnuts'

/** the nutcracker beside the globe in the Polar Express scene: where it stands (from the globe's middle), its
 *  height, how it is turned (degrees), how often it snaps its jaw (times a minute), and how bright it is overall */
/** the top of the chin when the mouth is shut */
const JAW_TOP = 0.618

export const NUTCRACKER = { x: -2, z: 0.2, size: 2.4, turn: 25, snaps: 6, bright: 0.55, breakAt: 10, burst: 1, bounce: 0.3 }
/** (breakAt: walnuts cracked before it falls to pieces — 0 = never; burst: how hard the pieces fly apart; bounce: how much they bounce off the floor) */

/**
 * A wooden nutcracker soldier standing on the floor beside the globe (a design of its own, after the traditional
 * turned-wood figures): a square plinth, tall boots, straight legs, a short jacket with a belt and round shoulder
 * boards, arms at its sides holding a tall staff, a big square-jawed face with a long nose, a moustache and a long
 * white beard, white hair at its sides, and a tall hat with a brim and a round badge. Now and then it snaps its jaw.
 * In the scene's greys. Built at unit height, feet at the origin.
 */
export class Nutcracker {
  group = new THREE.Group()
  readonly globe = new THREE.Vector3()
  private anchor = new THREE.Vector3()
  private jaw = new THREE.Group()
  private last = -1e9
  private nextSnap = 0
  private snapAt = -1
  private bright = uniform(NUTCRACKER.bright)
  /** the walnut in its mouth (click the mouth: it cracks it) */
  readonly walnuts: Walnuts
  /** where a click cracks the walnut: round the mouth (not drawn) */
  private mouth: THREE.Mesh
  private ray = new THREE.Raycaster()
  private ndc = new THREE.Vector2()
  private crackAt = -1
  private tickAt = -1
  private bits: [string, THREE.Mesh][] = []
  private whole: THREE.Mesh[] = []
  private inside!: THREE.Mesh
  private eaten = 0
  private pieces: { g: THREE.Group; v: THREE.Vector3; spin: THREE.Vector3; rest: boolean; hits: number; balls: THREE.Vector3[]; r: number }[] = []
  private pa = new THREE.Vector3()
  private burstAge = 0
  private pb = new THREE.Vector3()
  private box = new THREE.Box3()
  /** a piece hitting the floor: how hard (0 … 1) */
  onClatter: ((hard: number) => void) | null = null
  /** the moment it bursts apart */
  onBurst: (() => void) | null = null
  /** the tornado blowing (0 … 1) and which way round (set by the experience): its pieces, once fallen, are taken up with the rest */
  twister = 0
  twistDir = 1
  private gl = new THREE.Vector3()
  /** fallen to pieces */
  get broken() { return this.pieces.length > 0 }

  constructor() {
    const tone = (t: number, facet = 0.35) => { return NeverBook.look(facet, 0.12, 0.01, t, this.bright) }
    const black = tone(0.02, 0.25), dark = tone(0.12), coat = tone(0.3), trousers = tone(0.5), skin = tone(0.62), white = tone(0.78, 0.2), gold = tone(0.45, 0.6)
    const g = this.group
    // (every part on the figure is noted with the piece it belongs to, for when it falls apart)
    let part = 'base'
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
      const m = new THREE.Mesh(geo, mat)
      if (parent === g) this.bits.push([part, m])
      m.position.set(x, y, z)
      m.castShadow = true
      m.frustumCulled = false
      parent.add(m)
      return m
    }
    const cyl = (r0: number, r1: number, h: number, seg = 12) => new THREE.CylinderGeometry(r1, r0, h, seg)
    // plinth
    put(new THREE.BoxGeometry(0.3, 0.05, 0.24), dark, 0, 0.025, 0)
    put(new THREE.BoxGeometry(0.31, 0.008, 0.25), gold, 0, 0.05, 0)
    // boots and legs
    for (const s of [-1, 1]) {
      part = s < 0 ? 'legL' : 'legR'
      put(cyl(0.042, 0.038, 0.16), black, s * 0.05, 0.135, 0.005)
      put(new THREE.SphereGeometry(0.042, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1.5), black, s * 0.05, 0.055, 0.025)
      put(cyl(0.036, 0.036, 0.17), trousers, s * 0.05, 0.3, 0)
      put(cyl(0.04, 0.04, 0.012), gold, s * 0.05, 0.215, 0)
    }
    // jacket, belt, shoulders
    part = 'torso'
    put(cyl(0.11, 0.095, 0.2, 16), coat, 0, 0.47, 0)
    put(cyl(0.118, 0.112, 0.06, 16), coat, 0, 0.385, 0)
    put(cyl(0.112, 0.112, 0.022, 16), black, 0, 0.42, 0)
    put(new THREE.BoxGeometry(0.035, 0.026, 0.01), gold, 0, 0.42, 0.11)
    for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.11, 0.006, 0.006), gold, 0, 0.47 + i * 0.03, 0.098)
    for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.036, 10, 6).scale(1.2, 0.55, 1.1), gold, s * 0.105, 0.57, 0)
    // arms, hands; a staff in the right hand
    for (const s of [-1, 1]) {
      part = s < 0 ? 'armL' : 'armR'
      const arm = put(cyl(0.03, 0.028, 0.2), coat, s * 0.13, 0.46, 0)
      arm.rotation.z = s * 0.08
      put(cyl(0.034, 0.034, 0.025), dark, s * 0.137, 0.37, 0)
      put(new THREE.SphereGeometry(0.03, 10, 8), skin, s * 0.14, 0.34, 0.01)
    }
    put(cyl(0.008, 0.008, 0.62, 8), gold, 0.14, 0.36, 0.035)
    put(new THREE.SphereGeometry(0.02, 10, 8), gold, 0.14, 0.675, 0.035)
    put(new THREE.SphereGeometry(0.014, 8, 6), gold, 0.14, 0.05, 0.035)
    // head: a big face, ears hidden in white hair
    part = 'head'
    put(cyl(0.075, 0.075, 0.15, 16), skin, 0, 0.67, 0)
    put(new THREE.BoxGeometry(0.026, 0.05, 0.05).translate(0, 0, 0.03), skin, 0, 0.685, 0.06) // nose
    for (const s of [-1, 1]) {
      put(new THREE.SphereGeometry(0.012, 8, 6).scale(1, 0.7, 0.5), black, s * 0.032, 0.71, 0.07) // eyes
      put(new THREE.BoxGeometry(0.035, 0.006, 0.01).rotateZ(s * 0.15), black, s * 0.034, 0.732, 0.072) // brows
      const tash = put(new THREE.SphereGeometry(0.03, 10, 6).scale(1, 0.38, 0.5), dark, s * 0.03, 0.648, 0.074)
      tash.rotation.z = -s * 0.3
      put(new THREE.SphereGeometry(0.05, 10, 8).scale(0.6, 1.3, 0.8), white, s * 0.07, 0.66, -0.01) // hair
    }
    // the jaw: as on a real nutcracker, a thin lip block that slides straight down and up in a slot in the face (never
    // swinging through the head, and never down as far as the chest)
    this.jaw.position.set(0, JAW_TOP, 0.078)
    g.add(this.jaw)
    put(new THREE.BoxGeometry(0.074, 0.012, 0.022), skin, 0, -0.006, 0, this.jaw)
    put(new THREE.BoxGeometry(0.06, 0.005, 0.006), white, 0, -0.001, 0.011, this.jaw) // teeth
    // the beard: flat on the chest, below the mouth, clear of the coat
    part = 'torso'
    put(new THREE.ConeGeometry(0.036, 0.09, 10).rotateX(Math.PI).scale(1, 1, 0.3), white, 0, 0.528, 0.116)
    // hat: a tall drum, a brim, a band and a round badge with a little plume on top
    part = 'head'
    put(cyl(0.07, 0.078, 0.17, 16), black, 0, 0.83, 0)
    put(cyl(0.095, 0.095, 0.014, 16), black, 0, 0.75, 0.01)
    put(cyl(0.072, 0.072, 0.014, 16), gold, 0, 0.765, 0)
    put(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 14).rotateX(Math.PI / 2), gold, 0, 0.84, 0.075)
    put(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 1.6, 1), white, 0, 0.935, 0)
    // (some forty parts, one mesh a material: 7 draw calls for the figure, 3 for its jaw)
    const made = mergeByMaterial(g)
    this.whole = made
    mergeByMaterial(this.jaw)
    made[0].frustumCulled = false
    made[0].onBeforeRender = () => this.tick(performance.now() / 1000)
    g.name = 'nutcracker'
    this.walnuts = new Walnuts(tone(0.5, 0.5), tone(0.75, 0.3), tone(0.85, 0.7))
    g.add(this.walnuts.group)
    this.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicNodeMaterial({ visible: false }))
    this.mouth.position.set(0, 0.61, 0.08)
    g.add(this.mouth)
    // the dark inside of the mouth, seen when the jaw drops
    const inside = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.004), black)
    inside.position.set(0, 0.61, 0.0765) // (on the face: the slot the chin slides in, the walnut sits in)
    g.add(inside)
    this.inside = inside
  }

  /** placed beside where the globe stood when the scene came (it does not follow the globe when dragged); the jaw snaps now and then */
  /** where its mouth (and the walnut in it) is, for the hint ribbon; null when it can't be bitten */
  mouthAt(out: THREE.Vector3) {
    if (!this.group.visible || this.broken || !this.walnuts.ready) return null
    return this.mouth.getWorldPosition(out)
  }
  /** the pointer on its mouth? */
  overMouth(x: number, y: number, camera: THREE.Camera) {
    if (!this.group.visible || this.broken) return false
    this.ray.setFromCamera(this.ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    return this.ray.intersectObject(this.mouth, false).length > 0
  }
  /** clicked on the mouth: the jaw comes down hard on the walnut */
  bite() {
    if (!this.walnuts.ready || this.crackAt >= 0) return
    this.crackAt = performance.now() / 1000
  }
  tick(t: number) {
    const C = NUTCRACKER
    if (t - this.last > 1) { this.anchor.copy(this.globe); this.nextSnap = t + 2 + Math.random() * 2; this.walnuts.reset(); this.crackAt = -1; this.eaten = 0; this.mend() } // (come back to: a fresh walnut, and whole again)
    const dt = this.tickAt < 0 ? 0 : Math.min(0.05, t - this.tickAt)
    this.tickAt = t
    this.last = t
    this.group.position.set(this.anchor.x + C.x, FLOOR, this.anchor.z + C.z)
    this.group.rotation.y = (C.turn * Math.PI) / 180
    this.group.scale.setScalar(C.size)
    this.bright.value = C.bright
    if (C.snaps > 0 && t > this.nextSnap) { this.snapAt = t; this.nextSnap = t + (60 / C.snaps) * (0.6 + 0.8 * Math.random()) }
    // holding a walnut, the jaw rests a little open round it; now and then it works it (opens a touch more)
    const hold = 0.03, wide = 0.036 // (how far the chin is down: holding the walnut, and drawn right down to bite)
    const k = this.snapAt < 0 ? 1 : (t - this.snapAt) / 0.45
    let jaw = hold + (k < 1 ? 0.006 * Math.sin(Math.PI * k) : 0)
    // the crack: open wide, then slammed shut on it — the shell bursts — and back open for the next
    if (this.crackAt >= 0) {
      const c = t - this.crackAt
      if (c < 0.12) jaw = hold + (wide - hold) * (c / 0.12)
      else if (c < 0.17) { jaw = wide * (1 - (c - 0.12) / 0.05); if (this.walnuts.ready && jaw < hold - 0.002) { this.walnuts.crack(); if (++this.eaten === C.breakAt) this.breakAt = t + 0.35 } } // (cracked as the chin meets it; one too many, and it falls apart)
      else if (c < 0.6) { const e = (c - 0.17) / 0.43; jaw = hold * e * e * (3 - 2 * e) }
      else this.crackAt = -1
    }
    this.jaw.position.y = JAW_TOP - jaw
    this.walnuts.update(dt, C.size)
    if (this.breakAt >= 0 && t >= this.breakAt) { this.breakAt = -1; this.fallApart() }
    this.fall(dt)
  }
  private breakAt = -1

  /** it falls to pieces: head, torso, arms (the staff with the right), legs — each flying off and tumbling to the floor */
  private fallApart() {
    const C = NUTCRACKER, by = new Map<string, THREE.Mesh[]>()
    for (const [p, m] of this.bits) if (p !== 'base') by.set(p, [...(by.get(p) ?? []), m])
    for (const m of this.whole) m.geometry.setDrawRange(0, 0) // (not hidden: it is what keeps the figure ticking, as it is drawn)
    // the base (the plinth) stays: one mesh a material of its own
    const base = new THREE.Group()
    for (const [p, m] of this.bits) if (p === 'base') base.add(m.clone())
    mergeByMaterial(base)
    base.name = 'nutcracker-base'
    this.group.add(base)
    for (const [name, ms] of by) {
      const inner = new THREE.Group()
      for (const m of ms) inner.add(m.clone())
      if (name === 'head') { inner.add(this.jaw, this.inside) } // (the jaw and the mouth's dark go with the head)
      mergeByMaterial(inner, new Set([this.jaw as unknown as THREE.Object3D, this.inside]))
      // turned about its own middle
      this.box.makeEmpty()
      for (const c of inner.children) this.box.expandByObject(c)
      const mid = this.box.getCenter(new THREE.Vector3())
      inner.position.copy(mid).negate()
      const g = new THREE.Group()
      g.position.copy(mid)
      g.add(inner)
      g.traverse((o) => { o.frustumCulled = false; (o as THREE.Mesh).castShadow = true })
      this.group.add(g)
      // off it flies: up and out from the middle of the figure, toward the viewer a little
      const out = new THREE.Vector3(mid.x * 4 + (Math.random() - 0.5) * 0.5, 0, 0.08 + Math.random() * 0.18) // (mostly sideways: what flies at the camera looms)
      const up = name === 'head' ? 1.5 : name === 'torso' ? 0.5 : name.startsWith('arm') ? 1.1 : 0.3
      const v = new THREE.Vector3(out.x * 0.5, up, out.z * 0.5).multiplyScalar(C.burst)
      const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(name === 'torso' ? 6 : 14)
      // its body for knocking into the others: a row of balls along its longest side, as thick as it is
      const size = this.box.getSize(new THREE.Vector3()), dims = [size.x, size.y, size.z]
      const ax = dims.indexOf(Math.max(...dims)), others = dims.filter((_, k) => k !== ax)
      const r = Math.max(0.012, (others[0] + others[1]) / 4), long = dims[ax]
      const n = Math.max(1, Math.min(5, Math.ceil(long / (2 * r))))
      const balls = Array.from({ length: n }, (_, k) => { const c = new THREE.Vector3(); c.setComponent(ax, n === 1 ? 0 : -long / 2 + r + ((long - 2 * r) * k) / (n - 1)); return c })
      this.pieces.push({ g, v, spin, rest: false, hits: 0, balls, r })
    }
    this.walnuts.group.visible = false
    this.burstAge = 0
    this.onBurst?.()
  }

  /** the pieces under gravity, bouncing off the floor and coming to rest where they land */
  private fall(dt: number) {
    if (!this.pieces.length || dt <= 0) return
    const C = NUTCRACKER, s = this.group.scale.x || 1
    const tw = this.twister
    if (tw > 0.01) this.group.worldToLocal(this.gl.copy(this.globe)) // (the globe, in the figure's own measure)
    for (const p of this.pieces) {
      if (tw > 0.01) {
        // the tornado: up off the floor and swept round the globe, tumbling — and when it drops, they fall and bounce again
        p.rest = false; p.hits = 0
        const dx = p.g.position.x - this.gl.x, dz = p.g.position.z - this.gl.z, r = Math.hypot(dx, dz) || 0.001
        const k = 1 - Math.exp(-dt * 2.5 * tw), R0 = 1.7 / s // (as the balls on the floor are: in globe units, made the figure's)
        p.v.x += ((dz / r) * this.twistDir * 3.2 * tw / s + (dx / r) * (R0 - r) * 0.8 - p.v.x) * k
        p.v.z += ((-dx / r) * this.twistDir * 3.2 * tw / s + (dz / r) * (R0 - r) * 0.8 - p.v.z) * k
        p.v.y += (2.6 * tw + ((this.gl.y + (0.35 + 0.85 * tw) / s) - p.g.position.y) * 7 * tw - p.v.y * 2.5) * dt
        p.spin.set(this.twistDir * 4, 6 * tw, (Math.random() - 0.5) * 3)
      }
      if (p.rest) continue
      p.v.y -= 2.6 * dt // (in the figure's own units: it is a unit tall)
      p.g.position.addScaledVector(p.v, dt)
      p.g.rotation.x += p.spin.x * dt; p.g.rotation.y += p.spin.y * dt; p.g.rotation.z += p.spin.z * dt
      // the floor (the figure's feet are at 0): how far below it its lowest point has gone
      this.box.setFromObject(p.g)
      const low = (this.box.min.y - this.group.position.y) / s
      if (low < 0) {
        p.g.position.y -= low
        if (p.v.y < 0) {
          const hard = Math.min(1, -p.v.y / 1.5)
          if (hard > 0.08) this.onClatter?.(hard)
          p.v.y = -p.v.y * C.bounce
          p.v.x *= 0.55; p.v.z *= 0.55
          p.spin.multiplyScalar(0.45)
          p.hits++
        }
        if ((Math.abs(p.v.y) < 0.12 && p.hits > 0) || p.hits > 5) { p.rest = true; p.v.set(0, 0, 0) }
      }
    }
    // and they knock into one another instead of passing through: every ball of one against every ball of another,
    // pushed apart by their overlap (half each, or all of it to the one still moving) and their speeds traded a little
    // (not for the first moment: the parts start out touching where they were joined, and must fly apart first)
    this.burstAge += dt
    if (this.burstAge < 0.3) return
    const P = this.pieces
    for (const p of P) p.g.updateMatrix()
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]
      if (a.rest && b.rest) continue
      for (const ba of a.balls) for (const bb of b.balls) {
        this.pa.copy(ba).applyMatrix4(a.g.matrix); this.pb.copy(bb).applyMatrix4(b.g.matrix)
        const d = this.pa.distanceTo(this.pb), min = a.r + b.r
        if (d >= min || d < 1e-6) continue
        const nrm = this.pb.sub(this.pa).divideScalar(d), push = min - d
        const wa = a.rest ? 0 : b.rest ? 1 : 0.5, wb = 1 - wa
        a.g.position.addScaledVector(nrm, -push * wa); b.g.position.addScaledVector(nrm, push * wb)
        if (a.g.position.y < 0) a.g.position.y = 0
        if (b.g.position.y < 0) b.g.position.y = 0
        const rel = b.v.clone().sub(a.v).dot(nrm)
        if (rel < 0) { a.v.addScaledVector(nrm, rel * 0.6 * (a.rest ? 0 : 1)); b.v.addScaledVector(nrm, -rel * 0.6 * (b.rest ? 0 : 1)) }
        a.g.updateMatrix(); b.g.updateMatrix()
      }
    }
  }

  /** whole again (the scene come back to) */
  private mend() {
    if (!this.pieces.length && this.breakAt < 0) return
    this.breakAt = -1
    for (const p of this.pieces) { this.group.remove(p.g); p.g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== this.inside && !this.jaw.children.includes(o)) (o as THREE.Mesh).geometry.dispose() }) }
    this.pieces = []
    const base = this.group.getObjectByName('nutcracker-base')
    if (base) { this.group.remove(base); base.traverse((o) => (o as THREE.Mesh).geometry?.dispose()) }
    this.jaw.position.set(0, JAW_TOP, 0.078); this.jaw.rotation.set(0, 0, 0)
    this.group.add(this.jaw, this.inside)
    for (const m of this.whole) m.geometry.setDrawRange(0, Infinity)
    this.walnuts.group.visible = true
    this.eaten = 0
  }
}
