import * as THREE from 'three/webgpu'
import { texture, uniform, uv, vec3 } from 'three/tsl'
import type { SceneFrame } from './shared'

/** the snowman falls asleep when left alone: after `after` seconds with no pointer moving and no shake, over `fall`
 *  seconds the room dims (by `dim`), his eyes glow brighter (to `glow` × their white), then close to slits and his head
 *  nods down (`nod`, rad); little Z's float up off him (`zs` how many a second). Any move or shake wakes him at once. */
export const SNOWMAN_SLEEP = { after: 10, fall: 4, dim: 0.6, glow: 1.8, nod: 0.22, zs: 0.7, arms: 1.25 }
/** (arms: how far his twig arms sink down as he sleeps, rad) */

/** one Z, drawn once (red = its shape) */
function zTexture() {
  // (in the site's own lettering — the film titles' Didot — italic, drawn large so it stays crisp)
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#ff0000'
  x.font = 'italic 500 230px Didot, "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif'
  x.textAlign = 'center'; x.textBaseline = 'middle'
  // (Didot's hairlines vanish at this size: an outline as thick as its strokes keeps the whole letter there)
  x.strokeStyle = '#ff0000'; x.lineWidth = 16; x.lineJoin = 'round'
  x.strokeText('Z', 128, 140)
  x.fillText('Z', 128, 140)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace
  return t
}

export class SnowmanSleep {
  private slept = false
  /** how asleep he is (0 awake … 1 fast asleep) */
  k = 0
  /** multiplies his eyes' white (set into their material) */
  readonly eyeGlow = uniform(1)
  private idle = 0
  private lastLook = new THREE.Vector3(1e9, 0, 0)
  private zs: { m: THREE.Mesh; t: number; size: number }[] = []
  private zCount = 0
  private zNext = 0
  private zMat: THREE.MeshBasicNodeMaterial
  private zGeo = new THREE.PlaneGeometry(0.085, 0.085)

  constructor(private headG: THREE.Object3D, private eyes: THREE.Object3D[], private zFrom: THREE.Object3D, private arms: THREE.Object3D[] = []) {
    this.zMat = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5, side: THREE.DoubleSide })
    const zt = zTexture()
    zFrom.userData.textures = [...(((zFrom.userData.textures as THREE.Texture[] | undefined) ?? [])), zt] // (freed with the scene: see disposeScene)
    zt.anisotropy = 4
    this.zMat.colorNode = vec3(1.7)
    this.zMat.opacityNode = (texture as any)(zt, uv()).r
    this.zMat.fog = false
  }

  /** after the snowman's own look and react have run this frame (it scales the eyes and nods the head on top of them) */
  update(dt: number, f: SceneFrame) {
    const S = SNOWMAN_SLEEP
    dt = Math.min(dt, 1 / 20)
    // awake while the pointer moves or the globe is stirred
    const moved = f.look ? f.look.distanceToSquared(this.lastLook) > 1e-6 : false
    if (f.look) this.lastLook.copy(f.look)
    if (moved || f.turbulence > 0.06) this.idle = 0
    else this.idle += dt
    const want = this.idle > S.after ? 1 : 0
    this.k = want ? Math.min(1, this.k + dt / Math.max(0.1, S.fall)) : Math.max(0, this.k - dt / 0.5) // (falls asleep slowly, wakes at once)
    if (this.k >= 1 && !this.slept) { this.slept = true; dispatchEvent(new CustomEvent('sf-secret', { detail: 'E13' })) } else if (this.k <= 0) this.slept = false // (a secret: fast asleep)
    const k = this.k, ease = (x: number) => x * x * (3 - 2 * x)
    // first his eyes glow brighter in the dark; then they close to slits as his head nods down
    const glowK = ease(Math.min(1, k * 2)), shut = ease(Math.max(0, k * 2 - 1))
    this.eyeGlow.value = 1 + (S.glow - 1) * glowK
    for (const e of this.eyes) e.scale.y *= 1 - 0.85 * shut
    this.headG.rotation.x += S.nod * shut
    // his arms sink down to his sides (the first is his left, raised the other way)
    const sink = ease(Math.min(1, k * 1.4)) * S.arms
    this.arms.forEach((a, i) => { a.rotation.z += (i ? -1 : 1) * sink })
    // Z's float up off him, growing, drifting, and going
    if (shut > 0.6 && S.zs > 0) {
      this.zNext -= dt
      if (this.zNext <= 0) {
        this.zNext = 1 / S.zs
        const m = new THREE.Mesh(this.zGeo, this.zMat)
        m.frustumCulled = false
        this.zFrom.add(m)
        this.zs.push({ m, t: 0, size: [1, 0.72, 0.52][this.zCount++ % 3] }) // (Z, z, z: each a size smaller, then again)
      }
    }
    for (const z of this.zs) {
      z.t += dt
      const t = z.t
      z.m.position.set(0.16 + t * 0.07 + Math.sin(t * 2.2) * 0.025, 0.02 + t * 0.12, 0.14) // (off to the side of his head, in front of it, drifting up and out)
      const life = 2.6, s = Math.sin(Math.min(1, t / life) * Math.PI) * (0.6 + t * 0.35) // (grows, then shrinks to nothing)
      z.m.scale.setScalar(Math.max(0.001, s * z.size))
      z.m.rotation.z = Math.sin(t * 1.7) * 0.25
    }
    const gone = this.zs.filter((z) => z.t > 2.6 || (this.k < 0.3 && z.t > 0))
    for (const z of gone) this.zFrom.remove(z.m)
    this.zs = this.zs.filter((z) => !gone.includes(z))
  }

  /** how much the room round the globe is dimmed now */
  dim() { return SNOWMAN_SLEEP.dim * this.k }
}
