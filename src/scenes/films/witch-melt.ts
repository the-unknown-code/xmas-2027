import * as THREE from 'three/webgpu'
import { atan, cos, float, instancedBufferAttribute, mix, sin, smoothstep, time, uniform, uv, vec2, vec3 } from 'three/tsl'
import { noise3 } from '../../render/noise'
import { FLOOR } from '../../physics/baubles'

/** Oz, the glass broken: the witch's hat is flung off the top of the globe, tumbles and lands on the floor; the water
 *  spreads under it in a puddle — and where it touches, the hat hisses, steams and melts down into a dark pool until
 *  only its crumpled brim is left. After: seconds after it lands before it starts to melt · melt: how long the melting
 *  takes (s) · sink: how far it slumps (0 … 1) · spread: how wide the brim spreads as it slumps · puddle: the water's
 *  width (× radius) · pool: the melt's dark pool (× radius) · steam: how much steam · fling: how high it is thrown ·
 *  landX, landZ: where it comes down, in front of the globe where it can be seen (× radius from its middle) */
export const WITCH_MELT = { on: true, landX: -0.95, landZ: 1.05, after: 0.5, melt: 4.5, sink: 0.88, spread: 0.4, puddle: 0.75, pool: 0.45, steam: 1.8, fling: 1, dark: uniform(0.04),
  /** the landing: how much it squashes on impact, how far it slides on, how much it rocks as it rights itself */
  squash: 1, slide: 1, rock: 1,
  /** the melt (vertex by vertex, from where it stands in the water, up): how ragged its line is and how long the drips
   *  run down the sides · how far the tip droops and buckles over as it softens · how much it wobbles */
  drips: 1, buckle: 1, wobble: 1 }

const PUFFS = 72

