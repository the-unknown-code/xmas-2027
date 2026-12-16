import * as THREE from 'three/webgpu'
import { uniformArray } from 'three/tsl'
import { DEER, STAG, FOX, WOLF, WALK, TROT, HARE_BOUND, quadruped, hare, owlSitting, owlFlying, ease, type Seg, type Quad, type Gait } from './beast-rigs'
import { LITE } from '../core/lite'

/** limbs in one animal, and how many animals can be in the picture at once: one crossing, the owl, two behind near trunks */
export const BEAST_SEGS = 30, BEAST_SLOTS = 4
export const RUNNER = 0, OWL = 1, NEAR = 2, MID = 3
const GROUND = 0.3

const pulse = (t: number, from: number, to: number, soft = 0.25) => ease((t - from) / soft) * (1 - ease((t - to) / soft))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

// Their sizes, one against another, as they are in life. The rigs are built to the stag's measure
// (a red deer stag, some 1.2 m at the shoulder: the hind 1 m, the wolf 0.8 m); these bring the
// small ones down to theirs — a fox stands 0.38 m, a hare's body is half a metre long, an owl sits half a metre tall.
/** the owl, clicked: how long it crouches before it goes (s), how many wingbeats a second, how far up and out it flies
 *  (units of the picture's height), how long it takes to fade (s) */
export const OWL_FLY = { crouch: 0.3, beats: 4.5, rise: 0.45, away: 0.6, fade: 1.6 }
const SIZE = { deer: 1, stag: 1, wolf: 1, fox: 0.78, hare: 0.75, owl: 0.6 }
/** who walks how: its build, its size, its gait, how far a cycle carries it, how high it lifts its feet, how fast it goes (the last three before its size is applied) */
const GOERS = {
  deer: { q: DEER, k: SIZE.deer, gait: WALK, stride: 0.17, lift: 0.02, v: 0.15 },
  fox: { q: FOX, k: SIZE.fox, gait: TROT, stride: 0.13, lift: 0.014, v: 0.27 },
  foxWalk: { q: FOX, k: SIZE.fox, gait: WALK, stride: 0.1, lift: 0.01, v: 0.08 },
  wolf: { q: WOLF, k: SIZE.wolf, gait: WALK, stride: 0.16, lift: 0.018, v: 0.14 },
  stag: { q: STAG, k: SIZE.stag, gait: WALK, stride: 0.2, lift: 0.023, v: 0.15 },
} satisfies Record<string, { q: Quad; k: number; gait: Gait; stride: number; lift: number; v: number }>

/**
 * The animals: where each is, what it is doing, and — worked out here every frame from its
 * skeleton (beast-rigs.ts) — the limbs the backdrop draws it with.
 */
/** the animals frightened by the train going by: on, how much faster they go (×), and whether the owl flies off too */
export const FLEE = { on: true, speed: 2.6, owl: true }

export class Beasts {
  // (two arrays, not four: a shader stage may read only a dozen of them, and the backdrop is near that)
  private segAt = Array.from({ length: BEAST_SEGS * BEAST_SLOTS * 2 }, (_, i) => i % 2 ? new THREE.Vector4() : new THREE.Vector4(9, 9, 9, 9))
  private slotAt = Array.from({ length: BEAST_SLOTS * 2 }, (_, i) => i % 2 ? new THREE.Vector4() : new THREE.Vector4(0, GROUND, 1, 0))
  private aAt = this.segAt.filter((_, i) => i % 2 === 0)
  private rAt = this.segAt.filter((_, i) => i % 2 === 1)
  private oAt = this.slotAt.filter((_, i) => i % 2 === 0)
  private bAt = this.slotAt.filter((_, i) => i % 2 === 1)
  /** each limb, as two entries: from (x, y) to (z, w), in the animal's own space · its thickness at either end */
  readonly seg = uniformArray(this.segAt, 'vec4')
  /** each animal: where it is (for the two behind trunks, x = how far out from the trunk's edge), which way it faces (−1 … 1: it turns through 0), is it there · the box its limbs fit in */
  readonly slot = uniformArray(this.slotAt, 'vec4')
  /** how often they come: 0 never … 1 now and then … 3 all the time */
  rate = 1
  private time = 0

