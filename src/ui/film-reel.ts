import * as THREE from 'three/webgpu'
import { abs, dot, float, length, max, mix, normalize, normalView, positionLocal, positionViewDirection, pow, smoothstep, time, uniform, vec3 } from 'three/tsl'
import { noiseAny } from '../render/noise'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** the reel of found films: hold the globe still and the scene sinks into dark smoke, and seven little snow globes come
 *  up in the glass, set out like the Snowreel mark's reel — six round, one at the hub. How long the hold (s), how far
 *  out the six stand and how big each little globe is (× the globe's radius), how fast the reel turns (turns a second),
 *  how bright a found globe's backlight, how hard its snow swirls when the big globe is shaken, how far its film's
 *  piece sways (rad) */
export const FILM_REEL = { enabled: false, hold: 0.15, ring: 0.47, size: 0.17, spin: 0.02, light: 0.85, swirl: 1, sway: 0.5 }
const FLAKES = 36

/** the films, in their places round the reel (the hub last: the oldest film of all, where cinema began) */
export const REEL_FILMS: { scene: string; name: string }[] = [
  { scene: 'emerald', name: 'The Wizard of Oz' },
  { scene: 'polar', name: 'The Polar Express' },
  { scene: 'homealone', name: 'Home Alone' },
  { scene: 'wonka', name: 'Willy Wonka & the Chocolate Factory' },
  { scene: 'neverending', name: 'The NeverEnding Story' },
  { scene: 'nightmare', name: 'The Nightmare Before Christmas' },
  { scene: 'rocket', name: 'Le Voyage dans la Lune' },
]

/** each film's clue, built in 3D on a 64-unit grid (y down), extruded: 'p' a plate, 'r' a box (x, y, w, h),
 *  'l' a squared stroke of width w; the last number is how thick */
export type Part = ['p', number[], number] | ['r', number[], number] | ['l', number[], number, number]
export const ICONS: { parts: Part[]; turn?: number }[] = [
  { parts: [['p', [-12, 15, 12, 15, 9, -5, -9, -5], 10], ['p', [-9, -5, 9, -5, 3, -12, -3, -12], 8], ['r', [-2, -17, 4, 5], 4], ['p', [8, 1, 27, -14, 28, -12, 10, 5], 4], ['l', [-9, -1, -18, -1, -18, 10, -12, 10], 3, 3]] }, // the oil can
  { parts: [['l', [-10, 16, -10, -12, 10, 16, 10, -12], 3.4, 3.4], ['p', [0, -28, 5, -19, 0, -21, -5, -19], 3]] }, // the N of the North, its arrow above (The Polar Express)
  { parts: [['l', [-20, 22, -20, -2, 0, -20, 20, -2, 20, 22, -20, 22], 3, 3], ['l', [11, -10, 11, -20, 16, -20, 16, -6], 3, 3], ['l', [-5, 22, -5, 9, 5, 9, 5, 22], 3, 3], ['r', [-15, 0, 7, 7], 3], ['l', [8, 0, 15, 0, 15, 7, 8, 7, 8, 0], 2, 2]] }, // the house, one window lit (Home Alone)
  { parts: [['l', [-26, -13, 26, -13, 26, -4, 22, 0, 26, 4, 26, 13, -26, 13, -26, 4, -22, 0, -26, -4, -26, -13], 2.6, 2.6], ['r', [11, -9, 2, 4], 2], ['r', [11, -2, 2, 4], 2], ['r', [11, 5, 2, 4], 2], ['p', [-7.0, -8.0, -5.06, -2.67, 0.61, -2.47, -3.86, 1.02, -2.3, 6.47, -7.0, 3.3, -11.7, 6.47, -10.14, 1.02, -14.61, -2.47, -8.94, -2.67], 3], ['r', [16, -6, 6, 2], 2], ['r', [16, -1, 6, 2], 2], ['r', [16, 4, 6, 2], 2]] }, // the golden ticket: notched, perforated, a star (Willy Wonka)
  { parts: [['l', [0, 14, -23, 10, -23, -12, 0, -6, 0, 14], 2.4, 2.4], ['l', [0, 14, 23, 10, 23, -12, 0, -6], 2.4, 2.4], ['l', [-19, -5, -5, -2], 1.4, 1.4], ['l', [-19, 0, -5, 3], 1.4, 1.4], ['l', [-19, 5, -5, 8], 1.4, 1.4], ['l', [19, -5, 5, -2], 1.4, 1.4], ['l', [19, 0, 5, 3], 1.4, 1.4], ['l', [19, 5, 5, 8], 1.4, 1.4]] }, // the open book, its lines of print (The NeverEnding Story)
  { parts: [['p', [-27, 18, -7, 12, -1, -3, 2, 18], 6], ['l', [-27, 18, -7, 12, -1, -3, 3, -16, 18, -16, 18, -2, 8, -2, 8, -10, 13, -10, 13, -6], 4, 4]] }, // the squared spiral hill
  { parts: [['p', [-14, 8, -14, -8, 8, -8, 21, 0, 8, 8], 14], ['l', [-27, -4, -19, -4], 2, 2], ['l', [-29, 2, -19, 2], 2, 2], ['l', [-25, 8, -18, 8], 2, 2], ['r', [3, -3, 5, 5], 16]], turn: Math.PI / 6 }, // the capsule in flight
]

export function iconGeometry(def: (typeof ICONS)[number]) {
  const geos: THREE.BufferGeometry[] = []
  const add = (pts: number[], d: number) => {
    const s = new THREE.Shape()
    s.moveTo(pts[0], -pts[1]); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], -pts[i + 1])
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2)
    geos.push(g.index ? g.toNonIndexed() : g)
  }
  for (const part of def.parts) {
    if (part[0] === 'p') add(part[1], part[2])
    else if (part[0] === 'r') { const [x, y, w, h] = part[1]; add([x, y, x + w, y, x + w, y + h, x, y + h], part[2]) }
    else { // a stroke: one squared bar per segment, run on by half its width so the corners close
      const p = part[1], w = part[2] / 2
      for (let i = 0; i + 3 < p.length; i += 2) {
        let ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3]
        const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len
        ax -= ux * w; ay -= uy * w; bx += ux * w; by += uy * w
        add([ax - uy * w, ay + ux * w, bx - uy * w, by + ux * w, bx + uy * w, by - ux * w, ax + uy * w, ay - ux * w], part[3])
      }
    }
  }
  const g = mergeGeometries(geos)!
  geos.forEach((x) => x.dispose())
  g.scale(0.024, 0.024, 0.024)
  if (def.turn) g.rotateZ(def.turn)
  return g
}

