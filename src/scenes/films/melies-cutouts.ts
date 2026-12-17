/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { abs, mix, normalLocal, step, uniform, vec3 } from 'three/tsl'
import { groundHeight } from '../../core/dims'

/**
 * Inside Méliès' film frame, once the moon is struck: the capsule as a paper cut-out (our own cut of a
 * riveted shell: a lipped hatch end, two seams, rows of rivet holes, a pointed nose). It comes down
 * along its own slant and hits, its nose driven into the snow, and shudders still. Card a little
 * thick, its cut edges catching a paler grey.
 * start (s after the frames begin) · fall (s it takes to come down) · rocket (grey, 0 black … 1 white) · edge (grey of the cut edges) · size (× its length) · lean (radians, nose down) · sink (how deep its nose goes in)
 */
export const MELIES_CUT = {
  start: 1.1, fall: 0.45,
  rocket: uniform(0.01), edge: uniform(0.32),
  size: 1.5, lean: 0.6, sink: 0.08,
}

/** card of a given grey, its cut edges paler (the extruded walls face sideways, its faces front and back) */
export function card(tone: any, edge: any = MELIES_CUT.edge) {
  const m = new THREE.MeshBasicNodeMaterial()
  m.colorNode = vec3(mix(edge, tone, step(0.5, abs(normalLocal.z))))
  m.fog = false
  return m
}

export const extrude = (s: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2)

/** the capsule's outline, lying along +x (hatch end at 0, nose at L), with its rivet holes and seams cut out */
function capsuleShape(L: number, r: number) {
  const s = new THREE.Shape(), lip = r * 1.1, nx = L * 0.62
  s.moveTo(0, -lip); s.lineTo(0, lip); s.lineTo(L * 0.06, lip); s.lineTo(L * 0.06, r); s.lineTo(nx, r)
  s.quadraticCurveTo(L * 0.9, r * 0.92, L, 0) // (the nose: an ogive to a point)
  s.quadraticCurveTo(L * 0.9, -r * 0.92, nx, -r)
  s.lineTo(L * 0.06, -r); s.lineTo(L * 0.06, -lip); s.lineTo(0, -lip)
  const seams = [L * 0.27, L * 0.47]
  for (const x of seams) {
    const h = new THREE.Path(); const w = L * 0.008, hh = r * 0.86
    h.moveTo(x - w, -hh); h.lineTo(x + w, -hh); h.lineTo(x + w, hh); h.lineTo(x - w, hh); h.lineTo(x - w, -hh); s.holes.push(h)
  }
  const rv = r * 0.06
  const rivet = (x: number, y: number) => { const h = new THREE.Path(); h.absarc(x, y, rv, 0, Math.PI * 2, true); s.holes.push(h) }
  for (let x = L * 0.1; x < nx - rv * 3; x += L * 0.045) if (seams.every((sx) => Math.abs(x - sx) > rv * 4)) for (const y of [-0.68, 0.68]) rivet(x, y * r)
  for (const sx of seams) for (const y of [-0.45, 0, 0.45]) { rivet(sx - L * 0.028, y * r); rivet(sx + L * 0.028, y * r) }
  for (const y of [-0.8, -0.4, 0, 0.4, 0.8]) rivet(L * 0.03, y * r) // (round the hatch's lip)
  return s
}

export function meliesCutouts(landed = false) {
  const group = new THREE.Group()
  group.name = 'melies-cutouts'
  const C = MELIES_CUT, L = 0.56 * C.size, r = 0.1 * C.size, TURN = -0.25, Z = 0.12
  const cap = new THREE.Mesh(extrude(capsuleShape(L, r), 0.03), card(C.rocket))
  cap.geometry.translate(-L * 0.55, 0, 0) // (turning about a point a little behind its middle)
  // at rest: nose down at `lean`, its tip `sink` under the snow wherever that is
  const nose = 0.45 * L, tipX = nose * Math.cos(C.lean) * Math.cos(TURN)
  const rest = new THREE.Vector3(-tipX * 0.35, 0, Z)
  rest.y = groundHeight(rest.x + tipX, Z) - C.sink + nose * Math.sin(C.lean)
  cap.rotation.set(0, TURN, -C.lean)
  cap.position.copy(rest)
  cap.visible = false
  group.add(cap)

  let t = landed ? 1e3 : -1 // (cut again while shown: in place at once)
  if (landed) cap.visible = true
  /** card: how far the film frames are drawn in (0 … 1) — the capsule comes with them */
  const update = (dt: number, cardK: number) => {
    if (cardK <= 0) { if (t !== -1) { t = -1; cap.visible = false } return }
    if (t < 0) t = 0
    if (t > C.start + C.fall + 1) { cap.visible = true; return } // (landed)
    t += dt
    const u = (t - C.start) / Math.max(0.05, C.fall)
    cap.visible = u > 0
    if (u <= 0) return
    // comes down along its own slant, faster and faster, and hits: a shudder, and still
    const k = Math.min(1, u), far = (1 - k * k) * 0.45 // (from no further than keeps it inside the glass)
    const after = Math.max(0, u - 1), shud = u > 1 ? Math.exp(-after * 9) * Math.sin(after * 40) * 0.012 : 0
    cap.position.set(rest.x - far * Math.cos(C.lean), rest.y + far * Math.sin(C.lean) + shud, rest.z)
  }
  return { group, update, get landed() { return t >= 0 }, replay() { if (t >= 0) t = 0 } }
}
