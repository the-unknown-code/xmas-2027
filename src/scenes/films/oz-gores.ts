import * as THREE from 'three/webgpu'
import { atan, float, fract, mix, positionLocal, smoothstep, uniform, vec3 } from 'three/tsl'
import { GLOBE } from '../../core/dims'

/** the balloon stripes round the inside of the glass in the Oz scene: how many stripes (one lit, one dark, in turn),
 *  how much of each pair is lit (0 … 1), the two tones, how soft their edges are, how fast they turn (turns a second),
 *  and how much the stripes lean as they run up (0 straight up) */
export const OZ_GORES = { count: 14, duty: 0.5, light: 0.42, dark: 0.1, soft: 0.01, spin: 0.01, lean: 0, halo: 0.75, haloSize: 0.32, haloTone: 0.55 }

/**
 * The inside of the glass in the Oz scene painted like a hot-air balloon's envelope: stripes running up from the snow
 * and meeting at the top of the glass — one lit, one dark, in turn — on the far side of a shell just inside the glass
 * (only the far half shows: it lies on the glass's edges, behind everything in the globe). Turning slowly. Opaque (the
 * inside of the globe is drawn in a pass that skips transparent things). Every number is a uniform: changed live.
 */
export class OzGores {
  readonly mesh: THREE.Mesh
  private u = {
    count: uniform(OZ_GORES.count), duty: uniform(OZ_GORES.duty), light: uniform(OZ_GORES.light), dark: uniform(OZ_GORES.dark),
    soft: uniform(OZ_GORES.soft), turn: uniform(0), lean: uniform(OZ_GORES.lean),
    back: uniform(new THREE.Vector3(0, 0, -1)), halo: uniform(OZ_GORES.halo), haloSize: uniform(OZ_GORES.haloSize), haloTone: uniform(OZ_GORES.haloTone),
  }

  constructor() {
    const U = this.u
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide })
    mat.fog = false
    const p = positionLocal.normalize()
    // round the glass (0 … 1): the stripes run up the meridians and meet at the top, as a balloon's gores do
    const around = atan(p.z, p.x).div(Math.PI * 2).add(U.turn).add(p.y.mul(U.lean))
    const s = fract(around.mul(U.count.max(1).floor()))
    // one lit and one dark in turn: lit while s < duty, soft at both its edges
    const e = U.soft.max(0.0005)
    const lit = smoothstep(float(0), e, s).mul(smoothstep(U.duty, U.duty.sub(e), s))
    // a little shading: lighter toward the top of the glass, as the balloon's crown catches the light
    const shade = p.y.mul(0.18).add(0.92)
    // (straight behind him as seen, the stripes give way to an even, lighter patch — a lamp glowing through the envelope —
    // so his dark shape reads clearly against it, not lost among the stripes)
    const behind = smoothstep(float(1).sub(U.haloSize), float(1).sub(U.haloSize.mul(0.35)), p.dot(U.back)).mul(U.halo)
    mat.colorNode = vec3(mix(mix(U.dark, U.light, lit).mul(shade), U.haloTone, behind))
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(GLOBE.innerRadius - 0.02, 96, 48), mat)
    this.mesh.renderOrder = -1
    this.mesh.name = 'oz-gores'
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      this.tick(performance.now() / 1000)
      // the direction from the camera through the globe's middle, in the shell's own frame: where "straight behind him" is
      this.mesh.getWorldPosition(this.wp)
      this.dir.copy(this.wp).sub(camera.position).normalize().transformDirection(this.inv.copy(this.mesh.matrixWorld).invert())
      U.back.value.copy(this.dir).normalize()
    }
  }

  private last = -1
  private wp = new THREE.Vector3()
  private dir = new THREE.Vector3()
  private inv = new THREE.Matrix4()
  private c = new THREE.Vector3()
  private sc = new THREE.Vector3()
  private tick(t: number) {
    // on the glass itself, whatever the scale and place of the scene it is put in (the scenes are scaled up inside the
    // globe): centred on the globe's middle (the scene's holder), at the glass's own size
    const par = this.mesh.parent, holder = par?.parent
    if (par && holder) {
      holder.getWorldPosition(this.c)
      par.worldToLocal(this.c)
      par.getWorldScale(this.sc)
      this.mesh.position.copy(this.c)
      this.mesh.scale.set(1 / this.sc.x, 1 / this.sc.y, 1 / this.sc.z)
      this.mesh.updateMatrixWorld()
    }
    const C = OZ_GORES, U = this.u, dt = this.last < 0 ? 0 : Math.min(0.05, t - this.last)
    this.last = t
    U.turn.value = (U.turn.value + dt * C.spin) % 1
    U.count.value = C.count // (each a lit stripe and the dark one after it)
    U.duty.value = C.duty; U.light.value = C.light; U.dark.value = C.dark; U.soft.value = C.soft; U.lean.value = C.lean
    U.halo.value = C.halo; U.haloSize.value = C.haloSize; U.haloTone.value = C.haloTone
  }
}
