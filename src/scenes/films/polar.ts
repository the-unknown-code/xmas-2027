/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { step, normalize, positionView, reflect, screenUV, float, mix, normalView, positionLocal, smoothstep, texture, time, uniform, uv, vec2, vec3, instanceIndex, sin } from 'three/tsl'
import { noiseAny, texNoise } from '../../render/noise'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ktx } from '../../assets/ktx'
import { starMesh } from '../props'
import { type Rand, reflectFrom, tinMaterial } from '../shared'

/**
 * The conductor's cap that drops onto the top of the globe in the Polar Express scene: a peaked
 * railway cap — the crown of dark cloth flaring a little to its flat top, a braided band, a glossy
 * visor, and a metal badge on the front that reads CONDUCTOR. (A plain conductor's cap: no name on it.)
 */
export function conductorCap() {
  const g = new THREE.Group()
  const cloth = new THREE.MeshBasicNodeMaterial()
  {
    const n = normalView, v = normalize(positionView)
    const rim = float(1).sub(n.dot(v.negate()).abs()).pow(2)
    const weave = noiseAny(positionLocal.mul(140)).mul(0.5).add(0.5)
    cloth.colorNode = vec3(0.02).add(vec3(0.09).mul(rim)).mul(weave.mul(0.3).add(0.85))
    cloth.side = THREE.DoubleSide
    cloth.fog = false
  }
  const R = 0.27, Rt = 0.3, Hc = 0.19
  // the crown, its flat top and the soft roll at its edge
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(Rt, R, Hc, 64, 1, true).translate(0, Hc / 2, 0), cloth))
  g.add(new THREE.Mesh(new THREE.CircleGeometry(Rt, 64).rotateX(-Math.PI / 2).translate(0, Hc, 0), cloth))
  g.add(new THREE.Mesh(new THREE.TorusGeometry(Rt - 0.008, 0.014, 10, 64).rotateX(Math.PI / 2).translate(0, Hc - 0.004, 0), cloth))
  // the lining across its open foot: closed, so as it turns over in a jump it is never seen through
  g.add(new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(Math.PI / 2).translate(0, 0.002, 0), cloth))
  // the braided band round its foot
  const braid = new THREE.MeshBasicNodeMaterial()
  {
    const ang = positionLocal.x.div(R)
    const ridges = ang.mul(90).add(positionLocal.y.mul(260)).sin().mul(0.5).add(0.5)
    const n = normalView, v = normalize(positionView)
    const facing = n.dot(v.negate()).abs()
    braid.colorNode = vec3(0.05).add(vec3(0.16).mul(ridges.pow(2)).mul(facing))
    braid.fog = false
    braid.side = THREE.DoubleSide // (seen from inside too, as it turns over in a jump)
  }
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 0.065, 64, 1, true).translate(0, 0.034, 0), braid))
  // the visor: a stiff, glossy peak, curving down in front
  const visorGeo = new THREE.CylinderGeometry(R + 0.17, R + 0.004, 0.06, 48, 1, true, -1.05, 2.1)
  visorGeo.translate(0, -0.02, 0.0)
  const vp = visorGeo.attributes.position
  for (let i = 0; i < vp.count; i++) {
    const x = vp.getX(i), z = vp.getZ(i)
    const out = Math.max(0, Math.hypot(x, z) - R) / 0.17
    vp.setY(i, vp.getY(i) - out * out * 0.03)
  }
  visorGeo.computeVertexNormals()
  const visor = new THREE.Mesh(visorGeo, tinMaterial(0.82))
  visor.material.side = THREE.DoubleSide
  g.add(visor)
  // the lettering: raised gold "CONDUCTOR" across the front of the crown — bare letters, no plate.
  // Polished metal (grey here, like everything), embossed: the top edge of each stroke catches the light
  {
    const c = document.createElement('canvas')
    c.width = 1024; c.height = 192
    const x = c.getContext('2d')!
    x.fillStyle = '#fff'
    x.font = 'bold 150px Georgia, "Times New Roman", serif'
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillText('CONDUCTOR', 512, 104, 990)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.NoColorSpace
    tex.anisotropy = 4
    const lerpR = (f: number) => R + (Rt - R) * f // (the crown's radius that far up: it flares)
    const metal = tinMaterial(0)
    const at = uv(), d = vec2(0, 1 / 192 * 3)
    const m = (texture as any)(tex, at).a
    // (the emboss: lighter where the letter's edge faces up, darker where it faces down)
    const slope = (texture as any)(tex, at.add(d)).a.sub((texture as any)(tex, at.sub(d)).a)
    metal.colorNode = (metal.colorNode as any).mul(1.35).add(0.12).add(slope.mul(0.45))
    metal.opacityNode = m
    metal.alphaTest = 0.5
    metal.side = THREE.DoubleSide
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(lerpR(0.6 + 0.085 / 2 / Hc) + 0.005, lerpR(0.6 - 0.085 / 2 / Hc) + 0.005, 0.085, 48, 1, true, -0.62, 1.24), metal)
    badge.position.y = Hc * 0.6
    g.add(badge)
  }
  return g
}

