import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLOOR } from '../../physics/baubles'
import { uniform } from 'three/tsl'
import { rimmed } from './halloween-gate'

/** the hockey stick that drops beside the snowman's globe once the rabbit's secret is out: where it falls (from the
 *  globe's middle at the moment it drops, × its radius: x right, z toward us), its length (× the radius), how high it
 *  falls from (× the radius), gravity, how much it bounces off the floor and off the glass, how much they grip it, and
 *  its colour and its tape's */
export const HOCKEY = { x: 1.15, z: 0.35, length: 1.7, height: 2.6, gravity: 6, bounce: 0.2, glassBounce: 0.15, grip: 0.45, floorGrip: 1, color: uniform(new THREE.Color('#525252')), tape: uniform(new THREE.Color('#d9d9d9')) }
/** (floorGrip: how firmly the floor holds its blade, so it stays leaning instead of sliding away) */

/** the globe's base, for knocking against: its radius and its top (× the globe's radius, from its middle) */
const BASE_R = 0.86, BASE_TOP = -0.62
/** points along the stick (0 = the heel, 1 = the top) tested against the floor, the glass and the base, and the toe of
 *  its blade (in the stick's own unit space) */
const SAMPLES = Array.from({ length: 11 }, (_, i) => i / 10)
const TOE = new THREE.Vector3(0.25, 0.02, 0.03)
const BEND = (x: number) => 0.14 * (Math.max(0, x) / 0.26) ** 2 * 0.26 // (the blade's curve, more toward the toe)

/**
 * A wooden ice-hockey stick (of its own design: a long straight shaft, taped at the top, and a smoothly curved blade,
 * taped round its middle). It falls out of the sky beside the globe — a free body under gravity, tumbling as it hits —
 * lands on its blade with a clack, bounces, and topples against the glass with a tap. It is not tied to the globe:
 * shake the globe and the glass knocks into it. Built along +y from the heel of its blade (the origin).
 */
export class HockeyStick {
  readonly group = new THREE.Group()
  private on = false
  // the body: where its middle is, how fast it goes, which way it points (heel → top), how fast it turns
  private c = new THREE.Vector3()
  private v = new THREE.Vector3()
  private d = new THREE.Vector3(0, 1, 0)
  private w = new THREE.Vector3()
  private roll = 0
  private len = 1
  private globeWas = new THREE.Vector3()
  private hadGlobe = false
  private lastClack = 0
  private lastTap = 0
  private t = 0
  // scratch
  private p = new THREE.Vector3()
  private r = new THREE.Vector3()
  private vr = new THREE.Vector3()
  private tmp = new THREE.Vector3()
  private zero = new THREE.Vector3()
  private q = new THREE.Quaternion()
  private qr = new THREE.Quaternion()
  private up = new THREE.Vector3(0, 1, 0)
  /** it hits the floor (how hard, 0 … 1) */
  onLand: ((hard: number) => void) | null = null
  /** it knocks against the glass or the base (how hard, 0 … 1) */
  onLean: ((hard: number) => void) | null = null

