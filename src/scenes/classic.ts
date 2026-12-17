/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, color, cos, float, normalWorld, positionWorld, hash, instanceIndex, min, mix, sin, smoothstep, step, time, uniform, uv, vec2, vec3 } from 'three/tsl'
import type { SceneFrame } from './shared'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { flattenInto, mergeByMaterial } from '../render/merge-by-material'
import { GLOBE, groundHeight } from '../core/dims'
import { glow, toon, toonShade } from '../render/materials'
import { barbedTrunkGeometry, raggedPineGeometry, starMesh } from './props'
import { BattleMap } from './films/battle-map'
import { SnowmanSleep } from './snowman-sleep'
import { type Rand, MAT, GEO, mesh, spot, ring, behindMiddle, fogSheet } from './shared'

/** Gable house with snow-covered roof and glowing windows. */
/** the house scene: how big the house is in the globe, how far back it stands, and how many lights it wears */
export const HOUSE = { size: 1.95, back: -0.08, lights: 1 }
/** Home Alone's colours by hand (once the Méliès print has been, E35: the moon's cord pulled there): the little lights
 *  outside the house red, the lit windows a warm yellow — how much, how long it takes to come (s). `k`: how far in */
export const HOUSE_COLOUR = { strength: 0.9, fadeIn: 1.5, k: uniform(0) }

/**
 * A big red-brick Georgian house on a winter night, all its windows lit and every one of them outlined in little
 * warm lights, as are the eaves, the doorway and the clipped hedge along the front: two storeys, five bays, dark
 * shutters, a white cornice, a low hipped roof with two dormers and a chimney at each end, a fanlit front door under a
 * small pediment. Built at a unit-ish size and scaled into the globe. The lights are one instanced mesh.
 */
function georgianHouse(r: Rand, glass: THREE.Material = MAT.window) {
  const g = new THREE.Group()
  // a pane of window glass, its picture coordinates baked for the shadows behind it: across, where it is along the whole
  // house (0 its left end … 1 its right); up, within the window (0 … 1); and which floor it is on (its lane)
  let paneN = 0
  const pane = (cx: number, cy: number, z: number, w: number, h: number, lane: number) => {
    const geo = new THREE.BoxGeometry(w, h, 0.004)
    geo.setAttribute('pane', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count).fill(paneN++), 1)) // (each window its own number: they light one by one)
    const pos = geo.attributes.position, uvA = geo.attributes.uv
    for (let i = 0; i < pos.count; i++) uvA.setXY(i, (cx + pos.getX(i)) / (2 * HOUSE_HALF) + 0.5, pos.getY(i) / h + 0.5)
    geo.setAttribute('lane', new THREE.Float32BufferAttribute(new Array(pos.count).fill(lane), 1))
    const m = new THREE.Mesh(geo, glass)
    m.position.set(cx, cy, z)
    return m
  }
  const W = 0.62, H = 0.27, D = 0.24, F = D / 2 + 0.002 // (front face)
  const brick = toon('#7a3428', { ao: true }), trim = toon('#e8e2d6', { ao: true }), shutter = toon('#1d1f1c', { ao: true })
  const slate = toon('#2a2a2e', { snow: 0.95, snowMode: 'up' })
  g.add(mesh(GEO.box, brick, [W, H, D], [0, H / 2, 0]))
  // the white band between the storeys and the cornice under the roof
  g.add(mesh(GEO.box, trim, [W + 0.008, 0.008, D + 0.008], [0, H * 0.52, 0]))
  g.add(mesh(GEO.box, trim, [W + 0.03, 0.016, D + 0.03], [0, H + 0.008, 0]))
  // a low hipped roof: a trapezoid seen from the front, run back the depth of the house
  const rh = 0.11
  const prof = new THREE.Shape([new THREE.Vector2(-W / 2 - 0.02, 0), new THREE.Vector2(W / 2 + 0.02, 0), new THREE.Vector2(W / 2 - 0.12, rh), new THREE.Vector2(-W / 2 + 0.12, rh)])
  const roofGeo = new THREE.ExtrudeGeometry(prof, { depth: D + 0.04, bevelEnabled: false })
  roofGeo.translate(0, H + 0.016, -(D + 0.04) / 2)
  g.add(new THREE.Mesh(roofGeo, slate))
  // two dormers, each a lit window under its own little gable
  for (const x of [-0.12, 0.12]) {
    g.add(mesh(GEO.box, trim, [0.06, 0.06, 0.06], [x, H + 0.06, D / 2 - 0.03]))
    g.add(pane(x, H + 0.058, D / 2 + 0.001, 0.032, 0.036, 2))
    const gab = new THREE.Shape([new THREE.Vector2(-0.038, 0), new THREE.Vector2(0.038, 0), new THREE.Vector2(0, 0.034)])
    const gg = new THREE.ExtrudeGeometry(gab, { depth: 0.07, bevelEnabled: false })
    gg.translate(x, H + 0.09, D / 2 - 0.066)
    g.add(new THREE.Mesh(gg, slate))
  }
  // a chimney at each end
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) g.add(mesh(GEO.box, brick, [0.05, 0.12, 0.06], [x, H + 0.1, 0]))
  // the windows: five bays up, four down and the door in the middle; each lit, with shutters either side
  const lights: [number, number, number][] = []
  const outline = (cx: number, cy: number, w: number, h: number, step = 0.011) => {
    const nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / step))
    for (let i = 0; i <= nx; i++) { lights.push([cx - w / 2 + (w * i) / nx, cy + h / 2, F + 0.006]); lights.push([cx - w / 2 + (w * i) / nx, cy - h / 2, F + 0.006]) }
    for (let j = 1; j < ny; j++) { lights.push([cx - w / 2, cy - h / 2 + (h * j) / ny, F + 0.006]); lights.push([cx + w / 2, cy - h / 2 + (h * j) / ny, F + 0.006]) }
  }
  const bays = [-0.24, -0.12, 0, 0.12, 0.24]
  for (const [row, y] of [[1, H * 0.76], [0, H * 0.27]] as const) for (const x of bays) {
    if (row === 0 && x === 0) continue
    const ww = 0.05, wh = row ? 0.062 : 0.07
    g.add(pane(x, y, F, ww, wh, row))
    g.add(mesh(GEO.box, trim, [0.004, wh, 0.005], [x, y, F + 0.001])) // (the glazing bar)
    for (const s of [-1, 1]) g.add(mesh(GEO.box, shutter, [0.018, wh, 0.006], [x + s * (ww / 2 + 0.012), y, F + 0.002]))
    outline(x, y, ww + 0.008, wh + 0.008)
  }
  // the front door: a fanlight over it, a small white pediment on two columns, a step
  const dy = 0.05
  g.add(mesh(GEO.box, toon('#141414', { ao: true }), [0.05, 0.1, 0.006], [0, dy, F]))
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16, 0, Math.PI), MAT.window)
  fan.position.set(0, dy + 0.05, F + 0.002)
  g.add(fan)
  for (const s of [-1, 1]) g.add(mesh(GEO.cyl, trim, [0.006, 0.12, 0.006], [s * 0.042, 0.06, F + 0.03]))
  const ped = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.058, 0), new THREE.Vector2(0.058, 0), new THREE.Vector2(0, 0.03)]), { depth: 0.04, bevelEnabled: false })
  ped.translate(0, 0.122, F)
  g.add(new THREE.Mesh(ped, trim))
  g.add(mesh(GEO.box, trim, [0.12, 0.012, 0.06], [0, 0.006, F + 0.03]))
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12); lights.push([Math.cos(a) * 0.05, dy + 0.05 + Math.sin(a) * 0.05, F + 0.006]) } // (round the door's arch)
  // lights along the eaves
  for (let i = 0; i <= 52; i++) lights.push([-W / 2 - 0.012 + ((W + 0.024) * i) / 52, H + 0.004, D / 2 + 0.018])
  // a clipped hedge along the front, either side of the door, lights strewn over it
  const hedge = toon('#16221a', { snow: 0.7, snowMode: 'up', ao: true })
  for (const s of [-1, 1]) {
    g.add(mesh(GEO.box, hedge, [0.21, 0.045, 0.035], [s * 0.18, 0.022, F + 0.04]))
    for (let i = 0; i < 26; i++) lights.push([s * 0.18 + (r() - 0.5) * 0.2, 0.01 + r() * 0.04, F + 0.058 + r() * 0.002])
  }
  // a lower wing to each side, set back a little: two storeys, a wide window on each, its own cornice and low roof
  const WW = 0.2, WH = 0.21, WD = 0.2, wz = -0.02, WF = wz + WD / 2 + 0.002
  for (const s of [-1, 1]) {
    const cx = s * (W / 2 + WW / 2 - 0.004)
    g.add(mesh(GEO.box, brick, [WW, WH, WD], [cx, WH / 2, wz]))
    g.add(mesh(GEO.box, trim, [WW + 0.02, 0.014, WD + 0.02], [cx, WH + 0.007, wz]))
    const wp = new THREE.Shape([new THREE.Vector2(-WW / 2 - 0.01, 0), new THREE.Vector2(WW / 2 + 0.01, 0), new THREE.Vector2(WW / 2 - 0.05, 0.07), new THREE.Vector2(-WW / 2 + 0.05, 0.07)])
    const wr = new THREE.ExtrudeGeometry(wp, { depth: WD + 0.02, bevelEnabled: false })
    wr.translate(cx, WH + 0.014, wz - (WD + 0.02) / 2)
    g.add(new THREE.Mesh(wr, slate))
    for (const y of [WH * 0.72, WH * 0.27]) {
      const ww = 0.11, wh = 0.056
      g.add(pane(cx, y, WF, ww, wh, y > WH / 2 ? 1 : 0))
      for (const k of [-1, 0, 1]) g.add(mesh(GEO.box, trim, [0.003, wh, 0.005], [cx + k * ww / 4, y, WF + 0.001]))
      for (let i = 0; i <= 14; i++) { lights.push([cx - ww / 2 - 0.004 + ((ww + 0.008) * i) / 14, y + wh / 2 + 0.004, WF + 0.006]); lights.push([cx - ww / 2 - 0.004 + ((ww + 0.008) * i) / 14, y - wh / 2 - 0.004, WF + 0.006]) }
      for (let j = 1; j < 6; j++) for (const e of [-1, 1]) lights.push([cx + e * (ww / 2 + 0.004), y - wh / 2 + (wh * j) / 6, WF + 0.006])
    }
    for (let i = 0; i <= 18; i++) lights.push([cx - WW / 2 - 0.01 + ((WW + 0.02) * i) / 18, WH + 0.002, wz + WD / 2 + 0.014]) // (its eave)
    // a hedge along its front too
    g.add(mesh(GEO.box, hedge, [WW - 0.02, 0.04, 0.03], [cx, 0.02, WF + 0.035]))
    for (let i = 0; i < 16; i++) lights.push([cx + (r() - 0.5) * (WW - 0.03), 0.01 + r() * 0.035, WF + 0.052])
  }
  // the small gate before the door: two brick piers with a lamp on each, a low wall running off from either, the path between
  const GZ = F + 0.13
  for (const s of [-1, 1]) {
    g.add(mesh(GEO.box, brick, [0.034, 0.06, 0.034], [s * 0.06, 0.03, GZ]))
    g.add(mesh(GEO.box, trim, [0.04, 0.006, 0.04], [s * 0.06, 0.063, GZ]))
    g.add(mesh(GEO.cyl, shutter, [0.003, 0.03, 0.003], [s * 0.06, 0.081, GZ]))
    g.add(mesh(GEO.sphere, glow('#ffd9a0', 4), [0.009, 0.011, 0.009], [s * 0.06, 0.1, GZ]))
    g.add(mesh(GEO.box, brick, [0.09, 0.03, 0.02], [s * 0.12, 0.015, GZ - 0.004]))
  }
  g.add(mesh(GEO.box, trim, [0.085, 0.003, 0.13], [0, 0.0015, F + 0.07])) // (the path, swept)
  // two tall bare trees in front, to the right of the door, as on a winter street
  const bark = toon('#1a1714', { snow: 0.4, snowMode: 'up', ao: true })
  for (const [tx, th] of [[0.13, 0.6], [0.4, 0.56]] as const) {
    const tz = F + 0.09
    g.add(mesh(GEO.cyl, bark, [0.011, th, 0.011], [tx, th / 2, tz]))
    for (let b = 0; b < 4; b++) { // (a few branches, reaching up and out near the top)
      const br = mesh(GEO.cyl, bark, [0.0045, 0.12 + r() * 0.06, 0.0045], [tx, th * (0.62 + b * 0.09), tz])
      br.rotation.z = (b % 2 ? 1 : -1) * (0.5 + r() * 0.35); br.rotation.y = r() * Math.PI
      br.translateY(0.05)
      g.add(br)
    }
  }
  // the lights: one instanced mesh of little warm points
  const keep = lights.filter(() => r() < HOUSE.lights)
  const bulb = glow('#ffcf7a', 4, true)
  bulb.colorNode = mix(bulb.colorNode as any, vec3(1, 0.06, 0.05).mul(3.2), HOUSE_COLOUR.k) // (red, coloured by hand: Home Alone only)
  const dot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 6, 4), bulb, keep.length)
  const m = new THREE.Matrix4()
  keep.forEach((p, i) => dot.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])))
  g.add(dot)
  // fewer draws: every pane of glass into one mesh (keeping where each is along the house, for the shadows), and the
  // rest of the house — brick, trim, slate, shutters, hedges, gate, trees — one mesh for each material
  const panes = g.children.filter((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.attributes.lane) as THREE.Mesh[]
  const glassGeo = mergeGeometries(panes.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix) }))!
  for (const m of panes) g.remove(m)
  mergeByMaterial(g)
  g.add(new THREE.Mesh(glassGeo, glass))
  g.userData.panes = paneN
  return g
}

