import * as THREE from 'three/webgpu'

/** A ribbon of light that flies in to something that can be touched, now and then, so the eye finds it: it comes from
 *  far off on one side, winds round the thing and leaves by the other side — faint and thin out there, bright and full
 *  round the thing — over a soft glow. Any scene gives it its targets (a point in the world and how big round it is);
 *  every `every`…`everyTo` s one of them, at random, gets the ribbon.
 *  on · every / everyTo (s between) · first (s after a scene comes before the first) · size (× the target) · loops
 *  (times round) · squash (how flat the curl, 1 = round) · strands · delay (s between strands) · duration (s each
 *  runs) · length (of each strand lit at once) · thick (px, round the thing) · glow */
/** the globe answering its ribbon (silent, only seen — no knock, no swish, nothing counted): rung from below ('up'), it
 *  hops — hop (globe units high), hopTime (s); rung round its base left to right ('lr'), it turns once round — spinTime (s);
 *  after (s, more to wait once the ribbon has reached it: 0 = the moment it touches) */
export const RIBBON_MOVE = { on: true, hop: 0.12, hopTime: 0.75, spinTime: 1.8, after: 0, hopLate: 0.55 }
/** (the hop waits until the ribbon is part way up the globe: hopLate — the share of its climb, 0 = as it arrives) */
export const ribbonHopAt = () => ribbonContact() + HINT_RIBBON.duration * (1 - 2 * Math.min(0.45, Math.max(0.05, HINT_RIBBON.approach))) * RIBBON_MOVE.hopLate
/** when the ribbon reaches what it rings (s from its start): the end of its strands' way in */
export const ribbonContact = () => HINT_RIBBON.duration * Math.min(0.45, Math.max(0.05, HINT_RIBBON.approach)) + RIBBON_MOVE.after
/** round a base, left to right ('lr'): a flat ring lying round it, as in depth — baseSquash (how flat), baseSize (× the
 *  base's width), behind (how much of it shows where it passes behind the base, 0 … 1) */
export const BASE_RING = { baseSquash: 0.2, baseSize: 1.95, behind: 0.08 }
/** rising round the globe ('up'): it winds round the sphere from its foot to its top, a flat ring that climbs as it turns,
 *  hugging the glass (narrow low and high, widest at the middle), its far side behind it — squash (how flat each turn),
 *  size (× the globe), turns (times round on the way up) */
export const SPHERE_RING = { squash: 0.22, size: 1.4, turns: 3 }
/** hopping from stone to stone ('hop': the emeralds' riddle): in from the left, a little curl round each of the three,
 *  a leap from one to the next, out to the right — height (of each leap, px), curl (× the stone), duration (s) */
export const HOP_RIBBON = { height: 90, curl: 2.2, duration: 3.4 }
/** round the window's own edges (the riddles that ask for the window to be shaken): inset (px from the edge), corner
 *  (rounding, px), laps (times round), duration (s) */
export const FRAME_RIBBON = { inset: 14, corner: 18, laps: 1.15, duration: 3.6, shake: 7, shakeTime: 1.4, shakeAt: 0.4 }
/** (and the picture shakes with it, as a shaken window: shake — how far (px), shakeTime — how long (s), shakeAt — after (s)) */
/** a zig-zag across the whole globe (the riddles that ask for the glass to be broken — scratched until it gives):
 *  zigs (strokes across), tilt (how much each slants: 0 level … 1 steep), size (× the glass), duration (s) */
export const ZIGZAG_RIBBON = { zigs: 12, tilt: 0.45, size: 1.03, duration: 4 }
/** straight across the globe, left to right, one strand with a gentle wave (the lighthouse pirates: a shake lights the
 *  lamp) — wave (px), duration (s), shake (how far the globe jolts side to side as it passes, globe units), shakeTime (s) */