/** the ticket coloured by hand (once the Méliès print has been, E35: the moon's cord pulled in the Polar Express) — its
 *  own grey print washed in gold watercolour, bronze in the darks to pale gold in the lights: how much colour, how long
 *  it takes to come (s), how big the blots are (more = smaller), how dark their wet edges dry. `k`: how far in it is */
export const TICKET_GOLD = { strength: 0.9, fadeIn: 1.5, blots: 5, edge: 0.5, k: uniform(0), blotsU: uniform(5), edgeU: uniform(0.5), obj: null as THREE.Object3D | null }

/** the ticket's own colours (the printed ticket as it really is: gold, its holly green and red), the same picture as
 *  polar-ticket.ktx2 laid out the same way — read only once the ticket is gilded (loaded with the scene) */
let goldTex: THREE.Texture | null = null
const goldTexture = () => (goldTex ??= ktx('polar-ticket-colour'))

/** the golden ticket's foil: how much it mirrors, how strong its holographic sheen, its highlights, and the tiny relief of its embossing */
export const FOIL = { reflect: uniform(0.4), holo: uniform(0.3), shine: uniform(1.0), relief: uniform(0.35) }

/**
 * A gold-foil ticket, in black and white: the printed ticket itself (polar-ticket.png — its two
 * faces, in grey) with a foil laid over it. The bright, gilded parts mirror the picture round the
 * globe and carry a holographic sheen — fine bands of light that slide across as the angle changes —
 * and a faint relief taken from the print itself lets the embossing catch the light. `half`: which
 * face (0 = back, the lower half of the picture; 1 = front, the upper half).
 */
/** `holes`: the BELIEVE punched right through it — its picture (red: a hole, blue: when it comes), and where it lies on
 *  the ticket (centre, size, tilt, in the ticket's own measure; `flip` for the back, whose across runs the other way) */
