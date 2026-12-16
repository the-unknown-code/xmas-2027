import * as THREE from 'three/webgpu'
import { groundHeight } from '../core/dims'
import { toon } from '../render/materials'
import { type Rand, type SceneFrame, GEO, mesh, ring } from './shared'
import { IdleBeat, IDLE_BUSINESS, keys } from './idle-business'
import { mergeByMaterial } from '../render/merge-by-material'

/** the music box: how many trees stand round the stage, how big the dancer is, and how far the globe must be turned
 *  for each beat of the tune (degrees: a note every few degrees, as a hand-cranked box plays) */
export const MUSIC_BOX = { trees: 6, size: 1.35, degPerBeat: 8 }

/** what the experience asks of the music box: wind it (sideways scroll, px), and how wound it is now (0 … 1) */
export interface MusicBoxControl { /** the globe (the crank) turned this far (rad): the key turns with it */ crank(rad: number): void }

/**
 * A music box: a round stage on a little drum, a winding key in its side, and on the stage a ballerina on one pointed
 * toe, the other foot drawn up to her knee, her arms in a ring above her head. Turn the globe (scroll sideways) — it is the crank: she
 * turns with it, and the tune plays a note every few degrees of turning — as fast or as slow as it is turned, and not at all when it is still.
 */
export function musicBox(r: Rand) {
  const g = new THREE.Group()
  const y0 = groundHeight(0, 0)
  const lacquer = toon('#2a2a30', { gloss: 0.8, ao: true }), brass = toon('#d8c28a', { gloss: 0.9 }), velvet = toon('#8c8c96', { ao: true })
  const skin = toon('#f1ebe4', { gloss: 0.55, ao: true }), tulle = toon('#fbfaf7', { ao: true }), satin = toon('#e2dcd6', { gloss: 0.7 })
  // the box: a drum, its brass rims, a velvet top
  const box = new THREE.Group()
  box.position.y = y0
  box.add(mesh(GEO.cyl, lacquer, [0.42, 0.16, 0.42], [0, 0.08, 0]))
  box.add(mesh(GEO.cyl, velvet, [0.39, 0.012, 0.39], [0, 0.166, 0]))
  for (const y of [0.012, 0.158]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 8, 48), brass); t.rotation.x = Math.PI / 2; t.position.y = y; box.add(t) }
  // the winding key, in the side of the drum (front right, where it can be seen): a shaft and two round wings
  const key = new THREE.Group()
  key.position.set(Math.sin(0.7) * 0.43, 0.08, Math.cos(0.7) * 0.43)
  key.rotation.y = 0.7
  const shaft = mesh(GEO.cyl, brass, [0.012, 0.07, 0.012], [0, 0, 0.035]); shaft.rotation.x = Math.PI / 2
  const turn = new THREE.Group(); turn.position.z = 0.075
  for (const s of [-1, 1]) turn.add(mesh(GEO.sphere, brass, [0.035, 0.03, 0.01], [s * 0.035, 0, 0]))
  key.add(shaft, turn)
  box.add(key)
  g.add(box)
  // the dancer, on a spindle through the middle of the stage: a porcelain ballerina
  const spin = new THREE.Group()
  spin.position.y = y0 + 0.172
  const her = new THREE.Group()
  spin.add(her)
  spin.scale.setScalar(MUSIC_BOX.size)
  ballerina(her, skin, satin, tulle)
  mergeByMaterial(her); mergeByMaterial(box); mergeByMaterial(turn) // (she turns only as a whole, with the globe: ~45 parts → 3 draws)
  g.add(spin)
  ring(g, r, MUSIC_BOX.trees, 0.66, [0.12, 0.2])

  // a hand-cranked music box: nothing turns on its own. The globe is the crank: she turns with it (she stands in it),
  // the key turns with it, and the tune is played by how far it has been turned (see Experience / Sound.musicBox)
  spin.rotation.y = r() * Math.PI * 2
  const control: MusicBoxControl = { crank(rad: number) { turn.rotation.z += rad * 3 } }
  g.userData.musicBox = control
  const idle = new IdleBeat('musicBox', 2.4)
  g.userData.update = (dt: number, f: SceneFrame) => {
    const ip = idle.step(dt, f)
    const k = ip < 0 ? 0 : keys(ip, [[0, 0], [0.12, -0.25], [0.38, 1], [0.58, 1], [0.8, -0.15], [0.9, 0.05], [1, 0]]) * IDLE_BUSINESS.amount
    her.position.y = 0.012 * Math.max(0, k) - 0.006 * Math.max(0, -k); her.rotation.y = 0.45 * k; her.rotation.z = 0.035 * k
  }
  return g
}

/**
 * A porcelain ballerina, about 0.7 tall, in retiré on pointe: the standing leg long and straight down to the point of
 * her shoe, the other drawn up with its toe at the standing knee and its knee turned out; a fitted bodice over a
 * flat, pleated pancake tutu; a long neck, the head lifted, hair in a bun; the arms in fifth, curved in an oval over
 * her head. Each limb tapers and is joined smoothly at knee, elbow, ankle and wrist.
 */
