import * as THREE from 'three/webgpu'
import { clamp, cross, dFdx, dFdy, float, mix, positionView, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'
import { groundHeight } from '../core/dims'
import { glow } from '../render/materials'
import { type Rand, type SceneFrame } from './shared'
import { IdleBeat, IDLE_BUSINESS, keys } from './idle-business'
import { mergeByMaterial } from '../render/merge-by-material'

/** the crooked clock tower (the home scene): its height, how far it leans, how much it twists, the clock's starting time,
 *  how many degrees of spin move a hand one step, how long midnight holds before the Nightmare comes (s), how bright the
 *  wood, the stone, the lantern */
export const CROOKED = { size: 1, lean: 1, twist: 1, step: 50, stepsPerSecond: 3, batBurst: 1, bats: 120, circling: 5, midnight: 2, dark: 1.15, hold: 0.6, wood: uniform(0.62), stone: uniform(0.55), lamp: uniform(1.6) }

// ---------------------------------------------------------------------------------------------------------------- looks

/** its own light, from the upper left in front: every facet a step lighter or darker by how it turns (crisp, as cut
 *  wood and stone are), never black, never flat */
const LIGHT = vec3(-0.42, 0.5, 0.76).normalize()
function lit(albedo: any) {
  const n = cross(dFdx(positionView), dFdy(positionView)).normalize()
  const ndl = clamp(n.dot(LIGHT), 0, 1)
  return albedo.mul(ndl.mul(0.75).add(0.32))
}
function mat(albedo: any, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshBasicNodeMaterial({ side })
  m.colorNode = lit(albedo); m.fog = false
  return m
}
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, wrap = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

/** old clapboard: overlapping boards, each with its shadowed lap under it, long grain, knots, splits, the odd board
 *  warped or darker, nail heads, the whole weathered darker toward the bottom */
function clapboard() {
  return canvasTex(512, 1024, (g) => {
    const r = rand(11), boards = 22, bh = 1024 / boards
    g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 512, 1024)
    for (let i = 0; i < boards; i++) {
      const y = i * bh, tone = 108 + r() * 46 - (i / boards) * 18
      g.fillStyle = `rgb(${tone},${tone},${tone})`; g.fillRect(0, y, 512, bh)
      // the grain: long wavering streaks, lighter and darker
      for (let k = 0; k < 26; k++) {
        const gy = y + r() * bh, a = 0.05 + r() * 0.12
        g.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.6})`; g.lineWidth = 0.6 + r() * 1.6
        g.beginPath(); g.moveTo(0, gy)
        for (let x = 0; x <= 512; x += 32) g.lineTo(x, gy + Math.sin(x * 0.02 + k) * (1 + r() * 2.5))
        g.stroke()
      }
      // a knot or two, with the grain swirling round it
      if (r() < 0.55) {
        const kx = r() * 512, ky = y + bh * (0.3 + r() * 0.4), kr = 3 + r() * 6
        for (let ring = 4; ring >= 0; ring--) { g.strokeStyle = `rgba(0,0,0,${0.12 + ring * 0.05})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(kx, ky, kr + ring * 3, kr * 0.5 + ring * 1.2, 0, 0, Math.PI * 2); g.stroke() }
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.ellipse(kx, ky, kr, kr * 0.5, 0, 0, Math.PI * 2); g.fill()
      }
      // a split along the board
      if (r() < 0.35) { const sx = r() * 400, sl = 40 + r() * 120, sy = y + bh * (0.3 + r() * 0.5); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sl * 0.5, sy + 1.5); g.lineTo(sx + sl, sy - 0.5); g.stroke() }
      // the lap: the board above throws its shadow on this one; its own edge catches the light
      const sh = g.createLinearGradient(0, y, 0, y + bh * 0.35)
      sh.addColorStop(0, 'rgba(0,0,0,0.75)'); sh.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = sh; g.fillRect(0, y, 512, bh * 0.35)
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, y + bh - 2, 512, 2)
      // nail heads at the studs
      for (const nx of [64, 256, 448]) { g.fillStyle = 'rgba(20,20,20,0.7)'; g.beginPath(); g.arc(nx + (r() - 0.5) * 6, y + bh * 0.7, 1.8, 0, Math.PI * 2); g.fill() }
    }
  })
}

