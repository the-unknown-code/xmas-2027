import * as THREE from 'three/webgpu'
import { attribute, float, floor, hash, instanceIndex, mix, mod, select, texture, time, uniform, uv, vec2, vec3 } from 'three/tsl'
import { FLOOR } from '../../physics/baubles'

/** the Nightmare's spider, hung on one of the ornaments' threads in place of its ball: its size (× the ball's), how far
 *  its thread must be pulled (of the full stretch) to bring the swarm; the swarm: how many fall, over how long (s), how
 *  big, how fast they run off, and the frames a second they move at (stop-motion) */
export const HANGING_SPIDER = {
  size: 1, pullFor: 0.5, swarm: 100, swarmOver: 2.5, swarmSize: 1, run: 1.4, fps: 12,
}
const RUN = 8, FRAMES = RUN + 1 // (eight steps of the scuttle, and one curled up, falling)
const F = 384
/**
 * A spider drawn as Tim Burton might: seen from above, a round striped abdomen, a small head with two pin-point eyes,
 * and eight long spindly legs, crooked high at the knee, each ending in a little curl. Eight steps of a scuttle and one
 * frame curled up tight (falling). Red: the shape; green: the pale stripes and sheen; blue: the eyes.
 */
function spiderSheet() {
  const c = document.createElement('canvas')
  c.width = F * FRAMES; c.height = F
  const x = c.getContext('2d')!
  x.lineCap = 'round'; x.lineJoin = 'round'
  const seg = (pts: number[][], w0: number, w1: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      x.lineWidth = w0 + (w1 - w0) * (i / (pts.length - 2 || 1))
      x.beginPath(); x.moveTo(pts[i][0], pts[i][1]); x.lineTo(pts[i + 1][0], pts[i + 1][1]); x.stroke()
    }
  }
  for (let f = 0; f < FRAMES; f++) {
    const ox = f * F + F / 2, oy = F / 2 + 10, curled = f === RUN
    x.strokeStyle = '#ff0000'; x.fillStyle = '#ff0000'
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1, n = i % 4
      // alternating gait: legs 0 and 2 of one side step with 1 and 3 of the other
      const phase = ((n % 2) ^ (side > 0 ? 1 : 0)) ? 1 : -1
      const step = curled ? 0 : Math.sin((f / RUN) * Math.PI * 2) * 0.26 * phase
      const base = -1.05 + n * 0.62 + step
      const hip = [ox + side * 16, oy + 18 + (n - 1.5) * 10]
      const L = (n === 0 || n === 3 ? 1.08 : 1) * (curled ? 0.55 : 1)
      const a1 = base, a2 = base + (curled ? 1.6 : 0.55), a3 = a2 + (curled ? 1.4 : 0.5)
      const knee = [hip[0] + side * Math.cos(a1) * 70 * L, hip[1] + Math.sin(a1) * 70 * L - (curled ? 6 : 40) * L]
      const ankle = [knee[0] + side * Math.cos(a2) * 66 * L, knee[1] + Math.sin(a2) * 66 * L + 16 * L]
      const foot = [ankle[0] + side * Math.cos(a3) * 34 * L, ankle[1] + Math.sin(a3) * 34 * L + 8 * L]
      seg([hip, knee, ankle, foot], 7, 2.5)
      // the curl at the tip
      x.lineWidth = 2.2; x.beginPath()
      const dir = Math.atan2(foot[1] - ankle[1], foot[0] - ankle[0])
      x.arc(foot[0] + Math.cos(dir + side * Math.PI / 2) * 5, foot[1] + Math.sin(dir + side * Math.PI / 2) * 5, 5, dir - side * Math.PI / 2, dir - side * Math.PI / 2 + side * Math.PI * 1.6, side < 0)
      x.stroke()
    }
    // the abdomen, a little pear-shaped, and the head
    x.beginPath(); x.ellipse(ox, oy - 40, 52, 62, 0, 0, Math.PI * 2); x.fill()
    x.beginPath(); x.ellipse(ox, oy + 26, 27, 29, 0, 0, Math.PI * 2); x.fill()
    // stripes and sheen (green)
    x.save()
    x.beginPath(); x.ellipse(ox, oy - 40, 50, 60, 0, 0, Math.PI * 2); x.clip()
    x.globalCompositeOperation = 'lighter'
    x.strokeStyle = 'rgba(0,150,0,1)'
    for (let k = 0; k < 5; k++) { x.lineWidth = 5; x.beginPath(); x.ellipse(ox, oy - 40 + 64 - k * 22, 70, 18, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke() }
    const gr = x.createRadialGradient(ox - 16, oy - 62, 2, ox - 16, oy - 62, 34)
    gr.addColorStop(0, 'rgba(0,255,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = gr; x.fillRect(ox - 60, oy - 110, 120, 140)
    x.restore()
    // two pin-point eyes (blue)
    x.globalCompositeOperation = 'lighter'
    x.fillStyle = 'rgba(0,0,255,1)'
    for (const s of [-1, 1]) { x.beginPath(); x.arc(ox + s * 9, oy + 34, 4.5, 0, Math.PI * 2); x.fill() }
    x.globalCompositeOperation = 'source-over'
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  t.anisotropy = 4
  return t
}

/** the spider's flat material: `frame` picks the picture (0 … 7 the scuttle, 8 curled up) */
function spiderMaterial(sheet: THREE.Texture, frame: THREE.Node<'float'>) {
  const m = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5, side: THREE.DoubleSide })
  const p = (texture as any)(sheet, vec2(uv().x.add(frame).div(FRAMES), uv().y))
  m.colorNode = mix(vec3(float(0.085).add(p.g.mul(0.3))), vec3(0.95), p.b) // (near black, but reading against the dark room)
  m.opacityNode = p.r
  m.fog = false
  return m
}

