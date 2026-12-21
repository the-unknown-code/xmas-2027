import * as THREE from 'three/webgpu'
import { acos, atan, clamp, float, length, texture, uniform, vec2 } from 'three/tsl'
import { NEAR_MISS } from '../core/near-miss'

/** fine scratches the pointer leaves on the glass as it passes over it (the mouse, no button held): they stay where
 *  they were made, on the glass, until the scene changes. How far the pointer travels over the glass between two
 *  scratches (× the globe's radius), how long a scratch is (shortest, longest; × radius), how strong one is drawn
 *  (0 … 1), the chance a stretch of travel leaves one, and how brightly they catch the light */
export const SCRATCH = { on: true, every: 0.05, short: 0.03, long: 0.09, ink: 0.85, chance: 0.6, bright: 0.45 }

const W = 2048, H = 1024 // (the glass unrolled: round its middle × top to bottom; fine enough for a hairline)

export class GlassScratches {
  private canvas = document.createElement('canvas')
  private g: CanvasRenderingContext2D
  readonly tex: THREE.CanvasTexture
  /** how brightly they show (scaled by SCRATCH.bright each frame) */
  readonly bright = uniform(SCRATCH.bright)
  private last: THREE.Vector3 | null = null
  private travelled = 0
  private dirty = false
  private any = false
  private sentAt = 0
  /** how many scratches since the glass was last clean, and where the last was (the glass's own coordinates) */
  count = 0
  readonly lastAt = new THREE.Vector3(0, 1, 0)
  /** draw on the glass (the cracks of the break use the same layer) */
  get ctx() { return this.g }
  /** send what has been drawn to the graphics card now */
  flush() { this.tex.needsUpdate = true; this.dirty = false; this.any = true; this.sentAt = performance.now() }
  static readonly W = W
  static readonly H = H

  constructor() {
    this.canvas.width = W; this.canvas.height = H
    this.g = this.canvas.getContext('2d')!
    this.g.fillStyle = '#000'; this.g.fillRect(0, 0, W, H)
    this.tex = new THREE.CanvasTexture(this.canvas)
    this.tex.colorSpace = THREE.NoColorSpace
    this.tex.generateMipmaps = false // (updated while you play: no mipmaps to rebuild each time)
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter
    this.tex.wrapS = THREE.RepeatWrapping
  }

  /** how much scratch there is where the glass is at `p` (its own coordinates, the sphere's middle at 0) */
  node(p: any): any {
    const r = length(p)
    const u = atan(p.z, p.x).div(Math.PI * 2).add(0.5)
    const v = float(1).sub(acos(clamp(p.y.div(r), -1, 1)).div(Math.PI))
    return texture(this.tex, vec2(u, v)).r.mul(this.bright)
  }

  /** the glass's point under the pointer (its own coordinates; null when the pointer is off the glass) */
  move(local: THREE.Vector3 | null, radius: number) {
    if (!SCRATCH.on || !local) { this.last = null; return }
    if (!this.last) { this.last = local.clone(); return }
    const step = local.distanceTo(this.last) / radius
    if (step > 0.5) { this.last.copy(local); return } // (a jump, not a stroke)
    this.travelled += step
    if (this.travelled >= SCRATCH.every) {
      this.travelled = 0
      if (Math.random() < SCRATCH.chance) this.scratch(this.last, local)
    }
    this.last.copy(local)
  }

