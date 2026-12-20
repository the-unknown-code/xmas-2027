import * as THREE from 'three/webgpu'
import { texture, uniform, uv, vec2, vec3 } from 'three/tsl'

/** wind-up bats flying round the globe, outside the glass, their wings snapping between a few poses (stop-motion).
 *  How many, how far out (in glass radii), how far down from the top of the globe they circle (share of its height),
 *  turns a second, size, wing poses a second, how dark the bats */
export const WINDUP_BATS = { count: 3, radius: 1.25, from: 0.3, speed: 0.12, size: 2.2, flap: 9, tone: uniform(0.04) }
/** the glass's radius, in the scene's own units */
const GLASS = 0.96

const POSES = 3 // wings up, level, down
const FLAP = [0, 1, 2, 1] // (the order they snap through)

/** one original bat cut-out per pose, side by side on a canvas: red = the shape */
export function batSheet() {
  const c = document.createElement('canvas'), W = 256, H = 160
  c.width = W * POSES; c.height = H
  const x = c.getContext('2d')!
  x.fillStyle = '#ff0000'
  for (let p = 0; p < POSES; p++) {
    const cx = W * p + W / 2, cy = H * 0.5
    const lift = [-0.55, 0.05, 0.6][p] // (wing tips up … down)
    // the wings: each a fan of three bony fingers with scalloped membrane between, from the shoulder out
    for (const s of [-1, 1]) {
      const sh = [cx + s * 10, cy - 6]
      const tip = [cx + s * 118, cy + lift * 70 - 18]
      const mid = [cx + s * 76, cy + lift * 46 - 30]
      x.beginPath()
      x.moveTo(sh[0], sh[1])
      x.quadraticCurveTo(mid[0], mid[1] - 22, tip[0], tip[1]) // (the leading edge, bowed)
      // the trailing edge: three scallops back to the body
      const back = [[cx + s * 92, cy + lift * 52 + 14], [cx + s * 58, cy + lift * 30 + 18], [cx + s * 26, cy + lift * 12 + 16], [cx + s * 8, cy + 14]]
      let prev = tip
      for (const b of back) { x.quadraticCurveTo((prev[0] + b[0]) / 2, (prev[1] + b[1]) / 2 - 16, b[0], b[1]); prev = b }
      x.closePath(); x.fill()
    }
    // the body, the head and its pointed ears
    x.beginPath(); x.ellipse(cx, cy + 6, 13, 22, 0, 0, Math.PI * 2); x.fill()
    x.beginPath(); x.arc(cx, cy - 18, 11, 0, Math.PI * 2); x.fill()
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 3, cy - 24); x.lineTo(cx + s * 12, cy - 42); x.lineTo(cx + s * 11, cy - 20); x.fill() }
    // little feet
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 4, cy + 24); x.lineTo(cx + s * 8, cy + 36); x.lineTo(cx + s * 2, cy + 30); x.fill() }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  return { tex: t, aspect: (W / H) }
}

export class WindupBats {
  readonly group = new THREE.Group()
  private spin = new THREE.Group()
  private bats: THREE.Mesh[] = []
  private frames: ReturnType<typeof uniform>[] = []
  private t = 0
  private cam = new THREE.Vector3()
  private v = new THREE.Vector3()

  constructor() {
    const { tex, aspect } = batSheet()
    this.group.userData.textures = [...(((this.group.userData.textures as THREE.Texture[] | undefined) ?? [])), tex] // (freed with the scene: see disposeScene)
    const geo = new THREE.PlaneGeometry(0.2 * aspect / 1.6, 0.2 / 1.6)
    for (let i = 0; i < 4; i++) { // (made for up to four; `count` says how many show)
      const frame = uniform(0)
      const m = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5, side: THREE.DoubleSide })
      const at = vec2(uv().x.add(frame).div(POSES), uv().y)
      m.colorNode = vec3(WINDUP_BATS.tone)
      m.opacityNode = (texture as any)(tex, at).r
      m.fog = false
      const b = new THREE.Mesh(geo, m)
      b.onBeforeRender = (_r, _s, cam) => this.cam.copy(cam.position)
      this.spin.add(b)
      this.bats.push(b)
      this.frames.push(frame)
    }
    this.group.add(this.spin)
    this.group.name = 'windup-bats'
  }

  update(dt: number) {
    const C = WINDUP_BATS, n = Math.max(1, Math.min(4, Math.round(C.count)))
    this.t += dt
    this.spin.rotation.y += dt * C.speed * Math.PI * 2
    // round the globe at that height, just outside the glass there
    const y = GLASS * (1 - 2 * C.from), out = Math.sqrt(Math.max(0, 1 - (y / GLASS) ** 2)) * GLASS * C.radius + 0.06 * C.size
    for (let i = 0; i < 4; i++) {
      const b = this.bats[i]
      b.visible = i < n
      if (i >= n) continue
      const a = (i / n) * Math.PI * 2, ax = Math.cos(a) * out, az = Math.sin(a) * out
      // each bobs and dips a little, out of step with the others
      const bob = Math.sin(this.t * 2.1 + i * 2.3) * 0.02
      b.position.set(ax, y + bob, az)
      b.scale.setScalar(C.size)
      // a flat cut-out, always turned to the camera round the upright (like the hanging spider), tilted along its flight
      this.v.copy(this.cam)
      this.spin.worldToLocal(this.v)
      b.rotation.set(0, Math.atan2(this.v.x - ax, this.v.z - az), Math.sin(this.t * 3 + i) * 0.12)
      // the wings snap between poses, each bat at its own beat
      this.frames[i].value = FLAP[(Math.floor(this.t * C.flap) + i) % FLAP.length]
    }
  }
}
