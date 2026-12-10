/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import {
  float, positionWorld, step,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { groundHeight } from '../../core/dims'
import { DRAWN_LOOK, LIGHT } from '../../render/materials'
import { finish } from '../../physics/baubles'
import { type Rand } from '../shared'

/** where the rocket lies in the globe (for the scene, and for the engine that blows the snow about) */
export const ROCKET_TILT = (65 * Math.PI) / 180
export const ROCKET = {
  tilt: ROCKET_TILT,
  dir: new THREE.Vector3(Math.cos(ROCKET_TILT), Math.sin(ROCKET_TILT), 0),
  half: 0.45,
  mid: new THREE.Vector3(-0.1, -0.03, 0),
  /** how far up its ramp it lies (0 = tail on the ground) */
  slide: 0.1,
}

/** put the capsule where `ROCKET.slide` says, in a scene that has one (after the setting changes) */
export function placeRocket(root: THREE.Object3D) {
  root.getObjectByName('rocket-capsule')?.position.copy(ROCKET.mid).addScaledVector(ROCKET.dir, ROCKET.slide)
}

/**
 * The rocket: the riveted, bullet-shaped capsule of the first film ever to go to the moon, lying
 * at 65° on a timber launch ramp, ready to go — with the scaffold beside it (uprights, crossed
 * braces, a railed platform, a ladder). Everything is
 * made of the same stuff as the globe's base: black, faceted, with the same hand-drawn light on it.
 */
export function rocket(_r: Rand) {
  const g = new THREE.Group()
  const mat = finish(DRAWN_LOOK, float(0.2), float(0.12))
  const TILT = ROCKET.tilt
  const dir = ROCKET.dir // the way it points
  const side = new THREE.Vector3(Math.sin(TILT), -Math.cos(TILT), 0) // across it, toward the ramp underneath
  const R = 0.18 // its girth
  const HALF = ROCKET.half // half its length
  const mid = ROCKET.mid

  // --- the capsule: turned on a lathe, few sides so its faces show ---
  const profile: [number, number][] = [[0, -HALF], [R * 0.62, -HALF], [R * 0.62, -HALF + 0.02], [R * 1.1, -HALF + 0.02], [R * 1.1, -HALF + 0.07], [R, -HALF + 0.07]]
  for (const y of [-0.2, -0.02, 0.16]) profile.push([R, y - 0.014], [R * 1.045, y - 0.014], [R * 1.045, y + 0.014], [R, y + 0.014]) // the riveted bands
  // the nose: a long pointed ogive, drawn out to a sharp tip that ends in a small knob
  const NOSE = 0.12 // where the body starts to taper
  const TIP = HALF + 0.07
  for (let k = 1; k <= 8; k++) {
    const u = k / 8
    profile.push([Math.max(0.02, R * (1 - u ** 1.55)), NOSE + (TIP - 0.035 - NOSE) * u])
  }
  profile.push([0.03, TIP - 0.03], [0.03, TIP - 0.012], [0.016, TIP], [0, TIP + 0.004])
  const parts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), 12).toNonIndexed()]
  for (const y of [-0.2, -0.02, 0.16]) { // rivets, round each band
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * Math.PI * 2
      parts.push(new THREE.IcosahedronGeometry(0.011, 0).translate(Math.cos(a) * R * 1.05, y, Math.sin(a) * R * 1.05))
    }
  }
  // a porthole on the side that faces us, and the hatch ring at the rear
  parts.push(new THREE.TorusGeometry(0.045, 0.012, 5, 10).translate(0, 0.08, R * 0.99).toNonIndexed())
  parts.push(new THREE.CylinderGeometry(R * 0.36, R * 0.36, 0.03, 10).translate(0, -HALF - 0.012, 0).toNonIndexed())
  // (its own copy of the finish: the capsule alone ends at the glass — whatever of it has passed
  // through is simply not there any more, which is how it leaves when it is launched)
  const hull = finish(DRAWN_LOOK, float(0.2), float(0.12))
  hull.opacityNode = step(positionWorld.sub(LIGHT.center).length(), 0.945)
  hull.alphaTest = 0.5
  const capsule = new THREE.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), hull)
  capsule.name = 'rocket-capsule'
  capsule.position.copy(mid).addScaledVector(dir, ROCKET.slide)
  capsule.rotation.z = TILT - Math.PI / 2
  g.add(capsule)

  // --- timber: every beam is a box laid from one point to another ---
  const beams: THREE.BufferGeometry[] = []
  const beam = (a: THREE.Vector3, b: THREE.Vector3, t = 0.026) => {
    const len = a.distanceTo(b)
    const box = new THREE.BoxGeometry(t, len, t)
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1))
    beams.push(box.applyMatrix4(m).toNonIndexed())
  }
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const floorAt = (x: number, z: number) => groundHeight(x, z) - 0.02
  const DECK = 0.02 // height of the platform
  const P1 = 0.02, P2 = 0.17, P3 = 0.47 // where the uprights stand
  for (const z of [-0.11, 0.11]) {
    // the ramp the capsule lies on: two rails under it, from the ground up past its shoulder
    const rail = mid.clone().addScaledVector(side, Math.sqrt(R * R - z * z) + 0.03).setZ(z)
    const low = rail.clone().addScaledVector(dir, -0.56)
    const high = rail.clone().addScaledVector(dir, 0.36)
    low.y = Math.max(low.y, floorAt(low.x, z))
    beam(low, high, 0.032)
    const railY = (x: number) => rail.y + ((x - rail.x) / dir.x) * dir.y
    // uprights, and the crossed braces between them
    beam(v(P1, floorAt(P1, z), z), v(P1, railY(P1), z))
    beam(v(P2, floorAt(P2, z), z), v(P2, DECK + 0.13, z))
    beam(v(P3, floorAt(P3, z), z), v(P3, DECK + 0.13, z))
    beam(v(P1, floorAt(P1, z), z), v(P2, railY(P1), z), 0.018)
    beam(v(P2, floorAt(P2, z), z), v(P1, railY(P1), z), 0.018)
    const half = (floorAt(P2, z) + DECK) / 2
    beam(v(P2, half, z), v(P3, half, z), 0.02)
    for (const [y0, y1] of [[floorAt(P2, z), half], [half, DECK]]) {
      beam(v(P2, y0, z), v(P3, y1, z), 0.018)
      beam(v(P3, y0, z), v(P2, y1, z), 0.018)
    }
    // the platform's edge and its railing
    beam(v(P2 - 0.03, DECK, z), v(P3 + 0.04, DECK, z), 0.03)
    beam(v(P2, DECK + 0.13, z), v(P3, DECK + 0.13, z), 0.016)
    beam(v((P2 + P3) / 2, DECK, z), v((P2 + P3) / 2, DECK + 0.13, z), 0.016)
  }
  // ties across, the planks of the platform, a cradle under the tail
  for (const [x, y] of [[P1, -0.3], [P2, DECK], [P3, DECK], [P2, DECK + 0.13], [P3, DECK + 0.13], [P2, (floorAt(P2, 0) + DECK) / 2], [P3, (floorAt(P3, 0) + DECK) / 2]] as [number, number][]) beam(v(x, y, -0.11), v(x, y, 0.11), 0.018)
  for (let k = 0; k < 7; k++) {
    const x = P2 + ((k + 0.5) / 7) * (P3 - P2)
    beam(v(x, DECK + 0.012, -0.12), v(x, DECK + 0.012, 0.12), 0.036)
  }
  const tail = mid.clone().addScaledVector(dir, -HALF)
  beam(v(tail.x - 0.02, floorAt(tail.x, 0), -0.13), v(tail.x - 0.02, floorAt(tail.x, 0), 0.13), 0.07)
  // the ladder up to the platform
  for (const z of [0.03, 0.1]) beam(v(P3 + 0.13, floorAt(P3 + 0.13, z), z), v(P3 + 0.035, DECK + 0.13, z), 0.014)
  for (let k = 1; k <= 7; k++) {
    const u = k / 8
    const x = P3 + 0.13 - 0.095 * u
    const y = floorAt(P3 + 0.13, 0.06) + (DECK + 0.13 - floorAt(P3 + 0.13, 0.06)) * u
    beam(v(x, y, 0.03), v(x, y, 0.1), 0.01)
  }
  g.add(new THREE.Mesh(mergeGeometries(beams), mat))

  return g
}