  private put(slot: number, segs: Seg[], size = 1) {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9
    for (let i = 0; i < BEAST_SEGS; i++) {
      const s = segs[i], k = slot * BEAST_SEGS + i
      if (!s) { this.aAt[k].set(9, 9, 9, 9); this.rAt[k].set(0, 0, 0, 0); continue }
      for (let j = 0; j < 6; j++) s[j] *= size
      this.aAt[k].set(s[0], s[1], s[2], s[3])
      this.rAt[k].set(s[4], s[5], 0, 0)
      const r = Math.max(s[4], s[5]) + 0.006
      x0 = Math.min(x0, s[0] - r, s[2] - r); x1 = Math.max(x1, s[0] + r, s[2] + r)
      y0 = Math.min(y0, s[1] - r, s[3] - r); y1 = Math.max(y1, s[1] + r, s[3] + r)
    }
    this.bAt[slot].set(x0, y0, x1, y1)
  }
  private walker(who: keyof typeof GOERS, phase: number, more: { stand?: number; neck?: number; head?: number; howl?: number; ears?: number; tail?: number }) {
    const g = GOERS[who]
    return quadruped(g.q, { phase, gait: g.gait, stride: g.stride, lift: g.lift, time: this.time, ...more })
  }

  // ——— one crossing the ground ———
  private run = { wait: rand(8, 16), kind: '' as '' | 'deer' | 'fox' | 'hare', x: 0, dir: 1, phase: 0, speed: 0, stopAt: 0, stop: -1, bounds: 0, sit: -1 }
  private forcedRun: '' | 'deer' | 'fox' | 'hare' = ''
  private moveRunner(dt: number, edge: number) {
    const r = this.run, o = this.oAt[RUNNER]
    if (!r.kind) {
      o.w = 0
      if (this.scared) return // (none come out while the train goes by)
      if ((r.wait -= dt * this.rate) > 0 && !this.forcedRun) return
      r.kind = this.forcedRun || (['deer', 'fox', 'hare'] as const)[Math.floor(Math.random() * 3)]
      this.forcedRun = ''
      r.dir = Math.random() < 0.5 ? -1 : 1
      r.x = -(edge + 0.2) * r.dir
      r.phase = Math.random()
      r.speed = r.kind === 'hare' ? 0 : GOERS[r.kind].v * GOERS[r.kind].k
      r.stopAt = rand(0.36, Math.max(0.4, edge - 0.25)) * (Math.random() < 0.5 ? -1 : 1)
      r.stop = -1
      r.bounds = Math.floor(rand(3, 6))
      r.sit = -1
    }
    if (r.kind === 'hare') {
      // a few bounds, then it sits up and listens, then on
      const T = 0.42
      let sit = 0, ears = -1
      if (r.sit >= 0) {
        r.sit += dt
        sit = pulse(r.sit, 0, 1.6, 0.22)
        ears = sit * 2 - 1
        if (r.sit > 1.85) { r.sit = -1; r.bounds = Math.floor(rand(3, 6)) }
      } else {
        const before = r.phase
        const fl = this.scared ? FLEE.speed : 1 // (frightened: bounding away, fast, no stopping to listen)
        if (this.scared) r.bounds = 99
        r.phase += dt * fl / T
        r.x += r.dir * HARE_BOUND * SIZE.hare * dt * fl / T
        if (Math.floor(r.phase) > Math.floor(before) && --r.bounds <= 0 && Math.abs(r.x) < edge - 0.15) { r.sit = 0; r.phase = Math.floor(r.phase) + 0.04 }
      }
      this.put(RUNNER, hare({ phase: r.phase, sit, ears, time: this.time }), SIZE.hare)
    } else {
      const g = GOERS[r.kind]
      // it stops once on the way: the deer to listen, the fox to nose at the snow
      const long = r.kind === 'deer' ? 2.8 : 3.2
      if (r.stop < 0 && (r.x - r.stopAt) * r.dir > 0 && !this.scared) r.stop = 0
      if (this.scared) r.stop = -1 // (frightened: no stopping — away at a run)
      const stopping = r.stop >= 0 && r.stop < long
      if (r.stop >= 0) r.stop += dt
      r.speed += ((stopping ? 0 : g.v * g.k * (this.scared ? FLEE.speed : 1)) - r.speed) * (1 - Math.exp(-dt * (stopping ? 6 : this.scared ? 6 : 3.5)))
      r.x += r.dir * r.speed * dt
      r.phase += r.speed * dt / (g.stride * g.k) // (so a planted foot stays where it is on the ground)
      const stand = ease(1 - r.speed / (g.v * g.k * 0.5))
      const t = r.stop
      const pose = r.kind === 'deer'
        ? { neck: 0.3 * pulse(t, 0.3, long - 0.4), ears: pulse(t, 0.3, long - 0.4) - pulse(t, 1.5, 1.62, 0.06) * 1.6, tail: 1.3 * pulse(t, 1.9, 2.05, 0.08) }
        : { neck: 0.32 * pulse(t, 0.3, 1.0) - (1.05 + 0.08 * Math.sin(this.time * 9)) * pulse(t, 1.2, 2.4, 0.3) + 0.4 * pulse(t, 2.5, 2.9, 0.1), head: -0.45 * pulse(t, 1.2, 2.4, 0.3), ears: pulse(t, 0.3, 1.0) + pulse(t, 2.5, 2.9, 0.1), tail: -0.25 * pulse(t, 1.2, 2.4) }
      this.put(RUNNER, this.walker(r.kind, r.phase, { stand, ...pose }), g.k)
    }
    o.set(r.x, GROUND, r.dir, 1)
    if (r.x * r.dir > edge + 0.25) { r.kind = ''; r.wait = rand(18, 45) }
  }