/** scalloped shingles in rows, each row offset, each shingle its own tone, the odd one missing or slipped */
function shingles() {
  return canvasTex(512, 512, (g) => {
    const r = rand(29), rows = 14, cols = 10, w = 512 / cols, h = 512 / rows
    g.fillStyle = '#1e1e1e'; g.fillRect(0, 0, 512, 512)
    for (let row = rows; row >= -1; row--) for (let c = -1; c <= cols; c++) {
      if (r() < 0.04) continue // (one gone)
      const x = c * w + (row % 2 ? w / 2 : 0) + (r() - 0.5) * 3, y = row * h + (r() - 0.5) * 3, tone = 70 + r() * 55
      g.fillStyle = `rgb(${tone},${tone},${tone})`
      g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + w - 1, y); g.lineTo(x + w - 1, y + h * 0.9); g.arc(x + w / 2, y + h * 0.9, w / 2 - 1, 0, Math.PI); g.closePath(); g.fill()
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.stroke()
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 3, y + 2, w - 6, 2)
    }
  })
}

/** fieldstone: irregular stones in grey mortar */
function stones() {
  return canvasTex(256, 256, (g) => {
    const r = rand(5)
    g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 70; i++) {
      const x = r() * 256, y = r() * 256, rx = 12 + r() * 16, ry = 8 + r() * 10, tone = 95 + r() * 70
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        g.fillStyle = `rgb(${tone},${tone},${tone})`; g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, r() * 3, 0, Math.PI * 2); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.ellipse(x + ox - rx * 0.2, y + oy - ry * 0.3, rx * 0.6, ry * 0.4, 0, 0, Math.PI * 2); g.fill()
      }
    }
  })
}

/** the dial: old ivory, crazed with fine cracks, darker at its rim; hand-painted numerals, each a little askew; a ring of
 *  minute ticks; a thin spiral drawn faintly in its middle */
function dialFace() {
  return canvasTex(512, 512, (g) => {
    const r = rand(3), c = 256
    const bg = g.createRadialGradient(c, c, 40, c, c, 250); bg.addColorStop(0, '#e6e2d6'); bg.addColorStop(0.8, '#c7c1b1'); bg.addColorStop(1, '#8a8478')
    g.fillStyle = bg; g.beginPath(); g.arc(c, c, 252, 0, Math.PI * 2); g.fill()
    g.strokeStyle = 'rgba(60,55,45,0.22)'; g.lineWidth = 0.8
    for (let i = 0; i < 60; i++) { let x = c + (r() - 0.5) * 400, y = c + (r() - 0.5) * 400; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y) } g.stroke() }
    g.strokeStyle = 'rgba(30,28,24,0.18)'; g.lineWidth = 1.2; g.beginPath()
    for (let a = 0; a < Math.PI * 8; a += 0.05) { const rr = 6 + a * 4.2; g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr) }
    g.stroke()
    g.strokeStyle = '#1a1816'
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, big = i % 5 === 0; g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(c + Math.sin(a) * (big ? 212 : 222), c - Math.cos(a) * (big ? 212 : 222)); g.lineTo(c + Math.sin(a) * 236, c - Math.cos(a) * 236); g.stroke() }
    g.fillStyle = '#1a1816'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    ROMAN.forEach((t, i) => {
      const a = (i / 12) * Math.PI * 2
      g.save(); g.translate(c + Math.sin(a) * 176, c - Math.cos(a) * 176); g.rotate(a + (r() - 0.5) * 0.18)
      g.font = `${46 + Math.round((r() - 0.5) * 8)}px Georgia, serif`; g.scale(0.78, 1.15); g.fillText(t, 0, 0); g.restore()
    })
    g.strokeStyle = '#141210'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, 247, 0, Math.PI * 2); g.stroke()
  }, false)
}

// ----------------------------------------------------------------------------------------------------------- geometry

/** a square column through a list of rings (height, half width, half depth, lean across, twist): its four sides, each
 *  with u across the side (0 … 1) and v up the height — so boards run level round it whatever its shape */
function column(rings: [number, number, number, number, number][], vScale: number) {
  const pos: number[] = [], uvs: number[] = []
  const corner = (rg: (typeof rings)[number], k: number) => {
    const [y, hw, hd, ox, tw] = rg, cx = [-hw, hw, hw, -hw][k], cz = [hd, hd, -hd, -hd][k]
    return [ox + cx * Math.cos(tw) - cz * Math.sin(tw), y, cx * Math.sin(tw) + cz * Math.cos(tw)]
  }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < 4; k++) {
    const a0 = corner(rings[i], k), a1 = corner(rings[i], (k + 1) % 4), b0 = corner(rings[i + 1], k), b1 = corner(rings[i + 1], (k + 1) % 4)
    const v0 = rings[i][0] * vScale, v1 = rings[i + 1][0] * vScale
    pos.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0); uvs.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return g
}

