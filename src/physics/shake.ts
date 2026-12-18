import * as THREE from 'three/webgpu'
import { GlobePhysics, UNITS_PER_METER } from './physics'

/**
 * Feeds real hand motion into the globe physics:
 *  - pointer: grab the globe and move it; it follows through a spring (GlobePhysics)
 *  - phone: user acceleration (m/s²) and rotation rate (°/s) from the motion sensors
 *  - keyboard S / Space / Shake button: a quick flick
 */
/**
 * The world behind the window, for the purposes of shaking it: how hard the floor must drop away
 * (scene units a second²) before what stands on it is left in the air, and how much sideways
 * acceleration friction holds. A window cannot be thrown about like a real globe, so these are
 * set to what a firm, deliberate jerk of a window reaches — a slow or even drag stays far below.
 */
const WINDOW_GRAVITY = 16
const WINDOW_GRIP = 4

export class ShakeInput {
  motionEnabled = false

  private dragging = false
  private grab = new THREE.Vector2()
  private accLP = new THREE.Vector3()
  private rotLP = new THREE.Vector3()
  /**
   * Where the viewer looks from, −1…1 on each axis, from the phone's tilt (stays at 0 on a desktop). The camera moves around the globe by this, as if the screen were a window onto it.
   */
  readonly look = new THREE.Vector2()
  private down = new THREE.Vector3(0, -1, 0) // direction of gravity in screen axes, smoothed
  private restZ: number | null = null // how far back the phone is usually held