  // ——— looking out from behind a near trunk: the fox or the hare ———
  private near = { wait: rand(6, 14), kind: '' as '' | 'fox' | 'hare', t: 0, out: 0, phase: 0 }
  private moveNear(dt: number) {
    const n = this.near, o = this.oAt[NEAR]
    if (!n.kind) {
      o.w = 0
      if (this.scared) return
      if ((n.wait -= dt * this.rate) > 0) return
      n.kind = Math.random() < 0.5 ? 'fox' : 'hare'
      n.t = 0
      n.out = n.kind === 'fox' ? -0.115 * SIZE.fox : -0.12 * SIZE.hare
      n.phase = 0
    }
    // (frightened: straight on to its startle and back behind the trunk, quick)
    if (this.scared && n.kind === 'fox' && n.t < 3.8) n.t = 3.8
    if (this.scared && n.kind === 'hare' && n.t < 3.6) n.t = 3.6
    n.t += dt * (this.scared ? FLEE.speed : 1)
    const t = n.t
    let face = 1, done = false
    if (n.kind === 'fox') {
      // a few steps out, till its head and shoulders are clear; a look; its nose to the snow; then
      // something startles it — head up, a beat — and it backs away quickly
      const g = GOERS.foxWalk
      const v = (t < 1.5 ? g.v * ease(t / 0.3) * (1 - ease((t - 1.2) / 0.3)) : t > 4.25 ? -0.2 * ease((t - 4.25) / 0.15) : 0) * g.k
      n.out += v * dt
      n.phase += v * dt / (g.stride * g.k)
      const startled = ease((t - 3.8) / 0.08)
      this.put(NEAR, this.walker('foxWalk', n.phase, {
        stand: ease(1 - Math.abs(v) / (g.v * g.k * 0.5)),
        neck: 0.3 * pulse(t, 1.6, 2.3) - 0.95 * pulse(t, 2.5, 3.6, 0.3) + 0.5 * startled,
        head: -0.4 * pulse(t, 2.5, 3.6, 0.3),
        ears: pulse(t, 1.6, 2.3) + startled,
      }), g.k)
      done = t > 4.3 && n.out < -0.115 * g.k
    } else {
      // two small bounds out; it sits up, ears turning; then round and away in two quick ones
      const T = t < 2 ? 0.46 : 0.3
      const going = t < 0.92 || t > 3.9
      const back = t > 3.9
      if (going) { n.phase += dt / T; n.out += (back ? -1 : 1) * HARE_BOUND * 0.52 * SIZE.hare * dt / T }
      else n.phase = Math.round(n.phase) + 0.04
      face = 1 - 2 * ease((t - 3.6) / 0.3) // it turns
      const sit = pulse(t, 0.95, 3.5, 0.22)
      this.put(NEAR, hare({ phase: n.phase, sit, ears: going ? -1 : sit * 2 - 1, time: this.time, size: 0.52 }), SIZE.hare)
      done = t > 4.9
    }
    o.set(n.out, GROUND, face, 1)
    if (done) { n.kind = ''; n.wait = rand(14, 34) }
  }

