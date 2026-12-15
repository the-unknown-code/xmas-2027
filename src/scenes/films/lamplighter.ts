import * as THREE from 'three/webgpu'
import { uniform, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'
import { GATE } from './halloween-gate'

/**
 * The lamplighter: a spindly, hunched silhouette in a crooked stovepipe hat who now and then walks past behind the
 * graveyard railings, a lantern swinging from a long pole — from the left or the right, at random. An original figure,
 * drawn as flat black cut-outs (like the scene's stop-motion), animated with the old principles: he squashes on
 * every footfall and stretches as his legs pass; his coat tails, hat tip and lantern follow through and overlap,
 * each on its own spring; his free arm swings against his legs; he eases in and out, and sometimes stops halfway,
 * dips (anticipation) and raises his lantern to peer about before walking on.
 *
 * How often he comes (s, from … to), how fast he walks (his heights a second), how tall (× the globe's radius), how
 * far behind the railings he walks (× radius), how far out to each side he starts and ends (× radius), the chance he
 * stops halfway to look about, and how bright his lantern's window is
 */
export const LAMPLIGHTER = { every: 9, everyTo: 20, speed: 0.55, size: 2.5, gap: 0.55, reach: 5.5, pause: 0.45, lantern: uniform(0.75), flee: 3.2, startle: 0.35, hit: 0.12, wary: 4, upAway: 8, upSpeed: 2.2 }
/** (once his lantern has been put out he is wary: it can't be put out again this visit — he stops for `wary` s and, pole stood straight up, runs it out like a telescope till the lantern is up out of the picture (`upAway`: × the pole's length; `upSpeed`: how fast); then brings it down and walks on) */
/** (flee: how fast he runs off once his lantern is put out (× his walking speed); startle: how long he jumps before he runs (s); hit: how near the lantern a click counts (× his height)) */

type Part = THREE.Object3D
const shape = (pts: number[]) => { const s = new THREE.Shape(); s.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]); return new THREE.ShapeGeometry(s) }
/** a limb hanging down from its pivot: length, width at the top and at the bottom (a little knobbly at the joint) */
const limb = (len: number, w0: number, w1: number) => shape([-w0 / 2, 0.006, w0 / 2, 0.006, w1 / 2, -len, 0, -len - w1 * 0.4, -w1 / 2, -len])

export class Lamplighter {
  readonly group = new THREE.Group()
  private root = new THREE.Group()
  private hips = new THREE.Group()
  private body = new THREE.Group()
  private head = new THREE.Group()
  private hat = new THREE.Group()
  private legs: { thigh: Part; shin: Part; foot: Part }[] = []
  private armFree = { up: new THREE.Group(), lo: new THREE.Group() }
  private armPole = { up: new THREE.Group(), lo: new THREE.Group() }
  private pole = new THREE.Group()
  private lantern = new THREE.Group()
  private tip = new THREE.Object3D()
  private tails: Part[] = []
  // motion
  private state: 'off' | 'walk' | 'slow' | 'dip' | 'raise' | 'hold' | 'lower' | 'go' | 'startle' | 'flee' = 'off'
  /** the lantern's lit window (out once clicked; lit again when he next comes) */
  private win!: THREE.Mesh
  /** put out once: from then on (this visit to the scene) he keeps it away, run up out of sight on his pole */
  private wary = false
  /** wary: how far the pole is stood up and run out (0 → 1) */
  private away = 0
  private shaft!: THREE.Mesh
  private poleTop = new THREE.Group()
  private wait = 4
  private st = 0
  private dir = 1
  private x = 0
  private v = 0
  private ph = 0
  private pauseAt = 0
  private raise = 0
  private anticip = 0
  // springs (angle, velocity)
  private tailS = [0, 0]
  private hatS = [0, 0]
  private lanS = [0, 0]
  private tipPrev = new THREE.Vector3()
  private tipVel = new THREE.Vector3()
  private tipOk = false
  private tmp = new THREE.Vector3()
  /** caught by the tornado: where he is on his way round the globe (angle, distance, height) and for how long */
  private sweep: { a: number; r: number; y: number; t: number } | null = null
  /** the moment the tornado takes him (Santa can't help laughing) */
  onSwept: (() => void) | null = null
  private hatHome = new THREE.Vector3()