/** a crooked branch, root or arm: a tube along a wandering curve, tapering, its tip curling round on itself */
function curl(from: THREE.Vector3, dir: THREE.Vector3, len: number, r0: number, curlAmt: number, r: () => number, segs = 9) {
  const pts: THREE.Vector3[] = [from.clone()]
  const d = dir.clone().normalize(), side = new THREE.Vector3(-d.y, d.x, 0.3 * (r() - 0.5)).normalize()
  let p = from.clone()
  for (let i = 1; i <= segs; i++) {
    const t = i / segs
    d.applyAxisAngle(new THREE.Vector3(0, 0, 1), (r() - 0.5) * 0.35 + curlAmt * t * t * 1.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.4)
    p = p.clone().addScaledVector(d, len / segs).addScaledVector(side, Math.sin(t * 3) * 0.004)
    pts.push(p)
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs * 4, r0, 6, false)
  // tapering toward its tip
  const a = tube.getAttribute('position'), rings = segs * 4 + 1, per = 7
  const path = new THREE.CatmullRomCurve3(pts)
  for (let i = 0; i < rings; i++) {
    const c = path.getPoint(i / (rings - 1)), s = 1 - 0.85 * (i / (rings - 1))
    for (let j = 0; j < per; j++) { const k = i * per + j; a.setXYZ(k, c.x + (a.getX(k) - c.x) * s, c.y + (a.getY(k) - c.y) * s, c.z + (a.getZ(k) - c.z) * s) }
  }
  return { geo: tube, tip: pts[pts.length - 1], dir: d }
}

// -------------------------------------------------------------------------------------------------------------- scene

/**
 * The home scene: a crooked clock tower of old weathered clapboard, narrow at its foot and widening as it climbs — leaning,
 * a little twisted, as if it grew rather than was built — to a great clock under a steep witch's-hat roof of scalloped
 * shingles whose spire curls over at the tip. A lantern hangs from a crooked iron arm. Round its foot: low walls of
 * stacked fieldstone, a dead tree whose branches curl into spirals, two leaning tombstones, pumpkins (one carved and lit),
 * and two paper bats circling the spire. Its hands can be turned — the hours by spinning the globe held on its left, the
 * minutes held on its right — and at midnight the bell tolls and the Nightmare comes (see the experience).
 */