export class WitchMelt {
  readonly group = new THREE.Group()
  private hat: THREE.Object3D | null = null
  private puddle: THREE.Mesh
  private pool: THREE.Mesh
  private steam: THREE.Sprite
  private puffAt = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4)
  private puffInfo = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4) // (how thick, how old 0 … 1, its own seed, its turn)
  private puffs = Array.from({ length: PUFFS }, (_, i) => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: -1, life: 1, size: 1, seed: (i * 0.618) % 1, spin: 0, spinV: 0 }))
  private state: 'idle' | 'flying' | 'landed' | 'melting' | 'done' = 'idle'
  private t = 0
  private v = new THREE.Vector3()
  private w = new THREE.Vector3()
  private s0 = new THREE.Vector3()
  private upright = new THREE.Quaternion()
  private R = 1
  private puffDebt = 0
  // (the hat's own shape, kept, so it can be melted vertex by vertex: each part's positions as it was, in the hat's space)
  private parts: { pos: THREE.BufferAttribute; base: Float32Array }[] = []
  private hMin = 0
  private hMax = 1
  private rimR = 1
  private droopDir = 0
  // (the landing's springs: squash, and the rocking as it rights itself)
  private sq = 0
  private sqV = 0
  private rockA = 0
  private rockV = 0
  private rockDir = new THREE.Vector3(1, 0, 0)
  /** the hissing starts (and how long it lasts, s) */
  onHiss: ((seconds: number) => void) | null = null

  constructor() {
    // the water on the floor: dark and glossy, its edge wavering, a soft sheen along it
    const water = (dark: any, sheen: number) => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
      const q = uv().sub(0.5).mul(2), r = q.length(), a = atan(q.y, q.x)
      const edge = float(0.86).add(sin(a.mul(5).add(1.3)).mul(0.06)).add(sin(a.mul(11).add(time.mul(0.6))).mul(0.025)).add(sin(a.mul(3).sub(0.7)).mul(0.05))
      m.colorNode = vec3(dark).add(smoothstep(edge.sub(0.12), edge, r).mul(sheen))
      m.opacityNode = smoothstep(edge, edge.sub(0.04), r).mul(0.92)
      m.fog = false
      return m
    }
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 64), water(float(0.2), 0.55))
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(1, 64), water(WITCH_MELT.dark, 0.08))
    for (const m of [this.puddle, this.pool]) { m.rotation.x = -Math.PI / 2; m.scale.setScalar(1e-4); m.renderOrder = 2; this.group.add(m) }
    // the steam: billows of it, each with its own churning inside (noise, drifting as it rises), turning slowly; lit from
    // above so its tops are bright and its undersides grey; thick at first, then eaten away into thin wisps as it goes
    const sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
    const pa = instancedBufferAttribute(this.puffAt) as any, info = instancedBufferAttribute(this.puffInfo) as any
    sm.positionNode = pa.xyz
    sm.scaleNode = vec2(pa.w, pa.w)
    const age = info.y, seed = info.z, turn = info.w
    const q0 = uv().sub(0.5).mul(2)
    const q = vec2(q0.x.mul(cos(turn)).sub(q0.y.mul(sin(turn))), q0.x.mul(sin(turn)).add(q0.y.mul(cos(turn))))
    const at = (p: any, z: any) => vec3(p.x, p.y, z)
    const churn = noise3(at(q.mul(1.4).add(seed.mul(17)), age.mul(1.2).add(seed.mul(5)))).mul(0.6)
      .add(noise3(at(q.mul(3.1).sub(seed.mul(9)), age.mul(2).add(3))).mul(0.3))
      .add(noise3(at(q.mul(6.5), age.mul(3).add(seed.mul(11)))).mul(0.12)).mul(0.5).add(0.5)
    const body = smoothstep(1, 0.15, q0.length().add(churn.sub(0.5).mul(0.5)))
    const eaten = smoothstep(age.mul(0.5).add(0.18), age.mul(0.5).add(0.5), churn) // (the older, the more of it is gone: wisps)
    const lit = smoothstep(-0.7, 0.9, q0.y.mul(-1).add(churn.sub(0.5).mul(0.8))) // (bright on top, as seen: the sprite's v runs down)
    sm.colorNode = vec3(mix(float(0.42), float(1), lit).mul(mix(float(1), float(0.82), age)))
    sm.opacityNode = body.mul(eaten).mul(info.x)
    sm.fog = false
    this.steam = new THREE.Sprite(sm); this.steam.count = PUFFS; this.steam.frustumCulled = false; this.steam.renderOrder = 7
    this.group.add(this.steam)
    this.group.visible = false
  }

  /** is it under way (the real hat is to stay hidden) */
  get active() { return this.state !== 'idle' }

  /** the glass has burst: a copy of the hat (where the hat is now, in the room) takes its place and is flung off */
  start(hat: THREE.Object3D, globeCenter: THREE.Vector3, radius: number) {
    if (!WITCH_MELT.on || this.state !== 'idle') return
    hat.updateWorldMatrix(true, true)
    const c = hat.clone(true)
    hat.matrixWorld.decompose(c.position, c.quaternion, c.scale)
    this.group.add(c)
    this.hat = c; this.R = radius; this.s0.copy(c.scale)
    // each part's shape its own (not the real hat's), baked into the hat's space so it can be melted as one
    this.parts = []; this.hMin = Infinity; this.hMax = -Infinity; this.rimR = 0
    c.updateMatrixWorld(true)
    const toRoot = new THREE.Matrix4().copy(c.matrixWorld).invert(), m4 = new THREE.Matrix4()
    c.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      m4.multiplyMatrices(toRoot, mesh.matrixWorld)
      mesh.geometry = mesh.geometry.clone().applyMatrix4(m4)
      if (mesh.parent !== c) { mesh.removeFromParent(); c.add(mesh) }
      mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1); mesh.frustumCulled = false
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute
      pos.setUsage(THREE.DynamicDrawUsage)
      const base = new Float32Array(pos.array as Float32Array)
      for (let i = 0; i < pos.count; i++) { const y = base[i * 3 + 1]; this.hMin = Math.min(this.hMin, y); this.hMax = Math.max(this.hMax, y); this.rimR = Math.max(this.rimR, Math.hypot(base[i * 3], base[i * 3 + 2])) }
      this.parts.push({ pos, base })
    })
    this.droopDir = Math.random() * Math.PI * 2
    this.sq = this.sqV = this.rockA = this.rockV = 0
    // thrown up and over to land where it can be seen, on the floor in front of the globe: an arc worked out to end there
    const g = 5 * radius, T = 0.75 + 0.35 * WITCH_MELT.fling
    const to = new THREE.Vector3(globeCenter.x + WITCH_MELT.landX * radius, FLOOR, globeCenter.z + WITCH_MELT.landZ * radius)
    this.v.set((to.x - c.position.x) / T, (to.y - c.position.y + 0.5 * g * T * T) / T, (to.z - c.position.z) / T)
    this.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.sign(WITCH_MELT.landX) || 1).multiplyScalar(7)
    const yaw = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ').y
    this.upright.setFromEuler(new THREE.Euler(0, yaw, (Math.random() - 0.5) * 0.15))
    this.state = 'flying'; this.t = 0
    this.group.visible = true
  }

  update(dt: number) {
    if (this.state === 'idle' || !this.hat) return
    dt = Math.min(dt, 1 / 30)
    this.t += dt
    const h = this.hat, R = this.R, C = WITCH_MELT
    if (this.state === 'flying') {
      this.v.y -= 5 * R * dt
      h.position.addScaledVector(this.v, dt)
      h.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.tmpAxis(), this.w.length() * dt))
      if (h.position.y <= FLOOR) {
        h.position.y = FLOOR
        // the impact: squashed by how hard it hit (and set rocking the way it was going)
        const hit = -this.v.y / R
        this.sqV -= hit * 0.9 * C.squash
        this.rockDir.set(this.v.z, 0, -this.v.x).normalize(); this.rockV += hit * 2.2 * C.rock
        if (this.v.y < -1.2 * R) { this.v.y *= -0.25; this.v.x *= 0.35; this.v.z *= 0.35; this.w.multiplyScalar(0.4) } // (one small bounce)
        else { this.state = 'landed'; this.t = 0; this.v.y = 0; this.v.x *= 0.6 * C.slide; this.v.z *= 0.6 * C.slide }
      }
      this.springs(dt)
      return
    }
    // on the floor: it slides on a little (friction), rights itself — rocking, settling — and the water spreads under it
    h.position.x += this.v.x * dt; h.position.z += this.v.z * dt
    const fr = Math.exp(-dt * 6); this.v.x *= fr; this.v.z *= fr
    h.quaternion.slerp(this.upright, Math.min(1, dt * 7))
    this.springs(dt)
    this.puddle.position.set(h.position.x, FLOOR + 0.002, h.position.z)
    this.pool.position.set(h.position.x, FLOOR + 0.003, h.position.z)
    const wet = Math.min(1, (this.state === 'landed' ? this.t : this.t + C.after) / 1.2)
    this.puddle.scale.setScalar(Math.max(1e-4, C.puddle * R * (1 - Math.pow(1 - wet, 3))))
    if (this.state === 'landed') {
      if (this.t > C.after) { this.state = 'melting'; this.t = 0; this.onHiss?.(C.melt); for (let i = 0; i < Math.round(14 * C.steam); i++) this.emit(h.position, R, 0) } // (a first thick billow)
      return
    }
    // the melting: it slumps (and spreads as it goes down), wobbling; steam pours off it; a dark pool widens round its foot
    const k = Math.min(1, this.t / C.melt), e = 1 - Math.pow(1 - k, 2.2)
    this.deform(k, this.t)
    this.pool.scale.setScalar(Math.max(1e-4, C.pool * R * e))
    this.puffDebt += dt * 26 * C.steam * (1 - k * 0.7)
    if (this.state !== 'melting') this.puffDebt = 0 // (melted: the last of the steam drifts off, no more comes)
    while (this.puffDebt >= 1) { this.puffDebt -= 1; this.emit(h.position, R, e) }
    if (k >= 1 && this.state === 'melting') this.state = 'done'
    this.runSteam(dt)
  }

  /** the landing's springs: the squash (stiff, quick), and the rock as it rights itself (slower, a few swings) */
  private springs(dt: number) {
    const h = this.hat!
    this.sqV += (-260 * this.sq - 14 * this.sqV) * dt; this.sq += this.sqV * dt
    this.rockV += (-90 * this.rockA - 5 * this.rockV) * dt; this.rockA += this.rockV * dt
    const q = Math.max(-0.45, Math.min(0.45, this.sq))
    h.scale.set(this.s0.x * (1 - q * 0.5), this.s0.y * (1 + q), this.s0.z * (1 - q * 0.5))
    if (this.state !== 'flying') h.quaternion.multiply(this.rockQ.setFromAxisAngle(this.rockDir, this.rockA * 0.12))
  }
  private rockQ = new THREE.Quaternion()

  /** melts the hat, vertex by vertex. k: how far the melting has gone (0 … 1); t: its clock (s).
   *  The water is at its foot, so it goes from the bottom up: a ragged line climbs it (ragged round it, so drips run
   *  down the sides in streaks); below the line it is liquid — sinking to the floor and flowing out into a puddle; above
   *  it, still solid, it sinks down onto what has gone, and softening, its tip droops and buckles over to one side. */
  private deform(k: number, t: number) {
    const C = WITCH_MELT, H = Math.max(1e-4, this.hMax - this.hMin), rim = this.rimR
    const front = Math.pow(k, 0.85) * 1.15 // (the melt line, as a share of its height: over 1 by the end — all of it gone)
    const dx = Math.cos(this.droopDir), dz = Math.sin(this.droopDir)
    const wob = Math.sin(t * 7.3) * 0.025 * C.wobble * (1 - k)
    for (const { pos, base } of this.parts) {
      const a = pos.array as Float32Array
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]
        const h = (y - this.hMin) / H, r = Math.hypot(x, z), ang = Math.atan2(z, x)
        // the line, ragged round the hat: where it runs ahead, a drip runs down the side
        const drip = (Math.sin(ang * 5 + 1.3) * 0.5 + Math.sin(ang * 9 - 0.6) * 0.3 + Math.sin(ang * 14 + 2.1) * 0.2) * 0.09 * C.drips
        const f = front + drip * Math.min(1, k * 4)
        const liquid = Math.max(0, Math.min(1, (f - h) / 0.12))
        // solid: it sinks by what has melted under it, and the softening tip droops (more the higher, the further on)
        const above = Math.max(0, (h - f) / Math.max(0.05, 1 - f))
        const droop = C.buckle * Math.pow(k, 1.3) * above * above * H * 0.8
        let nx = x + dx * droop + x * wob, nz = z + dz * droop + z * wob
        let ny = y - Math.min(f, 1) * H * C.sink - droop * 0.45
        // liquid: down to a thin film on the floor, flowing out (a little further where the drips are)
        if (liquid > 0) {
          const out = (rim * C.spread * 2.2 * (1 + drip * 4)) * liquid * Math.min(1, k * 1.5)
          const rr = Math.max(r, 1e-4)
          nx += (x / rr) * out; nz += (z / rr) * out
          ny = ny + (this.hMin + H * 0.012 * (1 - liquid) - ny) * liquid
        }
        a[i * 3] = nx; a[i * 3 + 1] = Math.max(this.hMin, ny); a[i * 3 + 2] = nz
      }
      pos.needsUpdate = true
    }
  }

  private axis = new THREE.Vector3()
  private tmpAxis() { return this.axis.copy(this.w).normalize() }

  private emit(at: THREE.Vector3, R: number, e: number) {
    const p = this.puffs.find((x) => x.age < 0)
    if (!p) return
    // off the hat's top and sides at first, off the pool as it melts down
    const a = Math.random() * Math.PI * 2, r = R * 0.1 * (1 + e * 1.5) * Math.sqrt(Math.random())
    p.p.set(at.x + Math.cos(a) * r, at.y + R * (0.04 + 0.22 * (1 - e) * Math.random()), at.z + Math.sin(a) * r)
    p.v.set((Math.random() - 0.5) * 0.06 * R, (0.45 + Math.random() * 0.35) * R, (Math.random() - 0.5) * 0.06 * R)
    p.age = 0; p.life = 1.8 + Math.random() * 1.6; p.size = R * (0.09 + Math.random() * 0.08)
    p.seed = Math.random(); p.spin = Math.random() * Math.PI * 2; p.spinV = (Math.random() - 0.5) * 1.2
  }

  private runSteam(dt: number) {
    const a = this.puffAt.array as Float32Array, inf = this.puffInfo.array as Float32Array, R = this.R
    const c = this.hat?.position
    this.puffs.forEach((p, i) => {
      if (p.age < 0) { a[i * 4 + 3] = 0; inf[i * 4] = 0; return }
      p.age += dt
      const u = p.age / p.life
      if (u >= 1) { p.age = -1; a[i * 4 + 3] = 0; inf[i * 4] = 0; return }
      // rising, its lift easing off as it cools; swaying in a slow column that curls round the hat; spreading out
      p.v.y *= 1 - dt * 0.55
      const sway = Math.sin(p.age * 1.7 + p.seed * 9 + p.p.y * 6 / R) * 0.12 * R
      if (c) { const dx = p.p.x - c.x, dz = p.p.z - c.z; p.p.x += (-dz * 0.35 + dx * 0.12) * dt; p.p.z += (dx * 0.35 + dz * 0.12) * dt }
      p.p.addScaledVector(p.v, dt)
      p.p.x += sway * dt
      p.spin += p.spinV * dt
      a[i * 4] = p.p.x; a[i * 4 + 1] = p.p.y; a[i * 4 + 2] = p.p.z; a[i * 4 + 3] = p.size * (1 + u * 2.6)
      inf[i * 4] = Math.min(1, u * 6) * (1 - u) * 0.95; inf[i * 4 + 1] = u; inf[i * 4 + 2] = p.seed; inf[i * 4 + 3] = p.spin
    })
    this.puffAt.needsUpdate = true; this.puffInfo.needsUpdate = true
  }

  /** gone (a new scene): the copy taken away, the real hat comes back with the globe made whole */
  reset() {
    if (this.hat) { this.group.remove(this.hat); this.hat = null }
    this.state = 'idle'; this.t = 0; this.puffDebt = 0
    for (const p of this.puffs) p.age = -1
    ;(this.puffAt.array as Float32Array).fill(0); (this.puffInfo.array as Float32Array).fill(0)
    this.puffAt.needsUpdate = true; this.puffInfo.needsUpdate = true
    this.puddle.scale.setScalar(1e-4); this.pool.scale.setScalar(1e-4)
    this.group.visible = false
  }
}
