import * as THREE from 'three/webgpu'
import { FLOOR } from '../../physics/baubles'
import { NeverBook } from './never-book'
import { mergeByMaterial } from '../../render/merge-by-material'

/** the two winged stone lions guarding the globe in the NeverEnding scene: how far out to each side (from the globe's
 *  middle), how far forward, their size, how far they turn in toward the globe (degrees), how big their wings are, and
 *  the stone's tone */
export const GUARDIANS = { side: 1.75, z: 0.15, size: 1.25, turn: 55, wings: 1, tone: 0.18 }

/**
 * Two winged lions of weathered stone, one each side of the globe, facing in toward it across the floor, as guardians
 * at a temple gate: each sits up on a plinth, chest out, a heavy mane, its tail curled round its feet, and behind it
 * a pair of great wings raised up and back in the ancient manner — long straight rows of feathers, layer on layer,
 * their tips curling back. The right one is the left one mirrored. Each is three meshes (body and two wings, parts merged): six draws.
 * Placed by the globe where it stood when the scene came (they do not follow the globe when it is dragged).
 */
export class GuardianLions {
  readonly group = new THREE.Group()
  readonly globe = new THREE.Vector3()
  private anchor = new THREE.Vector3()
  private last = -1e9
  private lions: THREE.Group[] = []
  private lift: { value: number }

  constructor() {
    const stone = NeverBook.look(0.42, 0.14, 0.05, GUARDIANS.tone)
    this.lift = stone.userData.lift
    for (const s of [-1, 1]) {
      const lion = GuardianLions.lion(stone)
      if (s > 0) lion.scale.x = -1 // (the right one: the left one mirrored)
      const holder = new THREE.Group()
      holder.add(lion)
      holder.userData.side = s
      this.lions.push(holder)
      this.group.add(holder)
    }
    // (one of them, always drawn, places them both)
    let first!: THREE.Mesh
    this.lions[0].traverse((o) => { if (!first && (o as THREE.Mesh).isMesh) first = o as THREE.Mesh })
    first.frustumCulled = false
    first.onBeforeRender = () => this.tick(performance.now() / 1000)
    this.group.name = 'guardian-lions'
  }