export function crookedClock(r: Rand) {
  const g = new THREE.Group()
  const C = CROOKED, R = rand(7)
  const y0 = groundHeight(0, -0.12) - 0.01
  const wood = clapboard(), roofT = shingles(), stoneT = stones(), dial = dialFace()
  roofT.repeat.set(2, 2)
  const woodM = mat(texture(wood, uv()).rgb.mul(C.wood).mul(1.25).mul(mix(float(0.55), float(1), smoothstep(0, 0.12, uv().x).mul(smoothstep(1, 0.88, uv().x)))))
  const trimM = mat(vec3(0.16)), ironM = mat(vec3(0.07)), darkM = mat(vec3(0.03))
  const roofM = mat(texture(roofT, uv().mul(vec2(2, 3))).rgb.mul(1.1))
  const stoneM = mat(texture(stoneT, uv().mul(vec2(3, 1))).rgb.mul(C.stone).mul(1.6))
  const snowM = mat(vec3(0.95))
  const tower = new THREE.Group(); tower.position.set(0, y0, -0.1); tower.scale.setScalar(1.05 * C.size); g.add(tower)
  g.userData.textures = [wood, roofT, stoneT, dial]

  // the body: two stacked tapers, the upper wider than the lower — leaning, twisting as it climbs
  const L = 0.035 * C.lean, T = 0.07 * C.twist
  const ring = (y: number, hw: number, hd: number): [number, number, number, number, number] => [y, hw, hd, Math.sin(y * 2.6) * L + y * L * 0.6, y * T]
  const lower = [ring(0, 0.085, 0.075), ring(0.12, 0.093, 0.08), ring(0.24, 0.104, 0.086), ring(0.36, 0.118, 0.092)]
  const upper = [ring(0.4, 0.122, 0.095), ring(0.52, 0.14, 0.1), ring(0.64, 0.156, 0.106), ring(0.74, 0.164, 0.11)]
  tower.add(new THREE.Mesh(column(lower, 3.2), woodM), new THREE.Mesh(column(upper, 3.2), woodM))
  // the band between them: a thick ledge, snow along its top
  const band = column([ring(0.36, 0.13, 0.102), ring(0.4, 0.132, 0.104)], 1)
  tower.add(new THREE.Mesh(band, trimM))
  tower.add(new THREE.Mesh(column([ring(0.4, 0.133, 0.105), ring(0.412, 0.128, 0.1)], 1), snowM))
  // the foot: a dark stone plinth
  tower.add(new THREE.Mesh(column([ring(-0.02, 0.1, 0.09), ring(0.04, 0.096, 0.086)], 1), stoneM))
  // corner boards up each edge, dark
  for (const rings of [lower, upper]) for (let k = 0; k < 4; k++) {
    const pts = rings.map((rg) => { const [y, hw, hd, ox, tw] = rg, cx = [-hw, hw, hw, -hw][k] * 1.01, cz = [hd, hd, -hd, -hd][k] * 1.01; return new THREE.Vector3(ox + cx * Math.cos(tw) - cz * Math.sin(tw), y, cx * Math.sin(tw) + cz * Math.cos(tw)) })
    tower.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.006, 4), trimM))
  }

  // where things sit on the front face at a height (its middle, and which way it faces)
  const front = (y: number) => {
    const all = [...lower, ...upper]
    let i = 0; while (i < all.length - 2 && all[i + 1][0] < y) i++
    const a = all[i], b = all[i + 1], t = (y - a[0]) / (b[0] - a[0])
    const hd = a[2] + (b[2] - a[2]) * t, ox = a[3] + (b[3] - a[3]) * t, tw = a[4] + (b[4] - a[4]) * t, hw = a[1] + (b[1] - a[1]) * t
    return { p: new THREE.Vector3(ox - hd * Math.sin(tw), y, hd * Math.cos(tw)), tw, hw }
  }

  // the clock: a heavy dark rim, the crazed ivory dial, a ring of iron spikes round it like a sun; its hands
  const cf = front(0.6), clock = new THREE.Group()
  clock.position.copy(cf.p).add(new THREE.Vector3(0, 0, 0.006)); clock.rotation.y = cf.tw
  const DR = 0.115
  const face = new THREE.Mesh(new THREE.CircleGeometry(DR, 64), new THREE.MeshBasicNodeMaterial()); (face.material as THREE.MeshBasicNodeMaterial).colorNode = texture(dial).rgb.mul(1.05); (face.material as any).fog = false
  face.position.z = 0.004
  const rim = new THREE.Mesh(new THREE.TorusGeometry(DR + 0.006, 0.011, 8, 64), trimM); rim.position.z = 0.006
  clock.add(face, rim)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, long = i % 2 === 0, s = new THREE.Mesh(new THREE.ConeGeometry(0.008, long ? 0.04 : 0.022, 4), ironM)
    s.position.set(Math.sin(a) * (DR + 0.02 + (long ? 0.018 : 0.008)), Math.cos(a) * (DR + 0.02 + (long ? 0.018 : 0.008)), 0); s.rotation.z = -a
    clock.add(s)
  }
  // the hands: spindly black iron — the hour hand ends in a spade with a curl, the minute hand in a crescent moon
  const handShape = (len: number, w: number, tip: 'spade' | 'moon') => {
    const s = new THREE.Shape()
    s.moveTo(-w, -len * 0.18); s.lineTo(-w * 0.5, len * 0.7); s.lineTo(w * 0.5, len * 0.7); s.lineTo(w, -len * 0.18); s.closePath()
    const shapes = [s]
    if (tip === 'spade') { const t = new THREE.Shape(); t.moveTo(0, len); t.quadraticCurveTo(w * 5, len * 0.82, w * 3, len * 0.68); t.lineTo(0, len * 0.74); t.lineTo(-w * 3, len * 0.68); t.quadraticCurveTo(-w * 5, len * 0.82, 0, len); shapes.push(t) }
    else { const m = new THREE.Shape(); m.absarc(0, len * 0.86, w * 4, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(w * 1.8, len * 0.88, w * 3.3, 0, Math.PI * 2, true); m.holes.push(hole); shapes.push(m) }
    const curlS = new THREE.Shape(); curlS.absarc(0, 0, w * 2.6, 0, Math.PI * 2, false); shapes.push(curlS)
    return new THREE.ShapeGeometry(shapes, 12)
  }
  const handM = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); handM.colorNode = vec3(0.02); handM.fog = false
  const hourHand = new THREE.Mesh(handShape(DR * 0.6, 0.0045, 'spade'), handM), minuteHand = new THREE.Mesh(handShape(DR * 0.88, 0.0032, 'moon'), handM)
  hourHand.position.z = 0.009; minuteHand.position.z = 0.011
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.008, 16), trimM); cap.position.z = 0.013
  clock.add(hourHand, minuteHand, cap)
  tower.add(clock)
  // under it: a narrow slot in the boards, and in it the pendulum swinging
  const pf = front(0.24), slot = new THREE.Group()
  slot.position.copy(pf.p).add(new THREE.Vector3(0, 0, 0.003)); slot.rotation.y = pf.tw
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.15), darkM); const frame = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 4, 4), trimM)
  frame.rotation.z = Math.PI / 4; frame.scale.set(0.7, 1.55, 1); frame.position.z = 0.002
  const pend = new THREE.Group(); pend.position.set(0, 0.07, 0.004)
  const rod = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.11), mat(vec3(0.35), THREE.DoubleSide)); rod.position.y = -0.055
  const bob = new THREE.Mesh(new THREE.CircleGeometry(0.016, 20), mat(vec3(0.55), THREE.DoubleSide)); bob.position.y = -0.11
  pend.add(rod, bob); slot.add(hole, frame, pend); tower.add(slot)
  // a small round window high up, lit faintly from within
  const wf = front(0.7), win = new THREE.Mesh(new THREE.CircleGeometry(0.018, 20), glow('#d8d2c0', 0.9))
  win.position.copy(wf.p).add(new THREE.Vector3(0, 0, 0.003)); win.rotation.y = wf.tw; tower.add(win)

  // the roof: steep, its four sides of scalloped shingles flaring out at the eaves; its spire bending over into a curl
  const top = upper[upper.length - 1], eaveY = top[0], RH = 0.5
  const roofRings: [number, number, number, number, number][] = []
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, flare = 1 + 0.25 * Math.pow(1 - t, 6)
    const s = (1 - t) ** 1.35 * flare, bend = 0.17 * t ** 2.4, droop = t > 0.78 ? -0.11 * ((t - 0.78) / 0.22) ** 2 : 0
    roofRings.push([eaveY + RH * t + droop, Math.max(0.002, (top[1] + 0.035) * s), Math.max(0.002, (top[2] + 0.035) * s), top[3] + bend, top[4] + t * 0.5 * C.twist])
  }
  tower.add(new THREE.Mesh(column(roofRings, 1.4), roofM))
  // snow along the eaves and a cap of it where the spire curls
  tower.add(new THREE.Mesh(column([[eaveY - 0.004, top[1] + 0.046, top[2] + 0.046, top[3], top[4]], [eaveY + 0.012, top[1] + 0.04, top[2] + 0.04, top[3], top[4]]], 1), snowM))
  // a little gable over the clock: two crooked boards and a dark eye under them
  const gf = front(0.73)
  const gable = new THREE.Group(); gable.position.copy(gf.p).add(new THREE.Vector3(0, 0.05, 0.03)); gable.rotation.y = gf.tw
  for (const sd of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.05), roofM); b.position.set(sd * 0.04, 0.022, 0); b.rotation.z = -sd * 0.62; gable.add(b) }
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.014, 3), glow('#cfc8b4', 0.7)); eye.position.set(0, 0.02, -0.004); eye.rotation.z = Math.PI / 2
  gable.add(eye); tower.add(gable)

  // the lantern: hung from a crooked iron arm that grows out of the tower's left side, curls up, and hooks over
  // (out from the side below the clock's spikes, and well clear of them: it must never cross the dial)
  const af = front(0.46)
  const arm = curl(new THREE.Vector3(af.p.x - af.hw * Math.cos(af.tw) - 0.004, 0.46, -0.01), new THREE.Vector3(-1, 0.3, 0.05), 0.2, 0.0055, -0.55, R, 8)
  tower.add(new THREE.Mesh(arm.geo, ironM))
  const lantern = new THREE.Group(); lantern.position.copy(arm.tip).add(new THREE.Vector3(0, -0.05, 0))
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.03, 4), ironM); chain.position.y = 0.035
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.04, 6), new THREE.MeshBasicNodeMaterial()); (glass.material as THREE.MeshBasicNodeMaterial).colorNode = vec3(1, 0.93, 0.78).mul(C.lamp); (glass.material as any).fog = false
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.03, 6), ironM); hat.position.y = 0.034
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.008, 6), ironM); foot.position.y = -0.024
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), (() => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.colorNode = vec3(1, 0.92, 0.8).mul(smoothstep(0.5, 0, uv().sub(0.5).length()).pow(2.2)).mul(0.45).mul(C.lamp); m.fog = false; return m })())
  halo.onBeforeRender = (_r, _s, cam) => halo.quaternion.copy(cam.quaternion)
  lantern.add(chain, glass, hat, foot, halo); tower.add(lantern)

  // round its foot: low walls of stacked fieldstone, curving, each stone its own (flattened, jittered)
  const stoneGeo = new THREE.DodecahedronGeometry(1, 0)
  const wallStones: THREE.Matrix4[] = []
  for (const [a0, a1] of [[1.85, 2.75], [0.4, 1.25]] as [number, number][]) for (let row = 0; row < 3; row++) {
    const n = 12 - row
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * ((i + (row % 2) * 0.5) / n), rr = 0.5 + (R() - 0.5) * 0.02
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.62 + 0.04, y = groundHeight(x, z) + 0.012 + row * 0.024
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 0.5, -a + (R() - 0.5) * 0.4, R() * 0.4)), new THREE.Vector3(0.026 + R() * 0.012, 0.012 + R() * 0.005, 0.016 + R() * 0.006))
      wallStones.push(m)
    }
  }
  const wall = new THREE.InstancedMesh(stoneGeo, stoneM, wallStones.length)
  wallStones.forEach((m, i) => wall.setMatrixAt(i, m)); g.add(wall)
  // snow lying along the wall tops
  for (const [a0, a1] of [[1.85, 2.75], [0.4, 1.25]] as [number, number][]) {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * (i / 10), x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5 * 0.62 + 0.04; pts.push(new THREE.Vector3(x, groundHeight(x, z) + 0.072, z)) }
    const s = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.01, 6), snowM); s.position.y = -0.002; g.add(s)
  }

  // the dead tree, behind on the right: a twisting trunk, its branches forking and curling into spirals at their tips
  const treeM = mat(vec3(0.2))
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const c = curl(from, dir, len, rad, (R() < 0.5 ? -1 : 1) * (0.6 + depth * 0.35), R, 8)
    g.add(new THREE.Mesh(c.geo, treeM))
    if (depth >= 3) return
    for (let k = 0; k < 2; k++) grow(c.tip.clone().lerp(from, 0.25 + k * 0.3), dir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), (k ? -1 : 1) * (0.5 + R() * 0.5)), len * 0.62, rad * 0.55, depth + 1)
  }
  const tx = 0.34, tz = -0.2
  grow(new THREE.Vector3(tx, groundHeight(tx, tz) - 0.02, tz), new THREE.Vector3(0.18, 1, 0), 0.52, 0.024, 0)

  // two tombstones, leaning: one rounded, one a cross; a pumpkin patch at the tower's foot, one carved and lit
  const stoneSlab = (shape: THREE.Shape, x: number, z: number, lean: number, turn: number) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 })
    const m = new THREE.Mesh(geo, stoneM); m.position.set(x, groundHeight(x, z) - 0.015, z); m.rotation.set(-0.1, turn, lean); g.add(m)
  }
  const round = new THREE.Shape(); round.moveTo(-0.035, 0); round.lineTo(-0.035, 0.07); round.absarc(0, 0.07, 0.035, Math.PI, 0, true); round.lineTo(0.035, 0); round.closePath()
  const cross_ = new THREE.Shape(); cross_.moveTo(-0.01, 0); cross_.lineTo(-0.01, 0.07); cross_.lineTo(-0.035, 0.07); cross_.lineTo(-0.035, 0.09); cross_.lineTo(-0.01, 0.09); cross_.lineTo(-0.01, 0.12); cross_.lineTo(0.01, 0.12); cross_.lineTo(0.01, 0.09); cross_.lineTo(0.035, 0.09); cross_.lineTo(0.035, 0.07); cross_.lineTo(0.01, 0.07); cross_.lineTo(0.01, 0); cross_.closePath()
  stoneSlab(round, 0.47, 0.12, -0.18, -0.5)
  stoneSlab(cross_, 0.58, -0.04, 0.12, -0.8)
  const pumpkinM = mat(vec3(0.42)), stemM = mat(vec3(0.15))
  const pumpkin = (x: number, z: number, s: number, carved: boolean) => {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; pts.push(new THREE.Vector2(Math.cos(a) * 1.15, Math.sin(a) * 0.82)) }
    const geo = new THREE.LatheGeometry(pts, 40), p = geo.getAttribute('position')
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), ang = Math.atan2(pz, px), k = 1 - 0.09 * Math.pow(Math.abs(Math.cos(ang * 4)), 0.6); p.setX(i, px * k); p.setZ(i, pz * k) }
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, pumpkinM), y = groundHeight(x, z) + 0.012 * s * 0.82 * 0.5
    m.scale.setScalar(0.03 * s); m.position.set(x, y + 0.03 * s * 0.75, z); m.rotation.y = R() * 3; g.add(m)
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004 * s, 0.006 * s, 0.018 * s, 5), stemM); st.position.set(x, y + 0.03 * s * 1.55, z); st.rotation.z = 0.3; g.add(st)
    if (carved) {
      const fl = glow('#ffd59a', 2.2), faceG = new THREE.Group(); faceG.position.set(x, y + 0.03 * s * 0.8, z + 0.03 * s * 1.05)
      const tri = (px: number, py: number, w: number, h: number, rot: number) => { const t = new THREE.Mesh(new THREE.CircleGeometry(1, 3), fl); t.scale.set(w, h, 1); t.position.set(px, py, 0); t.rotation.z = rot; faceG.add(t) }
      tri(-0.011 * s, 0.006 * s, 0.006 * s, 0.006 * s, Math.PI / 2); tri(0.011 * s, 0.006 * s, 0.006 * s, 0.006 * s, Math.PI / 2)
      const mouth = new THREE.Shape(); mouth.moveTo(-0.016, 0); mouth.quadraticCurveTo(0, -0.012, 0.016, 0); mouth.lineTo(0.009, -0.002); mouth.lineTo(0.006, -0.007); mouth.lineTo(0.002, -0.003); mouth.lineTo(-0.003, -0.008); mouth.lineTo(-0.007, -0.003); mouth.closePath()
      const mm = new THREE.Mesh(new THREE.ShapeGeometry(mouth), fl); mm.scale.setScalar(s); mm.position.y = -0.008 * s; faceG.add(mm)
      g.add(faceG)
    }
  }
  pumpkin(-0.2, 0.14, 1.25, true); pumpkin(-0.29, 0.06, 0.85, false); pumpkin(0.17, 0.18, 0.7, false)

  // two paper bats circling the spire, wings beating
  const batShape = new THREE.Shape()
  batShape.moveTo(0, 0.01); batShape.quadraticCurveTo(0.02, 0.02, 0.045, 0.012); batShape.lineTo(0.036, 0.002); batShape.lineTo(0.03, 0.008); batShape.lineTo(0.022, -0.002); batShape.lineTo(0.016, 0.004); batShape.lineTo(0.008, -0.006); batShape.lineTo(0, -0.004)
  batShape.lineTo(-0.008, -0.006); batShape.lineTo(-0.016, 0.004); batShape.lineTo(-0.022, -0.002); batShape.lineTo(-0.03, 0.008); batShape.lineTo(-0.036, 0.002); batShape.lineTo(-0.045, 0.012); batShape.quadraticCurveTo(-0.02, 0.02, 0, 0.01)
  const batGeo = new THREE.ShapeGeometry(batShape), batM = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); batM.colorNode = vec3(0.03); batM.fog = false
  const bats = [...Array(Math.max(0, Math.round(C.circling)))].map(() => { const b = new THREE.Mesh(batGeo, batM); g.add(b); return b })
  // midnight: a swarm of them bursts out of the clock face and whirls up round the inside of the glass
  const SWARM = 200 // (room for as many as CROOKED.bats asks)
  const swarm = new THREE.InstancedMesh(batGeo, batM, SWARM); swarm.frustumCulled = false; swarm.count = 0; // (none until midnight, but not hidden: so its shader is made with the scene, not at midnight)
  g.add(swarm)
  const swarmBats = [...Array(SWARM)].map(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), wing: 11 + Math.random() * 8, delay: 0, s: 0, spin: 1 }))
  let swarmT = -1
  const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), se = new THREE.Euler(), sp = new THREE.Vector3(), ss = new THREE.Vector3()
  const clockAt = new THREE.Vector3()

  // ---- the clock's time, and turning it
  // a time of its own each visit — never midnight, always a clean one: on the hour or on a five (1 … 11 o'clock)
  const time = { hour: 1 + Math.floor(Math.random() * 11), minute: Math.floor(Math.random() * 12) * 5 }
  let shownH = 0, shownM = 0, vH = 0, vM = 0, t = 0
  // (the two hands kept apart: the hour hand points at its hour, whatever the minutes — it does not creep on with them)
  const target = () => ({ h: -(time.hour % 12) / 12 * Math.PI * 2, m: -(time.minute / 60) * Math.PI * 2 })
  { const a = target(); shownH = a.h; shownM = a.m }
  // (fewer draws: every part that never moves on its own baked into one mesh per material — the hands, the face (the
  //  ribbon finds it), the pendulum and the circling bats kept apart)
  mergeByMaterial(tower); mergeByMaterial(clock, new Set<THREE.Object3D>([face, hourHand, minuteHand])); mergeByMaterial(slot)
  mergeByMaterial(gable); mergeByMaterial(lantern); mergeByMaterial(g, new Set<THREE.Object3D>(bats))
  /** turn the hands: hours (+1 forward, −1 back), minutes likewise; returns the time it now shows */
  g.userData.clock = {
    /** the clock face: where it is in the world, and how big round (world units) — for the ribbon round it */
    faceAt(v: THREE.Vector3) { face.getWorldPosition(v); const s = new THREE.Vector3(); face.getWorldScale(s); return DR * s.x },
    get hour() { return time.hour }, get minute() { return time.minute },
    step(hours: number, minutes: number) {
      time.minute += minutes
      time.minute = ((time.minute % 60) + 60) % 60 // (round past twelve and on: the hour is left as it is)
      time.hour = ((time.hour + hours) % 12 + 12) % 12
      return { hour: time.hour, minute: time.minute }
    },
    get midnight() { return time.hour === 0 && time.minute === 0 },
    set(h: number, m: number) { time.hour = ((h % 12) + 12) % 12; time.minute = ((Math.round(m / 5) * 5) % 60 + 60) % 60 }, // (minutes always on a five)
    /** midnight struck: the bats burst out of the clock */
    burst() {
      swarmT = 0; swarm.visible = true; swarm.count = Math.min(SWARM, Math.max(0, Math.round(C.bats)))
      clock.getWorldPosition(clockAt); g.worldToLocal(clockAt)
      // (all at once, as from a burst: flung out every way from the clock face — most toward us and up — fast)
      for (const b of swarmBats) {
        const d = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.15, Math.random() * 0.9 - 0.2).normalize()
        b.p.copy(clockAt).addScaledVector(d, 0.02); b.v.copy(d).multiplyScalar((1.6 + Math.random() * 2.2) * C.batBurst)
        b.delay = Math.random() * 0.12; b.s = 0.7 + Math.random() * 0.7; b.spin = Math.random() < 0.5 ? -1 : 1
      }
    },
  }
  const idle = new IdleBeat('crooked', 2.2)
  let idleSwing = 0
  g.userData.update = (dt: number, f?: SceneFrame) => {
    dt = Math.min(dt, 1 / 30); t += dt
    { // (idle: the old tower creaks — a lean one way, and it rocks back to rest; the lantern swings after it)
      const ip = swarmT >= 0 ? -1 : idle.step(dt, f), A = IDLE_BUSINESS.amount
      const k = ip < 0 ? 0 : keys(ip, [[0, 0], [0.12, -0.2], [0.38, 1], [0.55, 0.85], [0.7, -0.4], [0.83, 0.15], [0.93, -0.04], [1, 0]])
      tower.rotation.z = 0.03 * A * k; idleSwing = 0.12 * A * (ip < 0 ? 0 : keys(ip, [[0, 0], [0.45, 0], [0.6, 1], [0.75, -0.7], [0.9, 0.3], [1, 0]]))
    }
    // the hands follow on a stiff spring: each step a quick jump, a small overshoot, settling (old clockwork)
    const a = target()
    // (the shortest way round to the new angle)
    const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
    vH += (wrap(a.h - shownH) * 260 - vH * 22) * dt; shownH += vH * dt
    vM += (wrap(a.m - shownM) * 300 - vM * 24) * dt; shownM += vM * dt
    hourHand.rotation.z = shownH; minuteHand.rotation.z = shownM
    pend.rotation.z = Math.sin(t * 2.4) * 0.32
    // the lantern sways on its chain; the bats circle the spire, at different heights and speeds
    lantern.rotation.z = Math.sin(t * 1.1) * 0.06 + idleSwing
    bats.forEach((b, i) => {
      const j = i % 4, ang = t * (0.55 + j * 0.2 + i * 0.03) + i * 2.4, rr = 0.24 + j * 0.07 + Math.floor(i / 4) * 0.05
      b.position.set(Math.cos(ang) * rr + top[3], tower.position.y + (0.95 + j * 0.08 + Math.floor(i / 4) * 0.05 + Math.sin(t * 1.3 + i) * 0.03) * tower.scale.y, Math.sin(ang) * rr * 0.6 - 0.1)
      b.rotation.set(0, -ang + Math.PI / 2, Math.sin(t * 2 + i) * 0.2)
      b.scale.set(1, 0.6 + 0.4 * Math.abs(Math.sin(t * (11 + i * 3))), 1)
    })
    // the swarm: out of the clock face one after another, wheeling round inside the glass, rising and spreading,
    // kept inside it (they turn back from the glass), wings beating
    if (swarmT >= 0) {
      swarmT += dt
      const R = 0.85
      swarmBats.forEach((b, i) => {
        if (i >= swarm.count) return
        const on = swarmT > b.delay
        if (on) {
          // the blast slows (drag); then they are caught in a whirl round the tower, and turned back off the glass
          b.v.multiplyScalar(Math.exp(-dt * 2.2))
          const whirl = Math.min(1, swarmT / 0.8)
          b.v.x += -b.p.z * b.spin * 2.2 * whirl * dt; b.v.z += b.p.x * b.spin * 2.2 * whirl * dt
          b.v.y += Math.sin(t * 2 + i) * 0.4 * dt
          b.p.addScaledVector(b.v, dt)
          const L = b.p.length(); if (L > R) { b.p.multiplyScalar(R / L); const n = b.p.clone().normalize(); b.v.addScaledVector(n, -1.6 * b.v.dot(n)) }
          if (b.p.y < -0.45) { b.p.y = -0.45; b.v.y = Math.abs(b.v.y) }
        }
        const k = on ? Math.min(1, (swarmT - b.delay) * 10) : 0
        sp.copy(b.p)
        se.set(0, Math.atan2(-b.v.z, b.v.x), Math.sin(t * 3 + i) * 0.3); sq.setFromEuler(se)
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * b.wing + i))
        swarm.setMatrixAt(i, sm.compose(sp, sq, ss.set(b.s * k, b.s * k * flap, b.s * k)))
      })
      swarm.instanceMatrix.needsUpdate = true
    }
  }
  void r
  return g
}