export type Holes = { tex: THREE.Texture; Wt: number; Ht: number; cx: number; cy: number; w: number; h: number; tilt: number; flip: boolean }
export function foilMaterial(tex: THREE.Texture, half: number, holes?: Holes) {
  const m = new THREE.MeshBasicNodeMaterial()
  const t = vec2(uv().x, uv().y.mul(0.5).add(half * 0.5)), e = 1 / 1024 // (the picture holds the front in its upper half, the back in its lower)
  const lum = (o: any) => (texture as any)(tex, t.add(o)).r
  const c = (texture as any)(tex, t)
  const dx = lum(vec2(e, 0)).sub(lum(vec2(-e, 0))), dy = lum(vec2(0, e)).sub(lum(vec2(0, -e)))
  const n = normalize(normalView.add(vec3(dx.negate(), dy.negate(), 0).mul(FOIL.relief)))
  const v = normalize(positionView)
  const r = reflect(v, n)
  const env = reflectFrom ? (reflectFrom(screenUV.add(vec2(r.x, r.y.negate()).mul(0.5)).clamp(0.002, 0.998)) as any) : vec3(0.5)
  const foil = smoothstep(0.32, 0.75, c.r) // (the gilded parts: the bright of the print)
  // the holographic sheen: thin bands of light that run across the foil and slide with the view
  const ph = r.x.mul(9).add(r.y.mul(5)).add(uv().x.mul(26)).add(uv().y.mul(11))
  const bands = ph.sin().mul(0.5).add(0.5).pow(6).add(ph.mul(2.7).add(1.3).sin().mul(0.5).add(0.5).pow(10).mul(0.6))
  const K = normalize(vec3(-0.5, 0.65, 0.6)), Lb = normalize(vec3(0.2, 0.4, -1))
  const spec = r.dot(K).max(0).pow(40).mul(1.3).add(r.dot(Lb).max(0).pow(70).mul(1.8)).mul(FOIL.shine)
  const fres = float(0.75).add(float(0.25).mul(n.dot(v.negate()).max(0).oneMinus().pow(4)))
  const base = vec3(smoothstep(0.12, 0.88, c.r).mul(TICKET.bright)) // (the print, its contrast lifted: gold on gold reads faint in grey)
  const mirror = env.mul(1.4).mul(c.r.mul(0.6).add(0.5))
  const col = mix(base, mirror, foil.mul(FOIL.reflect)).add(vec3(bands.mul(foil).mul(FOIL.holo).mul(0.5))).add(vec3(spec).mul(foil))
  const lit = col.mul(fres)
  { // gold by hand: the ticket's own colours (gold, the holly's green and red) laid over its grey, in blots of
    // warmer and cooler gold that sit a little off the print, their edges darker where they dried
    const G = TICKET_GOLD
    const ramp = (texture as any)(goldTexture(), t).rgb // (its own colours, from the real ticket)
    const at = vec3(uv().x.mul(G.blotsU).mul(2.7), uv().y.mul(G.blotsU), float(half * 7 + 2))
    const n1 = texNoise(at), n2 = texNoise(at.mul(1.8).add(vec3(4, 0, 0)))
    const warm: any = mix(ramp, ramp.mul(vec3(1.06, 0.95, 0.8)), smoothstep(-0.2, 0.2, n2))
    const tint = warm.div(warm.dot(vec3(0.2126, 0.7152, 0.0722)).max(0.02))
    const rim = smoothstep(0.08, 0.0, n1.abs()).mul(G.edgeU).mul(0.35)
    const grey = vec3(lit.dot(vec3(0.2126, 0.7152, 0.0722)))
    // (mostly the print's own colour as it is, lit a little by the foil's shine; less of it carried by the foil's greys, which over-colour)
    const own = mix(ramp.mul(1.12), grey.mul(tint), 0.3).add(vec3(1, 0.85, 0.5).mul(grey.x.sub(0.85).max(0)))
    m.colorNode = mix(lit, own.mul(float(1).sub(rim)), G.k)
  }
  m.opacityNode = c.a
  if (holes) { // (punched through: where a hole has come, nothing — the water and what is behind show through)
    const H = holes, cs = Math.cos(-H.tilt), sn = Math.sin(-H.tilt)
    const px = uv().x.sub(0.5).mul(H.flip ? -H.Wt : H.Wt).sub(H.cx), py = uv().y.sub(0.5).mul(H.Ht).sub(H.cy)
    const bu = px.mul(cs).sub(py.mul(sn)).div(H.w).add(0.5), bv = px.mul(sn).add(py.mul(cs)).div(H.h).add(0.5)
    const inside = step(0, bu).mul(step(bu, 1)).mul(step(0, bv)).mul(step(bv, 1)) // (only where the word lies)
    const p = (texture as any)(H.tex, vec2(bu.clamp(0, 1), bv.clamp(0, 1)))
    const ord = p.b, k = TICKET.believe.mul(1.06)
    const shown = smoothstep(ord, ord.add(0.03), k).mul(inside)
    const hole = smoothstep(0.45, 0.6, p.r).mul(shown)
    m.opacityNode = c.a.mul(float(1).sub(hole))
    // (each hole's rim, pressed dark round its edge, and a flash as it opens — in the ticket itself, so it bends with it)
    const fresh = smoothstep(ord.add(0.16), ord.add(0.02), k).mul(shown)
    const rim = p.g.mul(float(1).sub(smoothstep(0.4, 0.6, p.r))).mul(shown)
    m.colorNode = mix(m.colorNode as any, vec3(TICKET.rimTone.mul(1.25).add(fresh.mul(3))), rim)
  }
  m.alphaTest = 0.5
  m.fog = false
  return m
}