  /** one hairline, as a point of metal leaves on glass: nearly straight, very thin and crisp, a little brighter in
   *  its middle, running roughly the way the pointer was going — now and then with a fainter twin beside it */
  private scratch(from: THREE.Vector3, to: THREE.Vector3) {
    const uv = (p: THREE.Vector3) => {
      const r = p.length()
      return [(Math.atan2(p.z, p.x) / (Math.PI * 2) + 0.5) * W, (Math.acos(THREE.MathUtils.clamp(p.y / r, -1, 1)) / Math.PI) * H]
    }
    const [ax, ay] = uv(from), [bx, by] = uv(to)
    let dx = bx - ax
    const dy = by - ay
    if (Math.abs(dx) > W / 2) dx -= Math.sign(dx) * W // (across the seam at the back)
    const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.6
    const len = (SCRATCH.short + Math.random() * (SCRATCH.long - SCRATCH.short)) * (H / Math.PI) // (radius → rows)
    const bend = (Math.random() - 0.5) * 0.08 // (the faintest curve)
    const g = this.g
    g.save()
    g.globalCompositeOperation = 'lighten'
    g.lineCap = 'butt'
    const line = (ox: number, oy: number, ink: number, width: number) => {
      const seg = 6
      let x = ax + ox, y = ay + oy
      for (let i = 0; i < seg; i++) {
        const k = (i + 0.5) / seg, a = ang + bend * (k - 0.5)
        const nx = x + Math.cos(a) * (len / seg), ny = y + Math.sin(a) * (len / seg)
        g.strokeStyle = `rgba(255,255,255,${(ink * Math.pow(Math.sin(Math.PI * k), 0.6)).toFixed(3)})` // (fades out at its ends)
        g.lineWidth = width
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke()
        x = nx; y = ny
      }
    }
    const nx = -Math.sin(ang), ny = Math.cos(ang)
    for (const wrap of [0, -W, W]) {
      line(wrap, 0, SCRATCH.ink, 0.9)
      if (Math.random() < 0.35) { const o = 1.6 + Math.random() * 1.5; line(wrap + nx * o, ny * o, SCRATCH.ink * 0.45, 0.7) } // (a twin)
    }
    g.restore()
    this.dirty = this.any = true
    this.count++; this.lastAt.copy(to)
  }

  /** a hairline crack, ticking onto the glass at `at` (its own coordinates): a few short jagged lines from one point —
   *  a promise that it will give. big: 0 the first, 1 the second (longer) */
  crack(at: THREE.Vector3, big: number) {
    const r = at.length()
    const cx = (Math.atan2(at.z, at.x) / (Math.PI * 2) + 0.5) * W, cy = (Math.acos(THREE.MathUtils.clamp(at.y / r, -1, 1)) / Math.PI) * H
    const g = this.g, arms = 4 + big, reach = (0.07 + 0.05 * big) * (H / Math.PI) * NEAR_MISS.crackSize
    g.save(); g.globalCompositeOperation = 'lighten'; g.lineCap = 'round'
    for (const wrap of [0, -W, W]) {
      for (let i = 0; i < arms; i++) {
        let a = (i / arms) * Math.PI * 2 + Math.random() * 0.8, x = cx + wrap, y = cy
        const segs = 3 + Math.floor(Math.random() * 2), len = reach * (0.6 + Math.random() * 0.6)
        for (let k = 0; k < segs; k++) {
          a += (Math.random() - 0.5) * 0.9 // (jagged, as glass breaks)
          const nx = x + Math.cos(a) * len / segs, ny = y + Math.sin(a) * len / segs
          g.strokeStyle = `rgba(255,255,255,${(1 - k * 0.15).toFixed(2)})`; g.lineWidth = 2.6 - k * 0.5
          g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke()
          x = nx; y = ny
        }
      }
    }
    g.restore()
    this.dirty = this.any = true
  }

  /** each frame: hand the new scratches to the graphics card, no more than five times a second */
  update() {
    this.bright.value = SCRATCH.bright
    const now = performance.now()
    if (this.dirty && now - this.sentAt > 200) { this.tex.needsUpdate = true; this.dirty = false; this.sentAt = now }
  }

  /** a new scene: clean glass */
  clear() {
    this.last = null; this.travelled = 0; this.count = 0
    if (!this.any) return
    this.g.fillStyle = '#000'; this.g.fillRect(0, 0, W, H)
    this.any = false; this.dirty = true
  }
}