/** half the house's width, wings and all (the windows' coordinates run across it) */
const HOUSE_HALF = 0.51
/** how many window-heights wide the whole house is (to keep the figures in proportion as they cross it) */
const HOUSE_IN_WINDOWS = 15.7
/** Home Alone: shadows in the lit windows, as the cut-out party guests in the film are — each one kept to its own room
 *  (a room is at most two windows wide), going on at what it does there: one dances in place, one paces from window to
 *  window and back, a man in a hat turns about, a burglar creeps to and fro; now and then a room is empty, or someone
 *  new is in it. rooms: how many rooms along each floor · change: how often a room's guest changes (a second) · dark: how
 *  dark the shadows · wild: how brisk they all are */
export const HOME_SHADOWS = { rooms: uniform(4), change: uniform(0.05), dark: uniform(0.95), wild: uniform(1) }
let shadowGlass: THREE.Material | null = null
/**
 * The lit window glass with someone moving behind it. One material for every window: the panes carry where they are
 * along the house (u), and which floor (lane). Each figure is a head, a body, arms and legs — distances, so the edges
 * stay soft like a shadow on a blind.
 */
function shadowWindows() {
  if (shadowGlass) return shadowGlass
  const m = new THREE.MeshBasicNodeMaterial()
  const lane = attribute('lane', 'float')
  const u = uv().x, v = uv().y
  // a capsule (an arm, a leg): how far from the segment a → b, less its thickness
  const seg = (q: any, a: any, b: any, r: number) => {
    const pa = q.sub(a), ba = b.sub(a)
    const h = pa.dot(ba).div(ba.dot(ba)).clamp(0, 1)
    return pa.sub(ba.mul(h)).length().sub(r)
  }
  const box = (q: any, c: [number, number], hw: number, hh: number) => vec2(q.x.sub(c[0]).abs().sub(hw), q.y.sub(c[1]).abs().sub(hh)).max(0).length()
  // which room this point of the glass looks into, and the room's span along the house
  const rooms = HOME_SHADOWS.rooms
  const room = u.mul(rooms).floor()
  const r0 = room.div(rooms), rw = float(1).div(rooms)
  // who is in it now: changing now and then (each room on its own clock), sometimes no one
  const epochT = time.mul(HOME_SHADOWS.change).add(hash(room.mul(5.1).add(lane.mul(9.7))))
  const epoch = epochT.floor()
  const seed = hash(epoch.mul(3.7).add(room.mul(11.3)).add(lane.mul(17.9)))
  const kind = seed.mul(6).floor() // (0 dances · 1 paces · 2 the man in the hat · 3 the burglar · 4 a second dancer · 5 no one)
  const k = [0, 1, 2, 3, 4].map((i) => step(float(i - 0.5), kind).mul(step(kind, float(i + 0.5))))
  // (the moment a new one is in, it steps in: a short fade either side of each change)
  const fade = smoothstep(0, 0.04, epochT.fract()).mul(smoothstep(1, 0.96, epochT.fract()))
  const g = time.mul(HOME_SHADOWS.wild).add(seed.mul(20))
  // where in the room: the pacer and the burglar go from one end to the other and back, turning; the rest keep near
  // its middle, swaying (never past the room's walls)
  const pace = sin(g.mul(0.55))
  const roam = k[1].add(k[3]).add(k[2].mul(0.25))
  const at = float(0.5).add(pace.mul(0.36).mul(roam)).add(sin(g.mul(1.3)).mul(0.05).mul(k[0].add(k[4])))
  const figX = r0.add(rw.mul(at))
  const facing = mix(float(1), cos(g.mul(0.55)).sign(), roam.min(1)) // (facing the way it goes)
  const figure = (lean: any, lift: any, handF: any, handB: any, stride: any) => {
    const y = v.sub(float(lift))
    const q = vec2(u.sub(figX).mul(HOUSE_IN_WINDOWS).mul(facing).sub(y.sub(0.2).mul(float(lean))), y)
    const head = vec2(q.x, q.y.sub(0.7)).length().sub(0.1)
    const body = vec2(q.x.abs().sub(0.07), q.y.sub(0.38).abs().sub(0.15)).max(0).length().sub(0.045)
    const sh = vec2(0, 0.5), hip = vec2(0, 0.22)
    const arms = min(seg(q, sh, sh.add(handF), 0.035), seg(q, sh, sh.add(handB), 0.035))
    const st = float(stride)
    const legs = min(seg(q, hip, hip.add(vec2(st, -0.34)), 0.04), seg(q, hip, hip.add(vec2(st.negate(), -0.34)), 0.04))
    return { q, d: min(min(head, body), min(arms, legs)) }
  }
  // dancing: bobbing, hips swaying, arms up and down in turn
  const ds = sin(g.mul(5))
  const d0 = figure(ds.mul(0.18), sin(g.mul(10)).abs().mul(0.05), vec2(0.1, ds.mul(0.22).add(0.05)), vec2(-0.12, ds.mul(-0.22).add(0.05)), ds.mul(0.06)).d
  // pacing: walking, from window to window
  const sw = sin(g.mul(7))
  const d1 = figure(0.05, sin(g.mul(14)).abs().mul(0.02), vec2(sw.mul(0.12), -0.24), vec2(sw.mul(-0.12), -0.24), sw.mul(0.1)).d
  // the man in the hat: turning about, one arm out, the other on his hip
  const gs = sin(g.mul(1.4))
  const gun = figure(0, float(0), vec2(0.3, 0.02), vec2(-0.1, -0.12), gs.mul(0.03))
  const hat = min(box(gun.q, [0, 0.79], 0.15, 0.012), box(gun.q, [0, 0.85], 0.085, 0.05))
  const d2 = min(gun.d, hat)
  // the burglar: bent double, creeping on tiptoe, hands up before him
  const cs = sin(g.mul(5))
  const d3 = figure(0.6, sin(g.mul(10)).abs().mul(0.02).sub(0.12), vec2(0.16, 0.06), vec2(0.12, 0.1), cs.mul(0.12)).d
  // a second dancer: twisting, arms flung up
  const ts = sin(g.mul(4))
  const d4 = figure(ts.mul(-0.12), ts.abs().mul(0.06), vec2(0.14, 0.26), vec2(-0.14, 0.24), ts.mul(0.1)).d
  const d = d0.mul(k[0]).add(d1.mul(k[1])).add(d2.mul(k[2])).add(d3.mul(k[3])).add(d4.mul(k[4])).add(k[0].add(k[1]).add(k[2]).add(k[3]).add(k[4]).oneMinus().mul(9))
  const shadow = smoothstep(0.03, -0.01, d).mul(fade).mul(HOME_SHADOWS.dark)
  const pane = mix(color('#ffbf5e'), color('#fff07a'), HOUSE_COLOUR.k) // (yellow, coloured by hand)
  m.colorNode = mix(pane.mul(mix(float(3.2), float(1.25), HOUSE_COLOUR.k)), pane.mul(0.08), shadow) // (coloured, a little less bright: white-hot glass shows no colour)
  void 0; // (the light is bright: a shadow has to be near black to read)
  shadowGlass = m
  return m
}