/**
 * The Polar Express secret: the golden ticket standing in the snow, turning slowly to and fro — its
 * front ("Round trip") one side, its back (the engine) the other — in black and white foil.
 */
/** the ticket: how wide (next time the scene is built), how far it turns to and fro (rad), how bright its print */
/** (lag: how slowly the ticket catches up when the globe is turned or shaken — it floats in glycerine; s, 0 = none) */
/** (room: how far into the glass the ticket may reach as it is shaken — 1 = to the glass itself) */
/** (rimTone: the BELIEVE holes' pressed rims — 0 = black, 1 = white) */
/** (bend: how much it bows, held back at its ends by the water, as the globe is spun — 0 = stays flat) */
export const TICKET = { bend: 0.5, lag: 0.6, width: 1.5, swing: 0.32, bright: uniform(1.4), believe: uniform(0), believeAt: 0, believeSize: 1.3, believeDot: 1, believeTilt: -7, rimTone: uniform(0), room: 0.9 }

const BELIEVE = 'BELIEVE'
/** the word punched into the ticket, letter by letter (TICKET.believe 0 … 1 brings them in): each letter a hole
 *  cut clean through the foil, a bright punched rim round it. Cut out, not blended (the inside of the globe is drawn in
 *  a pass that skips see-through things). */