export const SWEEP_RIBBON = { wave: 18, duration: 2.4, shake: 0.03, shakeTime: 0.9 }
export const HINT_RIBBON = { colour: '#e3b04b', random: false, on: true, every: 3, everyTo: 5, first: 0.4, size: 1.6, loops: 1, squash: 0.62, strands: 2, delay: 0.12, duration: 2.8, length: 0.3, thick: 2, glow: 0.8, reach: 9, approach: 0.32, swoop: 0.6, fade: 0.9, taper: 0.15 }
/** (its flight: it comes in from far off on one side (reach, × size), bowing (swoop), winds round the thing `loops`
 *  times and leaves to the far side; approach — the share of each strand spent coming in, and the same going out;
 *  fade — how much of the way in it fades in over (and of the way out, out over), 0 … 1; taper — how thin it is at its
 *  far ends (× its thickness round the thing)) */

/** something to ring: a name (once used — see used() — it is not rung again this visit to the scene), and where it is
 *  (world) and how big round it is (world units); null while it can't be touched */
export type RibbonTarget = { key: string; /** it starts here on screen (px), not far off (the lesson's step V: from its strip, down to the button) */ from?: { x: number; y: number }; /** its secret: once found, it is never rung again */ egg?: string; /** 'up': it comes in from below and leaves upward (a cue to lift); 'lr': in from the left, out to the right; 'down': from the top, as a cord pulled; otherwise from one side to the other */ flow?: 'up' | 'lr' | 'down' | 'down'
  /** where it is: in the world (at, size round in world units) — or, for what is drawn flat on the backdrop, on screen (px) */
  get: () => ({ at: THREE.Vector3; size: number; screen?: undefined } | { screen: { x: number; y: number; r: number }; at?: undefined; size?: undefined }) | null }

const CSS = `
.hr-cv { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; z-index: 60; pointer-events: none; }
.hr-g { position: fixed; z-index: 59; pointer-events: none; border-radius: 50%; background: radial-gradient(closest-side, rgb(var(--gc, 255,255,255) / calc(.2 * var(--g, 1))), transparent); animation: hr-g 1.8s ease-out forwards; }
@keyframes hr-g { 0% { opacity: 0; transform: scale(.6) } 25% { opacity: 1 } 100% { opacity: 0; transform: scale(1.3) } }
`
/** a flight on its way: each strand's points (x, y) and where it starts (s, by the clock below) */
type Flight = { vis: (Float32Array | null)[]; cx: number; cy: number; follow: (() => { x: number; y: number } | null) | null; glowEl: HTMLDivElement; gw: number; gh: number; strands: Float32Array[]; t0: number; delays: number[]; dur: number; len: number; thick: number; A: number; fade: number; taper: number; glow: number }

export class HintRibbon {
  private wait = HINT_RIBBON.first
  private scene = ''
  private last = ''
  private done = new Set<string>()
  /** each ribbon as it starts: how long it runs (s) and where across the screen (−1 … 1), for its sound */
  onRing: ((duration: number, pan: number) => void) | null = null
  private v = new THREE.Vector3()
  private side = new THREE.Vector3()
  private cv: HTMLCanvasElement | null = null
  private flights: Flight[] = []
  private raf = 0