/** the Home Alone scene: the same house, people's shadows going past its windows, the battle plan behind */
export function homeAlone(r: Rand) {
  const g = houseScene(r, shadowWindows())
  g.add(new BattleMap().mesh) // (and the child's battle plan pinned inside the back of the glass)
  return g
}

/**
 * The House on arrival: its windows dark, then lit one at a time in no order, each catching with a flicker or two
 * like an old bulb before it holds. `delay` = seconds before the first (the blizzard is still clearing);
 * `spread` = seconds over which they all come on; `flicker` = seconds each one stutters; `dark` = an unlit window's glow.
 */
export const HOUSE_LIGHTS = { delay: uniform(0.9), spread: uniform(2.4), flicker: uniform(0.35), dark: uniform(0.05) }
/**
 * The House notices: after the globe has been shaken, one window goes dark a moment later — someone inside looking out —
 * and comes back on with a flicker. `wait` = seconds after the shake; `off` = seconds it stays dark. The chimney smokes,
 * and the smoke curls the way the liquid moves: `amount` = how much smoke (0 none), `rise` = how high a puff goes,
 * `curl` = how much the stirred liquid bends and twists it, `size` = puff size.
 */
export const HOUSE_REACT = { wait: 0.5, off: uniform(1.4), amount: uniform(0.5), rise: uniform(0.42), curl: 1, size: uniform(0.05) }
export function cabin(r: Rand) {
  const since = uniform(0), noticeId = uniform(-9), noticeT = uniform(99)
  const m = new THREE.MeshBasicNodeMaterial()
  const id = attribute('pane', 'float')
  const L = HOUSE_LIGHTS
  const at = L.delay.add(hash(id.mul(1.37).add(3.1)).mul(L.spread)) // (when this window comes on)
  const local = since.sub(at)
  const stutter = step(0.45, hash(since.mul(22).floor().add(id.mul(13.1)))) // (on, off, on… while it catches)
  const lit0 = step(0, local).mul(mix(float(1), stutter, step(local, L.flicker)))
  // the window that noticed: dark for a while, then catching again
  const mine = step(noticeId.sub(0.5), id).mul(step(id, noticeId.add(0.5)))
  const offFor = HOUSE_REACT.off
  const dark = step(0, noticeT).mul(step(noticeT, offFor))
  const backOn = step(offFor, noticeT).mul(step(noticeT, offFor.add(0.3))).mul(step(0.5, hash(noticeT.mul(24).floor().add(7.7))).oneMinus())
  const lit = lit0.mul(float(1).sub(mine.mul(dark.add(backOn).min(1))))
  m.colorNode = color('#ffbf5e').mul(3.2).mul(mix(L.dark, float(1), lit))
  const g = houseScene(r, m)
  const smoke = chimneySmoke(g.userData.house as THREE.Object3D)
  const panes = (g.userData.house as THREE.Object3D).userData.panes as number
  g.userData.notice = { id: noticeId, t: noticeT } // (for checking)
  // (kept between visits: a gap in the frames means it has just come back, so the lights start over)
  let last = -1, lastTurb = 0, sinceRise = 9, peak = 0
  g.userData.update = (dt: number, f: SceneFrame) => {
    const now = performance.now()
    if (now - last > 400) { since.value = 0; noticeT.value = 99 }
    last = now
    since.value += dt
    // a shake has just ended (the stir stopped being pushed up a moment ago, and it was a real one): a window notices
    const rising = f.turbulence - lastTurb > 0.25 * dt
    lastTurb = f.turbulence
    if (rising) { sinceRise = 0; peak = Math.max(peak, f.turbulence) } else sinceRise += dt
    if (sinceRise > HOUSE_REACT.wait && peak > 0.3 && since.value > 4) {
      noticeId.value = Math.floor(Math.random() * panes); noticeT.value = 0; peak = 0
    } else if (sinceRise > HOUSE_REACT.wait) peak = 0
    noticeT.value += dt
    smoke(dt, f)
  }
  return g
}