function believeWord(Wt: number, Ht: number) {
  const c = document.createElement('canvas'), N = BELIEVE.length
  c.width = 1024; c.height = 192
  const x = c.getContext('2d')!, cell = c.width / N
  // each letter is a single stroke of punched holes, like a conductor's hole-punch: paths in a 1-tall box
  // (x from 0 to the letter's width), dots set at even steps along them, each a little off true by hand
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => (t: number) => { const a = a0 + (a1 - a0) * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92] }
  const line = (x0: number, y0: number, x1: number, y1: number) => (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]
  const LET: Record<string, { w: number; paths: [(t: number) => number[], number][] }> = {
    B: { w: 0.62, paths: [[line(0, 0, 0, 1), 1], [line(0, 0, 0.32, 0), 0.32], [arc(0.32, 0.24, 0.24, -Math.PI / 2, Math.PI / 2), 0.75], [line(0.32, 0.48, 0, 0.48), 0.32], [line(0.36, 0.48, 0.02, 0.48), 0], [arc(0.36, 0.74, 0.26, -Math.PI / 2, Math.PI / 2), 0.82], [line(0.36, 1, 0, 1), 0.36]] },
    E: { w: 0.55, paths: [[line(0, 0, 0, 1), 1], [line(0, 0, 0.55, 0), 0.55], [line(0, 0.5, 0.45, 0.5), 0.45], [line(0, 1, 0.55, 1), 0.55]] },
    L: { w: 0.52, paths: [[line(0, 0, 0, 1), 1], [line(0, 1, 0.52, 1), 0.52]] },
    I: { w: 0.05, paths: [[line(0, 0, 0, 1), 1]] },
    V: { w: 0.66, paths: [[line(0, 0, 0.33, 1), 1.05], [line(0.33, 1, 0.66, 0), 1.05]] },
  }
  const H = 132, top = (c.height - H) / 2, step = 0.2 * TICKET.believeDot, rad = H * 0.082 * TICKET.believeDot
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5)
  const holes: number[][] = []
  for (let i = 0; i < N; i++) {
    const L = LET[BELIEVE[i]], x0 = cell * (i + 0.5) - (L.w * H) / 2
    const placed: number[][] = []
    for (const [f, len] of L.paths) {
      if (len <= 0) continue
      const n = Math.max(1, Math.round(len / step))
      for (let j = 0; j <= n; j++) {
        const [u, v] = f(j / n), px = x0 + u * H, py = top + v * H
        if (placed.some(([qx, qy]) => Math.hypot(qx - px, qy - py) < step * H * 0.7)) continue // (corners: no double punch)
        placed.push([px + rnd() * rad * 0.35, py + rnd() * rad * 0.35])
      }
    }
    holes.push(...placed)
  }
  // when each hole appears (0 … 1, in blue): a sweep from left to right, loosened a little, so they come in as if by magic
  const order = holes.map(([px]) => Math.min(1, Math.max(0, (px / c.width) * 0.85 + (rnd() + 0.5) * 0.15)))
  // green: the rim (a little wider than each hole), red: the holes themselves
  holes.forEach(([px, py], h) => { x.fillStyle = `rgb(0,255,${Math.round(order[h] * 255)})`; x.beginPath(); x.arc(px, py, rad * 1.3, 0, Math.PI * 2); x.fill() })
  x.globalCompositeOperation = 'lighter'; x.fillStyle = '#ff0000'
  for (const [px, py] of holes) { x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill() }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.NoColorSpace
  // (no plane of its own: the ticket's two faces read this picture and are punched through by it — see foilMaterial)
  const w = Wt * 0.62 * TICKET.believeSize
  const punched: Holes = { tex, Wt, Ht, cx: 0, cy: -Ht * TICKET.believeAt, w, h: w * (192 / 1024), tilt: (TICKET.believeTilt * Math.PI) / 180, flip: false }
  return { holes: punched }
}
export function polar(_r: Rand) {
  const g = new THREE.Group()
  const tex = ktx('polar-ticket')
  const Wt = TICKET.width, Ht = Wt * (353 / 958)
  const ticket = new THREE.Group()
  const word = believeWord(Wt, Ht) // (BELIEVE: punched right through both faces, its rims on the front)
  g.userData.textures = [...(((g.userData.textures as THREE.Texture[] | undefined) ?? [])), word.holes.tex] // (freed with the scene: see disposeScene)
  const front = new THREE.Mesh(new THREE.PlaneGeometry(Wt, Ht, 24, 1), foilMaterial(tex, 1, word.holes)) // (strips across: it can bend as it is turned)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(Wt, Ht, 24, 1), foilMaterial(tex, 0, { ...word.holes, flip: true }))
  back.rotation.y = Math.PI
  ticket.add(front, back) // (the word is in the ticket's own faces: punched through, rims and all — nothing laid over it)
  // floating in the water, in the middle of the globe
  ticket.position.set(0, 0.05, 0)
  TICKET_GOLD.obj = front // (where it is on screen: only there does the gold come through the grey grade)
  g.add(ticket)
  // it drifts: turning slowly to and fro so the foil catches the light, bobbing and tipping a little
  const t0 = performance.now()
  // (in the glycerine it does not turn or move with the glass at once: it is left behind, and catches up slowly — the
  //  globe's own turn and travel, as seen in the world, followed through a lag)
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), wp = new THREE.Vector3(), lagP = new THREE.Vector3(), off = new THREE.Vector3()
  let lagYaw = NaN, lastYaw = 0, last = t0, bow = 0
  // (bowing: each plane's own x across it, kept, and its z moved by how far it is from the middle)
  const flat = [front, back].map((m) => Float32Array.from((m.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array))
  const bend = (b: number) => [front, back].forEach((m, i) => {
    const pos = m.geometry.attributes.position as THREE.BufferAttribute, a = pos.array as Float32Array, f = flat[i], hw = Wt / 2
    for (let v = 0; v < pos.count; v++) { const x = f[v * 3] / hw; a[v * 3 + 2] = (i ? -1 : 1) * b * Wt * x * x }
    pos.needsUpdate = true
  })
  front.onBeforeRender = () => {
    const now = performance.now(), t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now
    g.getWorldQuaternion(q); e.setFromQuaternion(q)
    let yaw = e.y; while (yaw - lastYaw > Math.PI) yaw -= Math.PI * 2; while (yaw - lastYaw < -Math.PI) yaw += Math.PI * 2; lastYaw = yaw // (unwound: whole turns kept)
    g.getWorldPosition(wp)
    if (Number.isNaN(lagYaw)) { lagYaw = yaw; lagP.copy(wp) }
    const k = TICKET.lag > 0 ? 1 - Math.exp(-dt / TICKET.lag) : 1
    lagYaw += (yaw - lagYaw) * k; lagP.lerp(wp, k)
    ticket.rotation.y = Math.sin(t * 0.45) * TICKET.swing + (lagYaw - yaw) // (held back by the water as the glass turns)
    { // (and bowed by it, its ends dragging behind as it is spun — easing back flat)
      const want = THREE.MathUtils.clamp((yaw - lagYaw) * TICKET.bend, -0.25, 0.25)
      const nb = bow + (want - bow) * (1 - Math.exp(-dt * 6))
      if (Math.abs(nb - bow) > 1e-4 || (nb !== 0 && Math.abs(nb) < 1e-4)) { bow = Math.abs(nb) < 1e-4 ? 0 : nb; bend(bow) }
    }
    ticket.rotation.z = Math.sin(t * 0.31) * 0.06
    ticket.rotation.x = Math.sin(t * 0.37 + 1) * 0.12
    const sc = g.getWorldScale(off).x || 1
    off.copy(lagP).sub(wp).applyQuaternion(q.invert()).divideScalar(sc) // (and as it is shaken: left behind — in the globe's own frame and units)
    { // (never through the glass: whichever way it is turned its ends reach half its width (and its bow) from where it is)
      const hw = Wt / 2 + Math.abs(bow) * Wt, R = TICKET.room
      const side = Math.max(0, R - hw), h = Math.hypot(off.x, off.z)
      if (h > side) { off.x *= side / h; off.z *= side / h }
      const up = Math.max(0, Math.sqrt(Math.max(0, R * R - hw * hw)) - Ht / 2 - 0.1)
      off.y = THREE.MathUtils.clamp(off.y, -up, up)
    }
    ticket.position.set(off.x, 0.05 + Math.sin(t * 0.6) * 0.05 + off.y, off.z)
  }
  g.add(festoons())
  return g
}

