import * as THREE from 'three/webgpu'
import { toon } from '../../render/materials'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the Home Alone paint cans on their ropes: where they hang at rest (a share of the screen's height, from its top —
 *  the same on any screen), how far out from its middle
 *  (each side), how far behind the globe they swing, how far out they start their swing (degrees from hanging), the ropes' length, the cans' size, how much they bounce off the glass (0 … 1), how quickly their swinging
 *  dies away, and how hard they knock the globe */
/** (lower: how long they take to come down from out of sight into the picture, swinging (s); stagger: how much later the right one is let go, so they don't meet dead level (s); meet: each let go from high enough to reach the middle, so they knock together over the globe; reach: how far past the middle they would swing (°)) */
export const PAINT_CANS = { top: 0.25, spread: 0.12, behind: 0.1, rope: 1.6, swing: 110, size: 1, bounce: 0.35, damping: 0.18, clash: 0.7, lower: 0.9, stagger: 0.15, meet: true, reach: 25 }

type Can = { side: number; th: number; w: number; mesh: THREE.Group; rope: THREE.Mesh }

/**
 * Two paint cans, one each side of the globe, each on its rope, held up out of sight. Shake the window and they drop
 * into the picture, each a little out to its side, then swing in — a pendulum under gravity, the rope taut — and knock
 * into the globe, one from the left, one from the right; they bounce off the glass, knock the globe aside (each its own way), and swing on,
 * less and less, until they hang against it — and there they stay (until the scene comes again).
 */
export class PaintCans {
  readonly group = new THREE.Group()
  /** a can has hit the globe: how hard (0 … 1+), and from which side (−1 left, 1 right) */
  /** the two cans have knocked into each other: how hard (0 … 1+) */
  onClash: ((hard: number) => void) | null = null
  private lastClash = -1
  private cans: Can[] = []
  private state: 'up' | 'swinging' = 'up'
  /** let go already, this visit (a window shake is free again for the other things it does: the 3-D) */
  get down() { return this.state === 'swinging' }
  private aimed = false
  private seen = -1e9
  private t = 0
  private anchor = new THREE.Vector3()
  /** how far they are pulled up out of sight (raised with their anchor), and so how far they drop */
  private lift = 4
  private held = () => (PAINT_CANS.swing * Math.PI) / 180 // (how far out they start their swing, from hanging straight down)