/** smoke from the right-hand chimney: puffs that rise, widen and thin, bent and curled by the stirred liquid */
function chimneySmoke(house: THREE.Object3D) {
  const N = 22
  const R = HOUSE_REACT
  const lean = uniform(0), swirl = uniform(0)
  const mat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false })
  const i = instanceIndex.toFloat()
  const age = time.mul(0.22).add(i.div(N)).fract() // (each puff its own place in the rise, all going up together)
  const h = hash(i.add(31))
  const up = age.mul(R.rise)
  // bent over by the slosh (more the higher it is), and curled into loops by the stirring
  const bend = lean.mul(age.pow(1.4)).mul(0.12)
  const loop = sin(age.mul(9).add(time.mul(1.3)).add(h.mul(6))).mul(swirl.mul(0.02).add(0.006)).mul(age)
  const loopZ = cos(age.mul(7).add(time.mul(1.1)).add(h.mul(4))).mul(swirl.mul(0.016)).mul(age)
  mat.positionNode = vec3(float(0.25).add(bend).add(loop), float(0.43).add(up), loopZ) // (the chimney's top, in the house's own units)
  const sz = R.size.mul(age.mul(1.8).add(0.4)).mul(mix(0.8, 1.2, h))
  mat.scaleNode = vec2(sz, sz)
  const fade = smoothstep(0, 0.12, age).mul(smoothstep(1, 0.55, age))
  const c = uv().sub(0.5).mul(2).length()
  mat.opacityNode = smoothstep(1, 0.35, c).mul(fade).mul(R.amount).mul(0.28)
  mat.colorNode = vec3(0.6) // (a pale grey, faint: overlapping puffs must not add up to white)
  const s = new THREE.Sprite(mat)
  s.count = N
  s.frustumCulled = false
  s.renderOrder = 3
  house.add(s)
  return (dt: number, f: SceneFrame) => {
    lean.value += (f.push * R.curl - lean.value) * (1 - Math.exp(-dt * 2.5))
    swirl.value += (Math.min(1, f.turbulence) * R.curl - swirl.value) * (1 - Math.exp(-dt * 1.5))
  }
}

function houseScene(r: Rand, glass?: THREE.Material) {
  const g = new THREE.Group()
  const hh = georgianHouse(r, glass)
  hh.position.set(0, groundHeight(0, HOUSE.back) - 0.02, HOUSE.back)
  // as big as asked, but never past the glass: shrunk until every corner of it (wings, trees and all) is inside
  const box = new THREE.Box3().setFromObject(hh)
  const inside = (k: number) => {
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).sub(hh.position).multiplyScalar(k).add(hh.position)
      if (p.length() > GLOBE.innerRadius * 0.95) return false
    }
    return true
  }
  let k = HOUSE.size
  while (k > 0.3 && !inside(k)) k *= 0.97
  hh.scale.setScalar(k)
  // the house goes on down into the snow: where the ground falls away toward the glass its sides still meet it
  // (added after the fit: under the snow it never reaches the glass)
  hh.add(mesh(GEO.box, toon('#3a1a14', { snow: 0.6, snowMode: 'up', ao: true }), [1.04, 0.3, 0.26], [0, -0.15, -0.01]))
  g.add(hh)
  g.userData.house = hh
  const light = new THREE.PointLight('#ffb35c', 1.6, 1.4, 2)
  light.position.set(0, groundHeight(0, 0) + 0.2, 0.4)
  // (Safari: not added — a light coming and going makes every lit material's shader be rebuilt, and Safari does it
  // inside the frame, ~110 ms each time the House comes; the experience's one standing lamp plays this one instead)
  g.userData.lamp = light // (every browser now: the experience's one standing lamp plays it — see experience.ts)
  return g
}

/** the snowman's rim of light: the glow behind the globe catching the edges of his three balls of snow, so they read
 *  as round forms and not one black shape. How bright, how wide (lower = wider), and how much it favours his top edges */
export const SNOWMAN_RIM = { bright: uniform(1.6), width: uniform(2.2), top: uniform(0.5) }
let rimSnow: THREE.MeshBasicNodeMaterial | null = null
function snowmanSnow() {
  if (rimSnow) return rimSnow
  const m = new THREE.MeshBasicNodeMaterial()
  const n = normalWorld, v = cameraPosition.sub(positionWorld).normalize()
  const fres = float(1).sub(n.dot(v).clamp(0, 1)).pow(SNOWMAN_RIM.width)
  const up = mix(float(1), n.y.mul(0.5).add(0.5).mul(1.6), SNOWMAN_RIM.top) // (stronger along his tops, where the light falls)
  m.colorNode = toonShade(color('#f4f6fb') as any, { ao: true }).add(vec3(0.92, 0.95, 1).mul(fres).mul(up).mul(SNOWMAN_RIM.bright))
  return (rimSnow = m)
}

