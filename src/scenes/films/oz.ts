import * as THREE from 'three/webgpu'
import { normalize, positionView, float, normalView, positionLocal, vec3 } from 'three/tsl'
import { noiseAny } from '../../render/noise'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLOBE, groundHeight } from '../../core/dims'
import { toon } from '../../render/materials'
import { type Rand, GEO, mesh, tinMaterial } from '../shared'
import { OzGores } from './oz-gores'

/**
 * Oz (the easter egg): the Tin Woodman, after L. Frank Baum's book — his head and chest standing in
 * the snow. A tin can of a head with a long nose, a hinged jaw and a funnel for a hat; a ribbed neck;
 * a barrel chest with riveted bands and a little heart-shaped plate on it. (The witch's hat on top of
 * the globe is the experience's: see `ozHat`.)
 */
/** the heart plate on the Tin Man's chest: its height up the chest (from the bottom of the barrel), how far round from
 *  the middle (degrees, + to our right), and its size */
export const TIN_HEART = { up: 0.27, round: 0, size: 1 }

/** the Tin Man opens his mouth now and then: about every `every` seconds (0 = never), `open` how wide */
export const TIN_MOUTH = { every: 5, open: 1.6 }

export function emerald(_r: Rand) {
  const g = new THREE.Group()
  const tin = tinMaterial(), tinDull = tinMaterial(0.35), dark = toon('#0b0b0c', {})
  const lathe = (prof: [number, number][], seg = 48) => new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), seg)
  const y0 = groundHeight(0, 0) - 0.04
  const rivets: THREE.BufferGeometry[] = []
  const rivetRing = (rad: number, y: number, n: number, size = 0.007) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = new THREE.SphereGeometry(size, 8, 6)
      b.scale(1, 1, 0.6)
      b.rotateY(a + Math.PI / 2)
      b.translate(Math.cos(a) * rad, y, Math.sin(a) * rad)
      rivets.push(b)
    }
  }
  // the chest: a barrel, narrower at the waist (in the snow), widest across the chest, rounding into the shoulders
  const chest: [number, number][] = [[0, 0], [0.15, 0], [0.165, 0.06], [0.18, 0.16], [0.185, 0.24], [0.178, 0.3], [0.15, 0.345], [0.09, 0.37], [0.045, 0.375], [0, 0.375]]
  const body = new THREE.Mesh(lathe(chest), tin)
  body.scale.set(1.08, 1, 0.82)
  body.position.y = y0
  g.add(body)
  for (const [y, rad] of [[0.07, 0.169], [0.23, 0.186]] as [number, number][]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.008, 8, 64), tinDull)
    band.rotation.x = Math.PI / 2
    band.scale.set(1.08, 0.82, 1)
    band.position.y = y0 + y
    g.add(band)
  }
  // shoulders and the stubs of the arms (it is a bust: they end in clean cut rims)
  for (const sd of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 16), tin)
    sh.position.set(sd * 0.185, y0 + 0.3, 0)
    g.add(sh)
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.14, 32, 1, false), tin) // (closed: a solid cut end, not a hollow tube showing its inside)
    arm.position.set(sd * 0.225, y0 + 0.22, 0)
    arm.rotation.z = sd * 0.32
    g.add(arm)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.005, 6, 32), tinDull)
    rim.position.set(sd * 0.247, y0 + 0.155, 0)
    rim.rotation.set(Math.PI / 2, 0, sd * 0.32, 'ZYX') // (laid flat first, then tipped with the arm: square on its cut end)
    g.add(rim)
  }
  // a heart-shaped plate riveted on his chest
  {
    const hs = new THREE.Shape()
    hs.moveTo(0, -0.03)
    hs.bezierCurveTo(-0.045, 0.0, -0.03, 0.035, 0, 0.018)
    hs.bezierCurveTo(0.03, 0.035, 0.045, 0.0, 0, -0.03)
    const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }), tin)
    // on the chest's surface where TIN_HEART puts it: its height and how far round, lying on the barrel's curve
    const H = TIN_HEART, at = (y: number) => { // (the chest's radius at height y, from its profile)
      for (let i = 1; i < chest.length; i++) if (chest[i][1] >= y) { const [r0, y1] = chest[i - 1], [r1, y2] = chest[i]; return r0 + ((r1 - r0) * (y - y1)) / Math.max(1e-6, y2 - y1) }
      return chest[chest.length - 1][0]
    }
    const a = (H.round * Math.PI) / 180, r = at(H.up), slope = (at(H.up + 0.01) - at(H.up - 0.01)) / 0.02
    heart.scale.setScalar(H.size)
    heart.position.set(Math.sin(a) * r * 1.08, y0 + H.up, Math.cos(a) * r * 0.82 + 0.002)
    heart.rotation.set(-Math.atan(slope * 0.82), a, 0, 'YXZ')
    g.add(heart)
  }
  // the neck: a short stack of ribs
  for (let k = 0; k < 4; k++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 10, 40), k % 2 ? tinDull : tin)
    rib.rotation.x = Math.PI / 2
    rib.position.y = y0 + 0.38 + k * 0.017
    g.add(rib)
  }
  // the head: a tin can, a little wider at the cheeks, its top rim rolled
  const hy = y0 + 0.44
  const head = new THREE.Mesh(lathe([[0, 0], [0.072, 0], [0.08, 0.03], [0.082, 0.1], [0.08, 0.14], [0.084, 0.145], [0.084, 0.152], [0, 0.152]]), tin)
  head.position.y = hy
  g.add(head)
  // the jaw: a hinged seam round the lower face, and a mouth slot
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.081, 0.004, 6, 48, Math.PI), tinDull)
  seam.position.set(0, hy + 0.038, 0)
  seam.rotation.set(Math.PI / 2, 0, 0)
  g.add(seam)
  const mouth = mesh(GEO.box, dark, [0.05, 0.007, 0.01], [0, hy + 0.052, 0.079])
  g.add(mouth)
  // the jaw plate below it: it drops on its hinge now and then, the mouth slot opening dark above it
  const jaw = mesh(GEO.box, tin, [0.064, 0.03, 0.008], [0, hy + 0.032, 0.083])
  g.add(jaw)
  const jawY0 = jaw.position.y, mouthY0 = mouth.position.y
  for (const sd of [-1, 1]) rivets.push(new THREE.SphereGeometry(0.008, 10, 8).translate(sd * 0.081, hy + 0.04, 0))
  // eyes: two real eyes set in tin rims — a white ball each, an iris and a pupil — always turned to look at us,
  // wherever the camera goes; and plate brows tipped up in the middle — a worried look
  const flat = (tone: number) => { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(tone).mul(normalView.z.max(0).mul(0.25).add(0.75)); m.fog = false; return m }
  const white = flat(0.92), irisMat = flat(0.32), pupilMat = flat(0.02)
  const ballGeo = new THREE.SphereGeometry(0.0125, 20, 14)
  const irisGeo = new THREE.SphereGeometry(0.0125, 20, 8, 0, Math.PI * 2, 0, 0.62).rotateX(Math.PI / 2).scale(1.01, 1.01, 1.01)
  const pupilGeo = new THREE.SphereGeometry(0.0125, 16, 6, 0, Math.PI * 2, 0, 0.3).rotateX(Math.PI / 2).scale(1.02, 1.02, 1.02)
  const target = new THREE.Vector3()
  for (const sd of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(sd * 0.03, hy + 0.098, 0.073)
    const ball = new THREE.Mesh(ballGeo, white)
    ball.add(new THREE.Mesh(irisGeo, irisMat), new THREE.Mesh(pupilGeo, pupilMat))
    eye.add(ball)
    // (turned each frame, as it is drawn, to look at the camera)
    ball.onBeforeRender = (_r, _s, cam) => { cam.getWorldPosition(target); eye.lookAt(target); eye.updateMatrixWorld(true) }
    g.add(eye)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0032, 8, 24), tin)
    ring.position.set(sd * 0.03, hy + 0.098, 0.079)
    ring.rotation.y = sd * 0.35
    g.add(ring)
    const brow = mesh(GEO.box, tinDull, [0.03, 0.005, 0.006], [sd * 0.031, hy + 0.122, 0.079])
    brow.rotation.z = -sd * 0.22
    g.add(brow)
  }
  // the long tin nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.065, 24), tin)
  nose.rotation.x = Math.PI / 2
  nose.position.set(0, hy + 0.078, 0.11)
  g.add(nose)
  // ears: bolts
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 20), tinDull)
    ear.rotation.z = Math.PI / 2
    ear.position.set(sd * 0.086, hy + 0.085, 0)
    g.add(ear)
  }
  // the funnel: a cone, wide mouth down on his head, and its spout
  const funnel = new THREE.Mesh(lathe([[0.086, 0], [0.09, 0.006], [0.05, 0.07], [0.016, 0.1], [0.014, 0.17], [0.018, 0.172], [0.018, 0.176], [0, 0.176]]), tin)
  funnel.position.y = hy + 0.15
  funnel.rotation.z = 0.08
  g.add(funnel)
  // rivets: round the bands, the shoulders, the heart
  rivetRing(0.168 * 1.04, y0 + 0.085, 22)
  rivetRing(0.185 * 1.04, y0 + 0.245, 24)
  for (const [x, y] of [[-0.05, 0.226], [-0.075, 0.2], [-0.025, 0.2], [-0.05, 0.172]]) rivets.push(new THREE.SphereGeometry(0.0045, 8, 6).translate(x, y0 + y, 0.155))
  const riv = new THREE.Mesh(mergeGeometries(rivets), tin)
  riv.scale.set(1.04, 1, 0.82)
  riv.position.x = 0
  g.add(riv)
  // big: head and chest fill the globe, the chest sunk in the snow to below its lower band
  const S = 1.85
  g.scale.setScalar(S)
  g.position.y = GLOBE.groundY + 0.08 - S * (y0 + 0.06) // (its lower band just at the snow)
  g.rotation.y = 0.18
  // now and then he opens his mouth: a slow creak open, held a moment (sometimes working it twice, as if to speak), shut
  let nextAt = 2 + Math.random() * TIN_MOUTH.every, t = 0, openT = -1, chomps = 1
  g.userData.update = (dt: number) => {
    t += dt
    if (openT < 0 && t > nextAt && TIN_MOUTH.every > 0) { openT = 0; chomps = Math.random() < 0.45 ? 2 : 1 }
    let o = 0
    if (openT >= 0) {
      openT += dt
      const one = 0.9, u = openT % one, k = Math.floor(openT / one)
      o = u < 0.25 ? u / 0.25 : u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.2)
      o = o * o * (3 - 2 * o) * (k === 0 ? 1 : 0.7)
      if (openT > one * chomps) { openT = -1; nextAt = t + TIN_MOUTH.every * (0.6 + Math.random() * 0.8); o = 0 }
    }
    const d = 0.017 * TIN_MOUTH.open * o
    jaw.position.y = jawY0 - d
    mouth.scale.y = 0.007 + d * 1.1
    mouth.position.y = mouthY0 - d * 0.55
  }
  g.add(new OzGores().mesh) // (balloon stripes on the far side of the glass, behind him)
  return g
}

