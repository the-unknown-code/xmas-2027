/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { cameraPosition, float, max, mix, normalWorld, positionWorld, pow, vec3 } from 'three/tsl'
import { GLOBE } from '../core/dims'
import type { SceneFrame } from './shared'
import { BellSong, BELL_SONG } from './bell-song'

/**
 * The bell: what the globe holds once JINGLE BELLS is typed on its base. A polished bell hangs on a cord from the top of
 * the glass with its clapper inside, moved by the globe's own motion — after Woodhouse et al., "The Dynamics of a
 * Ringing Church Bell" (2012): the bell and its clapper are a double pendulum, the clapper hung a little below the bell's
 * pivot; the clapper strikes the lip and bounces back (a series of ever smaller bounces, each a ring); here in water, so
 * both are slowed by its drag. The globe's movement is felt as it is: its shove and its tilt change the gravity the bell
 * feels; a spin leaves the water behind, and the water's drag twists the bell round on its cord.
 * size · drop (how far it hangs below the top) · period (the bell's own swing, s) · ratio (Lb/Lc: the bell's length over
 * the clapper's — above 1 the clapper swings faster and meets the lip more) · offset (r/Lc: the clapper's pivot below the
 * bell's) · lip (how far the clapper can lean before it meets the lip, °) · bounce (restitution: 0.05–0.2 in the paper) ·
 * water / clapperWater (drag, 1/s) · realSize (the globe's radius in metres: larger = its shakes push harder) · twist /
 * twistDrag (the cord's spring and the water's grip, for a spin) · ringAt / ringFull (strike speeds, rad/s: the softest
 * that rings, the one that rings full) · loud · pitch (Hz)
 */
export const BELL = { size: 0.5, drop: 0.5, period: 0.9, ratio: 2.4, offset: 0.45, lip: 28, bounce: 0.15, water: 0.8, clapperWater: 0.5, realSize: 0.12, twist: 14, twistDrag: 2.5, ringAt: 0.6, ringFull: 6, loud: 1, pitch: 1318 }

/** the bell's outline, top to lip (x out from the axis, y down from the crown), the standard handbell's curves */
const PROFILE: [number, number][] = [
  [0, 0], [0.16, 0.01], [0.26, 0.05], [0.3, 0.12], [0.31, 0.25], [0.33, 0.42], [0.38, 0.6], [0.46, 0.76], [0.55, 0.88], [0.6, 0.95], [0.6, 1],
  [0.56, 1], [0.52, 0.94], [0.43, 0.8], [0.34, 0.62], [0.29, 0.42], [0.27, 0.24], [0.24, 0.12], [0.15, 0.06], [0, 0.05],
]

/** polished metal in a grey world: dark, with the light sliding over its curves and its rim bright */
function metal() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  const n = normalWorld.normalize(), v = cameraPosition.sub(positionWorld).normalize()
  const key = pow(max(n.dot(vec3(-0.45, 0.8, 0.4).normalize()), 0), float(9))
  const sweep = pow(max(n.dot(vec3(0.7, 0.1, 0.7).normalize()), 0), float(14)).mul(0.6) // (a second, sharper light: the polish)
  const rim = pow(float(1).sub(max(n.dot(v), 0)), float(3)).mul(0.5)
  m.colorNode = mix(vec3(0.015), vec3(1), key.mul(0.8).add(sweep).add(rim).clamp(0, 1))
  m.fog = false
  return m
}