export function snowman(r: Rand) {
  const g = new THREE.Group()
  const y0 = groundHeight(0, 0)
  const body = new THREE.Group()
  // three balls of packed snow, each a little squashed under the one above and a little lumpy, sitting into each other
  const sizes = [0.3, 0.22, 0.155]
  const arms: THREE.Group[] = []
  const at: number[] = []
  const headParts: THREE.Object3D[] = []
  let y = y0 - 0.06
  sizes.forEach((s, i) => {
    y += i === 0 ? s * 0.9 : sizes[i - 1] * 0.78 + s * 0.82
    at.push(y)
    const ball = mesh(GEO.sphere, snowmanSnow(), s, [0, y, 0])
    ball.scale.set(s * (1 + (r() - 0.5) * 0.06), s * (0.92 - i * 0.02), s * (1 + (r() - 0.5) * 0.06))
    ball.rotation.y = r() * 6
    body.add(ball)
    if (i === 2) headParts.push(ball)
  })
  const [, mid, head] = at, [, sm, sh] = sizes
  // coal buttons down the middle ball, on its curve
  for (const a of [0.55, 0.25, -0.05]) body.add(mesh(GEO.sphere, MAT.coal, 0.019, [0, mid + Math.sin(a) * sm * 0.9, Math.cos(a) * sm * 0.97]))
  // the face: white eyes, a carrot nose, a smile of coal pieces
  // (his eyes full white: unlit, bright enough to stay pure white in the dark of the globe)
  const eyeWhite = new THREE.MeshBasicNodeMaterial()
  const eyeGlow = uniform(1)
  eyeWhite.colorNode = vec3(1.5).mul(eyeGlow)
  eyeWhite.fog = false
  const eyes = [-1, 1].map((sd) => mesh(GEO.sphere, eyeWhite, 0.017, [sd * sh * 0.34, head + sh * 0.28, sh * 0.9]))
  const nose = mesh(GEO.cone, MAT.carrot, [0.024, 0.15, 0.024], [0, head + sh * 0.05, sh + 0.06])
  nose.rotation.set(Math.PI / 2 - 0.12, 0, 0.08)
  headParts.push(...eyes, nose)
  for (let k = 0; k < 7; k++) {
    const a = -0.55 + (k / 6) * 1.1, sy = -0.22 - 0.12 * Math.cos(a * 2.6)
    headParts.push(mesh(GEO.sphere, MAT.coal, 0.011, [Math.sin(a) * sh * 0.72, head + sh * sy, Math.cos(a) * sh * 0.72 + sh * 0.2]))
  }
  // twig arms out of the middle ball, each with a forked hand
  const twig = toon('#2a1f17', { ao: true })
  for (const sd of [-1, 1]) {
    const arm = new THREE.Group()
    arms.push(arm)
    arm.position.set(sd * sm * 0.85, mid + sm * 0.25, 0)
    arm.rotation.set(0, 0, -sd * (Math.PI / 2 - 0.5 - r() * 0.2)) // (pointing out and a little up, away from the body)
    const bone = (len: number, rad: number, x: number, y: number, rz: number) => {
      const c = mesh(GEO.cyl, twig, [rad, len, rad], [x, y + len / 2, 0])
      const p = new THREE.Group(); p.position.set(x, y, 0); p.rotation.z = rz
      c.position.set(0, len / 2, 0); p.add(c); arm.add(p)
    }
    bone(0.32, 0.017, 0, 0, 0)
    bone(0.09, 0.01, 0, 0.29, 0.5); bone(0.08, 0.01, 0, 0.29, -0.45); bone(0.07, 0.009, 0, 0.18, sd * 0.6)
    body.add(arm)
  }
  // a knitted scarf round the neck, its two ends hanging down the front, fringed
  const scarfMat = toon('#c8141c', { ao: true })
  const neck = (mid + head) / 2 + 0.01
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(sh * 0.92, 0.034, 12, 40), scarfMat)
  scarf.rotation.x = Math.PI / 2
  scarf.scale.set(1, 1, 1.25)
  scarf.position.y = neck
  body.add(scarf)
  for (const [x, len, tilt] of [[0.05, 0.2, 0.12], [0.1, 0.16, 0.3]] as const) {
    const tail = mesh(GEO.box, scarfMat, [0.055, len, 0.022], [x, neck - len / 2, sh * 0.98])
    tail.rotation.set(-0.18, 0, tilt)
    body.add(tail)
    for (let f = 0; f < 4; f++) body.add(mesh(GEO.box, scarfMat, [0.008, 0.03, 0.008], [x - 0.02 + f * 0.013 + Math.sin(tilt) * len * 0.5, neck - len - 0.01, sh * 1.02]))
  }
  // a top hat, set at a tilt, a band round it
  const hat = new THREE.Group()
  hat.position.set(0.01, head + sh * 0.88, 0)
  hat.rotation.set(-0.08, 0, -0.16)
  hat.add(mesh(GEO.cyl, MAT.coal, [0.19, 0.014, 0.19], [0, 0, 0]))
  hat.add(mesh(GEO.cyl, MAT.coal, [0.12, 0.16, 0.12], [0, 0.085, 0]))
  hat.add(mesh(GEO.cyl, scarfMat, [0.122, 0.032, 0.122], [0, 0.028, 0]))
  headParts.push(hat)
  // the head (face, hat and all) on a pivot at the neck, so it can turn
  const headG = new THREE.Group()
  headG.position.set(0, neck, 0)
  for (const o of headParts) { o.position.y -= neck; headG.add(o) }
  body.add(headG)
  body.rotation.y = (r() - 0.5) * 0.4
  g.add(body)
  const look = snowmanLook(body, headG, eyes, head - neck)
  // hidden under his hat all along: a little white rabbit, sitting on his head (seen only once the hat is knocked off)
  const bunny = rabbit()
  bunny.group.position.copy(hat.position)
  bunny.group.visible = false
  headG.add(bunny.group)
  // (fewer draws, nothing seen to change: what moves on its own is kept — each arm, the head, the hat, the eyes that
  //  blink — and inside each, its still parts baked into one mesh a material: an arm's four twigs, the coal of the
  //  smile, the hat's crown and brim, the scarf and its fringe, the buttons, the two lower balls)
  for (const arm of arms) { flattenInto(arm); mergeByMaterial(arm) }
  mergeByMaterial(hat); mergeByMaterial(headG, new Set<THREE.Object3D>(eyes)); mergeByMaterial(body)
  const react = snowmanReact(body, headG, arms, hat, g, bunny)
  // left alone, he falls asleep (the room dims, his eyes glow, then shut; Z's float up)
  const sleep = new SnowmanSleep(headG, eyes, headG, arms)
  sleep.eyeGlow.value = 1
  g.userData.update = (dt: number, f: SceneFrame) => { look(dt, f); react(dt, f); sleep.update(dt, f); eyeGlow.value = sleep.eyeGlow.value }
  g.userData.backdropDark = () => sleep.dim()
  g.userData.hat = hat // (for the hint ribbon)
  ring(g, r, 7, 0.62, [0.12, 0.2])
  return g
}

/** a little white rabbit (of its own design), small enough to sit under the snowman's top hat: a round body, a head,
 *  two tall ears and a puff of a tail. Revealed, it pops up, then looks about, its ears twitching now and then. */
export const RABBIT = { size: 1.7, earsAfter: 0.45, earsStagger: 0.22, earsBounce: 0.7, onAppear: null as null | (() => void) }
/** (earsAfter: seconds after it pops up that its first ear springs up, earsStagger: then the second, earsBounce: how
 *  springy — 0 stiff … 1 wobbly) */
function rabbit() {
  const g = new THREE.Group()
  // (a white rabbit: soft white fur, lighter on top, so it reads clearly against the dark of the globe)
  const fur = new THREE.MeshBasicNodeMaterial()
  fur.colorNode = vec3(0.95, 0.95, 0.97).mul(normalWorld.y.mul(0.22).add(0.78))
  fur.fog = false
  const dark = MAT.coal
  const inner = new THREE.Group() // (what pops and turns; its feet at 0)
  g.add(inner)
  inner.add(mesh(GEO.sphere, fur, [0.04, 0.034, 0.042], [0, 0.034, 0])) // body
  inner.add(mesh(GEO.sphere, fur, 0.012, [0, 0.03, -0.042])) // tail
  const head = new THREE.Group(); head.position.set(0, 0.078, 0.012); inner.add(head)
  head.add(mesh(GEO.sphere, fur, [0.026, 0.024, 0.026], [0, 0, 0]))
  for (const sd of [-1, 1]) head.add(mesh(GEO.sphere, dark, 0.0045, [sd * 0.011, 0.004, 0.022])) // eyes
  head.add(mesh(GEO.sphere, dark, 0.0035, [0, -0.006, 0.026])) // nose
  const ears = [-1, 1].map((sd) => {
    const e = new THREE.Group(); e.position.set(sd * 0.01, 0.018, -0.004); e.rotation.z = -sd * 0.18; e.userData.rest = -sd * 0.18; e.userData.out = -sd
    e.add(mesh(GEO.sphere, fur, [0.008, 0.038, 0.006], [0, 0.034, 0]))
    head.add(e); return e
  })
  let t = -1, twitchIn = 1.5, twitch = -1, which = 0
  // the ears: flopped down at first; each springs up in turn (an anticipation dip, then up past upright and settling)
  const FOLD = 1.45, earA = [FOLD, FOLD], earV = [0, 0]
  return {
    group: g,
    reveal() { g.visible = true; t = 0; g.scale.setScalar(RABBIT.size); earA[0] = earA[1] = FOLD; earV[0] = earV[1] = 0; RABBIT.onAppear?.() },
    update(dt: number) {
      if (t < 0) return
      t += dt
      // it pops up out of hiding with a little overshoot, then looks about
      const u = Math.min(1, t / 0.45), pop = 1 + Math.sin(u * Math.PI) * 0.25 * (1 - u)
      inner.scale.set(1 / Math.sqrt(pop) * Math.min(1, 0.3 + u), pop * Math.min(1, 0.3 + u), 1 / Math.sqrt(pop) * Math.min(1, 0.3 + u))
      inner.rotation.y = Math.sin(t * 0.9) * 0.5 * Math.min(1, t)
      head.rotation.x = Math.sin(t * 1.7) * 0.08
      ears.forEach((e, i) => {
        const go = t > RABBIT.earsAfter + i * RABBIT.earsStagger
        const dip = !go && t > RABBIT.earsAfter + i * RABBIT.earsStagger - 0.12 ? 0.22 : 0 // (it droops a touch more just before)
        const k = 260, c = 2 * Math.sqrt(k) * (1 - 0.85 * RABBIT.earsBounce)
        const target = go ? 0 : FOLD + dip
        earV[i] += (k * (target - earA[i]) - c * earV[i]) * dt
        earA[i] += earV[i] * dt
        e.rotation.z = e.userData.rest + e.userData.out * earA[i] // (flopped out to its side, by earA)
        e.scale.y = 1 + Math.max(0, -earV[i]) * 0.012 // (stretched a little as it shoots up)
      })
      // an ear twitches now and then
      twitchIn -= dt
      if (twitchIn <= 0 && twitch < 0) { twitch = 0; which = Math.random() < 0.5 ? 0 : 1; twitchIn = 1 + Math.random() * 2.5 }
      if (twitch >= 0) { twitch += dt; ears[which].rotation.x = Math.sin(Math.min(1, twitch / 0.25) * Math.PI) * -0.5; if (twitch > 0.25) { twitch = -1; ears[which].rotation.x = 0 } }
    },
  }
}

