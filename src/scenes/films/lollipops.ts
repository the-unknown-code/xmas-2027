import * as THREE from 'three/webgpu'
import { atan, float, max, mix, normalView, normalize, positionLocal, positionWorld, pow, sin, smoothstep, uniform, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'

/**
 * Where the lollipops stand (all × the globe's radius, from the globe's foot): a ring of them behind and beside the
 * globe — how many, how far out, how wide an arc round the back (degrees), how far back its middle sits; how tall their
 * sticks and how big their swirls, each a little its own (vary); and two big ones in front, one each side (x across,
 * z toward us, their stick's height and their swirl's size; 0 size = none). How much they lean, sway and turn; the dice.
 */
export const LOLLIPOPS = {
  on: true, count: 7, ring: 2.05, arc: 200, back: 0.35, height: 1.35, size: 0.42, vary: 0.35,
  leftX: -1.35, leftZ: 1.25, leftHeight: 0.95, leftSize: 0.38,
  rightX: 2.15, rightZ: 0.15, rightHeight: 1.15, rightSize: 0.34,
  lean: 0.12, sway: 1, spin: 0.12, seed: 3,
  /** as the scene comes they drop out of the sky one by one and stick in the floor: after (s), one every (s), from how
   *  high (× radius), how deep the stick goes in (× radius), how hard it quivers when it hits */
  drop: true, dropAfter: 0.6, stagger: 0.28, dropHeight: 4.5, sink: 0.05, quiver: 1,
}
/** their look: the swirl (how many turns out to the rim, how many arms, how sharp its edges), its two tones, how glossy
 *  (the highlight's strength and tightness, the bright rim), how strongly they are mirrored in the floor, the sticks' tone */
export const LOLLI_LOOK = {
  turns: uniform(3.2), arms: uniform(2), sharp: uniform(0.08), light: uniform(new THREE.Color('#f2efe8')), dark: uniform(new THREE.Color('#3a3a3a')),
  gloss: uniform(0.9), glossTight: uniform(28), rim: uniform(0.35), reflect: uniform(0.3), reflectFade: uniform(0.9), stick: uniform(new THREE.Color('#e6e3dc')),
}

/** one material for the swirls, one for the sticks; `mirror`: the copy seen in the floor, fading away under it */
function looks(mirror: boolean) {
  const L = LOLLI_LOOK
  const fade = mirror ? smoothstep(float(FLOOR).sub(L.reflectFade), float(FLOOR), positionWorld.y).mul(L.reflect) : float(1)
  const gloss = () => {
    const n = normalView.mul(normalView.z.sign()) // (both faces)
    const spec = pow(max(n.dot(normalize(vec3(-0.45, 0.55, 1))), 0), L.glossTight).mul(L.gloss)
    const rim = pow(float(1).sub(n.z.abs()), 3).mul(L.rim)
    return { n, spec, rim }
  }
  // the swirl: drawn on the disc in its own flat coordinates (its axis is z) — arms winding out to the rim
  const sw = new THREE.MeshBasicNodeMaterial({ transparent: mirror, depthWrite: !mirror, side: THREE.DoubleSide }); (sw as any).fog = false
  {
    const p = positionLocal.xy, r = p.length(), a = atan(p.y, p.x)
    const band = sin(a.mul(L.arms).add(r.mul(L.turns).mul(Math.PI * 2))).mul(0.5).add(0.5)
    const stripe = smoothstep(float(0.5).sub(L.sharp), float(0.5).add(L.sharp), band)
    const { n, spec, rim } = gloss()
    const body = mix(L.dark as any, L.light as any, stripe).mul(n.z.abs().mul(0.3).add(0.72)) // (a gentle dome: lighter where it faces us)
    sw.colorNode = body.add(spec).add(rim)
    if (mirror) sw.opacityNode = fade
  }
  const st = new THREE.MeshBasicNodeMaterial({ transparent: mirror, depthWrite: !mirror }); (st as any).fog = false
  {
    const { n, spec } = gloss()
    st.colorNode = (L.stick as any).mul(n.x.abs().oneMinus().mul(0.35).add(0.6)).add(spec.mul(0.6))
    if (mirror) st.opacityNode = fade
  }
  return { sw, st }
}

/**
 * Giant swirl lollipops planted in the floor round the globe — a candy garden, as in the film's sweet room: a ring of
 * them standing behind and beside it at different heights, and two big ones in front, each a glossy domed disc of two
 * tones winding out to its rim, on a tall pale stick; each turned toward us, leaning a little its own way, swaying, its
 * swirl slowly turning — and all of it mirrored faintly in the floor.
 */
export class Lollipops {
  readonly group = new THREE.Group()
  private items: { g: THREE.Group; disc: THREE.Mesh; mDisc: THREE.Mesh; mirror: THREE.Group; phase: number; lean: number; spin: number; yaw: number
    /** the tornado: standing, taken up and carried round, falling, or lying where it fell */
    mode: 'stand' | 'fly' | 'fall' | 'down' | 'drop'; a: number;
    /** dropping in as the scene comes: when it lets go (s), where it stands (y), its quiver once stuck */
    at: number; standY: number; q: number; r: number; h: number; y: number; vy: number; tumble: THREE.Vector3; x: number; z: number }[] = []
  private centre = new THREE.Vector3()
  private R = 1
  private mats = looks(false)
  private mirrorMats = looks(true)
  private discGeo = new THREE.SphereGeometry(1, 64, 24).scale(1, 1, 0.16)
  private stickGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 12).translate(0, 0.5, 0)
  private placed = false
  private t = 0
  /** a lollipop has stuck in the floor (how hard: 0 … 1) */
  onLand: ((hard: number) => void) | null = null

  constructor() { this.group.name = 'lollipops'; this.group.visible = false }

  /** stand them again where the globe is now (a setting changed, or the scene came) */
  unplace() { this.placed = false }

  /** planted once, as the scene comes, round the globe as it stands then (and turned toward the camera) */
  place(globe: THREE.Vector3, radius: number, camera: THREE.Camera) {
    if (this.placed) return
    this.placed = true
    for (const it of this.items) this.group.remove(it.g, it.mirror)
    this.items = []
    const C = LOLLIPOPS
    let s = C.seed * 9301 + 49297
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
    const spots: { x: number; z: number; h: number; d: number }[] = []
    const n = Math.max(0, Math.round(C.count))
    for (let i = 0; i < n; i++) {
      // round the back, from one side to the other (the middle, right behind the globe, left a little clearer)
      const u = n === 1 ? 0.5 : i / (n - 1), a = THREE.MathUtils.degToRad((u - 0.5) * C.arc) + (rnd() - 0.5) * 0.15
      const ring = C.ring * (0.9 + rnd() * 0.25)
      spots.push({ x: Math.sin(a) * ring, z: -Math.cos(a) * ring * 0.75 - C.back, h: C.height * (1 + (rnd() - 0.5) * C.vary * 1.6), d: C.size * (1 + (rnd() - 0.5) * C.vary) })
    }
    if (C.leftSize > 0.01) spots.push({ x: C.leftX, z: C.leftZ, h: C.leftHeight, d: C.leftSize })
    if (C.rightSize > 0.01) spots.push({ x: C.rightX, z: C.rightZ, h: C.rightHeight, d: C.rightSize })
    const cam = camera.position
    this.centre.copy(globe); this.R = radius
    for (const sp of spots) {
      const make = (m: { sw: THREE.Material; st: THREE.Material }) => {
        const g = new THREE.Group()
        const stick = new THREE.Mesh(this.stickGeo, m.st); stick.scale.set(1, sp.h, 1); g.add(stick)
        const disc = new THREE.Mesh(this.discGeo, m.sw); disc.scale.setScalar(sp.d); disc.position.y = sp.h + sp.d * 0.92; g.add(disc)
        return { g, disc }
      }
      const real = make(this.mats), mir = make(this.mirrorMats)
      const x = globe.x + sp.x * radius, z = globe.z + sp.z * radius
      for (const o of [real.g, mir.g]) { o.position.set(x, FLOOR, z); o.rotation.y = Math.atan2(cam.x - x, cam.z - z); o.scale.setScalar(radius) }
      mir.g.scale.y = -radius // (the floor's mirror image: upside down under it)
      this.group.add(real.g, mir.g)
      const dx = x - globe.x, dz = z - globe.z
      this.items.push({ g: real.g, disc: real.disc, mDisc: mir.disc, mirror: mir.g, phase: rnd() * 6.28, lean: (rnd() - 0.5) * 2 * C.lean, spin: (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.8), yaw: real.g.rotation.y,
        mode: 'stand', a: Math.atan2(dz, dx), r: Math.min(2.2, Math.max(1.35, Math.hypot(dx, dz) / radius)) * radius, h: (0.5 + rnd() * 1.1) * radius, y: FLOOR, vy: 0,
        tumble: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(2 + rnd() * 3), x, z, at: 0, standY: FLOOR - C.sink * radius, q: 0 })
      real.disc.rotation.z = mir.disc.rotation.z = rnd() * 6.28
    }
    // dropping in: one by one, in no order, from the sky — each held up there (unseen) until its turn
    this.t = 0
    if (C.drop) {
      const order = this.items.map((_, i) => i).sort(() => rnd() - 0.5)
      order.forEach((idx, k) => { const it = this.items[idx]; it.mode = 'drop'; it.at = C.dropAfter + k * C.stagger; it.y = FLOOR + C.dropHeight * radius; it.vy = 0; it.g.position.y = it.y; it.g.visible = false; it.mirror.visible = false })
    } else for (const it of this.items) { it.g.position.y = it.standY; it.mirror.position.y = FLOOR - (it.standY - FLOOR) }
  }

  /** each frame: `tw` the tornado (0 … 1) and the way it turns */
  update(dt: number, tw = 0, dir = 1) {
    const C = LOLLIPOPS, R = this.R, c = this.centre
    this.t += dt
    dt = Math.min(dt, 1 / 30)
    for (const it of this.items) {
      // the tornado: pulled up off the floor and swept round the globe, tumbling — and when it drops, down they come
      // and lie where they land (planted again the next time the scene comes)
      // dropping in: falls (gravity, fast, turning a little on its stick) and sticks in the floor point first, quivering
      if (it.mode === 'drop') {
        if (this.t < it.at) continue
        it.g.visible = true
        it.vy -= 9.8 * 1.1 * R * dt; it.y += it.vy * dt
        it.g.rotation.y = it.yaw + Math.sin((this.t - it.at) * 9) * 0.25 * Math.min(1, -it.vy / (4 * R))
        if (it.y <= it.standY) {
          it.y = it.standY; it.mode = 'stand'; it.g.rotation.y = it.yaw
          it.q = C.quiver * Math.min(1, -it.vy / (6 * R)); it.mirror.visible = true; it.mirror.position.y = FLOOR - (it.standY - FLOOR)
          this.onLand?.(Math.min(1, -it.vy / (8 * R)))
        }
        it.g.position.y = it.y
        continue
      }
      if (tw > 0.02 && (it.mode === 'stand' || it.mode === 'down' || it.mode === 'fall')) { it.mode = 'fly'; it.y = it.g.position.y; it.mirror.visible = false }
      if (it.mode === 'fly') {
        if (tw > 0.02) {
          it.a += dir * (1.2 + 2 * tw) * dt * (1.6 * R / it.r)
          it.y += (FLOOR + it.h * tw + Math.sin(it.a * 3) * 0.1 * R - it.y) * (1 - Math.exp(-dt * 2.5))
          it.g.rotation.x += it.tumble.x * dt; it.g.rotation.y += it.tumble.y * dt; it.g.rotation.z += it.tumble.z * dt
          it.g.position.set(c.x + Math.cos(it.a) * it.r, it.y, c.z + Math.sin(it.a) * it.r)
        } else { it.mode = 'fall'; it.vy = 0 }
        continue
      }
      if (it.mode === 'fall') {
        it.vy -= 9.8 * 0.5 * R * dt; it.y += it.vy * dt
        it.g.rotation.x += it.tumble.x * dt * 0.5; it.g.rotation.z += it.tumble.z * dt * 0.5
        if (it.y <= FLOOR + 0.03 * R) { it.y = FLOOR + 0.03 * R; it.mode = 'down'; it.g.rotation.set(Math.PI / 2, it.g.rotation.y, 0) } // (flat on the floor)
        it.g.position.y = it.y
        continue
      }
      if (it.mode === 'down') continue
      // (just stuck: it quivers — fast, dying away — the way an arrow does)
      it.q *= Math.exp(-dt * 4.5)
      const quiver = it.q > 0.002 ? Math.sin(this.t * 34 + it.phase) * it.q * 0.09 : 0
      const sway = it.lean + Math.sin(this.t * 0.6 + it.phase) * 0.025 * C.sway + quiver
      it.g.rotation.z = sway; it.mirror.rotation.z = -sway
      it.g.rotation.x = quiver * 0.5; it.mirror.rotation.x = -quiver * 0.5
      it.disc.rotation.z += it.spin * C.spin * dt; it.mDisc.rotation.z = it.disc.rotation.z
    }
  }
}