  constructor() {
    const metal = toon('#b9b9b9', { gloss: 0.6, ao: true }), label = toon('#2c2c2c', { ao: true }), rope = toon('#cdbb92', { ao: true })
    for (const side of [-1, 1]) {
      const can = new THREE.Group()
      const body = new THREE.Group()
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.rotation.x = rx; body.add(m) }
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 28), metal, -0.13)
      add(new THREE.CylinderGeometry(0.1015, 0.1015, 0.09, 28, 1, true), label, -0.13) // (the label round it)
      add(new THREE.TorusGeometry(0.098, 0.006, 6, 28), metal, -0.045, Math.PI / 2) // (the lid's rim)
      add(new THREE.TorusGeometry(0.098, 0.006, 6, 28), metal, -0.215, Math.PI / 2)
      // the wire bail, up from the sides to the rope
      const bail = new THREE.TorusGeometry(0.1, 0.004, 4, 24, Math.PI)
      add(bail, metal, -0.06)
      mergeByMaterial(body)
      can.add(body)
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), rope)
      this.group.add(can, r)
      this.cans.push({ side, th: side * this.held(), w: 0, mesh: can, rope: r })
    }
    this.group.name = 'paint-cans'
  }

  /** shake: let them go (if they are up, waiting) */
  drop() {
    if (this.state !== 'up') return false
    // let go from high out to the side (above the rope's top, out of sight): gravity brings each one down round its
    // rope's arc, so it comes into the picture already swinging, and fast
    this.state = 'swinging'
    this.t = 0
    this.aimed = false
    for (const c of this.cans) { c.w = 0; c.th = c.side * this.held() }
    return true
  }

  /** each frame: the swing, the knocks together; and the cans and ropes placed */
  /** `restY`: the height (world) at which a can hanging straight down sits — worked out from the screen (PAINT_CANS.top) */
  update(dt: number, globe: THREE.Vector3, radius: number, restY: number, camDist = 6, topY = restY + PAINT_CANS.rope) {
    // the rope always reaches up past the top of the picture (never a can hanging from nothing): at least `rope` long,
    // longer when the top of the frame is further up than that
    const C = PAINT_CANS, g = 9.8
    // (to knock together over the globe the ropes must be long enough to reach the middle: longer, from higher up, the cans still resting where they did)
    const reachOut = (radius + 0.1 * C.size + C.spread) * (camDist + radius + 0.1 * C.size + C.behind) / camDist + 0.1 * C.size
    const L = Math.max(C.rope, topY - restY + 0.35, C.meet ? reachOut * 1.25 : 0) // (real gravity: they come in fast)
    // (the scene come again: they are back up, out of sight, waiting — once let go they stay down, for this visit)
    const now = performance.now() / 1000
    if (now - this.seen > 0.5) { this.state = 'up'; this.lift = L + 2; for (const c of this.cans) { c.th = c.side * this.held(); c.w = 0 } }
    this.seen = now
    if (this.state === 'up') { this.anchor.copy(globe); this.anchor.y = restY + L } // (the rope's top: its length above where the can rests)
    this.t += dt
    const cr = 0.1 * C.size
    // they swing behind the glass, clear of it (its back, then their own size, then `behind` more): they never touch it
    const z = globe.z - radius - cr - C.behind
    // at rest they hang beside the glass, clear of its edge by `spread` — as seen from the camera (being behind it,
    // they look nearer the middle than they are, so they are set out by as much more)
    const out = (radius + cr + C.spread) * (camDist + (globe.z - z)) / camDist
    const at = (c: Can, th: number) => new THREE.Vector3(this.anchor.x + c.side * out + Math.sin(th) * L, this.anchor.y + this.lift - Math.cos(th) * L, z)
    if (this.state === 'up') { this.lift = L + 2; for (const c of this.cans) c.th = c.side * this.held() }
    if (this.state === 'swinging') {
      // they come down from above, out of sight, already swinging (the rope's top lowered into place, eased)
      if (!this.aimed) { this.aimed = true; if (C.meet) { const need = Math.asin(Math.min(1, (out + cr) / L)) + (C.reach * Math.PI) / 180; for (const c of this.cans) c.th = c.side * Math.max(this.held(), Math.min(Math.PI * 0.85, need)) } } /* (high enough to meet in the middle) */
      const k = Math.min(1, this.t / Math.max(0.01, C.lower)), e = 1 - (1 - k) * (1 - k) * (1 - k)
      this.lift = (L + 2) * (1 - e)
      const sub = 6, h = Math.min(0.05, dt) / sub
      for (const c of this.cans) for (let i = 0; i < sub; i++) {
        if (c === this.cans[1] && this.t < C.stagger) break /* (the right one let go a moment later) */
        c.w += (-(g / L) * Math.sin(c.th) - C.damping * c.w) * h
        c.th += c.w * h
      }
      // the two cans knock into each other: never through — they are set apart, and if they were closing they bounce,
      // trading their swing (two equal weights on equal ropes)
      const [a, b] = this.cans
      for (let k = 0; k < 40; k++) {
        const pa = at(a, a.th), pb = at(b, b.th)
        if (pb.x - pa.x >= 2 * cr) break
        a.th -= 0.003; b.th += 0.003 // (apart: a, the left one, back to the left; b to the right)
      }
      const pa = at(a, a.th), pb = at(b, b.th)
      if (pb.x - pa.x < 2 * cr + 0.002) {
        const closing = (a.w - b.w) * L // (a moving right, b moving left: closing)
        if (closing > 0) {
          const e = C.bounce, wa = a.w, wb = b.w
          a.w = ((1 - e) * wa + (1 + e) * wb) / 2
          b.w = ((1 + e) * wa + (1 - e) * wb) / 2
          if (closing > 0.3 && this.t - this.lastClash > 0.25) { this.onClash?.(Math.min(1.2, closing / 3) * C.clash); this.lastClash = this.t }
        }
      }
    }
    // place them: the can hangs from its rope (tilted with it), the rope runs from the anchor to the bail
    for (const c of this.cans) {
      const top = new THREE.Vector3(this.anchor.x + c.side * out, this.anchor.y + this.lift, z)
      const p = at(c, c.th)
      c.mesh.position.copy(p)
      c.mesh.rotation.set(0, 0, c.th)
      c.mesh.scale.setScalar(C.size)
      const mid = top.clone().add(p).multiplyScalar(0.5)
      c.rope.position.copy(mid)
      c.rope.scale.set(1, top.distanceTo(p), 1)
      c.rope.rotation.set(0, 0, c.th)
    }
  }
}