/**
 * The snowman glances at the pointer: the eyes lead (a quick blink as he looks), the head follows on a spring that
 * overshoots a touch and settles; leave the pointer still and after a while he looks back out at you.
 * `turn`/`tilt` = how far the head may go (rad); `speed` = how quick (spring); `bounce` = overshoot (0 none … 1 loose);
 * `forget` = seconds of a still pointer before he looks back; `blink` = average seconds between blinks.
 */
export const SNOWMAN_LOOK = { turn: 0.6, tilt: 0.22, speed: 9, bounce: 0.35, forget: 3, blink: 4 }
function snowmanLook(body: THREE.Object3D, headG: THREE.Object3D, eyes: THREE.Object3D[], eyeY: number) {
  const S = SNOWMAN_LOOK, v = new THREE.Vector3(), eyeH = eyes[0].scale.y
  let yaw = 0, pitch = 0, vy = 0, vp = 0, blinkIn = 2, blinkT = -1, lastYaw = 0, still = 0
  return (dt: number, f: SceneFrame) => {
    dt = Math.min(dt, 1 / 30)
    let ty = 0, tp = 0
    if (f.look) {
      body.updateWorldMatrix(true, false)
      body.worldToLocal(v.copy(f.look)).sub(headG.position); v.y -= eyeY
      ty = THREE.MathUtils.clamp(Math.atan2(v.x, Math.max(0.05, v.z)), -S.turn, S.turn)
      tp = THREE.MathUtils.clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -S.tilt, S.tilt)
    }
    still = Math.abs(ty - lastYaw) > 0.02 ? 0 : still + dt
    lastYaw = ty
    if (still > S.forget) { ty = 0; tp = 0 }
    // a damped spring: stiffness from `speed`, damping from `bounce` (1 − bounce of critical)
    const k = S.speed * S.speed, c = 2 * S.speed * (1 - S.bounce * 0.8)
    vy += (k * (ty - yaw) - c * vy) * dt; yaw += vy * dt
    vp += (k * (tp - pitch) - c * vp) * dt; pitch += vp * dt
    headG.rotation.set(pitch, yaw, -yaw * 0.12) // (a little cock of the head as it turns; snowmanReact adds to it)
    // blink: now and then, and always when the head sets off quickly
    blinkIn -= dt
    if (blinkT < 0 && (blinkIn <= 0 || Math.abs(vy) > 2.2)) { blinkT = 0; blinkIn = S.blink * (0.5 + Math.random()) }
    let open = 1
    if (blinkT >= 0) { blinkT += dt; open = Math.min(1, Math.abs(blinkT - 0.07) / 0.07); if (blinkT > 0.14) blinkT = -1 }
    for (const e of eyes) e.scale.y = eyeH * Math.max(0.12, open)
  }
}

/**
 * The snowman feels the shaking. While the globe is shaken his twig arms are flung about on springs (left behind by
 * each push, then whipping back), and a sharp jolt pops his hat up off his head to drop back with a bounce. After a
 * hard shake he shivers for a moment — little fast trembles, dying away. Shaken for a long time, he is dizzy when it
 * stops: his head rolls round in loose circles for a few beats before it steadies.
 * `arms` = how far the arms are flung (rad per push); `armSpring` = how quick they swing; `hat` = how high a jolt pops
 * the hat (× the jolt); `shiver` = how much he trembles; `shiverFor` = seconds it lasts; `dizzyAfter` = seconds of
 * shaking before he gets dizzy; `dizzy` = how far his head rolls (rad); `dizzyFor` = seconds it lasts.
 */
export const SNOWMAN_REACT = { arms: 0.9, armSpring: 11, hat: 0.4, shiver: 1, shiverFor: 1.6, dizzyAfter: 2.2, dizzy: 0.16, dizzyFor: 2.6, hatFall: 0.07, hatBack: 0 }
/** (hatFall: how hard a shake (the stir) knocks his hat right off; hatBack: seconds of calm before it hops back on, 0 = never) */
function snowmanReact(body: THREE.Object3D, headG: THREE.Object3D, arms: THREE.Object3D[], hat: THREE.Object3D, scene: THREE.Object3D, bunny: ReturnType<typeof rabbit>) {
  const R = SNOWMAN_REACT
  const armRest = arms.map((a) => a.rotation.z), armA = arms.map(() => 0), armV = arms.map(() => 0)
  const hatY0 = hat.position.y, hatRot0 = hat.rotation.z, bodyX0 = body.position.x
  const off = { on: false, rest: false, calm: 0, back: -1, v: new THREE.Vector3(), spin: new THREE.Vector3(), restRot: new THREE.Euler(), from: new THREE.Vector3(), fromRot: new THREE.Euler(), tmp: new THREE.Vector3(), home: hat.position.clone() }
  let hatUp = 0, hatV = 0, lastTurb = 0, lastPush = 0, peak = 0, bout = 0, sinceRise = 9, shiverT = -1, dizzyT = -1, t = 0
  // the hat only comes off to a shake of yours once he is here: the stir he arrives in (the shake that swapped the
  // scene) has to settle first — so each time the scene comes back, it waits for calm again
  let armed = false, lastSeen = 0, seenFor = 0
  return (dt: number, f: SceneFrame) => {
    const nowS = performance.now() / 1000
    if (nowS - lastSeen > 0.5) { armed = false; seenFor = 0 }
    lastSeen = nowS
    seenFor += Math.min(dt, 0.1)
    // (armed once the stir he arrived in has settled — or, if the shaking simply goes on, after a couple of seconds anyway)
    if (f.turbulence < R.hatFall * 0.5 || seenFor > 2) armed = true
    dt = Math.min(dt, 1 / 30); t += dt
    const turb = f.turbulence, jolt = Math.max(0, turb - lastTurb) / Math.max(dt, 1e-3), dPush = (f.push - lastPush) / Math.max(dt, 1e-3)
    lastTurb = turb; lastPush = f.push
    // arms: left behind by each push, on a spring that overshoots (the far tip lags most)
    const k = R.armSpring * R.armSpring, c = 2 * R.armSpring * 0.28
    arms.forEach((a, i) => {
      const sd = i ? 1 : -1
      // (pushed sideways by the slosh, and flung up or down by each jolt of the stir — the two arms not quite together)
      armV[i] += (-k * armA[i] - c * armV[i] - dPush * R.arms * 0.08 * (1 + 0.25 * sd) + jolt * R.arms * 9 * sd * (Math.sin(t * 9.7 + i) > 0 ? 1 : -0.6)) * dt
      armA[i] = THREE.MathUtils.clamp(armA[i] + armV[i] * dt, -0.9, 0.9)
      a.rotation.z = armRest[i] + armA[i]
    })
    // a hard enough shake knocks the hat clean off: it flies, tumbles, lands in the snow beside him and lies there; after a
    // while of calm it hops back up onto his head
    if (armed && f.handled && !off.on && off.back < 0 && turb > R.hatFall && R.hatFall > 0) { // (only a real shake: not the stir of turning the globe or of him arriving)
      off.on = true; off.rest = false; off.calm = 0
      scene.attach(hat) // (into the scene's own space, where it was)
      bunny.reveal() // (and there, where it sat, a rabbit)
      dispatchEvent(new CustomEvent('sf-secret', { detail: 'E12' })) // (a secret: the snowman's magic)
      const sd = f.push >= 0 ? 1 : -1
      off.v.set(sd * (0.3 + Math.random() * 0.25), 0.8 + Math.random() * 0.3, 0.08 + Math.random() * 0.12)
      off.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, -sd * (6 + Math.random() * 5))
      hatUp = 0; hatV = 0
    }
    if (off.on) {
      if (!off.rest) {
        off.v.y -= 3.2 * dt
        hat.position.addScaledVector(off.v, dt)
        hat.rotation.x += off.spin.x * dt; hat.rotation.y += off.spin.y * dt; hat.rotation.z += off.spin.z * dt
        // (never out through the glass: it knocks against it and drops back inside)
        const flat = Math.hypot(hat.position.x, hat.position.z), maxR = GLOBE.radius * 0.62
        if (flat > maxR) { const s = maxR / flat; hat.position.x *= s; hat.position.z *= s; off.v.x *= -0.4; off.v.z *= -0.4 }
        if (hat.position.y > GLOBE.radius * 0.8) { hat.position.y = GLOBE.radius * 0.8; off.v.y = -Math.abs(off.v.y) * 0.4 }
        const floor = groundHeight(hat.position.x, hat.position.z) + 0.02
        if (hat.position.y < floor) {
          hat.position.y = floor
          if (off.v.y < -0.5) { off.v.y = -off.v.y * 0.3; off.v.x *= 0.5; off.v.z *= 0.5; off.spin.multiplyScalar(0.4) }
          else {
            // it settles on its side, or upside down, the way it came down
            off.rest = true
            const z = hat.rotation.z, side = Math.round(z / (Math.PI / 2)) * (Math.PI / 2)
            off.restRot.set(0, hat.rotation.y, Math.abs(Math.sin(side)) > 0.5 ? side : Math.round(z / Math.PI) * Math.PI)
          }
        }
      } else {
        hat.rotation.x += (0 - hat.rotation.x) * Math.min(1, dt * 8)
        hat.rotation.z += (off.restRot.z - hat.rotation.z) * Math.min(1, dt * 8)
        off.calm = turb < 0.1 ? off.calm + dt : 0
        if (R.hatBack > 0 && off.calm > R.hatBack) {
          // back on: a hop from where it lies to its place on his head
          off.on = false; off.back = 0
          off.from.copy(hat.position); off.fromRot.copy(hat.rotation)
        }
      }
    } else if (off.back >= 0) {
      off.back += dt
      const u = Math.min(1, off.back / 0.7), e = u * u * (3 - 2 * u)
      headG.updateWorldMatrix(true, false)
      const to = headG.localToWorld(off.tmp.set(0, hatY0, 0).add(new THREE.Vector3(off.home.x, 0, off.home.z)))
      scene.worldToLocal(to)
      hat.position.lerpVectors(off.from, to, e)
      hat.position.y += Math.sin(Math.PI * u) * 0.18 // (a hop)
      hat.rotation.set(off.fromRot.x * (1 - e), off.fromRot.y * (1 - e), off.fromRot.z * (1 - e) + Math.PI * 2 * e)
      if (u >= 1) {
        headG.attach(hat)
        hat.position.set(off.home.x, hatY0, off.home.z); hat.rotation.set(0, 0, hatRot0)
        off.back = -1
      }
    } else {
      // hat: popped up by a sudden jolt, falls back under gravity and bounces once or twice on the head
      if (jolt > 0.6 && hatUp <= 0.001 && hatV <= 0) hatV = Math.min(1.2, (0.4 + jolt) * R.hat * 1.5)
      hatV -= 9.8 * dt; hatUp += hatV * dt
      if (hatUp < 0) { hatUp = 0; hatV = hatV < -0.25 ? -hatV * 0.35 : 0 }
      hat.position.y = hatY0 + hatUp
      hat.rotation.z = hatRot0 + hatUp * 1.6 * (lastPush >= 0 ? 1 : -1) // (it tips as it lifts)
    }
    bunny.update(dt)
    // shiver after a hard shake; dizzy after a long one
    // a bout of shaking: it lasts while the stir keeps being pushed up; it is over half a second after the last push
    const shaking = jolt > 0.25 || Math.abs(dPush) > 1.5
    if (shaking) { if (sinceRise > 0.6) { bout = 0; peak = 0 } sinceRise = 0 } else sinceRise += dt
    if (sinceRise < 0.6) { bout += dt; peak = Math.max(peak, turb) }
    else if (bout > 0) {
      // it has just stopped: long → dizzy, hard → a shiver
      if (bout > R.dizzyAfter) dizzyT = 0
      else if (peak > 0.5) shiverT = 0
      bout = 0
    }
    let sx = 0, wobX = 0, wobZ = 0
    if (shiverT >= 0) {
      shiverT += dt
      const e = Math.max(0, 1 - shiverT / R.shiverFor) ** 2
      sx = Math.sin(t * 62) * 0.004 * e * R.shiver
      body.rotation.z = Math.sin(t * 47 + 1) * 0.012 * e * R.shiver
      if (shiverT > R.shiverFor) { shiverT = -1; body.rotation.z = 0 }
    }
    body.position.x = bodyX0 + sx
    if (dizzyT >= 0) {
      dizzyT += dt
      const e = Math.sin(Math.min(1, dizzyT / R.dizzyFor) * Math.PI) ** 0.6 // (rolls in, then out)
      wobX = Math.sin(dizzyT * 5.2) * R.dizzy * e
      wobZ = Math.cos(dizzyT * 5.2) * R.dizzy * e
      if (dizzyT > R.dizzyFor) dizzyT = -1
    }
    headG.rotation.x += wobX
    headG.rotation.z += wobZ
  }
}