type Runner = { x: number; y: number; z: number; vx: number; vy: number; s: number; roll: number; spin: number; at: number; down: boolean; head: number; speed: number; on: boolean; pause: number }

/**
 * The Nightmare's spider, Burton-drawn: it hangs on one of the ornaments' own threads in place of the ball (the
 * ornament's thread, swing, pull and spring are the ornament's — this only draws the spider where the ball would be,
 * turned along the thread). Pulled down far enough and let go, spiders rain from the sky, a hundred of them, land, and
 * scuttle off out of the picture — in stop-motion, at twelve frames a second.
 */
export class HangingSpider {
  readonly group = new THREE.Group()
  readonly body: THREE.Mesh
  private sheet = spiderSheet()
  private hangFrame = uniform(0)
  private fps = uniform(HANGING_SPIDER.fps)
  private swarmMesh: THREE.InstancedMesh
  private curl: THREE.InstancedBufferAttribute
  private runners: Runner[] = []
  private dummy = new THREE.Object3D()
  private t = 0
  private top = new THREE.Vector3()
  private swarmT = -1
  private tick = 0
  private globe = new THREE.Vector3()
  /** a spider landing (for its patter) */
  onLand: (() => void) | null = null

  constructor() {
    // (the plane's top edge where the thread ties on: the spider hangs below it)
    this.body = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.24, 0), spiderMaterial(this.sheet, this.hangFrame)) // (its back's top where the thread ties on)
    const M = 200
    const geo = new THREE.PlaneGeometry(1, 1)
    this.curl = new THREE.InstancedBufferAttribute(new Float32Array(M), 1)
    geo.setAttribute('curl', this.curl)
    const run = floor(mod(floor(time.mul(this.fps)).add(hash(instanceIndex).mul(RUN)), RUN))
    this.swarmMesh = new THREE.InstancedMesh(geo, spiderMaterial(this.sheet, select(attribute('curl', 'float').greaterThan(0.5), float(RUN), run)), M)
    this.swarmMesh.count = 0
    this.group.add(this.body, this.swarmMesh)
    this.group.traverse((o) => { o.frustumCulled = false })
  }

  /** the scene came (or went): no swarm */
  reset() { this.runners = []; this.swarmMesh.count = 0; this.swarmT = -1 }
  get swarming() { return this.swarmT >= 0 }

  /** each frame: where the ornament's thread ties on (`at`, world), the ball's its size there (world radius), the way its thread
   *  leans; whether it is being pulled (its legs scrabble); `topY`: the top of the picture at that depth (the swarm
   *  falls from above it); `globe`: the globe's middle */
  place(dt: number, at: THREE.Vector3, r: number, lean: number, pulled: boolean, topY: number, globe: THREE.Vector3) {
    const C = HANGING_SPIDER
    this.t += dt
    this.fps.value = C.fps
    this.globe.copy(globe)
    this.top.set(at.x, topY, at.z)
    this.body.position.copy(at)
    this.body.rotation.set(0, 0, lean)
    this.body.scale.setScalar(r * 8 * C.size)
    // its legs, in stop-motion: scrabbling while it is pulled, still as it hangs, now and then a twitch
    const stepT = Math.floor(this.t * C.fps)
    this.hangFrame.value = pulled ? stepT % RUN : Math.sin(this.t * 0.8) > 0.93 ? (stepT % 2) * 2 : 0
    this.swarmStep(dt)
  }

  /** let go after a long enough pull: the sky rains spiders */
  swarmNow() { if (this.swarmT < 0) this.startSwarm() }

  private startSwarm() {
    dispatchEvent(new CustomEvent('sf-secret', { detail: 'E24' })) // (a secret: the spider's company)
    const C = HANGING_SPIDER, g = this.globe
    this.swarmT = 0
    this.tick = 0
    this.runners = []
    for (let i = 0; i < Math.min(200, C.swarm); i++) {
      let x = g.x + (Math.random() - 0.5) * 6.4
      const z = g.z - 0.5 + Math.random() * 2.1 // (where they will be seen land: in front, round the globe)
      if (Math.hypot(x - g.x, z - g.z) < 1.25) x = g.x + Math.sign(x - g.x || 1) * (1.25 + Math.random() * 0.4)
      this.runners.push({ x, y: this.top.y + 0.4 + Math.random() * 1.2, z, vx: 0, vy: 0, s: (0.2 + Math.random() * 0.14) * C.swarmSize, roll: Math.random() * 6, spin: (Math.random() - 0.5) * 6, at: Math.random() * C.swarmOver, down: false, head: 0, speed: C.run * (0.7 + Math.random() * 0.6), on: true, pause: 0 })
    }
  }

  /** the swarm, moving in stop-motion: placed afresh only on each of the film's frames */
  private swarmStep(dt: number) {
    if (this.swarmT < 0) return
    this.swarmT += dt
    this.tick += dt
    // (they move every frame — the scene itself may be drawn in stop-motion; only their legs keep to C.fps)
    const step = this.tick
    this.tick = 0
    const d = this.dummy, g = this.globe, curl = this.curl.array as Float32Array
    let n = 0, live = 0
    for (const r of this.runners) {
      if (!r.on) continue
      live++
      if (this.swarmT < r.at) continue
      if (!r.down) {
        // falling: curled up tight, tumbling, drifting
        r.vy -= 9.8 * step * 0.75
        r.vx += Math.sin(this.swarmT * 3 + r.roll) * step * 0.6
        r.x += r.vx * step; r.y += r.vy * step
        r.roll += r.spin * step
        if (r.y <= FLOOR + r.s * 0.4) {
          r.y = FLOOR; r.down = true
          r.head = Math.atan2(r.x - g.x, r.z - g.z) + (Math.random() - 0.5) * 1.2 // (away from the globe)
          r.pause = 0.15 + Math.random() * 0.35 // (a moment, stunned, then off)
          this.onLand?.()
        }
        d.position.set(r.x, r.y, r.z)
        d.rotation.set(0, 0, r.roll)
        curl[n] = 1
      } else {
        // running: in darts and stops, as spiders do, weaving a little, out of the picture
        if (r.pause > 0) r.pause -= step
        else {
          r.head += Math.sin(this.swarmT * 4 + r.roll) * step * 1.4
          r.x += Math.sin(r.head) * r.speed * step
          r.z += Math.cos(r.head) * r.speed * step
          if (Math.random() < step * 0.6) r.pause = 0.1 + Math.random() * 0.25
        }
        if (Math.abs(r.x - g.x) > 7 || Math.abs(r.z - g.z) > 5) { r.on = false; continue }
        // (drawn leaning back toward us, turned in the picture the way it runs)
        const sx = Math.sin(r.head), sy = -Math.cos(r.head) * 0.5
        d.position.set(r.x, r.y + r.s * 0.32, r.z)
        d.rotation.set(-0.75, 0, Math.atan2(sx, -sy), 'XYZ')
        curl[n] = r.pause > 0 ? 0.25 : 0
      }
      d.scale.setScalar(r.s)
      d.updateMatrix()
      this.swarmMesh.setMatrixAt(n++, d.matrix)
    }
    this.swarmMesh.count = n
    this.swarmMesh.instanceMatrix.needsUpdate = true
    this.curl.needsUpdate = true
    if (live === 0) this.swarmT = -1
  }
}