export function bellScene() {
  const g = new THREE.Group(), B = BELL, top = GLOBE.innerRadius * 0.96
  const mat = metal()
  const pivot = new THREE.Group() // (where the cord meets the bell's crown: it swings about here)
  const swing = new THREE.Group(); pivot.add(swing)
  const s = B.size
  const body = new THREE.Mesh(new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x * s, -y * s)), 48), mat)
  swing.add(body)
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.06 * s, 0.02 * s, 10, 24), mat); crown.position.y = 0.05 * s; swing.add(crown)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), new THREE.MeshBasicNodeMaterial({ color: 0x111111 }))
  g.add(cord)
  const clapperArm = new THREE.Group(); clapperArm.position.y = -0.08 * s; swing.add(clapperArm)
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * s, 0.012 * s, 0.78 * s, 6), mat); rod.position.y = -0.39 * s; clapperArm.add(rod)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 16, 12), mat); ball.position.y = -0.8 * s; clapperArm.add(ball)
  g.add(pivot)
  // its song: the words round it on a ribbon, the tune playing, the sung word lit
  const song = new BellSong(); song.onNote = (semi, lv) => (g.userData.note as ((s: number, l: number) => void) | undefined)?.(semi, lv)
  g.add(song.group)
  g.userData.textures = song.textures // (freed when the bell goes: see disposeScene)

  // the double pendulum, each way (across: x, toward the viewer: z), and the bell's twist on its cord
  const th = [0, 0], om = [0, 0], ps = [0, 0], pw = [0, 0]
  let tw = 0, tww = 0, t = 0
  const ring = (lv: number) => (g.userData.ring as ((l: number, f: number) => void) | undefined)?.(Math.min(1, lv) * B.loud, B.pitch)
  // the globe's motion, as the bell's pivot feels it: where it is, how fast, how it is turning (world), smoothed
  const P = new THREE.Vector3(), Pv = new THREE.Vector3(), Pa = new THREE.Vector3(), prevP = new THREE.Vector3(), prevV = new THREE.Vector3()
  const Q = new THREE.Quaternion(), prevQ = new THREE.Quaternion(), dq = new THREE.Quaternion(), gEff = new THREE.Vector3(), anchor = new THREE.Vector3()
  let have = 0, yawRate = 0

  g.userData.update = (dt: number, _f?: SceneFrame) => {
    dt = Math.min(dt, 1 / 20); t += dt
    // dropping in on its cord, overshooting and settling
    const k = Math.min(1, t / 1.1), back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
    const rest = top - B.drop, hang = top - B.drop * (0.4 + 0.6 * back)
    pivot.position.y = hang
    cord.scale.y = top - hang + 0.02; cord.position.y = (top + hang) / 2
    if (dt <= 0) return
    if (t > BELL_SONG.after) song.update(dt) // (the song begins once it has dropped in and Santa has had his say)
    // the pivot's acceleration (from the globe's motion: the scene's frame, at the bell's resting pivot), in metres
    g.updateWorldMatrix(true, false)
    g.localToWorld(anchor.set(0, rest, 0)); g.getWorldQuaternion(Q)
    // how fast the globe turns about its own upright (its spin), from its turning since last frame
    if (have > 0) { dq.copy(prevQ).invert().premultiply(Q); dq.premultiply(prevQ.clone().invert()).multiply(prevQ); const yaw = 2 * Math.atan2(dq.y, dq.w); yawRate += ((yaw / dt) - yawRate) * (1 - Math.exp(-dt * 20)) }
    prevQ.copy(Q)
    if (have === 0) { prevP.copy(anchor); have = 1 }
    Pv.copy(anchor).sub(prevP).divideScalar(dt); prevP.copy(anchor)
    if (have === 1) { prevV.copy(Pv); have = 2 }
    const a = P.copy(Pv).sub(prevV).divideScalar(dt); prevV.copy(Pv)
    Pa.lerp(a, 1 - Math.exp(-dt * 40)) // (a little smoothed: frame to frame it is noisy)
    // the gravity it feels: the real one less the pivot's acceleration, turned into the globe's own frame (a tilt shows)
    gEff.set(0, -9.8, 0).addScaledVector(Pa, -B.realSize).applyQuaternion(Q.invert())
    const Lb = 9.8 * (B.period / (Math.PI * 2)) ** 2, Lc = Lb / Math.max(0.2, B.ratio), r = B.offset * Lc
    const lip = (B.lip * Math.PI) / 180, R = B.bounce
    const n = 4, h = dt / n // (a few small steps: the strikes are quick)
    for (let s = 0; s < n; s++) {
      for (let ax = 0; ax < 2; ax++) {
        const gh = ax === 0 ? gEff.x : -gEff.z, gv = gEff.y // (across, and toward the viewer; down is −)
        // the bell: a pendulum in the felt gravity, slowed by the water
        const thA = (gh * Math.cos(th[ax]) + gv * Math.sin(th[ax])) / Lb - B.water * om[ax]
        // the clapper (absolute angle ψ): its own pendulum, carried on the bell's pivot r below (the paper's eq. 6)
        const ph = ps[ax] - th[ax]
        const psA = -(r / Lc) * (thA * Math.cos(ph) + om[ax] * om[ax] * Math.sin(ph)) + (gh * Math.cos(ps[ax]) + gv * Math.sin(ps[ax])) / Lc - B.clapperWater * pw[ax]
        om[ax] += thA * h; th[ax] = Math.max(-1.2, Math.min(1.2, th[ax] + om[ax] * h))
        pw[ax] += psA * h; ps[ax] += pw[ax] * h
        // the strike: the clapper meets the lip, bounces back (restitution), the bell takes a little of the blow
        const rel = ps[ax] - th[ax], vrel = pw[ax] - om[ax]
        if (Math.abs(rel) > lip && rel * vrel > 0) {
          ps[ax] = th[ax] + Math.sign(rel) * lip
          om[ax] += vrel * (1 + R) * 0.06
          pw[ax] = om[ax] - vrel * R
          if (Math.abs(vrel) > B.ringAt && t > 0.8) ring(Math.abs(vrel) / Math.max(0.1, B.ringFull))
        }
      }
      // the twist: the water stays put while the globe spins, so it drags the bell round against its cord's spring
      tww += (-B.twist * tw + B.twistDrag * (-yawRate - tww)) * h; tw += tww * h
    }
    swing.rotation.set(th[1], tw, th[0])
    clapperArm.rotation.set(ps[1] - th[1], 0, ps[0] - th[0])
  }
  g.userData.update(0)
  return g
}