/**
 * The woods feel a shake: every pine is set swaying from its foot by the stirring and the slosh, and each settles at
 * its own pace — the tall ones slow and wide, the small ones quick — the big tree in the middle slowest of all.
 * `amount` = how far a shake bends them (rad); `pace` = how quick (×); `settle` = how soon they come to rest (0 rings … 1 none).
 */
export const TREES_SETTLE = { amount: 0.05, pace: 1, settle: 0.12 }
/** a draught blowing through the woods (the train going by): 0 none … 1 full — the trees lean over with it (+: to the right), gusting */
export const TREES_DRAUGHT = { push: 0, lean: 0.14 }
function treesSettle(hero: THREE.Object3D, pines: THREE.InstancedMesh[], pose: { pos: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; lim: number }[][], star: THREE.Object3D) {
  const starOff = star.position.clone().sub(hero.position) // (the star rides the top of the tree)
  const T = TREES_SETTLE
  const heroQ = hero.quaternion.clone(), heroH = hero.scale.y
  // one spring for each tree: lean across (x) and toward us (z), and how fast it is going
  const all = [{ h: heroH, lim: 0.35 }, ...pose.flat().map((p) => ({ h: p.s.y, lim: p.lim }))].map((t, i) => ({ h: t.h, lim: t.lim, ax: 0, az: 0, vx: 0, vz: 0, w: 7 / Math.sqrt(Math.max(0.12, t.h)), k: 0.7 + ((i * 0.618) % 1) * 0.6 }))
  const tilt = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), qq = new THREE.Quaternion()
  let lastTurb = 0, lastPush = 0, moving = false, clock = 0
  return (dt: number, f: SceneFrame) => {
    dt = Math.min(dt, 1 / 30)
    const jolt = Math.max(0, f.turbulence - lastTurb) / Math.max(dt, 1e-3), dPush = (f.push - lastPush) / Math.max(dt, 1e-3)
    lastTurb = f.turbulence; lastPush = f.push
    const kick = (jolt > 0.2 || Math.abs(dPush) > 0.5) ? 1 : 0
    let energy = 0
    clock += dt
    const D = TREES_DRAUGHT
    for (const [i, t] of all.entries()) {
      const w = t.w * T.pace, c = 2 * w * T.settle
      // the draught: it pushes them over toward a lean, gusting — each a little out of step with the next
      if (D.push !== 0) t.vx += w * w * D.push * D.lean * t.k * (0.7 + 0.3 * Math.sin(clock * 6 + i * 1.7)) * dt
      if (kick) { t.vx += (-dPush * 0.02 + (Math.random() - 0.5) * jolt * 0.06) * T.amount * 20 * t.k * dt * 60 / Math.max(1, w * 0.3); t.vz += (Math.random() - 0.5) * jolt * 0.03 * T.amount * 20 * t.k * dt * 60 / Math.max(1, w * 0.3) }
      t.vx += (-w * w * t.ax - c * t.vx) * dt; t.ax = THREE.MathUtils.clamp(t.ax + t.vx * dt, -t.lim, t.lim)
      t.vz += (-w * w * t.az - c * t.vz) * dt; t.az = THREE.MathUtils.clamp(t.az + t.vz * dt, -t.lim, t.lim)
      energy += Math.abs(t.ax) + Math.abs(t.az) + Math.abs(t.vx) * 0.05
    }
    if (energy < 1e-4 && !moving) return
    moving = energy >= 1e-4
    // the big tree
    const H = all[0]
    hero.quaternion.copy(tilt.setFromEuler(e.set(H.az, 0, -H.ax))).multiply(heroQ)
    star.position.copy(starOff).applyQuaternion(tilt).add(hero.position)
    // the pines: their own lean on top of how they stand
    let n = 1
    pines.forEach((im, k) => {
      pose[k].forEach((p, i) => {
        const t = all[n++]
        qq.setFromEuler(e.set(t.az, 0, -t.ax)).multiply(p.q)
        im.setMatrixAt(i, m.compose(p.pos, qq, p.s))
      })
      im.instanceMatrix.needsUpdate = true
    })
  }
}