  // ——— from behind another near trunk: the wolf, which howls, or the stag, which grazes ———
  private mid = { wait: rand(25, 55), kind: '' as '' | 'wolf' | 'stag', t: 0, out: 0, phase: 0, at: 0 }
  private forcedMid: '' | 'wolf' | 'stag' = ''
  private moveMid(dt: number) {
    const m = this.mid, o = this.oAt[MID]
    if (!m.kind) {
      o.w = 0
      if (this.scared) return
      if ((m.wait -= dt * this.rate) > 0 && !this.forcedMid) return
      m.kind = this.forcedMid || (Math.random() < 0.55 ? 'wolf' : 'stag')
      this.forcedMid = ''
      m.t = 0
      m.out = -0.14
      m.phase = 0
      m.at = 0
    }
    const g = GOERS[m.kind]
    { // (frightened: what it came to do left undone — it turns and goes back in, quick)
      const outBy0 = 0.26 / g.v, acts0 = m.kind === 'wolf' ? 7.6 : 6.4
      if (this.scared && m.t < outBy0 + 0.5 + acts0) m.t = outBy0 + 0.5 + acts0
    }
    m.t += dt * (this.scared ? FLEE.speed : 1)
    // (the wolf lifts its head and howls, twice — silently: the sound was taken out)
    // it walks out till it stands clear, does what it came to do, turns, and walks back in
    const outBy = 0.26 / g.v, acts = m.kind === 'wolf' ? 7.6 : 6.4
    const t = m.t - outBy - 0.5 // time since it stopped
    const turned = ease((t - acts) / 0.45)
    const walking = t < 0 ? ease(m.t / 0.4) * (1 - ease((m.t - outBy + 0.3) / 0.5)) : t > acts + 0.45 ? ease((t - acts - 0.45) / 0.5) : 0
    const v = g.v * walking
    m.out += v * dt * (t > 0 ? -1 : 1)
    m.phase += v * dt / g.stride
    const stand = ease(1 - v / (g.v * 0.5))
    const pose = m.kind === 'wolf'
      ? { neck: 0.18 * pulse(t, 0.3, 1.2), ears: pulse(t, 0.3, 1.2), howl: pulse(t, 1.5, 3.9, 0.6) + pulse(t, 4.6, 7.0, 0.6), tail: -0.15 * (pulse(t, 1.5, 3.9, 0.6) + pulse(t, 4.6, 7.0, 0.6)) }
      : { neck: 0.2 * pulse(t, 0.3, 1.3) - (2.05 + 0.06 * Math.sin(this.time * 5)) * pulse(t, 1.6, 4.4, 0.55) + 0.25 * pulse(t, 4.9, 6.2, 0.15), head: -0.25 * pulse(t, 1.6, 4.4, 0.55), ears: pulse(t, 0.3, 1.3) + pulse(t, 4.9, 6.2, 0.1), tail: 1.2 * pulse(t, 5.2, 5.35, 0.07) }
    this.put(MID, this.walker(m.kind, m.phase, { stand, ...pose }))
    o.set(m.out, GROUND, 1 - 2 * turned, 1)
    if (t > acts + 1 && m.out < -0.14) { m.kind = ''; m.wait = rand(45, 100) }
  }

