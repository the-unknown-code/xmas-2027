import * as THREE from 'three/webgpu'
import { mx_noise_float, normalView, positionLocal, uniform, vec3 } from 'three/tsl'

/** the dark curtains framing the Tin Man (Oz) scene: how much of the screen each covers at its widest (of the screen's
 *  width), how far down it is tied back (0 top … 1 bottom), how tight the tie gathers it (of its width), how many
 *  folds, how deep they are, how dark the cloth is, and how far in front of the camera they hang */
export const CURTAINS = { cover: 0.2, tie: 0.58, pinch: 0.32, folds: 9, depth: 0.05, tone: 0.1, distance: 2.2 }

/**
 * Two heavy dark curtains, left and right, framing the Tin Man's scene as if the picture were seen past a stage's
 * drapes (the wizard behind his curtain): each hangs from above the top of the screen in deep soft folds, is gathered
 * in at a tie-back part way down — the cloth above sweeping in a curve to it, the cloth below falling straight from
 * it to the floor — so the scene shows between them. Always at the sides of the view (they hang a little way in front
 * of the camera, and follow it). Made again when their shape changes (rebuild).
 */
export class OzCurtains {
  readonly group = new THREE.Group()
  private tone = uniform(CURTAINS.tone)
  private sides: THREE.Mesh[] = []
  private ties: THREE.Mesh[] = []
  private mat: THREE.MeshBasicNodeMaterial
  private tieMat: THREE.MeshBasicNodeMaterial

  constructor() {
    // soft cloth light: the folds turned toward the light (a little from above, the middle) lighter, those turned away dark
    const cloth = (tone: any) => {
      const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
      const n = normalView.normalize()
      const light = n.dot(vec3(0.0, 0.35, 1).normalize()).abs()
      const weave = mx_noise_float(positionLocal.mul(vec3(260, 60, 260))).mul(0.08).add(1)
      m.colorNode = vec3(tone).mul(light.pow(1.6).mul(1.4).add(0.18)).mul(weave)
      m.fog = false
      return m
    }
    this.mat = cloth(this.tone)
    this.tieMat = cloth(this.tone.mul(0.6))
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BufferGeometry(), this.mat)
      side.frustumCulled = false
      side.renderOrder = 10
      const tie = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 24), this.tieMat)
      tie.frustumCulled = false
      side.userData.side = s
      this.sides.push(side); this.ties.push(tie)
      this.group.add(side, tie)
    }
    this.group.name = 'oz-curtains'
    this.group.visible = false
    this.sides[0].onBeforeRender = (_r, _s, cam) => this.follow(cam as THREE.PerspectiveCamera)
    this.rebuild()
  }

  /** the cloth of one curtain, in units of its own width (x 0 at the outer edge … 1 inward) and height (y 0 top … −1 floor) */
  private cloth() {
    const C = CURTAINS, NX = 72, NY = 90
    const g = new THREE.PlaneGeometry(1, 1, NX, NY)
    const pos = g.attributes.position as THREE.BufferAttribute
    const tie = C.tie, sm = (t: number) => t * t * (3 - 2 * t)
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5, v = 0.5 - pos.getY(i) // (u across from the outer edge, v down from the top)
      // how wide the cloth is at this height: full at the top, swept in to the tie, flaring a little again below it
      const w = v < tie ? 1 - (1 - C.pinch) * sm(v / tie) ** 1.4 : C.pinch + (1 - C.pinch) * 0.45 * sm(Math.min(1, (v - tie) / (1 - tie)))
      // the folds: deeper where the cloth is gathered, each a soft wave
      const gather = 1 / Math.max(0.2, w)
      const fold = Math.sin(u * C.folds * Math.PI * 2 + v * 1.3) * C.depth * Math.min(2.4, gather) * (0.6 + 0.4 * Math.sin(u * 7.3 + 1.1))
      pos.setXYZ(i, u * w, -v, fold)
    }
    g.computeVertexNormals()
    return g
  }

  rebuild() {
    for (const m of this.sides) { m.geometry.dispose(); m.geometry = this.cloth() }
  }

  /** at the sides of the view, a little in front of the camera, whatever the camera does */
  private follow(cam: THREE.PerspectiveCamera) {
    const C = CURTAINS
    this.tone.value = C.tone
    const d = C.distance, vh = 2 * d * Math.tan((cam.fov * Math.PI) / 360), vw = vh * cam.aspect
    this.group.position.copy(cam.position).add(new THREE.Vector3(0, 0, -d).applyQuaternion(cam.quaternion))
    this.group.quaternion.copy(cam.quaternion)
    const W = vw * C.cover, H = vh * 1.08 // (each spans `cover` of the screen at its widest)
    this.sides.forEach((m, k) => {
      const s = m.userData.side as number
      m.scale.set(-s * W, H, 1)
      m.position.set(s * (vw / 2 + 0.002), vh / 2 + vh * 0.04, 0)
      const t = this.ties[k]
      const tw = W * C.pinch
      t.scale.set(tw * 0.55, tw * 0.18, tw * 0.4)
      t.position.set(s * (vw / 2 - tw * 0.5), vh / 2 + vh * 0.04 - H * C.tie, C.depth * 1.5)
    })
    this.group.updateMatrixWorld(true)
  }
}