  constructor() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s)
  }

  /** each frame: `scene` (a new one starts the wait again), the targets it offers, and whether a hint may show now */
  update(dt: number, scene: string, targets: RibbonTarget[], allowed: boolean, camera: THREE.Camera) {
    if (scene !== this.scene) { this.scene = scene; this.wait = HINT_RIBBON.first; this.last = ''; this.done.clear() } // (a new visit: all of them again)
    // (now rung with the riddle at the foot of the picture — ringTarget — not on its own, unless asked: `random`)
    if (!HINT_RIBBON.on || !HINT_RIBBON.random || !allowed || !targets.length) return
    if ((this.wait -= dt) > 0) return
    this.wait = HINT_RIBBON.every + Math.random() * Math.max(0, HINT_RIBBON.everyTo - HINT_RIBBON.every)
    // one of them at random — not the same one twice running, when there is a choice
    // (only what can be seen: a thing out of the frame — the nutcracker off the side of a narrow window — is not rung)
    const live = targets.filter((t) => !this.done.has(t.key)).map((t) => ({ key: t.key, t: t.get() })).filter((o) => o.t && this.inFrame(o.t, camera))
    if (!live.length) return
    const pool = live.length > 1 ? live.filter((o) => o.key !== this.last) : live
    const pick = pool[Math.floor(Math.random() * pool.length)]
    this.last = pick.key
    // (it follows the thing as it moves — the frog hops on while it is rung)
    const target = targets.find((t) => t.key === pick.key)!, t = pick.t!
    if (t.screen) { this.ring(t.screen.x, t.screen.y, t.screen.r, () => target.get()?.screen ?? null, target.flow); return }
    this.ringWorld(t.at, t.size, camera, () => target.get()?.at ?? null, target.flow)
  }

  /** zig-zag across a circle on screen (the globe: x, y, r in px), top left to bottom right, stroke after stroke from
   *  rim to rim, slanting — like scratches all over the glass */
  zigzag(c: { x: number; y: number; r: number }) {
    if (!HINT_RIBBON.on) return false
    const R = HINT_RIBBON, Z = ZIGZAG_RIBBON, r = c.r * Z.size, n = Math.max(2, Math.round(Z.zigs))
    const corners: [number, number][] = []
    const far = Math.max(innerWidth, innerHeight) * 0.25
    corners.push([c.x - r - far, c.y - r - far * 0.6])
    for (let i = 0; i <= n; i++) {
      const y0 = c.y - r * 0.82 + (i / n) * r * 1.64, side = i % 2 ? 1 : -1
      const y = y0 + side * r * Z.tilt * 0.35, half = Math.sqrt(Math.max(0.05, 1 - ((y - c.y) / r) ** 2)) * r * 0.95
      corners.push([c.x + side * half, y])
    }
    corners.push([c.x + r + far, c.y + r + far * 0.6])
    const strand = (k: number) => {
      const out: number[] = [], off = k * 3
      for (let i = 1; i < corners.length; i++) { const [x0, y0] = corners[i - 1], [x1, y1] = corners[i]; for (let s = i === 1 ? 0 : 1; s <= 24; s++) { const u = s / 24; out.push(x0 + (x1 - x0) * u + off, y0 + (y1 - y0) * u + off) } }
      return Float32Array.from(out)
    }
    this.flights.push({ vis: [null, null], cx: 0, cy: 0, follow: null, glowEl: null as unknown as HTMLDivElement, gw: 0, gh: 0,
      strands: [strand(0), strand(1)].slice(0, Math.max(1, Math.min(2, R.strands))), t0: performance.now() / 1000, delays: [0, R.delay], dur: Z.duration, len: R.length * 0.6, thick: R.thick, A: 0.1, fade: R.fade, taper: R.taper, glow: R.glow })
    this.onRing?.(Z.duration, 0)
    if (!this.raf) this.raf = requestAnimationFrame(this.draw)
    return true
  }

  /** one strand straight across a circle on screen (the globe), in from the far left, out to the far right, waving a
   *  little; returns when it crosses the middle (s), for the globe to answer then */
  sweep(c: { x: number; y: number; r: number }) {
    if (!HINT_RIBBON.on) return -1
    const R = HINT_RIBBON, S = SWEEP_RIBBON, x0 = -40, x1 = innerWidth + 40, N = 240, pts = new Float32Array((N + 1) * 2)
    for (let i = 0; i <= N; i++) { const u = i / N, x = x0 + (x1 - x0) * u; pts[i * 2] = x; pts[i * 2 + 1] = c.y + c.r * 0.15 + Math.sin(u * Math.PI * 5) * S.wave }
    this.flights.push({ vis: [null], cx: 0, cy: 0, follow: null, glowEl: null as unknown as HTMLDivElement, gw: 0, gh: 0,
      strands: [pts], t0: performance.now() / 1000, delays: [0], dur: S.duration, len: R.length * 0.8, thick: R.thick * 1.2, A: 0.08, fade: R.fade, taper: R.taper, glow: R.glow })
    this.onRing?.(S.duration, 0)
    if (!this.raf) this.raf = requestAnimationFrame(this.draw)
    // (the head reaches the globe's middle: where (c.x − x0)/(x1 − x0) of the way along, on the eased clock)
    const f = (c.x - x0) / (x1 - x0) / (1 + R.length * 0.8), e = f < 0.5 ? Math.sqrt(f / 2) : 1 - Math.sqrt((1 - f) / 2)
    return S.duration * e
  }

  /** run round the window's edges, just inside them: in at the left middle, round by the top, the right, the foot,
   *  and on a little past where it came in — the frame itself is the thing to shake */
  /** what shakes with the window-edge ribbon (the picture; set by the experience) */
  shakeEl: HTMLElement | null = null
  frame() {
    if (!HINT_RIBBON.on) return false
    { // the picture shaken side to side, dying away, as the window would be — the UI stays put
      const el = this.shakeEl, F0 = FRAME_RIBBON
      if (el && F0.shake > 0) setTimeout(() => {
        const t0 = performance.now()
        const step = (now: number) => {
          const t = (now - t0) / 1000, k = 1 - t / Math.max(0.1, F0.shakeTime)
          if (k <= 0) { el.style.translate = ''; return }
          el.style.translate = `${(Math.sin(t * 38) * F0.shake * k).toFixed(1)}px ${(Math.sin(t * 27 + 1) * F0.shake * 0.35 * k).toFixed(1)}px`
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }, F0.shakeAt * 1000)
    }
    const R = HINT_RIBBON, F = FRAME_RIBBON, W = innerWidth, H = innerHeight, m = F.inset, c = Math.min(F.corner, (W - 2 * m) / 2, (H - 2 * m) / 2)
    // the rounded rectangle as a closed outline, sampled evenly by length, starting at the left edge's middle, going up
    const segs: [number, number][] = []
    const arc = (cx: number, cy: number, a0: number, a1: number) => { for (let i = 1; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; segs.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c]) } }
    segs.push([m, H / 2]); segs.push([m, m + c]); arc(m + c, m + c, Math.PI, Math.PI * 1.5); segs.push([W - m - c, m]); arc(W - m - c, m + c, -Math.PI / 2, 0)
    segs.push([W - m, H - m - c]); arc(W - m - c, H - m - c, 0, Math.PI / 2); segs.push([m + c, H - m]); arc(m + c, H - m - c, Math.PI / 2, Math.PI); segs.push([m, H / 2])
    const len = [0]; for (let i = 1; i < segs.length; i++) len.push(len[i - 1] + Math.hypot(segs[i][0] - segs[i - 1][0], segs[i][1] - segs[i - 1][1]))
    const L = len[len.length - 1], at = (d: number) => { d = ((d % L) + L) % L; let i = 1; while (i < len.length - 1 && len[i] < d) i++; const u = (d - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]); return [segs[i - 1][0] + (segs[i][0] - segs[i - 1][0]) * u, segs[i - 1][1] + (segs[i][1] - segs[i - 1][1]) * u] }
    const strand = (k: number) => { const N = 360, pts = new Float32Array((N + 1) * 2); for (let i = 0; i <= N; i++) { const [x, y] = at((i / N) * L * F.laps - k * 14); pts[i * 2] = x + (k ? 2 : 0); pts[i * 2 + 1] = y + (k ? 2 : 0) } return pts }
    this.flights.push({ vis: [null, null], cx: 0, cy: 0, follow: null, glowEl: null as unknown as HTMLDivElement, gw: 0, gh: 0,
      strands: [strand(0), strand(1)].slice(0, Math.max(1, Math.min(2, R.strands))), t0: performance.now() / 1000, delays: [0, R.delay], dur: F.duration, len: R.length * 0.6, thick: R.thick, A: 0.06, fade: R.fade, taper: R.taper, glow: R.glow })
    this.onRing?.(F.duration, 0)
    if (!this.raf) this.raf = requestAnimationFrame(this.draw)
    return true
  }

  /** hop along these points on screen, left to right (px): in from the left, a curl round each, a leap to the next,
   *  away to the right. One strand and a thinner one a beat behind. */
  /** (`land`: it ends round the last, not away past it — a secret's name, down to its counter) */
  hop(pts: { x: number; y: number; r: number }[], inOrder = false, land = false) {
    if (!HINT_RIBBON.on || pts.length < 2) return false
    const R = HINT_RIBBON, H = HOP_RIBBON, P = inOrder ? [...pts] : [...pts].sort((a, b) => a.x - b.x) // (inOrder: as given — the tune's notes — not left to right)
    const lead = Math.max(160, innerWidth * 0.18)
    const strand = (k: number) => {
      const out: number[] = []
      const arc = (x0: number, y0: number, x1: number, y1: number, h: number, n: number) => { for (let i = 1; i <= n; i++) { const u = i / n; out.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 4 * h * u * (1 - u)) } }
      const curl = (p: { x: number; y: number; r: number }, n: number) => { // (once round the stone, a flat loop, from its left back to its left)
        const rr = p.r * H.curl * (1 + k * 0.12)
        for (let i = 1; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI * 2; out.push(p.x + Math.cos(a) * rr, p.y + Math.sin(-a) * rr * 0.45) }
      }
      const first = P[0], rr0 = first.r * H.curl
      out.push(first.x - lead, first.y - H.height * 1.4)
      arc(first.x - lead, first.y - H.height * 1.4, first.x - rr0, first.y, H.height * 0.3, 40)
      P.forEach((p, i) => {
        curl(p, 48)
        const next = P[i + 1]
        if (next) arc(p.x - p.r * H.curl, p.y, next.x - next.r * H.curl, next.y, H.height, 50)
        else if (!land) arc(p.x - p.r * H.curl, p.y, p.x + lead, p.y - H.height * 1.4, H.height * 0.3, 40)
      })
      return Float32Array.from(out)
    }
    this.flights.push({ vis: [null, null], cx: 0, cy: 0, follow: null, glowEl: null as unknown as HTMLDivElement, gw: 0, gh: 0,
      strands: [strand(0), strand(1)].slice(0, Math.max(1, Math.min(2, R.strands))), t0: performance.now() / 1000, delays: [0, R.delay], dur: H.duration, len: R.length * 0.7, thick: R.thick, A: 0.12, fade: R.fade, taper: R.taper, glow: R.glow })
    this.onRing?.(H.duration, 0)
    if (!this.raf) this.raf = requestAnimationFrame(this.draw)
    return true
  }

  /** ring this one now, if it can be seen (the riddle for it written at the foot of the picture): true if it was rung */
  ringTarget(target: RibbonTarget, camera: THREE.Camera) {
    const t = target.get()
    if (!HINT_RIBBON.on || !t || !this.inFrame(t, camera)) return false
    if (t.screen) this.ring(t.screen.x, t.screen.y, t.screen.r, () => target.get()?.screen ?? null, target.flow, target.from)
    else this.ringWorld(t.at, t.size, camera, () => target.get()?.at ?? null, target.flow)
    return true
  }

  /** gone at once, mid-flight or not (a film's black coming up) */
  clear() { for (const f of this.flights) f.glowEl.remove(); this.flights = []; this.cv?.getContext('2d')?.clearRect(0, 0, this.cv.width, this.cv.height) }
  /** it has been used (clicked): no more ribbons round it until the scene is left and come back to */
  used(key: string) { this.done.add(key) }

  /** on screen, inside a small margin (and in front of the camera) */
  private inFrame(t: NonNullable<ReturnType<RibbonTarget['get']>>, camera: THREE.Camera) {
    const m = 0.02
    if (t.screen) return t.screen.x > innerWidth * m && t.screen.x < innerWidth * (1 - m) && t.screen.y > innerHeight * m && t.screen.y < innerHeight * (1 - m)
    this.v.copy(t.at!).project(camera)
    return this.v.z < 1 && Math.abs(this.v.x) < 1 - 2 * m && Math.abs(this.v.y) < 1 - 2 * m
  }

  /** ring a point in the world, `size` world units round, as seen through `camera` */
  ringWorld(at: THREE.Vector3, size: number, camera: THREE.Camera, track?: () => THREE.Vector3 | null, flow?: 'up' | 'lr' | 'down') {
    this.v.copy(at).project(camera)
    if (this.v.z > 1 || Math.abs(this.v.x) > 0.97 || Math.abs(this.v.y) > 0.97) return // (only what is in the picture: the frog hops out of it at times)
    const x = (this.v.x + 1) / 2 * innerWidth, y = (1 - this.v.y) / 2 * innerHeight
    this.side.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(size).add(at).project(camera)
    const r = Math.max(14, Math.hypot((this.side.x - this.v.x) / 2 * innerWidth, (this.side.y - this.v.y) / 2 * innerHeight))
    const follow = track ? () => { const p = track(); if (!p) return null; this.v.copy(p).project(camera); return { x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight } } : null
    this.ring(x, y, r, follow, flow)
  }

  /** ring a point on screen (px), `r` px round */
  ring(cx0: number, cy0: number, r: number, follow: (() => { x: number; y: number } | null) | null = null, flow?: 'up' | 'lr' | 'down', start?: { x: number; y: number }, end?: { x: number; y: number }) {
    const cx = 0, cy = 0 // (built round its middle; drawn where the thing is, each frame)
    const R = HINT_RIBBON, flat = flow === 'lr' // (round a base: a flat ring lying round it, its far side behind it)
    const helix = flow === 'up' // (rising: round the sphere, from its foot to its top)
    const rad = flat ? r * BASE_RING.baseSize : helix ? r * SPHERE_RING.size : r * R.size, SQ = flat ? BASE_RING.baseSquash : helix ? SPHERE_RING.squash : R.squash
    this.onRing?.(R.duration, (cx0 / innerWidth) * 2 - 1)
    // ('lr', round a base: it meets it at its left end, wraps round by the front, and leaves from its right end — the way
    //  the globe is to be turned; otherwise a random start and way round)
    const from = flow === 'lr' ? Math.PI : Math.random() * Math.PI * 2, dir = flow === 'lr' ? -1 : Math.random() < 0.5 ? 1 : -1
    const A = Math.min(0.45, Math.max(0.05, R.approach))
    const far = rad * R.reach, side = Math.random() < 0.5 ? -1 : 1
    // come in from one side (left or right of the screen, a little above or below), leave by the other
    const inA = flow === 'down' ? -Math.PI / 2 + (Math.random() - 0.5) * 0.3 : flow === 'up' ? Math.PI / 2 + (Math.random() - 0.5) * 0.6 : flow === 'lr' ? Math.PI + (Math.random() - 0.5) * 0.6 : (side < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.9 // ('up': in from below…; 'lr': from the left…)
    const outA = flow === 'down' ? Math.PI / 2 + (Math.random() - 0.5) * 0.3 : flow === 'up' ? -Math.PI / 2 + (Math.random() - 0.5) * 0.6 : flow === 'lr' ? (Math.random() - 0.5) * 0.6 : inA + Math.PI + (Math.random() - 0.5) * 0.7 // (…and away out of the top; …out to the right)
    const vises: (Float32Array | null)[] = []
    const strand = (k: number) => {
      // in from far off, bowing, into the curl; round the thing `loops` times; out along the same flow to the far side
      const N = 200 + Math.round(R.loops * 60), pts = new Float32Array((N + 1) * 2), vis = flat || helix ? new Float32Array(N + 1).fill(1) : null
      const a0 = from + dir * k * 0.45, turn = (helix ? SPHERE_RING.turns : R.loops + (flow === 'lr' ? 0.5 : 0)) * Math.PI * 2, a1 = a0 + dir * turn // ('lr': half a turn more, to end on the right)
      const ringAt = (a: number, tc: number) => {
        if (helix) { const h = -0.9 + 1.8 * tc, rr = rad * Math.sqrt(Math.max(0.05, 1 - h * h)) * (1 + k * 0.06), wob = Math.sin(tc * 9 + k) * 1.5 * R.size; return [cx + Math.cos(a) * (rr + wob), cy - h * rad + Math.sin(a) * (rr * SQ + wob)] } // (climbing: the sphere's width at that height)
        const rr = rad * (1 - 0.18 * tc) * (1 + k * 0.12), wob = Math.sin(tc * 9 + k) * 2.5 * R.size; return [cx + Math.cos(a) * (rr + wob), cy + Math.sin(a) * (rr * SQ + wob)] }
      const heading = (a: number) => [-Math.sin(a) * dir, Math.cos(a) * dir * SQ] // (the curl's way at an angle)
      const vy = flow === 'up' || flow === 'down' ? 1 : 0.6 // ('down': from the top of the picture, as a cord is pulled, and on down past it) // (rising: the full way down and up, not flattened)
      const sx = start ? start.x - cx0 : cx + Math.cos(inA) * far, sy = start ? start.y - cy0 : cy + Math.sin(inA) * far * vy
      const ox = end ? end.x - cx0 : cx + Math.cos(outA) * far, oy = end ? end.y - cy0 : cy + Math.sin(outA) * far * vy // (`end`: it leaves to that point (px), not far off — a secret's name, down to its counter)
      const [ex, ey] = ringAt(a0, 0), [qx, qy] = ringAt(a1, 1), [hx, hy] = heading(a0), [gx, gy] = heading(a1)
      const bow = (x0: number, y0: number, x1: number, y1: number) => { const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1; return [nx / l * R.swoop * far * 0.4 * dir, ny / l * R.swoop * far * 0.4 * dir] }
      const [b1x, b1y] = bow(sx, sy, ex, ey), [b2x, b2y] = bow(qx, qy, ox, oy)
      const bez = (u: number, p0: number, p1: number, p2: number, p3: number) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3 }
      const lead = rad * 2.4
      for (let i = 0; i <= N; i++) {
        const t = i / N
        let x: number, y: number
        if (t < A) { // coming in, slowing as it nears
          const u = 1 - (1 - t / A) ** 2
          if (start) { x = bez(u, sx, sx, ex - hx * lead * 0.4, ex); y = bez(u, sy, sy + (ey - sy) * 0.55, ey - hy * lead * 0.4, ey) } // (from a point given: straight down out of it, no bow)
          else { x = bez(u, sx, sx + (ex - sx) * 0.35 + b1x, ex - hx * lead, ex); y = bez(u, sy, sy + (ey - sy) * 0.35 + b1y, ey - hy * lead, ey) }
        } else if (t > 1 - A) { // going out, gathering speed
          const u = ((t - (1 - A)) / A) ** 2
          x = bez(u, qx, qx + gx * lead, qx + (ox - qx) * 0.65 + b2x, ox); y = bez(u, qy, qy + gy * lead, qy + (oy - qy) * 0.65 + b2y, oy)
        } else { // round it
          const tc = (t - A) / (1 - 2 * A);
          const a = a0 + dir * tc * turn;
          [x, y] = ringAt(a, tc)
          if (vis) { const s = Math.sin(a), f = Math.min(1, Math.max(0, (s + 0.2) / 0.35)); vis[i] = BASE_RING.behind + (1 - BASE_RING.behind) * f * f * (3 - 2 * f) } // (the far side, above on screen: behind the base)
        }
        pts[i * 2] = x; pts[i * 2 + 1] = y
      }
      vises[k] = vis
      return pts
    }
    this.flights.push({
      cx: cx0, cy: cy0, follow, glowEl: null as unknown as HTMLDivElement, gw: 0, gh: 0,
      strands: Array.from({ length: R.strands }, (_, k) => strand(k)), vis: vises, t0: performance.now() / 1000,
      delays: Array.from({ length: R.strands }, (_, k) => k * R.delay), dur: R.duration, len: R.length, thick: R.thick, A, fade: start ? 0.08 : R.fade, taper: R.taper, glow: R.glow, // (from a point given: lit from it, not faded in along the way)
    })
    // the soft glow round the thing, as the ribbon reaches it
    const g = document.createElement('div'); g.className = 'hr-g'
    const gw = rad * 2.6, gh = rad * 2.6 * (helix ? 1 : SQ)
    g.style.cssText = `left:${cx0 - gw / 2}px;top:${cy0 - gh / 2}px;width:${gw}px;height:${gh}px;--g:${R.glow};--gc:${(() => { const n = parseInt(R.colour.replace('#', ''), 16) || 0xffffff; return `${n >> 16 & 255} ${n >> 8 & 255} ${n & 255}` })()};animation-duration:${R.duration * 0.6}s;animation-delay:${R.duration * A * 0.8}s;opacity:0`
    document.body.append(g); setTimeout(() => g.remove(), (R.duration * (0.6 + A) + 0.5) * 1000)
    this.flights[this.flights.length - 1].glowEl = g; this.flights[this.flights.length - 1].gw = gw; this.flights[this.flights.length - 1].gh = gh
    if (!this.raf) this.raf = requestAnimationFrame(this.draw)
  }

  /** each frame while any flight is on its way: the lit stretch of each strand, drawn piece by piece — its brightness
   *  fading toward its tail, and by where it is (faint far out, full round the thing), its width the same way */
  private draw = () => {
    const now = performance.now() / 1000
    if (!this.cv) { this.cv = document.createElement('canvas'); this.cv.className = 'hr-cv'; document.body.append(this.cv) }
    const cv = this.cv, W = innerWidth, H = innerHeight
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
    const c = cv.getContext('2d')!
    c.clearRect(0, 0, W, H)
    c.lineCap = 'round'; c.strokeStyle = HINT_RIBBON.colour // (gold: what the clock marks gold too — something hidden in this scene)
    const sm = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
    // (cheap: the pieces gathered into a few batches of like brightness and width, each stroked as one path — and the
    // glow a wider, faint stroke of the same path under it, not a blur, which stopped the picture)
    const batches = new Map<number, { a: number; w: number; p: Path2D }>()
    this.flights = this.flights.filter((f) => {
      let alive = false
      if (f.follow) { const p = f.follow(); if (p) { f.cx = p.x; f.cy = p.y; if (f.glowEl) { f.glowEl.style.left = `${f.cx - f.gw / 2}px`; f.glowEl.style.top = `${f.cy - f.gh / 2}px` } } }
      const ox = f.cx, oy = f.cy
      f.strands.forEach((pts, k) => {
        const p = (now - f.t0 - f.delays[k]) / f.dur
        if (p < 0) { alive = true; return }
        if (p > 1) return
        alive = true
        // the head runs from the start to past the end, so the tail leaves too; eased, slow at both ends
        const e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p), head = e * (1 + f.len), tail = head - f.len
        const n = pts.length / 2 - 1, i0 = Math.max(0, Math.floor(tail * n)), i1 = Math.min(n, Math.ceil(head * n))
        const fin = f.A * Math.max(0.05, f.fade) // (how far into the way in it has faded fully in)
        for (let i = i0; i < i1; i++) {
          const t = (i + 0.5) / n
          const along = (t - tail) / f.len // (0 at the tail … 1 at the head)
          const there = Math.min(sm(0, fin, t), sm(1, 1 - fin, t)) // (faint far out on either side, full round the thing)
          const a = Math.pow(Math.max(0, along), 0.8) * there * (1 - k * 0.25) * (f.vis[k]?.[i] ?? 1) // (round a base: faint where it passes behind)
          if (a < 0.02) continue
          const w = f.thick * (1 - k * 0.3) * (f.taper + (1 - f.taper) * there) * (0.55 + 0.45 * Math.min(1, along * 1.5))
          const qa = Math.min(10, Math.round(a * 10)), qw = Math.round(w * 4), key = qa * 1000 + qw
          let b = batches.get(key)
          if (!b) { b = { a: qa / 10, w: qw / 4, p: new Path2D() }; batches.set(key, b) }
          b.p.moveTo(pts[i * 2] + ox, pts[i * 2 + 1] + oy); b.p.lineTo(pts[i * 2 + 2] + ox, pts[i * 2 + 3] + oy)
        }
      })
      return alive
    })
    const glow = HINT_RIBBON.glow
    if (glow > 0) for (const b of batches.values()) { c.globalAlpha = Math.min(1, b.a * 0.14 * glow); c.lineWidth = b.w * 5; c.stroke(b.p) }
    for (const b of batches.values()) { c.globalAlpha = b.a; c.lineWidth = Math.max(0.3, b.w); c.stroke(b.p) }
    c.globalAlpha = 1
    if (this.flights.length) this.raf = requestAnimationFrame(this.draw)
    else { this.raf = 0; c.clearRect(0, 0, W, H) }
  }
}