  // ——— the owl: on its limb (when a near trunk has one) ———
  private owl = { turn: 0, turnTo: 0, turnIn: 2, ruffle: -1, ruffleIn: rand(8, 20), fly: -1 }
  /** off it goes (clicked): crouches, beats up and away, fading */
  owlFly() { if (this.owl.fly < 0) this.owl.fly = 0 }
  /** the train going by: every animal out runs off or hides, the owl flies, and none comes out until it has gone */
  private scared = false
  scare(on: boolean) { if (on && !this.scared && FLEE.owl) this.owlFly(); this.scared = on && FLEE.on }
  /** back on its limb (a new scene) */
  owlBack() { this.owl.fly = -1 }
  get owlFlying() { return this.owl.fly >= 0 }
  private moveOwl(dt: number) {
    const w = this.owl
    if (w.fly >= 0) {
      const F = OWL_FLY, t = (w.fly += dt), f = Math.max(0, t - F.crouch)
      if (t < F.crouch) {
        this.put(OWL, owlSitting({ turn: w.turn * (1 - t / F.crouch), crouch: ease(t / F.crouch), time: this.time }), SIZE.owl)
        this.oAt[OWL].set(0, 0, 1, 1)
        return
      }
      // up steeply at first, then levelling off as it goes out; beating hard, fading as it goes
      const k = 1 - Math.exp(-f * 1.4)
      const tilt = 0.6 * Math.exp(-f * 2) + 0.08
      this.put(OWL, owlFlying({ flap: f * F.beats, tilt }), SIZE.owl)
      this.oAt[OWL].set(f * F.away * 0.6 + k * F.away * 0.4, k * F.rise, 1, Math.max(0, 1 - f / Math.max(0.05, F.fade)))
      return
    }
    // its head turns, now and then, quickly, and stays; once in a while it sinks, shakes itself and sits up again
    if ((w.turnIn -= dt) < 0) { w.turnTo = Math.random() < 0.3 ? 0 : rand(-1, 1); w.turnIn = rand(1.5, 5) }
    w.turn += (w.turnTo - w.turn) * (1 - Math.exp(-dt * 9))
    if (w.ruffle < 0 && (w.ruffleIn -= dt) < 0) w.ruffle = 0
    if (w.ruffle >= 0 && (w.ruffle += dt) > 1.2) { w.ruffle = -1; w.ruffleIn = rand(10, 30) }
    const r = w.ruffle
    this.put(OWL, owlSitting({ turn: w.turn + (r >= 0 ? Math.sin(r * 30) * 0.25 * pulse(r, 0.3, 0.8, 0.15) : 0), crouch: r >= 0 ? pulse(r, 0, 0.9, 0.3) : 0, time: this.time }), SIZE.owl)
    this.oAt[OWL].set(0, 0, 1, 1)
  }

  /** send one now (from the debug panel): 'deer' | 'fox' | 'hare' | 'peek' | 'wolf' | 'stag' */
  send(which: string) {
    if (LITE) return
    if (which === 'peek') { this.near.kind = ''; this.near.wait = 0 }
    else if (which === 'wolf' || which === 'stag') { this.mid.kind = ''; this.forcedMid = which }
    else if (which === 'deer' || which === 'fox' || which === 'hare') { this.run.kind = ''; this.forcedRun = which }
  }

  update(dt: number, aspect: number) {
    if (LITE) return // (a phone: no animals at all — none ever comes)
    this.time += dt
    const edge = aspect / 2
    this.moveRunner(dt, edge)
    this.moveNear(dt)
    this.moveMid(dt)
    this.moveOwl(dt)
  }
}