  constructor() {
    const wood = rimmed(HOCKEY.color as any), tape = rimmed(HOCKEY.tape as any), dark = rimmed(0.06)
    // the shaft: a long bar with softly rounded edges, rising from the heel
    const sw = 0.013, sd = 0.008, rr = 0.004
    const ss = new THREE.Shape()
    ss.moveTo(-sw + rr, -sd); ss.lineTo(sw - rr, -sd); ss.quadraticCurveTo(sw, -sd, sw, -sd + rr)
    ss.lineTo(sw, sd - rr); ss.quadraticCurveTo(sw, sd, sw - rr, sd); ss.lineTo(-sw + rr, sd)
    ss.quadraticCurveTo(-sw, sd, -sw, sd - rr); ss.lineTo(-sw, -sd + rr); ss.quadraticCurveTo(-sw, -sd, -sw + rr, -sd)
    const shaft = new THREE.ExtrudeGeometry(ss, { depth: 0.98, bevelEnabled: false, steps: 1 }).rotateX(-Math.PI / 2).translate(0, 0.06, 0)
    // the blade: one smooth outline — the heel rising into the shaft, a long flat bottom, a rounded toe — extruded thin
    // and bent along its length into the blade's curve
    const s = new THREE.Shape()
    s.moveTo(-0.013, 0.085)
    s.quadraticCurveTo(-0.018, 0.012, 0.022, 0.002)
    s.lineTo(0.21, 0)
    s.quadraticCurveTo(0.262, 0.003, 0.262, 0.035)
    s.quadraticCurveTo(0.258, 0.068, 0.215, 0.07)
    s.lineTo(0.065, 0.068)
    s.quadraticCurveTo(0.018, 0.07, 0.013, 0.1)
    s.lineTo(-0.013, 0.085)
    const blade = new THREE.ExtrudeGeometry(s, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 12, steps: 1 }).translate(0, 0, -0.0055)
    const bp = blade.attributes.position
    for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) + BEND(bp.getX(i)))
    blade.computeVertexNormals()
    this.group.add(new THREE.Mesh(mergeGeometries([shaft.toNonIndexed(), blade.toNonIndexed()])!, wood))
    // tape: bands round the top of the shaft and a knob at its end; a black wrap round the middle of the blade
    const tapes: THREE.BufferGeometry[] = []
    for (let k = 0; k < 5; k++) tapes.push(new THREE.BoxGeometry(0.03, 0.013, 0.019).translate(0, 1.02 - k * 0.019, 0).toNonIndexed())
    tapes.push(new THREE.SphereGeometry(0.019, 12, 10).scale(1, 0.75, 0.8).translate(0, 1.045, 0).toNonIndexed())
    this.group.add(new THREE.Mesh(mergeGeometries(tapes)!, tape))
    const wrap = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0.1, -0.001), new THREE.Vector2(0.18, -0.001), new THREE.Vector2(0.18, 0.07), new THREE.Vector2(0.1, 0.07)]), { depth: 0.015, bevelEnabled: false }).translate(0, 0, -0.0075)
    const wp = wrap.attributes.position
    for (let i = 0; i < wp.count; i++) wp.setZ(i, wp.getZ(i) + BEND(wp.getX(i)))
    wrap.computeVertexNormals()
    this.group.add(new THREE.Mesh(wrap, dark))
    this.group.traverse((o) => { o.frustumCulled = false; (o as THREE.Mesh).castShadow = true })
    this.group.visible = false
    this.group.name = 'hockey-stick'
  }

  /** gone (the scene left or come back to) */
  reset() { this.on = false; this.group.visible = false; this.hadGlobe = false }

  /** drop it now, beside where the globe is now */
  drop() {
    const C = HOCKEY, g = this.globeWas, radius = this.radius
    this.len = C.length * radius
    // it starts high above its spot, nearly upright and leaning a touch toward the globe, so that once its blade lands it
    // topples over onto the glass (turning only that way: toward the globe's middle)
    const foot = this.tmp.set(g.x + C.x * radius, FLOOR + C.height * radius, g.z + C.z * radius)
    const toward = new THREE.Vector3(g.x - foot.x, 0, g.z - foot.z).normalize()
    this.d.copy(this.up).addScaledVector(toward, 0.05).normalize()
    this.c.copy(foot).addScaledVector(this.d, this.len / 2)
    this.v.set(0, 0, 0)
    this.w.crossVectors(this.up, toward).multiplyScalar(0.15)
    this.roll = Math.atan2(toward.z, -toward.x) // (its blade pointing away from the globe: a foot it stands on, so it topples straight at the glass)
    this.on = true
    this.group.visible = true
  }
  private radius = 1

  /** each frame: `globe` its middle, `radius` its size (the glass and its base are solid to it) */
  update(dt: number, globe: THREE.Vector3, radius: number) {
    this.radius = radius
    if (!this.hadGlobe) { this.globeWas.copy(globe); this.hadGlobe = true }
    dt = Math.min(dt, 1 / 30)
    // how fast the glass is moving (it is shaken): what it hits, it hits with this
    const globeV = this.tmp.copy(globe).sub(this.globeWas).divideScalar(Math.max(dt, 1e-4)).clone()
    globeV.clampLength(0, 2.5 * radius) // (a jump of the globe — a hard shake — knocks it, never flings it)
    this.globeWas.copy(globe)
    if (!this.on) return
    this.t += dt
    const N = 4, h = dt / N
    for (let i = 0; i < N; i++) this.step(h, globe, radius, globeV)
    // drawn: its heel at its lower end, its length along d, turned about itself by its roll
    this.q.setFromUnitVectors(this.up, this.d)
    this.qr.setFromAxisAngle(this.up, this.roll)
    this.group.quaternion.copy(this.q).multiply(this.qr)
    this.group.position.copy(this.c).addScaledVector(this.d, -this.len / 2)
    this.group.scale.setScalar(this.len)
  }

  /** a point of the stick in the world: `u` along it (0 heel … 1 top), or (null) the toe of its blade */
  private pointAt(u: number | null, out: THREE.Vector3) {
    if (u !== null) return out.copy(this.c).addScaledVector(this.d, (u - 0.5) * this.len)
    this.q.setFromUnitVectors(this.up, this.d).multiply(this.qr.setFromAxisAngle(this.up, this.roll))
    return out.copy(TOE).applyQuaternion(this.q).multiplyScalar(this.len).add(this.c).addScaledVector(this.d, -this.len / 2)
  }

  private step(h: number, globe: THREE.Vector3, radius: number, globeV: THREE.Vector3) {
    const C = HOCKEY, L = this.len
    const invI = 12 / (L * L) // (a thin rod's turning; its mass 1)
    this.v.y -= C.gravity * radius * h
    this.c.addScaledVector(this.v, h)
    this.d.addScaledVector(this.tmp.crossVectors(this.w, this.d), h).normalize()
    this.w.addScaledVector(this.d, -this.w.dot(this.d)) // (no turning about its own length)
    this.w.multiplyScalar(Math.exp(-h * 0.4))
    // contacts: every sample point against the floor, the glass and the base — the deepest of each resolved
    const R = radius * 0.985, BR = radius * BASE_R, BT = globe.y + radius * BASE_TOP, th = 0.012 * L
    for (const kind of ['floor', 'glass', 'base'] as const) {
      let deepest = 0
      const hitN = new THREE.Vector3(), hitP = new THREE.Vector3()
      for (const u of [...SAMPLES, null]) {
        const p = this.pointAt(u, this.p)
        if (kind === 'floor') {
          const pen = FLOOR - p.y
          if (pen > deepest) { deepest = pen; hitN.set(0, 1, 0); hitP.copy(p) }
        } else if (kind === 'glass') {
          if (p.y < BT) continue // (below the glass: the base takes it)
          const dist = p.distanceTo(globe), pen = R + th - dist
          if (pen > deepest) { deepest = pen; hitN.copy(p).sub(globe).divideScalar(Math.max(dist, 1e-5)); hitP.copy(p) }
        } else {
          if (p.y > BT) continue
          const dx = p.x - globe.x, dz = p.z - globe.z, dist = Math.hypot(dx, dz), pen = BR + th - dist
          if (pen > deepest) { deepest = pen; hitN.set(dx, 0, dz).divideScalar(Math.max(dist, 1e-5)); hitP.copy(p) }
        }
      }
      if (deepest <= 0) continue
      // pushed out; its speed into the surface taken back (with a bounce), less some of its sliding along it (grip)
      this.c.addScaledVector(hitN, deepest)
      const surfV = kind === 'floor' ? this.zero : globeV
      this.r.copy(hitP).sub(this.c)
      this.vr.copy(this.v).add(this.tmp.crossVectors(this.w, this.r)).sub(surfV)
      const vn = this.vr.dot(hitN)
      if (vn >= 0) continue
      const rn = new THREE.Vector3().crossVectors(this.r, hitN)
      const k = 1 + rn.lengthSq() * invI
      const e = kind === 'glass' ? C.glassBounce : C.bounce
      const j = (-(1 + (-vn > 0.15 * radius ? e : 0)) * vn) / k
      this.v.addScaledVector(hitN, j)
      this.w.addScaledVector(rn, j * invI)
      this.w.multiplyScalar(kind === 'floor' ? 0.85 : 0.9) // (each knock takes some of its spin)
      const vt = this.vr.addScaledVector(hitN, -vn), vtl = vt.length()
      if (vtl > 1e-5) {
        const jt = Math.min(vtl / k, (kind === 'floor' ? C.floorGrip : C.grip) * j), tdir = vt.divideScalar(vtl)
        this.v.addScaledVector(tdir, -jt)
        this.w.addScaledVector(this.tmp.crossVectors(this.r, tdir), -jt * invI)
      }
      // heard: a wooden clack on the floor, a tap on the glass or the base — once for each knock
      const hard = Math.min(1, -vn / (C.gravity * radius * 0.35))
      if (hard > 0.06) {
        if (kind === 'floor' && this.t - this.lastClack > 0.12) { this.lastClack = this.t; this.onLand?.(hard) }
        if (kind !== 'floor' && this.t - this.lastTap > 0.15) { this.lastTap = this.t; this.onLean?.(hard) }
      }
    }
    // (no forced rest: friction holds it where it leans; take its support away — move the globe — and it falls)
  }
}
