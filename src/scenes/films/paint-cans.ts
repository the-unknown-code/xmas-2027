import * as THREE from 'three/webgpu'
import { toon } from '../../render/materials'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the Home Alone paint cans on their ropes: how high above the globe they hang from, how far out from its middle
 *  (each side), how far behind the globe they swing, how far out they start their swing (degrees from hanging), the ropes' length, the cans' size, how much they bounce off the glass (0 … 1), how quickly their swinging
 *  dies away, and how hard they knock the globe */
export const PAINT_CANS = { drop: 1.6, spread: 1.25, behind: 0.4, rope: 1.6, swing: 30, size: 1, bounce: 0.35, damping: 0.18, hit: 1 }

type Can = { side: number; th: number; w: number; mesh: THREE.Group; rope: THREE.Mesh; hits: number; lastHit: number }

/**
 * Two paint cans, one each side of the globe, each on its rope, held up out of sight. Shake the window and they drop
 * into the picture, each a little out to its side, then swing in — a pendulum under gravity, the rope taut — and knock
 * into the globe, one from the left, one from the right; they bounce off the glass, knock the globe aside (each its own way), and swing on,
 * less and less, until they hang against it — and there they stay (until the scene comes again).
 */
export class PaintCans {
  readonly group = new THREE.Group()
  /** a can has hit the globe: how hard (0 … 1+), and from which side (−1 left, 1 right) */
  onHit: ((hard: number, side: number) => void) | null = null
  private cans: Can[] = []
  private state: 'up' | 'dropping' | 'swinging' = 'up'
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
      this.cans.push({ side, th: side * this.held(), w: 0, mesh: can, rope: r, hits: 0, lastHit: -1 })
    }
    this.group.name = 'paint-cans'
  }

  /** shake: let them go (if they are up, waiting) */
  drop() {
    if (this.state !== 'up') return false
    this.state = 'dropping'
    this.t = 0
    for (const c of this.cans) { c.w = 0; c.hits = 0; c.th = c.side * this.held() }
    return true
  }

  /** each frame: the swing, the hits against the glass, the hauling back up; and the cans and ropes placed */
  update(dt: number, globe: THREE.Vector3, radius: number) {
    const C = PAINT_CANS, L = C.rope, g = 9.8 * 0.55 // (a touch slow: it reads better as a swing)
    // (the scene come again: they are back up, out of sight, waiting — once let go they stay down, for this visit)
    const now = performance.now() / 1000
    if (now - this.seen > 0.5) { this.state = 'up'; this.lift = 4; for (const c of this.cans) { c.th = c.side * this.held(); c.w = 0 } }
    this.seen = now
    if (this.state === 'up') this.anchor.copy(globe)
    this.t += dt
    const cr = 0.1 * C.size
    const at = (c: Can, th: number) => new THREE.Vector3(this.anchor.x + c.side * C.spread + Math.sin(th) * L, this.anchor.y + C.drop + this.lift - Math.cos(th) * L, globe.z - C.behind)
    if (this.state === 'up') { this.lift = 4; for (const c of this.cans) c.th = c.side * this.held() }
    if (this.state === 'dropping') { // (falling into the picture, held out to its side: gravity, then the rope takes it)
      this.lift = Math.max(0, 4 - 0.5 * 9.8 * this.t * this.t)
      if (this.lift <= 0) { this.state = 'swinging'; this.t = 0 }
    }
    if (this.state === 'swinging') {
      const sub = 6, h = Math.min(0.05, dt) / sub
      for (const c of this.cans) for (let i = 0; i < sub; i++) {
        c.w += (-(g / L) * Math.sin(c.th) - C.damping * c.w) * h
        c.th += c.w * h
        // the glass: a can never goes into it — it is set back on the glass's surface, and if it was moving in, it
        // bounces back out (its speed into the glass is what makes the knock)
        let p = at(c, c.th), d = Math.hypot(p.x - globe.x, p.y - globe.y, p.z - globe.z)
        if (d < radius + cr) {
          for (let k = 0; k < 80 && d < radius + cr; k++) { c.th += c.side * 0.004; p = at(c, c.th); d = Math.hypot(p.x - globe.x, p.y - globe.y, p.z - globe.z) }
          if (c.w * c.side < 0) { // (moving in)
            const speed = Math.abs(c.w) * L
            if (speed > 0.35 && this.t - c.lastHit > 0.35) { this.onHit?.(Math.min(1.2, speed / 3) * C.hit, c.side); c.lastHit = this.t; c.hits++ }
            c.w = -c.w * C.bounce
          }
        }
      }
    }
    // place them: the can hangs from its rope (tilted with it), the rope runs from the anchor to the bail
    for (const c of this.cans) {
      const top = new THREE.Vector3(this.anchor.x + c.side * C.spread, this.anchor.y + C.drop + this.lift, globe.z - C.behind)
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