/** debug: the Polar Express scene's festoons of lights under the top of the glass */
export const FESTOON = { swags: 6, bulbs: 11, ring: 0.64, height: 0.6, sag: 0.15, star: 0.07 }

/**
 * Festoons, as strung across the station in the film: strings of small lamps looped from point to
 * point round the top of the glass, each loop sagging between them, and a star at every point
 * where two meet. The wire is dark, the lamps bright (each twinkling a little, out of step), the stars lit.
 */
export function festoons() {
  const F = FESTOON, g = new THREE.Group()
  const at = (a: number, y: number) => new THREE.Vector3(Math.sin(a) * F.ring, y, Math.cos(a) * F.ring)
  const wires: THREE.BufferGeometry[] = []
  const bulbsAt: THREE.Vector3[] = []
  for (let i = 0; i < F.swags; i++) {
    const a0 = (i / F.swags) * Math.PI * 2, a1 = ((i + 1) / F.swags) * Math.PI * 2
    const pts: THREE.Vector3[] = []
    for (let k = 0; k <= 16; k++) {
      const t = k / 16
      // (the loop hangs a little inward as it sags, as a real one would, away from the glass)
      const a = a0 + (a1 - a0) * t, dip = 4 * t * (1 - t)
      const r = F.ring * (1 - 0.12 * dip)
      pts.push(new THREE.Vector3(Math.sin(a) * r, F.height - F.sag * dip, Math.cos(a) * r))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    wires.push(new THREE.TubeGeometry(curve, 40, 0.0035, 4, false))
    for (let b = 1; b < F.bulbs; b++) bulbsAt.push(curve.getPointAt(b / F.bulbs))
    // the star where this loop meets the next
    const star = starMesh(F.star)
    star.position.copy(at(a0, F.height + 0.01))
    star.rotation.y = a0 // (facing outward, flat to the glass)
    g.add(star)
  }
  const wire = new THREE.Mesh(mergeGeometries(wires), new THREE.MeshBasicNodeMaterial({ color: 0x151515 }))
  g.add(wire)
  for (const w of wires) w.dispose()
  const lamp = new THREE.MeshBasicNodeMaterial()
  lamp.colorNode = vec3(1.2).mul(sin(time.mul(2.2).add(float(instanceIndex).mul(2.39))).mul(0.18).add(0.82))
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 8, 6), lamp, bulbsAt.length)
  const m = new THREE.Matrix4()
  bulbsAt.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y - 0.008, p.z)))
  bulbs.instanceMatrix.needsUpdate = true
  g.add(bulbs)
  return g
}