  constructor(private el: HTMLElement, private physics: GlobePhysics, private unitsPerPixel: () => number) {
    el.addEventListener('pointerdown', this.onDown)
    addEventListener('pointermove', this.onMove)
    addEventListener('pointerup', this.onUp)
    addEventListener('pointercancel', this.onUp)
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, button')) return
      if (e.code === 'Space') {
        e.preventDefault()
        this.flick()
      }
    })
  }

  // --- shaking the globe by shaking the browser window (desktop) ---
  private winAt: THREE.Vector2 | null = null
  private winSoft = new THREE.Vector2()
  private winVel = new THREE.Vector2()
  private winAcc = new THREE.Vector2()
  private winCarry = false
  /** the globe taken hold of (pressed on, not the window carrying it) */
  onGrab?: () => void
  private winJolt = false
  /** what the window's movement does to things hanging in the picture, as a push in screen heights a second² (x right, y up); 0 when it is still */
  readonly windowPush = new THREE.Vector2()

  /**
   * Called every frame. The window is the thing in the hand: drag it about the screen and what is in
   * it is thrown about just as if the globe itself had been picked up and shaken with the mouse —
   * the globe lags behind the movement and swings back, and the liquid and the snow feel the jolt.
   */
  /** when the browser window was last moved (s, performance clock): a window shaken stirs the globe, but must not swap its scene */
  windowMovedAt = -1e9
  private winRawX: number | null = null
  private winRawY: number | null = null
  /** (the lesson: moving or shaking the browser window does nothing to the globe) */
  windowOff = false
  windowMotion(dt: number) {
    if (this.windowOff || this.motionEnabled || dt <= 0 || dt > 0.1) {
      this.winAt = null // (a phone has the real thing; after a stall, start again)
      this.windowPush.set(0, 0)
      return
    }
    const x = window.screenX, y = window.screenY
    if (x !== this.winRawX || y !== this.winRawY) { if (this.winRawX !== null) this.windowMovedAt = performance.now() / 1000; this.winRawX = x; this.winRawY = y }
    if (!this.winAt) {
      this.winAt = new THREE.Vector2(x, y)
      this.winSoft.set(x, y)
      this.winVel.set(0, 0)
      this.winAcc.set(0, 0)
      return
    }
    // The system reports the window's place in whole pixels and not on every frame, so taken raw
    // its speed stutters between nothing and too much — and every stutter looks like a jolt. The
    // place is therefore smoothed twice before anything is worked out from it: a window carried
    // slowly and evenly then has a steady speed and no acceleration at all, as it should.
    const soft = 1 - Math.exp(-dt / 0.055)
    this.winAt.x += (x - this.winAt.x) * soft
    this.winAt.y += (y - this.winAt.y) * soft
    const px = this.winSoft.x, py = this.winSoft.y
    this.winSoft.x += (this.winAt.x - px) * soft
    this.winSoft.y += (this.winAt.y - py) * soft
    const u = this.unitsPerPixel()
    // screen pixels a second → scene units a second (the screen's y runs downward)
    const vx = ((this.winSoft.x - px) / dt) * u, vy = (-(this.winSoft.y - py) / dt) * u
    const k = 1 - Math.exp(-dt / 0.045)
    this.winAcc.x += ((vx - this.winVel.x) / dt - this.winAcc.x) * k
    this.winAcc.y += ((vy - this.winVel.y) / dt - this.winAcc.y) * k
    this.winVel.set(vx, vy)
    const ax = this.winAcc.x, ay = this.winAcc.y
    const m = Math.hypot(ax, ay)

    // the liquid and the snow feel the acceleration itself (below a small floor: nothing)
    if (m > 4) {
      this.physics.deviceAcc.set(ax, ay, 0).multiplyScalar(Math.min(1, 70 / m))
      this.winJolt = true
    } else if (this.winJolt) {
      this.physics.deviceAcc.set(0, 0, 0)
      this.winJolt = false
    }

    // What hangs in the picture leans against the window's speed, as in still air: while the window
    // goes left it leans right. Up and down it bobs with the acceleration.
    const wind = vx / (u * innerHeight)
    if (Math.abs(wind) < 0.02 && m <= 4) this.windowPush.set(0, 0)
    else this.windowPush.set(THREE.MathUtils.clamp(wind * 4.5, -9, 9), m > 4 ? (ay * Math.min(1, 70 / m)) / (u * innerHeight) : 0)

    if (this.dragging) return // (the mouse has it)
    // The globe stands on the floor by its own weight. Sideways it is left behind in proportion to
    // the acceleration (and not at all below what friction holds); it leaves the floor only when
    // the floor drops away from under it faster than it can fall — a downward acceleration beyond
    // gravity — and then by no more than the excess.
    const slide = Math.sign(ax) * Math.max(0, Math.abs(ax) - WINDOW_GRIP)
    const hop = Math.max(0, -ay - WINDOW_GRAVITY)
    if (slide !== 0 || hop > 0) {
      this.winCarry = this.physics.holding = true
      this.physics.target.set(THREE.MathUtils.clamp(-slide * 0.022, -ShakeInput.REACH.side, ShakeInput.REACH.side), Math.min(0.8, hop * 0.02), 0)
    } else if (this.winCarry) {
      this.winCarry = this.physics.holding = false
    }
  }

  /** Scripted wrist shake for the button / keyboard. */
  flick(strength = 1) {
    this.physics.shake(strength)
  }

  /** iOS needs a user gesture to grant motion access. */
  async enableMotion(): Promise<boolean> {
    if (this.motionEnabled || typeof DeviceMotionEvent === 'undefined') return this.motionEnabled
    const DME = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }
    try {
      if (DME.requestPermission && (await DME.requestPermission()) !== 'granted') return false
    } catch {
      return false
    }
    addEventListener('devicemotion', this.onMotion)
    this.motionEnabled = true
    return true
  }

  static get needsMotionPermission() {
    const DME = (globalThis as { DeviceMotionEvent?: { requestPermission?: unknown } }).DeviceMotionEvent
    return typeof DME?.requestPermission === 'function'
  }

  static get isTouch() {
    return matchMedia('(pointer: coarse)').matches
  }

  /** if set, a press only picks the globe up when this says yes (is the pointer on the globe?) */
  canGrab: ((e: PointerEvent) => boolean) | null = null
  /** asked first on every press; return true to take the press (no drag starts) */
  onTap: ((e: PointerEvent) => boolean) | null = null

  /** nothing takes hold of the globe (the preloader and the opening title: it is not live yet) */
  locked = false
  private onDown = (e: PointerEvent) => {
    if (this.locked) return
    if (this.onTap?.(e)) return
    if (this.canGrab && !this.canGrab(e)) return // the press was not on the globe
    this.dragging = true
    this.physics.holding = true
    this.grab.set(e.clientX, e.clientY)
    this.onGrab?.()
    this.sw = { dir: 0, from: e.clientX, peak: e.clientX, axis: 0, at: [], fromT: performance.now() / 1000 }
    this.physics.target.copy(this.physics.pos)
    this.el.setPointerCapture?.(e.pointerId)
  }

  /** drawing on the glass, not shaking: the drag leaves the globe where it is */
  frozen = false
  private onMove = (e: PointerEvent) => {
    if (!this.dragging || this.frozen) return
    this.countSwings(e.clientX, e.clientY)
    const u = this.unitsPerPixel()
    // limited reach: the hand can only move the globe so far
    const R = ShakeInput.REACH
    const dx = THREE.MathUtils.clamp((e.clientX - this.grab.x) * u, -R.side, R.side)
    const dy = THREE.MathUtils.clamp(-(e.clientY - this.grab.y) * u, -R.up, R.up)
    this.physics.target.set(dx, dy, 0)
  }

  /** a shake by hand, seen in the drag itself: the pointer turning back on itself, a long enough swing each way, made
   *  quickly enough (`speed`: px a second, on average over the swing — a slow drag to and fro is not a shake),
   *  `turns` times within `within` seconds sets `shookAt` (s, performance clock) */
  shookAt = -1e9
  static SHAKE = { swing: 120, turns: 3, within: 1.2, speed: 700 }
  /** how far the hand can take the globe from its place: sideways and up/down (scene units) */
  static REACH = { side: 0.9, up: 1.8 }
  private sw = { dir: 0, from: 0, peak: 0, axis: 0 as 0 | 1, at: [] as number[], fromT: 0 }
  private countSwings(x: number, y: number) {
    const S = ShakeInput.SHAKE, w = this.sw
    const p = w.axis ? y : x
    if (w.dir === 0 && Math.abs(y - this.grab.y) > Math.abs(x - this.grab.x) * 1.5) w.axis = 1 // (up and down counts too)
    if (p === w.peak) return
    const d = Math.sign(p - w.peak)
    if (w.dir === 0 || d === w.dir) { w.dir = d; w.peak = p; return }
    const swing = Math.abs(w.peak - w.from), t = performance.now() / 1000, took = Math.max(1e-3, t - w.fromT)
    w.from = w.peak; w.peak = p; w.dir = d; w.fromT = t
    if (swing < S.swing || swing / took < S.speed) return
    w.at = w.at.filter((s) => t - s < S.within)
    w.at.push(t)
    if (w.at.length >= S.turns) { w.at = []; this.shookAt = t }
  }

  private onUp = () => {
    if (!this.dragging) return
    this.dragging = false
    this.physics.holding = false
  }
  /** how far a shake has got toward changing the scene (0 … 1: the swings made within the time allowed, of those needed) */
  get shakeProgress() {
    const S = ShakeInput.SHAKE, t = performance.now() / 1000
    const n = this.sw.at.filter((s) => t - s < S.within).length
    return Math.min(1, n / Math.max(1, S.turns))
  }
  /** let go of the globe now, though the button is still down (the scene has changed under the hand) */
  release() { this.onUp() }

  /**
   * Real gravity from the phone. The liquid stays level with the real world when the phone is
   * rolled, and leaning the phone moves the viewpoint around the globe.
   */
  private readGravity(e: DeviceMotionEvent) {
    const g = e.accelerationIncludingGravity
    if (!g || g.x == null || g.y == null || g.z == null) return
    // iOS reports this vector pointing down, Android pointing up
    const sign = ShakeInput.needsMotionPermission ? 1 : -1
    const m = Math.hypot(g.x, g.y, g.z)
    if (m < 4 || m > 16) return // being shaken: this is not gravity alone
    // device axes → screen axes (the page may be shown in landscape)
    const th = ((screen.orientation?.angle ?? 0) * Math.PI) / 180
    const x = (g.x * Math.cos(th) - g.y * Math.sin(th)) * sign
    const y = (g.x * Math.sin(th) + g.y * Math.cos(th)) * sign
    this.down.lerp(new THREE.Vector3(x / m, y / m, (g.z * sign) / m), 0.12)
    const d = this.down
    // a phone is held leaning back; that resting lean counts as "upright" and is learned slowly
    this.restZ = this.restZ === null ? d.z : this.restZ + (d.z - this.restZ) * 0.004
    const lean = d.z - this.restZ
    // liquid: true roll in the plane of the screen (fading out when the phone lies flat), plus the lean
    const flat = THREE.MathUtils.smoothstep(Math.hypot(d.x, d.y), 0.2, 0.45)
    this.physics.gravityDir.set(d.x * flat, d.y * flat - (1 - flat), lean * 0.8).normalize()
    // viewpoint: lean left/right and forward/back
    this.look.set(THREE.MathUtils.clamp(-d.x * 2.2, -1, 1), THREE.MathUtils.clamp(lean * 2.5, -1, 1))
  }

  private onMotion = (e: DeviceMotionEvent) => {
    this.readGravity(e)
    if (this.locked) return
    const a = e.acceleration
    if (a && a.x != null) {
      // device axes ≈ world axes while the phone faces the user
      this.accLP.lerp(new THREE.Vector3(a.x ?? 0, a.y ?? 0, a.z ?? 0), 0.5)
      const m = this.accLP.length()
      const gate = m < 0.6 ? 0 : 1 // ignore hand tremor
      this.physics.deviceAcc.copy(this.accLP).multiplyScalar(UNITS_PER_METER * gate)
      if (m > 14) navigator.vibrate?.(12)
    }
    const r = e.rotationRate
    if (r && r.alpha != null) {
      const d2r = Math.PI / 180
      this.rotLP.lerp(new THREE.Vector3((r.beta ?? 0) * d2r, (r.gamma ?? 0) * d2r, (r.alpha ?? 0) * d2r), 0.5)
      this.physics.deviceRot.copy(this.rotLP.length() < 0.15 ? new THREE.Vector3() : this.rotLP)
    }
  }
}