/** The witch's hat that drops onto the top of the globe in Oz: tall, its tip bent over, the brim wide and a little wavy. Black felt. */
export function witchHat() {
  const g = new THREE.Group()
  const felt = new THREE.MeshBasicNodeMaterial()
  {
    const n = normalView, v = normalize(positionView)
    const rim = float(1).sub(n.dot(v.negate()).abs()).pow(2)
    const nap = noiseAny(positionLocal.mul(90)).mul(0.5).add(0.5)
    felt.colorNode = vec3(0.012).add(vec3(0.07).mul(rim)).mul(nap.mul(0.4).add(0.8))
    felt.side = THREE.DoubleSide
    felt.fog = false
  }
  // the crown: a cone, its upper part bent over and down, a little crumpled
  const H = 0.62
  const cone = new THREE.ConeGeometry(0.2, H, 48, 40, true)
  cone.translate(0, H / 2, 0)
  const pos = cone.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const t = y / H, a = Math.atan2(z, x)
    const crumple = 1 + 0.06 * Math.sin(a * 5 + t * 9) * t
    x *= crumple; z *= crumple
    const bend = Math.max(0, t - 0.45) / 0.55 // (from a little below halfway, it leans over)
    if (bend > 0) {
      const above = y - 0.45 * H, ang = bend * bend * 1.5
      pos.setXYZ(i, x + (1 - Math.cos(ang)) * above * 0.9, 0.45 * H + above * Math.cos(ang * 0.8), z)
    } else pos.setXYZ(i, x, y, z)
  }
  cone.computeVertexNormals()
  g.add(new THREE.Mesh(cone, felt))
  // the band round the crown
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.2, 0.045, 48, 1, true), felt)
  band.position.y = 0.03
  g.add(band)
  // the brim: wide, thin, waving up and down a little round its edge
  const brim = new THREE.RingGeometry(0.18, 0.48, 72, 6)
  brim.rotateX(-Math.PI / 2)
  const bp = brim.attributes.position
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), z = bp.getZ(i), rr = Math.hypot(x, z), a = Math.atan2(z, x)
    const out = Math.max(0, rr - 0.18) / 0.3
    bp.setY(i, out * out * (0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7)) - out * 0.02)
  }
  brim.computeVertexNormals()
  g.add(new THREE.Mesh(brim, felt))
  return g
}