function ballerina(her: THREE.Group, skin: THREE.Material, satin: THREE.Material, tulle: THREE.Material) {
  const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
  const up = V(0, 1, 0)
  /** a tapered limb from a (radius ra) to b (radius rb), with a ball at each end so the joints are smooth */
  const limb = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, mat: THREE.Material, joints = true) => {
    const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, d.length(), 18, 1, true), mat)
    m.position.copy(a).add(b).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(up, d.normalize())
    her.add(m)
    if (joints) { her.add(mesh(GEO.sphere, mat, ra, [a.x, a.y, a.z])); her.add(mesh(GEO.sphere, mat, rb, [b.x, b.y, b.z])) }
  }
  /** a body of turning (bodice, neck): radius by height, flattened front to back */
  const lathe = (pts: [number, number][], mat: THREE.Material, flat = 0.78, segs = 36) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs), mat)
    m.scale.z = flat
    her.add(m)
    return m
  }
  // the standing leg, on pointe: thigh, knee, a long calf narrowing to the ankle, and the satin shoe to its point
  const hipL = V(-0.012, 0.37), kneeL = V(-0.006, 0.205), ankle = V(0, 0.045)
  limb(hipL, kneeL, 0.021, 0.0135, skin)
  limb(kneeL, V(-0.002, 0.15), 0.0135, 0.0145, skin) // (the swell of the calf)
  limb(V(-0.002, 0.15), ankle, 0.0145, 0.0075, skin)
  lathe([[0, 0], [0.006, 0.004], [0.0095, 0.02], [0.0088, 0.04], [0.0078, 0.05], [0, 0.052]], satin, 1, 18)
  for (const y of [0.05, 0.062]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0018, 6, 18), satin); t.rotation.x = Math.PI / 2; t.position.y = y; her.add(t) } // (the ribbons round the ankle)
  // the other leg in retiré: knee out to the side, the toe pointed at the standing knee
  const hipR = V(0.016, 0.368), kneeR = V(0.115, 0.285, 0.035), toe = V(0.012, 0.215, 0.012)
  limb(hipR, kneeR, 0.021, 0.0135, skin)
  limb(kneeR, V(0.055, 0.24, 0.028), 0.0135, 0.012, skin)
  limb(V(0.055, 0.24, 0.028), toe, 0.012, 0.0072, skin)
  // the bodice: hips, a narrow waist, the ribs, the bust, up to the shoulders
  lathe([[0, 0.352], [0.034, 0.356], [0.041, 0.372], [0.036, 0.395], [0.029, 0.42], [0.031, 0.45], [0.037, 0.475], [0.039, 0.495], [0.033, 0.512], [0.017, 0.522], [0, 0.524]], satin)
  // the neck, long, and the head lifted a little, a bun at the back
  limb(V(0, 0.515), V(0, 0.565, 0.004), 0.012, 0.0105, skin, false)
  const head = mesh(GEO.sphere, skin, [0.03, 0.038, 0.033], [0, 0.6, 0.007]); head.rotation.x = -0.12; her.add(head)
  her.add(mesh(GEO.sphere, skin, [0.031, 0.026, 0.03], [0, 0.616, -0.004])) // (the hair, drawn back smooth)
  her.add(mesh(GEO.sphere, satin, 0.016, [0, 0.62, -0.03])) // (the bun)
  // the shoulders, and the arms in fifth: up from the shoulder, the elbow softly out, the hands meeting over the head
  for (const sd of [-1, 1]) {
    const sh = V(sd * 0.04, 0.508), el = V(sd * 0.088, 0.6, 0.018), wr = V(sd * 0.032, 0.685, 0.026)
    her.add(mesh(GEO.sphere, skin, 0.0125, [sh.x, sh.y, sh.z]))
    limb(sh, el, 0.0115, 0.008, skin)
    limb(el, wr, 0.008, 0.0055, skin)
    const hand = mesh(GEO.sphere, skin, [0.011, 0.006, 0.008], [sd * 0.016, 0.69, 0.027]); hand.rotation.z = -sd * 0.3; her.add(hand)
  }
  // the tutu: a flat pancake of layered tulle standing straight out from the hips, its edge in soft pleats
  const pleat = (geo: THREE.BufferGeometry, amp: number, n: number) => {
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z); if (rr > 0.08) p.setY(i, p.getY(i) + Math.sin(Math.atan2(z, x) * n) * amp * (rr - 0.08) / 0.1) }
    geo.computeVertexNormals()
    return geo
  }
  for (const [rr, y, th, n] of [[0.165, 0.372, 0.008, 22], [0.15, 0.381, 0.007, 19], [0.125, 0.389, 0.006, 16]] as const) {
    const pts = [[0.03, y - th], [rr, y - th * 0.4], [rr + 0.004, y], [rr, y + th * 0.4], [0.03, y + th]].map(([a, b]) => new THREE.Vector2(a, b))
    her.add(new THREE.Mesh(pleat(new THREE.LatheGeometry(pts, 72), 0.006, n), tulle))
  }
}