  /** one lion, facing +z, sitting on its plinth, about a unit tall to the top of its wings, feet at the origin */
  static lion(stone: THREE.Material) {
    const g = new THREE.Group()
    const put = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, stone)
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz)
      m.castShadow = true
      g.add(m)
      return m
    }
    const ball = (seg = 18) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7))
    const cyl = (r0: number, r1: number) => new THREE.CylinderGeometry(r1, r0, 1, 14)
    // the plinth: a block with a moulding round its top
    put(new THREE.BoxGeometry(0.42, 0.1, 0.56), 0, 0.05, 0)
    put(new THREE.BoxGeometry(0.46, 0.025, 0.6), 0, 0.1, 0)
    const top = 0.1125
    // the body sitting up: haunches low at the back, the chest high and forward
    put(ball(), 0, top + 0.1, -0.08, 0.15, 0.11, 0.17) // haunches
    put(ball(), 0, top + 0.2, 0.04, 0.12, 0.17, 0.12, -0.35) // body rising to the chest
    put(ball(), 0, top + 0.3, 0.1, 0.11, 0.12, 0.1) // chest
    // the hind legs folded under, their feet forward
    for (const sd of [-1, 1]) {
      put(ball(), sd * 0.1, top + 0.08, -0.06, 0.06, 0.08, 0.13)
      put(ball(12), sd * 0.1, top + 0.025, 0.06, 0.045, 0.025, 0.06)
    }
    // the front legs straight down, the paws on the plinth
    for (const sd of [-1, 1]) {
      put(cyl(0.032, 0.04), sd * 0.065, top + 0.13, 0.17, 1, 0.26, 1)
      put(ball(12), sd * 0.065, top + 0.022, 0.2, 0.045, 0.024, 0.06)
    }
    // the head: a heavy mane round a broad face, a short muzzle, the ears in the mane
    put(ball(20), 0, top + 0.44, 0.13, 0.13, 0.13, 0.11) // mane
    for (let k = 0; k < 9; k++) { // (the mane's locks, round its edge)
      const a = (k / 9) * Math.PI * 2
      put(ball(10), Math.cos(a) * 0.11, top + 0.44 + Math.sin(a) * 0.11, 0.12, 0.04, 0.04, 0.04)
    }
    put(ball(16), 0, top + 0.44, 0.2, 0.08, 0.085, 0.07) // face
    put(ball(12), 0, top + 0.41, 0.26, 0.045, 0.035, 0.045) // muzzle
    put(ball(8), 0, top + 0.425, 0.3, 0.016, 0.012, 0.012) // nose
    for (const sd of [-1, 1]) put(ball(8), sd * 0.03, top + 0.465, 0.255, 0.014, 0.01, 0.008) // brows over the eyes
    // the tail, curled round the front of the plinth
    const tail = new THREE.CatmullRomCurve3([[-0.12, top + 0.04, -0.2], [-0.19, top + 0.03, -0.02], [-0.15, top + 0.025, 0.14], [-0.06, top + 0.03, 0.24]].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
    put(new THREE.TubeGeometry(tail, 20, 0.016, 8, false), 0, 0, 0)
    put(ball(10), -0.05, top + 0.035, 0.25, 0.03, 0.025, 0.03) // its tuft
    const wings: THREE.Group[] = []
    // the wings: each three layers of long straight feathers, raised up and back, the tips curling back
    for (const sd of [-1, 1]) {
      const wing = new THREE.Group()
      wing.position.set(sd * 0.09, top + 0.3, -0.02)
      wing.rotation.set(-0.35, sd * 0.45, sd * -0.12)
      for (const [len, wide, back, z] of [[0.62, 0.16, 0.0, 0], [0.5, 0.2, 0.04, 0.012], [0.32, 0.22, 0.08, 0.024]] as const) {
        const sh = new THREE.Shape()
        // the leading edge straight up the front; the trailing edge stepped, feather by feather; the tip curling back
        sh.moveTo(0, 0)
        sh.lineTo(0, len * 0.86)
        sh.quadraticCurveTo(0.005, len, -0.05, len * 1.02)
        const n = 6
        for (let f = 0; f < n; f++) {
          const t0 = 1 - f / n, t1 = 1 - (f + 1) / n
          const x0 = -wide * (0.35 + 0.65 * (1 - t0)) - back, x1 = -wide * (0.35 + 0.65 * (1 - t1)) - back
          sh.lineTo(x0 - 0.03, len * t0 * 0.98)
          sh.lineTo(x1, len * t1 * 0.98 + 0.03)
        }
        sh.lineTo(-wide * 0.6, 0)
        sh.lineTo(0, 0)
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1, curveSegments: 6 })
        if (sd < 0) geo.scale(-1, 1, 1)
        const m = new THREE.Mesh(geo, stone)
        m.position.set(0, 0, -z * sd)
        m.rotation.y = sd * Math.PI / 2 // (the wing's flat turned to face sideways, its leading edge forward)
        m.castShadow = true
        wing.add(m)
      }
      mergeByMaterial(wing)
      g.add(wing)
      wings.push(wing)
    }
    const keep = g.children.filter((c) => !wings.includes(c as THREE.Group))
    const body = new THREE.Group()
    for (const c of keep) body.add(c)
    mergeByMaterial(body)
    g.add(body)
    g.userData.wings = wings
    const holder = new THREE.Group()
    holder.add(g)
    return holder
  }

  /** placed by the globe where it stood when the scene came; their size, place and turn from GUARDIANS */
  tick(t: number) {
    if (t - this.last > 1) this.anchor.copy(this.globe)
    this.last = t
    const C = GUARDIANS
    for (const h of this.lions) {
      const s = h.userData.side as number
      h.position.set(this.anchor.x + s * C.side, FLOOR, this.anchor.z + C.z)
      h.rotation.y = -s * (C.turn * Math.PI) / 180
      h.scale.setScalar(C.size)
      for (const w of h.children[0].children[0].userData.wings as THREE.Group[]) w.scale.setScalar(C.wings) // (about their roots)
    }
    this.lift.value = C.tone
  }
}