/**
 * Silhouette forest, composed like the reference painting: a tall ragged pine in the middle with a
 * white star, and tall barbed dead trunks standing all round it — tallest beside and behind it,
 * low in front so the tree itself is never hidden.
 */
export function woods(r: Rand) {
  const g = new THREE.Group()
  const dark = toon('#000000')
  const y0 = groundHeight(0, 0)

  const treeH = 1.22
  const heroMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  heroMat.colorNode = vec3(0)
  const hero = new THREE.Mesh(raggedPineGeometry(r), heroMat)
  hero.scale.setScalar(treeH)
  hero.position.set(0, y0 - 0.02, -0.12)
  hero.rotation.y = r() * 6.28
  g.add(hero)
  const star = starMesh(0.06)
  star.material = glow('#ffffff', 7)
  star.position.set(0, y0 + treeH + 0.03, -0.12)
  g.add(star)
  g.userData.hero = [hero, star] // (the lesson hides the central tree until the first shake: experience.ts)

  // Depth, the way Limbo builds it: what is near is black, what is far is grey. The tone of every
  // trunk is worked out from where it really is in the globe as seen from here — how far behind
  // the middle of the glass — so when the globe is turned, a trunk darkens as it comes round to the
  // front and pales as it goes round to the back.
  const trunkMat = new THREE.MeshBasicNodeMaterial()
  trunkMat.colorNode = (vec3 as any)(smoothstep(-0.15, 1.0, behindMiddle()).pow(1.4).mul(0.3))
  trunkMat.fog = false

  // Nothing may poke out through the glass: a trunk standing at (x, z) can only be as tall as the
  // globe is high above that spot (less a little for its lean and its barbs).
  const GLAS = 0.93 // (the glass, inside, less a hair)
  const fits = (x: number, z: number, foot: number, want: number) =>
    Math.max(0.06, Math.min(want, Math.sqrt(Math.max(0, 0.9 ** 2 - x * x - z * z)) - foot - 0.03))

  // Young pines all round the tree — each one a Christmas tree, tiered and pointed. Tallest nearest it,
  // shorter toward the glass; and across the front, where they would stand between the viewer and
  // the tree, only low ones. (Four shapes, each drawn as one instanced mesh.)
  const N = 34
  const kinds = [0, 1, 2, 3].map(() => raggedPineGeometry(r, 8))
  const at: THREE.Matrix4[][] = kinds.map(() => [])
  const pose: { pos: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; lim: number }[][] = kinds.map(() => [])
  const mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), et = new THREE.Euler()
  for (let i = 0; i < N; i++) {
    const a = ((i + r() * 0.7) / N) * Math.PI * 2 // angle round the tree; 0 = straight in front
    const facing = Math.cos(a) // 1 in front … −1 behind
    let d = 0.24 + r() ** 0.8 * (GLOBE.groundRadius * 0.97 - 0.24) // out to the very edge of the floor, by the glass
    const open = THREE.MathUtils.smoothstep(facing, 0.25, 0.8) // how much it would be in the way
    const wantK = (0.82 + r() * 0.3) * (1 - open * 0.8)
    // (its branches spread too: its widest tier — 0.28 of its height out from the trunk, a third of the way up — must
    //  stay inside the glass as well, so a tree by the edge is drawn in until they do)
    let x = 0, z = 0, foot = 0, h = 0, lim = 0.35
    for (let k = 0; k < 4; k++) {
      x = Math.sin(a) * d
      z = -0.12 * (1 - d / GLOBE.groundRadius) + Math.cos(a) * d
      foot = groundHeight(x, z) - 0.03
      h = fits(x, z, foot, (1.16 - (d - 0.24) * 0.9) * wantK * 0.72) // (lower than the tree in the middle, which must stand out)
      const R = (y: number) => Math.sqrt(Math.max(0, GLAS ** 2 - y * y)), r0 = Math.hypot(x, z)
      const over = r0 + 0.28 * h - R(foot + 0.35 * h)
      if (over <= 0) {
        // how far it may lean when shaken before its widest tier or its tip touches the glass
        const roomW = R(foot + 0.35 * h) - r0 - 0.28 * h, roomT = R(foot + h) - r0
        lim = THREE.MathUtils.clamp(Math.min(Math.asin(Math.min(1, roomW / (0.35 * h))), Math.asin(Math.min(1, Math.max(0, roomT) / h))), 0.03, 0.35)
        break
      }
      d = Math.max(0.24, d - over - 0.005)
    }
    qt.setFromEuler(et.set((r() - 0.5) * 0.06, r() * 6.28, -Math.sin(a) * (0.01 + r() * 0.03))) // leaning a touch outward
    // (as wide as it is tall allows: a Christmas tree's proportions at every height)
    at[i % kinds.length].push(mt.clone().compose(new THREE.Vector3(x, foot, z), qt, new THREE.Vector3(h * 0.85, h, h * 0.85)))
    pose[i % kinds.length].push({ pos: new THREE.Vector3(x, foot, z), q: qt.clone(), s: new THREE.Vector3(h * 0.85, h, h * 0.85), lim })
  }
  const pines: THREE.InstancedMesh[] = []
  kinds.forEach((geo, k) => {
    const im = new THREE.InstancedMesh(geo, trunkMat, at[k].length)
    at[k].forEach((m, i) => im.setMatrixAt(i, m))
    im.instanceMatrix.needsUpdate = true
    g.add(im)
    pines.push(im)
  })
  g.userData.update = treesSettle(hero, pines, pose, star)

  // low grass along the mound (one merged mesh)
  const blades: THREE.BufferGeometry[] = []
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  for (let i = 0; i < 160; i++) {
    const p = spot(r, GLOBE.groundRadius * 0.85, 0.12)
    const h = 0.03 + r() * r() * 0.07
    const blade = new THREE.ConeGeometry(0.003 + r() * 0.002, h, 3, 1)
    blade.translate(0, h / 2, 0)
    q.setFromEuler(e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7))
    blade.applyMatrix4(m4.compose(new THREE.Vector3(p.x, p.y - 0.01, p.z), q, new THREE.Vector3(1, 1, 1)))
    blades.push(blade)
  }
  g.add(new THREE.Mesh(mergeGeometries(blades)!, dark))
  blades.forEach((b) => b.dispose())

  // More rows of thinner trunks toward one side of the floor, with a sheet of fog hanging between
  // the rows. Because the rows really are at different depths, they slide against each other
  // whenever the globe turns or tilts.
  const rows: { z: number; n: number; thin: number; tall: number }[] = [
    { z: -0.38, n: 6, thin: 0.85, tall: 1.0 },
    { z: -0.56, n: 7, thin: 0.7, tall: 0.95 },
    { z: -0.72, n: 7, thin: 0.55, tall: 0.85 },
  ]
  const trunks: THREE.BufferGeometry[] = []
  for (const row of rows) {
    const half = Math.sqrt(Math.max(0.05, GLOBE.groundRadius ** 2 - row.z ** 2)) * 0.95 // (the row ends where the snow floor does)
    for (let i = 0; i < row.n; i++) {
      const x = ((i + 0.5) / row.n - 0.5) * 2 * half + (r() - 0.5) * 0.09
      const z = row.z + (r() - 0.5) * 0.06
      const t = new THREE.Mesh(barbedTrunkGeometry(r), trunkMat)
      t.scale.set(row.thin, fits(x, z, GLOBE.groundY - 0.03, row.tall * (0.75 + r() * 0.45)), row.thin)
      t.position.set(x, GLOBE.groundY - 0.03, z)
      t.rotation.set(0, r() * 6.28, (r() - 0.5) * 0.12)
      t.updateMatrix(); trunks.push(t.geometry.applyMatrix4(t.matrix))
    }
  }
  // (the back rows never move on their own: all their trunks one draw)
  g.add(new THREE.Mesh(mergeGeometries(trunks)!, trunkMat))
  for (const [z, amount, seed] of [[-0.27, 0.2, 1], [-0.47, 0.24, 2], [-0.64, 0.28, 3]] as const) g.add(fogSheet(z, amount, seed))

  return g
}
