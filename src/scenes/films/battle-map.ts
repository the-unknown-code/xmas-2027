import * as THREE from 'three/webgpu'
import { atan, float, positionLocal, smoothstep, step, texture, uniform, vec2, vec3 } from 'three/tsl'
import { GLOBE } from '../../core/dims'
import planUrl from '../../assets/textures/battle-plan.jpg'

/** the battle plan covering the inside of the back of the glass in the Home Alone scene: where on the glass it sits
 *  (left and right edges, 0 … 1 across the far half; bottom and top, −1 … 1 up the glass), how bright it is, and how
 *  light a pixel can be and still count as drawing (lighter is paper: cut away) */
export const BATTLE_MAP = { left: 0, right: 1, bottom: -0.62, top: 1, paper: 0, cut: 0.8 }

/**
 * The battle plan (the picture supplied for it) laid over the far side of a shell just inside the glass, behind the
 * house, covering the whole back of the globe. Cut to the far half with alpha test (the inside of the globe is drawn in
 * a pass that skips transparent things).
 */
export class BattleMap {
  private static tex: THREE.Texture | null = null
  readonly mesh: THREE.Mesh
  private u = { left: uniform(BATTLE_MAP.left), right: uniform(BATTLE_MAP.right), bottom: uniform(BATTLE_MAP.bottom), top: uniform(BATTLE_MAP.top), paper: uniform(BATTLE_MAP.paper), cut: uniform(BATTLE_MAP.cut) }

  constructor() {
    const tex = (BattleMap.tex ??= new THREE.TextureLoader().load(planUrl))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const U = this.u
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }) // (painted on the glass: seen from inside and, turned round, from out)
    mat.fog = false
    mat.alphaTest = 0.5
    const p = positionLocal.normalize()
    // across the far half of the glass (0 at its left edge, 1 at its right, as we look in) and up it
    const across = atan(p.z, p.x).add(Math.PI).div(Math.PI)
    const at = vec2(across.sub(U.left).div(U.right.sub(U.left)), p.y.sub(U.bottom).div(U.top.sub(U.bottom)))
    const inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1)).mul(step(p.z, float(0)))
    const ink = texture(tex, at)
    // only the drawing: the white paper is cut away (as if it were a transparent picture), so turning the globe shows
    // the lines alone, never a sheet
    const lum = ink.r.mul(0.3).add(ink.g.mul(0.59)).add(ink.b.mul(0.11))
    mat.colorNode = vec3(U.paper.mul(0.03)) // (all of it black, as paint: no pale fringe where the paper was cut away)
    mat.opacityNode = inside.mul(smoothstep(U.cut, U.cut.sub(0.25), lum))
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(GLOBE.innerRadius - 0.025, 96, 48), mat)
    this.mesh.renderOrder = -1
    this.mesh.name = 'battle-map'
    this.mesh.onBeforeRender = () => this.tick()
  }

  private c = new THREE.Vector3()
  private sc = new THREE.Vector3()
  private tick() {
    // on the glass itself, whatever the scale and place of the scene it is in: centred on the globe's middle, its own size
    const par = this.mesh.parent, holder = par?.parent
    if (par && holder) {
      holder.getWorldPosition(this.c)
      par.worldToLocal(this.c)
      par.getWorldScale(this.sc)
      this.mesh.position.copy(this.c)
      this.mesh.scale.set(1 / this.sc.x, 1 / this.sc.y, 1 / this.sc.z)
      this.mesh.updateMatrixWorld()
    }
    const C = BATTLE_MAP, U = this.u
    U.left.value = C.left; U.right.value = Math.max(C.left + 0.05, C.right); U.bottom.value = C.bottom; U.top.value = Math.max(C.bottom + 0.05, C.top); U.paper.value = C.paper; U.cut.value = C.cut
  }
}