  constructor() {
    const ink = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); ink.colorNode = vec3(0.012)
    const glow = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); glow.colorNode = vec3(LAMPLIGHTER.lantern)
    const m = (geo: THREE.BufferGeometry, mat = ink) => new THREE.Mesh(geo, mat)
    const at = (o: Part, x: number, y: number) => { o.position.set(x, y, 0); return o }
    // in his own units: 1 = his height; +x is the way he faces, the hips 0.4 up
    this.root.add(this.hips)
    this.hips.add(this.body)
    // the body: a long hunched back under a coat, narrow at the waist
    this.body.add(m(shape([-0.045, 0, -0.07, 0.12, -0.075, 0.24, -0.05, 0.33, -0.01, 0.37, 0.03, 0.36, 0.045, 0.3, 0.04, 0.18, 0.05, 0.06, 0.035, 0])))
    // the coat's skirt and its two tails, hung from the back of the hips (they follow through on a spring)
    for (const [x, len] of [[-0.03, 0.26], [-0.055, 0.22]] as const) {
      const t = new THREE.Group(); at(t, x, 0.03)
      t.add(m(shape([-0.012, 0, 0.03, 0, 0.012, -len * 0.6, 0.02, -len, 0.0, -len * 0.92, -0.012, -len * 1.02, -0.025, -len * 0.8])))
      this.hips.add(t); this.tails.push(t)
    }
    // the head: long and narrow, with a long pointed nose
    at(this.head, 0.015, 0.36); this.body.add(this.head)
    this.head.add(m(shape([-0.028, 0, -0.034, 0.07, -0.02, 0.115, 0.012, 0.12, 0.03, 0.09, 0.085, 0.07, 0.03, 0.055, 0.032, 0.02, 0.014, 0])))
    // the hat: a tall stovepipe, crooked and bent at the top (its tip lags on a spring)
    at(this.hat, -0.004, 0.112); this.head.add(this.hat); this.hatHome.copy(this.hat.position)
    this.hat.add(m(shape([-0.07, 0, 0.068, 0.004, 0.066, 0.014, -0.068, 0.012])))
    this.hat.add(m(shape([-0.036, 0.01, 0.032, 0.012, 0.04, 0.1, 0.058, 0.165, 0.074, 0.19, 0.05, 0.188, 0.022, 0.15, -0.026, 0.11])))
    // legs: long and thin, pointed knees, the shoes long and curled up at the toe
    for (let i = 0; i < 2; i++) {
      const thigh = new THREE.Group(), shin = new THREE.Group(), foot = new THREE.Group()
      thigh.add(m(limb(0.21, 0.026, 0.017))); at(shin, 0, -0.21); thigh.add(shin)
      shin.add(m(limb(0.2, 0.017, 0.01))); at(foot, 0, -0.2); shin.add(foot)
      foot.add(m(shape([-0.025, 0.01, -0.03, -0.012, 0.06, -0.016, 0.1, -0.006, 0.112, 0.016, 0.1, 0.03, 0.09, 0.018, 0.098, 0.006, 0.06, 0.004, 0.012, 0.012])))
      this.hips.add(thigh); this.legs.push({ thigh, shin, foot })
    }
    // arms: the free one swings; the other holds the pole
    for (const arm of [this.armFree, this.armPole]) {
      at(arm.up, 0.0, 0.33); this.body.add(arm.up)
      arm.up.add(m(limb(0.16, 0.022, 0.014))); at(arm.lo, 0, -0.16); arm.up.add(arm.lo)
      arm.lo.add(m(limb(0.15, 0.014, 0.009)))
      arm.lo.add(m(shape([-0.008, -0.15, 0.012, -0.152, 0.02, -0.19, 0.008, -0.186, 0.004, -0.17, -0.006, -0.188])))
    }
    // the pole, in the hand, and the lantern hanging from its tip (it swings as a pendulum)
    at(this.pole, 0, -0.16); this.armPole.lo.add(this.pole)
    this.shaft = m(shape([-0.005, -0.05, 0.005, -0.05, 0.004, 0.6, -0.004, 0.6])); this.pole.add(this.shaft)
    // (its top — the hook, the lantern, the tip — on its own, so the shaft can be run out like a telescope under it)
    this.pole.add(this.poleTop)
    this.poleTop.add(m(shape([-0.004, 0.6, 0.004, 0.6, 0.05, 0.63, 0.05, 0.64, 0.0, 0.612])))
    at(this.lantern, 0.05, 0.635); this.poleTop.add(this.lantern)
    this.lantern.add(m(shape([-0.002, 0, 0.002, 0, 0.002, -0.04, -0.002, -0.04])))
    this.lantern.add(m(shape([-0.028, -0.04, 0.028, -0.04, 0.0, -0.062])))
    this.lantern.add(m(shape([-0.03, -0.062, 0.03, -0.062, 0.026, -0.13, -0.026, -0.13])))
    this.lantern.add(m(shape([-0.034, -0.13, 0.034, -0.13, 0.024, -0.142, -0.024, -0.142])))
    const win = m(shape([-0.019, -0.07, 0.019, -0.07, 0.016, -0.122, -0.016, -0.122]), glow); win.position.z = 0.001
    this.lantern.add(win); this.win = win
    at(this.tip, 0.05, 0.635); this.poleTop.add(this.tip)
    this.group.add(this.root)
    this.group.visible = false
    this.group.name = 'lamplighter'
    this.group.traverse((o) => { o.frustumCulled = false })
  }

  private unsweep() {
    if (!this.sweep) return
    this.sweep = null
    this.root.rotation.set(0, 0, 0)
    this.hat.position.copy(this.hatHome)
  }

  /** Caught by the tornado. He is lifted mid-step and carried round the globe flat out, like a flag in a gale: legs
   *  pedalling at nothing, coat tails whipping, his hat torn off and spinning just out of reach while his free hand
   *  grabs after it — still clinging to his pole, the lantern swinging wild. (If he was not out walking, the wind drags
   *  him in from the side.) Returns false once the wind has let him go. */
  private swept(dt: number, globe: THREE.Vector3, radius: number, tw: number, dir: number) {
    const C = LAMPLIGHTER, H = C.size * radius
    if (!this.sweep) {
      if (this.state === 'off') { this.dir = Math.random() < 0.5 ? 1 : -1; this.x = -this.dir * C.reach * radius * 0.75 }
      const px = this.x, pz = -(GATE.behind + C.gap) * radius
      this.sweep = { a: Math.atan2(pz, px), r: Math.hypot(px, pz), y: FLOOR, t: 0 }
      this.onSwept?.()
      this.state = 'walk'
    }
    const S = this.sweep
    if (tw < 0.03 && S.t > 1) { this.unsweep(); this.state = 'off'; this.group.visible = false; this.wait = LAMPLIGHTER.every; return false } // (blown away)
    S.t += dt
    const t = S.t, up = Math.min(1, t / 0.45) // (how far he has been tipped over: half a second, and he is flat out)
    S.a += dir * (0.7 + 2.4 * tw) * dt
    S.r += (2.35 * radius - S.r) * (1 - Math.exp(-dt * 1.4))
    S.y += (FLOOR + (0.3 + 1.15 * tw) * radius + Math.sin(t * 3.1) * 0.09 * radius - S.y) * (1 - Math.exp(-dt * 2.6))
    // he faces the way he is carried across the picture
    const face = -Math.sin(S.a) * dir >= 0 ? 1 : -1
    this.group.visible = true
    this.group.position.set(globe.x + Math.cos(S.a) * S.r, S.y, globe.z + Math.sin(S.a) * S.r)
    this.root.scale.set(H * face, H, H)
    this.root.rotation.set(0, 0, -face * up * (Math.PI / 2 - 0.12 + Math.sin(t * 9) * 0.13 + Math.sin(t * 23) * 0.04))
    // stretched by the wind, straight out
    this.body.scale.set(0.97, 1.05, 1)
    this.body.rotation.z = Math.sin(t * 7) * 0.08
    this.hips.position.set(0, 0.4, 0)
    this.head.rotation.z = 0.35 + Math.sin(t * 13) * 0.15 // (looking after his hat)
    // legs pedalling at nothing, out of step with each other
    this.legs.forEach((l, i) => {
      const p = t * 15 + i * 2.6
      l.thigh.rotation.z = Math.sin(p) * 0.85 * up
      l.shin.rotation.z = -Math.abs(Math.sin(p + 1.1)) * 1.25 * up
      l.foot.rotation.z = Math.sin(p * 1.3 + i) * 0.6
    })
    // the free hand grabbing after the hat; the other clinging to the pole
    this.armFree.up.rotation.z = 2.5 + Math.sin(t * 6.5) * 0.35
    this.armFree.lo.rotation.z = 0.25 + Math.max(0, Math.sin(t * 11)) * 0.5
    this.armPole.up.rotation.z = 1.35 + Math.sin(t * 4.3) * 0.25
    this.armPole.lo.rotation.z = 0.3 + Math.sin(t * 5.1) * 0.2
    const poleWorld = -0.42 + Math.sin(t * 5.7) * 0.35
    this.pole.rotation.z = poleWorld - (this.body.rotation.z + this.armPole.up.rotation.z + this.armPole.lo.rotation.z)
    this.lantern.rotation.z = Math.sin(t * 8.3) * 1.0 + Math.sin(t * 13) * 0.25 - poleWorld
    // the hat torn off: tumbling away just ahead of his hand, never quite caught
    const off = Math.min(1, t / 0.5)
    this.hat.position.set(this.hatHome.x + (0.06 + 0.16 * off) + Math.sin(t * 4.7) * 0.03, this.hatHome.y + 0.1 * off + Math.sin(t * 6.1) * 0.03, 0)
    this.hat.rotation.z = t * 8 * off
    // the coat tails whipping out behind
    this.tails.forEach((tl, i) => { tl.rotation.z = -1.25 + Math.sin(t * 22 + i * 1.7) * 0.32 })
    return true
  }

  /** a leg's joints at stride phase `p` (k: how much he is walking): thigh, knee (bending back), ankle */
  private legAngles(p: number, k: number): [number, number, number] {
    const a1 = Math.sin(p) * 0.5 * k + 0.05
    // (the knee bends only while the leg swings through — the foot lifted — and is straight while the foot is down)
    const a2 = -Math.pow(Math.max(0, Math.cos(p)), 0.8) * 0.95 * k - 0.04
    const a3 = -a1 * 0.5 - a2 * 0.6 + Math.max(0, Math.cos(p + 0.5)) * 0.25 * k
    return [a1, a2, a3]
  }
  /** where that leg's sole is, from the hips (his units: +x ahead, +y up) */
  private foot(p: number, k: number) {
    const [a1, a2, a3] = this.legAngles(p, k), T = 0.21, S = 0.2
    const kx = Math.sin(a1) * T, ky = -Math.cos(a1) * T
    const b = a1 + a2, ax = kx + Math.sin(b) * S, ay = ky - Math.cos(b) * S
    const c = b + a3, sx = 0.02, sy = -0.016 // (the sole under the ball of the foot)
    return { x: ax + sx * Math.cos(c) - sy * Math.sin(c), y: ay + sx * Math.sin(c) + sy * Math.cos(c) }
  }

  /** each frame while the scene is up: `on` false hides him (another scene), `globe` its middle, `radius` its size */
  /** `tw`: the tornado's strength now (0 … 1), `twistDir` the way it turns */
  /** stopped, the lantern up: can it be put out? */
  /** where his lantern is (world) while it can be put out, for the hint ribbon */
  lanternAt(out: THREE.Vector3) { return this.canBlow && this.group.visible ? this.lantern.getWorldPosition(out) : null }
  get canBlow() { return !this.wary && this.win.visible && (this.state === 'slow' || this.state === 'dip' || this.state === 'raise' || this.state === 'hold' || this.state === 'lower') }
  /** a click: if the ray passes by the lantern, it goes out, he jumps — and runs off, fast */
  /** is the ray on the lantern, and can it be put out now? */
  over(ray: THREE.Ray, radius: number) {
    if (!this.canBlow || !this.group.visible) return false
    this.win.getWorldPosition(this.tmp)
    return ray.distanceToPoint(this.tmp) <= LAMPLIGHTER.hit * LAMPLIGHTER.size * radius
  }
  blowOut(ray: THREE.Ray, radius: number) {
    if (!this.over(ray, radius)) return false
    this.win.visible = false; this.wary = true
    this.state = 'startle'; this.st = 0; this.pauseAt = Infinity
    return true
  }
  update(dt: number, on: boolean, globe: THREE.Vector3, radius: number, tw = 0, twistDir = 1) {
    dt = Math.min(dt, 1 / 20)
    const C = LAMPLIGHTER
    if (!on) { this.wary = false; this.unsweep(); this.state = 'off'; this.group.visible = false; this.wait = Math.min(this.wait, 3 + Math.random() * 3); return }
    if (tw > 0.15 || this.sweep) { if (this.swept(dt, globe, radius, tw, twistDir)) return }
    if (this.state === 'off') {
      if ((this.wait -= dt) > 0) return
      this.dir = Math.random() < 0.5 ? 1 : -1
      this.x = -this.dir * C.reach * radius
      this.v = 0; this.ph = 0; this.raise = 0; this.anticip = 0; this.tipOk = false
      this.tailS = [0, 0]; this.hatS = [0, 0]; this.lanS = [0, 0]
      this.pauseAt = this.wary || Math.random() < C.pause ? /* (wary: he always stops, to keep his lantern away) */ (Math.random() - 0.5) * 1.6 * radius : Infinity
      this.state = 'go'; this.st = 0
      this.win.visible = true // (he comes again with his lantern lit)
    }
    this.group.visible = true
    this.st += dt
    const H = C.size * radius, top = C.speed * H // (world units a second)
    // slow in, slow out: speed eases toward what the state wants
    let want = top
    const s = this.state
    if (s === 'walk' && this.pauseAt !== Infinity && this.dir * (this.x - this.pauseAt) >= 0) { this.state = 'slow'; this.st = 0 }
    if (s === 'slow' || s === 'dip' || s === 'raise' || s === 'hold' || s === 'lower' || s === 'startle') want = 0
    if (s === 'flee') want = top * C.flee
    this.v += (want - this.v) * (1 - Math.exp(-dt * (s === 'flee' ? 5 : want > this.v ? 1.6 : 2.6)))
    if (s === 'startle' && this.st > C.startle) { this.state = 'flee'; this.st = 0 }
    if (s === 'go' && this.st > 0.4) { this.state = 'walk' }
    if (s === 'slow' && this.v < top * 0.04) { this.state = 'dip'; this.st = 0 }
    if (s === 'dip' && this.st > 0.28) { this.state = 'raise'; this.st = 0 }
    if (s === 'raise' && this.st > 0.55) { this.state = 'hold'; this.st = 0 }
    if (s === 'hold' && this.st > (this.wary ? C.wary : 1.3)) { this.state = 'lower'; this.st = 0 }
    if (s === 'lower' && this.st > 0.5) { this.state = 'walk'; this.st = 0; this.pauseAt = Infinity }
    // anticipation: a dip and a lean back before the lantern goes up; the raise overshoots a little and settles
    const aT = this.state === 'dip' ? Math.sin((this.st / 0.28) * Math.PI) : this.state === 'startle' ? -1.6 * Math.sin(Math.min(1, this.st / Math.max(0.05, C.startle)) * Math.PI) : 0 // (startled: a jump up, the other way from a dip)
    this.anticip += (aT - this.anticip) * Math.min(1, dt * 14)
    let rT = this.state === 'raise' || this.state === 'hold' ? 1 : 0
    // wary: stopped, he stands the pole straight up and runs it out, up and up, till the lantern is out of the picture
    const awayT = this.wary && rT ? 1 : 0
    this.away += (awayT - this.away) * Math.min(1, dt * C.upSpeed * (awayT ? 1 : 1.6))
    this.raise += (rT - this.raise) * Math.min(1, dt * (rT ? 5 : 3.5))
    // the walk, with real steps: the foot on the ground stays where it is. The legs' own geometry (their lengths,
    // their swing, his size) says how far the body goes for a turn of the stride; the stride turns as fast as it must
    // for the speed wanted, and the body is carried by exactly what the planted foot pushes back
    const k = Math.min(1, this.v / Math.max(1e-4, top)) // (how much he is walking: 0 standing … 1 full stride)
    const ph0 = this.ph
    if (k > 0.04) {
      const lowNow = this.foot(ph0, k).y <= this.foot(ph0 + Math.PI, k).y ? 0 : 1, eps = 0.01
      const back = -(this.foot(ph0 + lowNow * Math.PI + eps, k).x - this.foot(ph0 + lowNow * Math.PI, k).x) / eps // (how far back the planted foot goes, a radian of stride)
      this.ph += Math.min(0.35, (this.v * dt) / (H * Math.max(0.04, back)))
    }
    // the planted foot is the one that is down once the step is taken: the body goes as far as it was pushed back
    const stance = this.foot(this.ph, k).y <= this.foot(this.ph + Math.PI, k).y ? 0 : 1
    this.x += this.dir * H * Math.max(0, this.foot(ph0 + stance * Math.PI, k).x - this.foot(this.ph + stance * Math.PI, k).x)
    if (this.dir * this.x > C.reach * radius) { this.state = 'off'; this.group.visible = false; this.wait = C.every + Math.random() * Math.max(0, C.everyTo - C.every); return }
    const ph = this.ph
    const bounce = (1 + Math.cos(2 * ph)) / 2 // (1 as the legs pass, 0 on a footfall)
    // squash on each footfall, stretch as the legs pass (keeping his volume)
    const sy = 1 + (bounce - 0.5) * 0.07 * k - this.anticip * 0.05
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1)
    // the hips as high as the lower foot lets them: it rests on the floor (the bob comes from the legs themselves)
    const lowest = Math.min(this.foot(ph, k).y, this.foot(ph + Math.PI, k).y)
    this.hips.position.set(0, -lowest - this.anticip * 0.012, 0)
    const lean = 0.2 + 0.08 * k + 0.03 * Math.sin(2 * ph) * k - this.anticip * 0.12 - this.raise * 0.12
    this.body.rotation.z = -lean
    this.head.rotation.z = 0.12 + 0.05 * Math.sin(2 * ph + 0.6) * k + this.raise * 0.35 // (the head bobs on an arc, behind the body)
    // legs: thighs swing, knees bend as each leg comes through, the toe lifts
    this.legs.forEach((l, i) => {
      const [a1, a2, a3] = this.legAngles(ph + i * Math.PI, k)
      l.thigh.rotation.z = a1; l.shin.rotation.z = a2; l.foot.rotation.z = a3
    })
    // the free arm swings against the legs (secondary action), elbow loose
    this.armFree.up.rotation.z = -Math.sin(ph) * 0.55 * k - 0.1 + lean * 0.6
    this.armFree.lo.rotation.z = 0.35 + Math.max(0, -Math.sin(ph)) * 0.35 * k
    // the pole arm: held out ahead, a little bob; raised high to peer about
    this.armPole.up.rotation.z = 0.75 + this.raise * 1.25 + Math.sin(2 * ph + 1) * 0.04 * k + lean * 0.4 + this.anticip * 0.1
    this.armPole.lo.rotation.z = 0.55 - this.raise * 0.45
    const aw = this.away * this.away * (3 - 2 * this.away)
    const poleWorld = (-0.42 - this.raise * 0.25) * (1 - aw) // (the pole's lean, whatever the arm does; wary, stood straight up)
    // (run out like a telescope: the pole longer, the lantern and its hook kept their own size)
    const ext = 1 + (C.upAway - 1) * aw
    this.shaft.scale.y = ext; this.poleTop.position.y = 0.6 * (ext - 1)
    this.pole.rotation.z = poleWorld - (this.body.rotation.z + this.armPole.up.rotation.z + this.armPole.lo.rotation.z)
    // place him: on the floor, behind the railings, facing the way he walks
    this.group.position.set(globe.x + this.x, FLOOR, globe.z - (GATE.behind + C.gap) * radius)
    this.root.scale.set(H * this.dir, H, H)
    this.group.updateWorldMatrix(true, true)

    // follow-through: the lantern swings from the pole's tip, pushed by how the tip moves (a pendulum)
    this.tip.getWorldPosition(this.tmp)
    if (this.tipOk) {
      const vx = (this.tmp.x - this.tipPrev.x) / dt / H, vy = (this.tmp.y - this.tipPrev.y) / dt / H
      const ax = (vx - this.tipVel.x) / dt, ay = (vy - this.tipVel.y) / dt
      this.tipVel.set(vx, vy, 0)
      const L = 0.09, g = 9.8 * 0.9
      for (let n = 0; n < 2; n++) {
        const h = dt / 2, a = this.lanS[0]
        const acc = (-(g + ay * 0.3) / L) * Math.sin(a) - 2.2 * this.lanS[1] - (this.dir * THREE.MathUtils.clamp(ax, -60, 60) * 0.35 * Math.cos(a)) / L
        this.lanS[1] += acc * h; this.lanS[0] = THREE.MathUtils.clamp(this.lanS[0] + this.lanS[1] * h, -1.2, 1.2)
      }
      // the coat tails: blown back by his walking, kicked by each step's bounce, settling on a spring
      const spring = (sp: number[], target: number, kk: number, c: number, kick: number) => { sp[1] += ((target - sp[0]) * kk - sp[1] * c + kick) * dt; sp[0] += sp[1] * dt }
      spring(this.tailS, -(0.12 + 0.32 * k) + lean * 0.6, 55, 6, -ay * 0.08)
      spring(this.hatS, -0.08 * k, 90, 7, -ay * 0.05 - this.dir * ax * 0.02)
    } else { this.tipVel.set(0, 0, 0); this.tipOk = true }
    this.tipPrev.copy(this.tmp)
    this.lantern.rotation.z = this.lanS[0] - poleWorld
    this.tails.forEach((t, i) => { t.rotation.z = this.tailS[0] * (i ? 1.15 : 1) + Math.sin(this.st * 7 + i * 2) * 0.04 * k })
    this.hat.rotation.z = this.hatS[0] - 0.12
  }
}
