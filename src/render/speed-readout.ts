import * as THREE from 'three/webgpu'
import { texture, uniform, vec3 } from 'three/tsl'

/** the speed readout that comes up on the glass as the globe is spun: how many "miles an hour" a turn a second is
 *  worth, how quickly the reading climbs to the speed (slower = a long run up), how big it is (units across), where it sits (below the globe's middle and across from it, of its radius: below
 *  0 is above the middle), how bright, the
 *  number that sets off the secret — the most it ever reads: spun faster it stays there — and how long it must be kept
 *  there (s) */
export const SPEED_READOUT = { from: 25, perTurn: 90, climb: 0.42, size: 0.36, low: -0.55, across: 0, bright: uniform(1.6), target: 88, hold: 1 }

/** which of the seven segments light for each digit: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle */
const SEGS: Record<string, string> = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' }

/**
 * A two-digit seven-segment display — the glowing digital speed readout of an old dashboard — on the front of the
 * glass: it comes up as the globe is spun, reads its speed, and fades when it stops. Held on the target number long
 * enough, it calls `onTarget`.
 */
export class SpeedReadout {
  readonly object: THREE.Mesh
  onTarget: (() => void) | null = null
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  private tex: THREE.CanvasTexture
  private alpha = uniform(0)
  private shown = -1
  private k = 0
  private atTarget = 0
  private fired = false
  /** the speed as read (smoothed), in the readout's units */
  value = 0

  constructor() {
    this.canvas.width = 256; this.canvas.height = 160
    this.tex = new THREE.CanvasTexture(this.canvas)
    this.tex.colorSpace = THREE.NoColorSpace
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
    const t = texture(this.tex)
    mat.colorNode = vec3(1, 0.93, 0.82).mul(t.r.mul(SPEED_READOUT.bright).add(t.g.mul(0.08)))
    mat.opacityNode = this.alpha
    this.object = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.625), mat)
    this.object.renderOrder = 20
    this.object.visible = false
    this.draw(0)
  }

  /** the digits: lit segments bright (red channel), the unlit ones a faint ghost (green), each segment a slanted bar */
  private draw(n: number) {
    const c = this.ctx, W = 256, H = 160
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H)
    const digits = String(Math.min(99, Math.max(0, Math.round(n)))).padStart(2, ' ')
    const dw = 70, dh = 110, th = 13, slant = 0.12, gap = 24, x0 = (W - (dw * 2 + gap)) / 2, y0 = 24
    const bar = (x1: number, y1: number, x2: number, y2: number) => {
      const sk = (x: number, y: number): [number, number] => [x + (y0 + dh - y) * slant, y]
      const hz = y1 === y2, h = th / 2
      const pts: [number, number][] = hz
        ? [[x1 + h, y1], [x1 + h * 2, y1 - h], [x2 - h * 2, y1 - h], [x2 - h, y1], [x2 - h * 2, y1 + h], [x1 + h * 2, y1 + h]]
        : [[x1, y1 + h], [x1 + h, y1 + h * 2], [x1 + h, y2 - h * 2], [x1, y2 - h], [x1 - h, y2 - h * 2], [x1 - h, y1 + h * 2]]
      c.beginPath(); pts.map(([x, y]) => sk(x, y)).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill()
    }
    ;[...digits].forEach((ch, i) => {
      const x = x0 + i * (dw + gap), on = SEGS[ch] ?? ''
      const seg: Record<string, () => void> = {
        a: () => bar(x, y0, x + dw, y0), g: () => bar(x, y0 + dh / 2, x + dw, y0 + dh / 2), d: () => bar(x, y0 + dh, x + dw, y0 + dh),
        f: () => bar(x, y0, x, y0 + dh / 2), b: () => bar(x + dw, y0, x + dw, y0 + dh / 2), e: () => bar(x, y0 + dh / 2, x, y0 + dh), c: () => bar(x + dw, y0 + dh / 2, x + dw, y0 + dh),
      }
      for (const s of 'abcdefg') { c.fillStyle = on.includes(s) ? '#ff0000' : '#00ff00'; seg[s]() }
    })
    this.tex.needsUpdate = true
  }

  /** each frame: `turnsPerSecond` the globe's spin (either way), `allowed` whether it may show here, `at` the globe's
   *  middle and its radius, and the camera (it faces it) */
  /** gone at once (the jump) */
  hideNow() { this.k = 0; this.value = 0; this.object.visible = false }
  update(dt: number, turnsPerSecond: number, allowed: boolean, at: THREE.Vector3, radius: number, camera: THREE.Camera) {
    const S = SPEED_READOUT
    const mph = Math.abs(turnsPerSecond) * S.perTurn
    this.value += (mph - this.value) * (1 - Math.exp(-dt * (mph > this.value ? S.climb : 4))) // (climbs slowly, drops quickly)
    const want = allowed && this.value > Math.max(1.5, S.from) ? 1 : 0 // (only once it is going: from `from` mph)
    this.k += (want - this.k) * (1 - Math.exp(-dt * (want ? 6 : 2.5)))
    this.object.visible = this.k > 0.01
    if (!this.object.visible) { this.atTarget = 0; this.fired = false; return }
    const n = Math.min(S.target, Math.round(this.value)) // (it never reads more: spin on and it stays there)
    if (n !== this.shown) { this.shown = n; this.draw(n) }
    this.alpha.value = this.k
    // on the front of the glass, a little below its middle, facing the camera
    this.object.position.copy(at).add(new THREE.Vector3(S.across * radius, -S.low * radius, 0))
    const toCam = new THREE.Vector3().subVectors(camera.position, this.object.position).normalize()
    this.object.position.addScaledVector(toCam, radius * 1.02)
    this.object.quaternion.copy(camera.quaternion)
    this.object.scale.setScalar(S.size * radius)
    // held on the number: the secret
    this.atTarget = allowed && n >= S.target ? this.atTarget + dt : 0
    if (this.atTarget >= S.hold && !this.fired) { this.fired = true; this.onTarget?.() }
    if (n < S.target - 10) this.fired = false
  }
}