type Globe = { g: THREE.Group; glass: THREE.Mesh; icon: THREE.Mesh; found: any; hover: any; scene: string; name: string; k: number; flakes: Float32Array }

export class FilmReel {
  readonly group = new THREE.Group()
  private reel = new THREE.Group()
  private globes: Globe[] = []
  private snow: THREE.InstancedMesh
  private stir = 0
  /** lifts the little globes back out of the room's dimming (set by the experience) */
  readonly boost = uniform(1)
  private light = uniform(FILM_REEL.light)
  private openK = 0
  private want = 0
  private turn = 0
  private t = 0
  private ray = new THREE.Raycaster()
  private ndc = new THREE.Vector2()
  private hovered = -1
  private label: HTMLDivElement
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private v = new THREE.Vector3()
  private sc = new THREE.Vector3()
  /** a found film picked */
  onPick: ((scene: string) => void) | null = null

  constructor() {
    const fres: any = float(1).sub(abs(dot(normalView, positionViewDirection)))
    const glassGeo = new THREE.SphereGeometry(1, 40, 24)
    const insideGeo = new THREE.SphereGeometry(0.97, 32, 16)
    // the base: a black plinth, a lip under the glass, a faint edge of light
    const baseGeo = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.86, 0.42, 36).translate(0, -1.07, 0), new THREE.CylinderGeometry(0.66, 0.66, 0.1, 36).translate(0, -0.84, 0)])!
    const baseMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
    baseMat.colorNode = vec3(float(0.012).add(pow(fres, 3).mul(0.12))).mul(this.boost); baseMat.fog = false
    const order = (o: THREE.Object3D, n: number) => { o.renderOrder = n; o.frustumCulled = false; return o }

    REEL_FILMS.forEach((f, i) => {
      const found = uniform(0), hover = uniform(0)
      const g = new THREE.Group()
      // inside: the light behind (found ones backlit, high and to the back), dark smoke drifting at the foot
      const inMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false })
      const p: any = positionLocal, t: any = time.add(i * 3.7)
      const glow = smoothstep(1.6, 0, length(p.sub(vec3(0, 0.3, -0.55))))
      const lit: any = mix(float(0.035), mix(float(0.1), this.light, glow), found).add(hover.mul(0.08))
      const n = noiseAny(vec3(p.x.mul(2.4).add(t.mul(0.12)), p.y.mul(3), p.z.mul(2.4).sub(t.mul(0.1))))
      const foot = smoothstep(-0.05, -0.6, p.y.add(n.mul(0.25)))
      const wisp = smoothstep(0.2, 0.6, noiseAny(vec3(p.x.mul(4).sub(t.mul(0.2)), p.y.mul(4.5), t.mul(0.15))))
      inMat.colorNode = vec3(mix(mix(lit, float(0.02), foot.mul(0.92)), float(0.03), wisp.mul(0.3))).mul(this.boost); inMat.fog = false
      // the film's piece, black against the light, its edges caught by it
      const icMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
      icMat.colorNode = vec3(float(0.012).add(pow(fres, 2.5).mul(0.55).mul(found))).mul(this.boost); icMat.fog = false
      const icon = new THREE.Mesh(iconGeometry(ICONS[i]), icMat)
      // the glass: a rim of light round it and a glint
      const gMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
      const spec = pow(max(dot(normalView, normalize(vec3(-0.45, 0.55, 0.7))), 0), 60)
      gMat.colorNode = vec3(1).mul(this.boost)
      gMat.opacityNode = pow(fres, 2.5).mul(mix(float(0.3), float(0.85), found).add(hover.mul(0.35))).add(spec.mul(0.85)).min(1)
      gMat.fog = false
      const glass = new THREE.Mesh(glassGeo, gMat)
      g.add(order(new THREE.Mesh(baseGeo, baseMat), 50), order(new THREE.Mesh(insideGeo, inMat), 51), order(icon, 52), order(glass, 54))
      this.reel.add(g)
      const flakes = new Float32Array(FLAKES * 3)
      for (let k = 0; k < flakes.length; k += 3) this.respawn(flakes, k, true)
      this.globes.push({ g, glass, icon, found, hover, scene: f.scene, name: f.name, k: 0, flakes })
    })
    // the snow in all seven, one instanced draw
    const sMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
    sMat.colorNode = vec3(0.9).mul(this.boost); sMat.fog = false
    this.snow = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), sMat, 7 * FLAKES)
    this.snow.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    order(this.snow, 53)
    this.reel.add(this.snow)
    this.group.add(this.reel)
    this.group.visible = false
    // the film's name, under the reel, in the titles' lettering
    this.label = document.createElement('div')
    Object.assign(this.label.style, { position: 'fixed', left: '0', right: '0', textAlign: 'center', pointerEvents: 'none', color: '#f2f2ee', font: 'italic 500 22px Didot, "Bodoni 72", Georgia, serif', letterSpacing: '.03em', opacity: '0', transition: 'opacity .25s ease', zIndex: '3' })
    document.body.appendChild(this.label)
  }

  private respawn(f: Float32Array, k: number, anywhere: boolean) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.75
    f[k] = Math.cos(a) * r; f[k + 2] = Math.sin(a) * r * 0.6
    f[k + 1] = anywhere ? Math.random() * 1.5 - 0.6 : 0.85
  }

  get isOpen() { return this.want > 0 }
  /** how far it has come up (0 … 1): the experience darkens the glass and the room by it */
  get k() { return this.openK }

  open(found: Set<string>) {
    this.want = 1
    this.globes.forEach((g) => { g.found.value = found.has(g.scene) ? 1 : 0; g.icon.visible = g.found.value > 0.5 })
    this.group.visible = true
  }
  close() { this.want = 0; this.setHover(-1) }

  /** the pointer at (x, y): which little globe is under it (−1: none) */
  pick(x: number, y: number, camera: THREE.Camera) {
    if (!this.group.visible || this.openK < 0.5) return -1
    this.ray.setFromCamera(this.ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const hit = this.ray.intersectObjects(this.globes.map((g) => g.glass), false)[0]
    return hit ? this.globes.findIndex((g) => g.glass === hit.object) : -1
  }
  hoverAt(x: number, y: number, camera: THREE.Camera) { this.setHover(this.pick(x, y, camera)) }
  /** a press: on a found globe, that film; on a dark one, it shivers; anywhere else, the reel closes */
  press(x: number, y: number, camera: THREE.Camera) {
    const i = this.pick(x, y, camera)
    if (i < 0) { this.close(); return }
    const g = this.globes[i]
    if (g.found.value > 0.5) { this.close(); this.onPick?.(g.scene) } else g.k = -1 // (a shiver: not yet)
  }
  private setHover(i: number) {
    if (i === this.hovered) return
    this.hovered = i
    const g = i >= 0 ? this.globes[i] : null
    this.label.textContent = g ? (g.found.value > 0.5 ? g.name : '?') : ''
    this.label.style.opacity = g ? '1' : '0'
  }

  /** each frame: the globe's middle, its radius, the camera, how stirred the globe is */
  update(dt: number, center: THREE.Vector3, radius: number, camera: THREE.Camera, stir: number) {
    this.openK += (this.want - this.openK) * (1 - Math.exp(-dt * (this.want ? 3.5 : 6)))
    if (this.openK < 0.002 && !this.want) { this.group.visible = false; this.openK = 0; this.label.style.opacity = '0'; return }
    const C = FILM_REEL
    this.t += dt
    this.light.value = C.light
    this.stir += (Math.min(1.5, stir) * C.swirl - this.stir) * Math.min(1, dt * 4)
    // in front of the glass's middle, facing us
    const toCam = camera.position.clone().sub(center).normalize()
    this.group.position.copy(center).addScaledVector(toCam, radius * 0.3)
    this.group.quaternion.copy(camera.quaternion)
    this.group.scale.setScalar(radius)
    this.turn += dt * C.spin * Math.PI * 2
    const ease = (x: number) => x * x * (3 - 2 * x)
    const fall = 0.22 + this.stir * 0.8, whirl = this.stir * 3
    let n = 0
    this.globes.forEach((g, i) => {
      // each comes up in its turn round the reel, with a little overshoot; the hub last
      const delay = (i / 7) * 0.45, u = Math.min(1, Math.max(0, (this.openK - delay) / (1 - delay)))
      const pop = ease(u) * (1 + Math.sin(u * Math.PI) * 0.15)
      const hub = i === 6, a = this.turn + (i / 6) * Math.PI * 2 - Math.PI / 2
      g.g.position.set(hub ? 0 : Math.cos(a) * C.ring, hub ? 0 : -Math.sin(a) * C.ring, 0)
      g.hover.value += ((this.hovered === i ? 1 : 0) - g.hover.value) * Math.min(1, dt * 10)
      let shiver = 0 // (a dark one shivers when pressed)
      if (g.k < 0) { g.k = Math.min(0, g.k + dt * 2.5); shiver = Math.sin(g.k * 40) * 0.04 * -g.k }
      g.g.position.x += shiver
      const s = Math.max(0.0001, C.size * pop * (1 + g.hover.value * 0.12))
      g.g.scale.setScalar(s)
      // the piece turns slowly to and fro, so it reads as a thing, not a picture
      g.icon.rotation.y = Math.sin(this.t * 0.6 + i * 1.3) * C.sway + g.hover.value * Math.sin(this.t * 2) * 0.2
      g.icon.position.y = 0.05 + Math.sin(this.t * 0.9 + i) * 0.03
      // its snow: falling, whirled round when the big globe is shaken
      const f = g.flakes, fs = g.found.value > 0.5 ? 1 : 0.6
      for (let k = 0; k < f.length; k += 3) {
        const x = f[k], z = f[k + 2]
        f[k] += (-z * whirl + Math.sin(this.t * 1.3 + k) * 0.05) * dt
        f[k + 2] += x * whirl * dt
        f[k + 1] -= fall * dt * (0.7 + (k % 7) * 0.08)
        if (this.stir > 0.3) f[k + 1] += Math.sin(this.t * 4 + k) * this.stir * dt
        const r2 = f[k] * f[k] + f[k + 2] * f[k + 2]
        if (f[k + 1] < -0.62 + r2 * 0.3 || f[k + 1] > 0.9 || r2 > 0.8) this.respawn(f, k, this.stir > 0.3)
        this.v.set(f[k] * s, f[k + 1] * s, f[k + 2] * s).add(g.g.position)
        this.m.compose(this.v, this.q, this.sc.setScalar(s * fs))
        this.snow.setMatrixAt(n++, this.m)
      }
    })
    this.snow.count = n
    this.snow.instanceMatrix.needsUpdate = true
    // the name sits just under the reel
    const v = this.group.position.clone().addScaledVector(new THREE.Vector3(0, -1, 0).applyQuaternion(camera.quaternion), radius * (C.ring + C.size * 1.8)).project(camera)
    this.label.style.top = `${(1 - (v.y * 0.5 + 0.5)) * innerHeight}px`
  }
}
