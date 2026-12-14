import * as THREE from 'three/webgpu'
import { float, mix, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'

/** The clock menu, a found secret picked: its screenshot fills the round of the globe behind the words written in the
 *  glass — dreamlike: turning slowly in a gentle swirl, its edges blurring away into the dark of the glass, breathing a
 *  little closer and back. The pictures: src/assets/egg-shots/<id>.jpg (E04.jpg …), square; any one missing, nothing shows.
 *  opacity · swirl (how far the middle is turned against the rim) · swing (degrees it rocks left and right) · swingFor (s, one rock there and back) · blur (at the rim) ·
 *  blurFrom (where the blur starts, 0 middle … 1 rim) · feather (how soft the round edge) · breathe (how much closer and
 *  back, slowly) · bright · contrast · dark (how much the rim darkens) · fade (s, in and out) · size (× the glass) */
export const EGG_SHOT = { on: true, opacity: 0.7, swirl: 0.5, swing: 15, swingFor: 6, blur: 0.02, blurFrom: 0.35, feather: 0.4, breathe: 0.05, bright: 1.1, contrast: 1.15, dark: 0.45, fade: 0.7, size: 1 }

// every picture in the folder, by its file's name (E04 …)
const URLS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/egg-shots/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
    .map(([p, u]) => [p.split('/').pop()!.replace(/\.\w+$/, '').toUpperCase(), u]))

export class EggShot {
  readonly mesh: THREE.Mesh
  private cache = new Map<string, THREE.Texture>()
  private loader = new THREE.TextureLoader()
  private blank = new THREE.Texture()
  private map = texture(this.blank)
  /** how much the picture is being dimmed round the menu (the post's dusk): the picture is lifted by just that, so it reads */
  readonly dimmed = uniform(1)
  private U = { op: uniform(0), swirl: uniform(0), turn: uniform(0), blur: uniform(0), blurFrom: uniform(0.35), feather: uniform(0.4), zoom: uniform(1), bright: uniform(1), contrast: uniform(1), dark: uniform(0.6) }
  private want = 0
  private k = 0
  private t = 0
  private shown: string | null = null

  constructor() {
    const U = this.U
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
    const q = uv().sub(0.5).mul(2), r = q.length()
    // the swirl: the middle turned against the rim, and all of it turning slowly
    const a = U.swirl.mul(smoothstep(1, 0, r).pow(2)).add(U.turn)
    const p = vec2(q.x.mul(a.cos()).sub(q.y.mul(a.sin())), q.x.mul(a.sin()).add(q.y.mul(a.cos()))).div(U.zoom)
    const at = (o: any) => p.mul(0.5).add(0.5).add(o)
    // blurred toward the rim: 8 reads round the point, wider the further out
    const b = U.blur.mul(smoothstep(U.blurFrom, 1, r))
    let c: any = (this.map as any).sample(at(vec2(0, 0))).rgb.mul(2)
    for (let i = 0; i < 8; i++) { const ang = (i / 8) * Math.PI * 2; c = c.add((this.map as any).sample(at(vec2(Math.cos(ang), Math.sin(ang)).mul(b))).rgb) }
    c = c.div(10)
    // the scene's grey, its contrast, the rim gone darker
    const g = c.dot(vec3(0.2126, 0.7152, 0.0722))
    const toned = float(g).sub(0.5).mul(U.contrast).add(0.5).mul(U.bright).mul(mix(float(1), float(1).sub(U.dark), smoothstep(0.3, 1, r)))
    m.colorNode = vec3(toned.max(0).div(this.dimmed.max(0.05)))
    m.opacityNode = smoothstep(float(1), float(1).sub(U.feather), r).mul(U.op)
    ;(m as any).fog = false
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
    this.mesh.renderOrder = 19 // (behind the clock's ticks and icons; the words are laid over everything, in the post)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  /** is there a picture for this secret */
  has(id: string) { return !!URLS[id.toUpperCase()] }

  /** show a secret's picture (or none: null) */
  show(id: string | null, tex?: THREE.Texture) {
    if (!EGG_SHOT.on || (!id && !tex)) { this.want = 0; return }
    const key = id?.toUpperCase() ?? 'test'
    let t = tex ?? this.cache.get(key)
    if (!t) {
      const url = URLS[key]; if (!url) { this.want = 0; return }
      t = this.loader.load(url); t.colorSpace = THREE.SRGBColorSpace; this.cache.set(key, t)
    }
    if (tex) { tex.colorSpace = THREE.SRGBColorSpace; this.cache.set(key, tex) }
    ;(this.map as any).value = t
    this.shown = key; this.want = 1; this.t = 0
  }
  hide() { this.want = 0 }

  /** each frame: laid over the globe as it is seen — `globe` its middle (world), `r` its radius (world); the camera */
  update(dt: number, globe: THREE.Vector3 | null, r: number, camera: THREE.Camera) {
    const S = EGG_SHOT
    this.k += (this.want - this.k) * Math.min(1, dt / Math.max(0.05, S.fade) * 3)
    this.mesh.visible = this.k > 0.003 && !!globe && !!this.shown
    if (!this.mesh.visible || !globe) return
    this.t += dt
    const U = this.U
    U.op.value = S.opacity * this.k; U.swirl.value = S.swirl * (1 + 0.15 * Math.sin(this.t * 0.35)); U.turn.value = THREE.MathUtils.degToRad(S.swing) * Math.sin((this.t / Math.max(0.5, S.swingFor)) * Math.PI * 2) // (rocking gently, never round)
    U.blur.value = S.blur; U.blurFrom.value = S.blurFrom; U.feather.value = Math.max(0.01, S.feather)
    U.zoom.value = 1 + S.breathe * (0.5 + 0.5 * Math.sin(this.t * 0.4))
    U.bright.value = S.bright; U.contrast.value = S.contrast; U.dark.value = S.dark
    // a disc filling the globe as the camera sees it: at its middle, facing us, as wide as its outline
    const d = camera.position.distanceTo(globe), sil = r * d / Math.sqrt(Math.max(1e-4, d * d - r * r))
    this.mesh.position.copy(globe); this.mesh.quaternion.copy(camera.quaternion); this.mesh.scale.setScalar(sil * S.size)
  }
}
