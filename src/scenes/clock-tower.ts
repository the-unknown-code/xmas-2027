import * as THREE from 'three/webgpu'
import { attribute, float, mix, normalView, sin, smoothstep, step, texture, time, uniform, uv, vec3 } from 'three/tsl'
import { GLOBE, groundHeight } from '../core/dims'
import { glow, toon } from '../render/materials'
import { type Rand, GEO, mesh, ring } from './shared'
import { mergeByMaterial } from '../render/merge-by-material'

/** the town square: the clock's stopped time (hours, minutes), the hall's size, how much snow lies on its ledges and
 *  roof, how far the cable sags, how many trees stand round the square, and the angle the fire trails run at (degrees
 *  from straight across: they cross the square on a diagonal) */
/** the town hall's colours, changeable while it runs: stone (columns, pediment, cornices), the snow on its ledges,
 *  the brick (a tint over its picture), the dark trim (clock rim, door frame), the lamppost, and how much its faces
 *  are shaded by the way they turn (0 flat … 1 strongly) */
export const HALL_LOOK = { stone: uniform(new THREE.Color('#8e8b85')), snow: uniform(new THREE.Color('#c9c9c7')), brick: uniform(new THREE.Color('#6a5f58')), trim: uniform(new THREE.Color('#2a2a2e')), post: uniform(new THREE.Color('#7a7a80')), shade: uniform(0.45) }
/** the fire after the jump (88): how tall and wide the flames stand (globe units), how much smoke and how many embers,
 *  how long the trails burn full before they die down (s) */
export const FIRE_LOOK = { height: 0.24, width: 0.062, smoke: 1, embers: 1, burn: 2.5 }
export const CLOCK_TOWER = { hour: 10, minute: 4, size: 1.3, snow: 0.75, sag: 0.035, post: 0.75, trees: 4, angle: 38 }

/** a brick wall's picture: courses of brick in running bond, mortar between (repeats) */
function brickTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = '#6e6a66'; x.fillRect(0, 0, 128, 128)
  for (let row = 0; row < 16; row++) for (let col = -1; col < 5; col++) {
    const off = row % 2 ? 16 : 0, v = 150 + ((row * 7 + col * 13) % 5) * 9
    x.fillStyle = `rgb(${v},${v - 4},${v - 10})`; x.fillRect(col * 32 + off + 1, row * 8 + 1, 30, 6)
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** a clock face (a pale dial, Roman-style marks as strokes, the hands stopped at the given time) */
function clockFace(hour: number, minute: number) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#ece8de'; x.beginPath(); x.arc(128, 128, 122, 0, Math.PI * 2); x.fill()
  x.strokeStyle = '#151515'; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 117, 0, Math.PI * 2); x.stroke()
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.lineWidth = i % 3 ? 4 : 8; x.beginPath(); x.moveTo(128 + Math.sin(a) * 88, 128 - Math.cos(a) * 88); x.lineTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); x.stroke() }
  const hand = (a: number, len: number, w: number) => { x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); x.stroke() }
  hand((((hour % 12) + minute / 60) / 12) * Math.PI * 2, 56, 11)
  hand((minute / 60) * Math.PI * 2, 86, 7)
  x.fillStyle = '#151515'; x.beginPath(); x.arc(128, 128, 9, 0, Math.PI * 2); x.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/**
 * A town square in the snow, with its old town hall: a brick building of two storeys in the classical style — pale
 * stone plinth, cornice and window surrounds — with a portico of four fluted columns before its door, up a flight of
 * steps, under a triangular pediment that holds the clock, stopped. Snow lies along the cornices and on the pediment.
 * Before it an iron lamppost, lit, and a wire from the top of the pediment down to the lamp. (Spin the globe here and
 * a speed readout comes up.)
 */
export function clockTower(r: Rand) {
  const g = new THREE.Group()
  const C = CLOCK_TOWER
  const y0 = groundHeight(0, -0.1)
  const brickTex = brickTexture(), faceTex = clockFace(C.hour, C.minute)
  brickTex.repeat.set(6, 3)
  // (its own light, softly shaded by which way each face turns: a pale classical front that reads as stone and brick
  // in black and white, not a dark cut-out against the glow behind it)
  const L = HALL_LOOK
  const shade = (c: any) => c.mul(mix(float(1), normalView.z.abs().mul(0.55).add(normalView.y.max(0).mul(0.25)).add(0.45), L.shade))
  const brick = new THREE.MeshBasicNodeMaterial(); brick.colorNode = shade(texture(brickTex).rgb.mul(L.brick).mul(1.6))
  const flat = (c: any) => { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = shade(c); return m }
  const stone = flat(L.stone), stoneSnow = flat(L.snow)
  const dark = flat(L.trim), iron = toon('#18181a', { gloss: 0.6 })
  const lit = glow('#ffd9a0', 1.5)
  const hall = new THREE.Group()
  hall.position.set(0, y0 - 0.01, -0.14)
  hall.scale.setScalar(C.size)
  g.add(hall)
  const W = 0.84, D = 0.3, H = 0.38, base = 0.05
  // the plinth, the brick body, the cornice (two bands) and the flat roof
  hall.add(mesh(GEO.box, stone, [W + 0.04, base, D + 0.04], [0, base / 2, 0]))
  hall.add(mesh(GEO.box, brick, [W, H, D], [0, base + H / 2, 0]))
  hall.add(mesh(GEO.box, stone, [W + 0.03, 0.022, D + 0.03], [0, base + H * 0.52, 0])) // (the string course between the floors)
  hall.add(mesh(GEO.box, stoneSnow, [W + 0.05, 0.035, D + 0.05], [0, base + H + 0.017, 0]))
  hall.add(mesh(GEO.box, stoneSnow, [W + 0.02, 0.02, D + 0.02], [0, base + H + 0.045, 0]))
  // the windows on the wings, two storeys: stone surrounds with a little pediment or cap, the lower ones lit
  for (const sx of [-1, 1]) for (const wx of [0.25, 0.36]) for (const wy of [base + H * 0.27, base + H * 0.76]) {
    const xw = sx * wx, zf = D / 2 + 0.002
    hall.add(mesh(GEO.box, stone, [0.068, 0.11, 0.008], [xw, wy, zf]))
    hall.add(mesh(GEO.box, lit, [0.048, 0.088, 0.006], [xw, wy, zf + 0.004]))
    hall.add(mesh(GEO.box, stone, [0.08, 0.014, 0.016], [xw, wy + 0.064, zf + 0.004]))
  }
  // the portico: a stone floor up three steps, four fluted columns with capitals, the entablature and the pediment
  const PW = 0.44, PZ = D / 2 + 0.1, colH = H * 0.86
  for (let i = 0; i < 3; i++) hall.add(mesh(GEO.box, stone, [PW + 0.12 - i * 0.04, 0.018, 0.2 - i * 0.04], [0, 0.009 + i * 0.018, D / 2 + 0.1 + 0.05 - i * 0.02]))
  hall.add(mesh(GEO.box, stone, [PW + 0.04, base, 0.14], [0, base / 2, D / 2 + 0.07]))
  const fluted = new THREE.CylinderGeometry(0.022, 0.025, colH, 16)
  { const p = fluted.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 - 0.07 * Math.max(0, Math.cos(a * 8)); p.setX(i, x * k); p.setZ(i, z * k) } fluted.computeVertexNormals() }
  for (const cx of [-0.17, -0.06, 0.06, 0.17]) {
    const col = new THREE.Mesh(fluted, stone); col.position.set(cx, base + colH / 2, PZ); hall.add(col)
    hall.add(mesh(GEO.box, stone, [0.06, 0.016, 0.06], [cx, base + 0.008, PZ]))
    hall.add(mesh(GEO.cyl, stone, [0.036, 0.03, 0.036], [cx, base + colH - 0.004, PZ])) // (the capital: a flared crown)
    hall.add(mesh(GEO.box, stone, [0.064, 0.014, 0.064], [cx, base + colH + 0.016, PZ]))
  }
  // behind the columns: the door, lit within, and the windows either side
  hall.add(mesh(GEO.box, stone, [0.1, 0.16, 0.01], [0, base + 0.08, D / 2 + 0.002]))
  hall.add(mesh(GEO.box, lit, [0.07, 0.14, 0.006], [0, base + 0.07, D / 2 + 0.006]))
  for (const sx of [-1, 1]) hall.add(mesh(GEO.box, lit, [0.045, 0.085, 0.006], [sx * 0.115, base + H * 0.76, D / 2 + 0.004]))
  const entY = base + colH + 0.023
  hall.add(mesh(GEO.box, stoneSnow, [PW + 0.06, 0.05, PZ - D / 2 + 0.1], [0, entY + 0.025, (PZ + D / 2) / 2 + 0.02]))
  // the pediment: a low triangle of stone, its tympanum holding the clock, snow along its slopes
  const PH = 0.16, tri = new THREE.Shape()
  tri.moveTo(-(PW + 0.08) / 2, 0); tri.lineTo(0, PH); tri.lineTo((PW + 0.08) / 2, 0); tri.lineTo(-(PW + 0.08) / 2, 0)
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: PZ - D / 2 + 0.16, bevelEnabled: false }), stone)
  ped.position.set(0, entY + 0.05, D / 2 - 0.12); hall.add(ped)
  const slope = Math.atan2(PH, (PW + 0.08) / 2), slopeLen = Math.hypot(PH, (PW + 0.08) / 2)
  for (const sx of [-1, 1]) {
    const cap = mesh(GEO.box, stoneSnow, [slopeLen + 0.03, 0.022, PZ - D / 2 + 0.2], [sx * (PW + 0.08) / 4, entY + 0.05 + PH / 2 + 0.01, PZ / 2 + D / 4 - 0.02])
    cap.rotation.z = -sx * slope; hall.add(cap)
  }
  const faceZ = PZ + 0.045
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.058, 40), new THREE.MeshBasicNodeMaterial({ map: faceTex }))
  face.position.set(0, entY + 0.05 + PH * 0.42, faceZ); hall.add(face)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 40), dark); rim.position.copy(face.position); hall.add(rim)
  hall.add(mesh(GEO.cyl, iron, [0.004, 0.06, 0.004], [0, entY + 0.05 + PH + 0.03, PZ - 0.02])) // (the finial rod on the apex)
  // the lamppost before it, lit, and the wire from the top of the pediment down to it, sagging
  const lx = -0.4, lz = 0.42, ly = groundHeight(lx, lz) // (in front of the hall, to the left: the wire seen against its face)
  // (pale metal, post and wire: seen against the dark face of the hall, as dark iron they were lost)
  const pale = flat(L.post)
  const cable = new THREE.MeshBasicNodeMaterial({ color: '#1e1e22' }) // (the cable: thin and dark, near taut, as a real one is)
  const post = new THREE.Group(); post.position.set(lx, ly - 0.01, lz); g.add(post)
  const LH = C.post
  post.add(mesh(GEO.cyl, pale, [0.016, 0.04, 0.016], [0, 0.02, 0]))
  post.add(mesh(GEO.cyl, pale, [0.008, LH, 0.008], [0, LH / 2, 0]))
  post.add(mesh(GEO.sphere, glow('#ffe6b8', 2.4), 0.024, [0, LH + 0.024, 0]))
  post.add(mesh(GEO.cyl, pale, [0.016, 0.008, 0.016], [0, LH + 0.05, 0]))
  hall.updateMatrixWorld(true)
  const a = new THREE.Vector3(0, entY + 0.05 + PH + 0.055, PZ - 0.02).applyMatrix4(hall.matrix)
  const b = new THREE.Vector3(lx, ly - 0.01 + LH + 0.05, lz)
  const pts: THREE.Vector3[] = []
  // the wire hangs free and straight (but for its sag): the lamppost stands just far enough forward that it clears the
  // pediment, the entablature and the roof — the least step forward from where it was put that does
  const inv = hall.matrix.clone().invert(), hw = (PW + 0.08) / 2, pz0 = D / 2 - 0.14, pz1 = PZ + 0.075
  const inside = (p: THREE.Vector3) => {
    const q = p.clone().applyMatrix4(inv)
    if (Math.abs(q.x) < hw + 0.02 && q.z > pz0 && q.z < pz1 && q.y < entY + 0.05 + PH * Math.max(0, 1 - Math.abs(q.x) / hw) + 0.012) return true
    return Math.abs(q.x) < W / 2 + 0.04 && Math.abs(q.z) < D / 2 + 0.04 && q.y < base + H + 0.07
  }
  const wire = (to: THREE.Vector3) => {
    pts.length = 0
    for (let i = 0; i <= 24; i++) { const t = i / 24, p = a.clone().lerp(to, t); p.y -= Math.sin(t * Math.PI) * C.sag; pts.push(p) }
    return !pts.some(inside)
  }
  for (let fz = lz; fz <= lz + 0.5; fz += 0.005) {
    const fy = groundHeight(lx, fz)
    b.set(lx, fy - 0.01 + LH + 0.05, fz)
    post.position.set(lx, fy - 0.01, fz)
    if (wire(b)) { (g.userData as any).lampForward = fz - lz; break }
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0045, 6, false), cable))
  // the square itself: solid snow, level, from the foot of the hall out to the glass and down its curve to the bottom
  // (nothing under it to see through, no gap below the building)
  const sqY = y0 - 0.008, sqR = Math.sqrt(GLOBE.innerRadius ** 2 - sqY ** 2) - 0.02
  const floorY = GLOBE.groundY - 0.05, floorR = Math.sqrt(Math.max(0, GLOBE.innerRadius ** 2 - floorY ** 2)) - 0.02
  const snowMat = new THREE.MeshBasicNodeMaterial({ color: '#c9cbd0', side: THREE.DoubleSide }) // (pale, as snow is: not shaded dark)
  const top = new THREE.Mesh(new THREE.CircleGeometry(sqR, 72).rotateX(-Math.PI / 2), snowMat); top.position.y = sqY; g.add(top)
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(sqR, floorR, sqY - floorY, 72, 1, true), snowMat); wall.position.y = (sqY + floorY) / 2; g.add(wall)
  // snow heaped against the plinth; trees behind the square
  for (const [px, pz, s] of [[-0.38, 0.06, 0.05], [0.38, 0.06, 0.05], [lx, lz, 0.035]] as const) g.add(mesh(GEO.sphere, toon('#f2f3f7', { ao: true }), [s * 1.8, s * 0.5, s], [px, groundHeight(px, pz) - 0.01, pz]))
  ring(g, r, C.trees, 0.62, [0.12, 0.2], true)
  // (the hall and the lamppost never move: their parts baked into one mesh per material — about 60 draws become 8)
  mergeByMaterial(hall); mergeByMaterial(post)
  g.userData.textures = [brickTex, faceTex]
  // the time jump (88): the hall, the lamppost and the wire are gone — and two trails of fire burn across the snow
  // where it stood, straight back, then die down to scorched lines
  const gone: THREE.Object3D[] = [hall, post]
  const wireMesh = g.children.find((o) => (o as THREE.Mesh).geometry instanceof THREE.TubeGeometry)
  if (wireMesh) gone.push(wireMesh)
  const fire = uniform(0), drawn = uniform(0), coal = uniform(0)
  const trailMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  const along = uv().y, across = uv().x
  const flick = sin(along.mul(60).sub(time.mul(18))).mul(0.25).add(sin(along.mul(23).add(time.mul(11))).mul(0.2)).add(0.75)
  const core = smoothstep(0.5, 0.1, across.sub(0.5).abs())
  // (once the flames are down the ground still glows, in patches that breathe, like coals)
  const patch = sin(along.mul(37).add(time.mul(1.7))).mul(sin(along.mul(15).sub(time.mul(1.1)))).mul(0.5).add(0.5)
  trailMat.colorNode = vec3(1, 0.86, 0.6).mul(core.mul(flick.mul(fire).add(patch.mul(patch).mul(coal).mul(0.55))).mul(2.4))
  trailMat.opacityNode = step(along, drawn).mul(core)
  const scorch = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: '#202022' })
  scorch.opacityNode = step(along, drawn).mul(smoothstep(0.5, 0.25, across.sub(0.5).abs())).mul(0.85)
  // (they cross the square on a diagonal, front left to back right: seen side on enough to read, still going away)
  const trails = new THREE.Group(); trails.visible = false; trails.rotation.y = Math.PI / 2 - (C.angle * Math.PI) / 180; trails.position.z = 0.1; g.add(trails)
  for (const sx of [-1, 1]) {
    const len = sqR * 1.7
    // (a strip along z, from the front of the square (v = 0) to the back (v = 1), lying on the snow)
    const geo = new THREE.PlaneGeometry(0.05, len, 1, 40).rotateX(-Math.PI / 2).rotateY(Math.PI)
    const sc = new THREE.Mesh(geo, scorch); sc.position.set(sx * 0.11, sqY + 0.002, 0); trails.add(sc)
    const fl = new THREE.Mesh(geo, trailMat); fl.position.set(sx * 0.11, sqY + 0.004, 0); fl.scale.set(1.4, 1, 1); trails.add(fl)
  }
  // ——— the fire itself: tongues of flame standing up off both trails, smoke rolling up and away, embers climbing, the
  // ground glowing in patches as it dies. In black and white the dark round the bright is what reads as fire: every
  // tongue is a black silhouette with a white-hot core inside it, flickering on its own.
  const TONG = 22, SMK = 34, EMB = 80
  const instAttrs = (geo: THREE.BufferGeometry, n: number) => {
    geo.setAttribute('life', new THREE.InstancedBufferAttribute(new Float32Array(n), 1))
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, () => Math.random()), 1))
    return geo
  }
  const tongueGeo = () => instAttrs(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), TONG * 2)
  const flameNodes = () => {
    const seed = attribute('seed', 'float'), life = attribute('life', 'float'), x = uv().x, v = uv().y
    const sway = sin(v.mul(6).add(time.mul(8)).add(seed.mul(40))).mul(0.1).add(sin(v.mul(13).sub(time.mul(13)).add(seed.mul(17))).mul(0.05)).mul(v)
    const xc = x.sub(0.5).sub(sway).abs()
    const w = float(1).sub(v).max(0).pow(0.85).mul(0.46).mul(smoothstep(0, 0.25, v).mul(0.65).add(0.35)).max(0.002)
    return { life, v, xc, w }
  }
  const darkMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
  { const { life, xc, w } = flameNodes(); darkMat.colorNode = vec3(0.03); darkMat.opacityNode = smoothstep(w, w.mul(0.55), xc).mul(0.75).mul(life) }
  const brightMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  { const { life, v, xc, w } = flameNodes()
    const core = smoothstep(w.mul(0.6), w.mul(0.1), xc).mul(smoothstep(0.75, 0, v))
    brightMat.colorNode = vec3(2.1, 1.8, 1.4); brightMat.opacityNode = core.add(smoothstep(w, w.mul(0.5), xc).mul(float(1).sub(v)).mul(0.3)).mul(life) }
  const darkFlames = new THREE.InstancedMesh(tongueGeo(), darkMat, TONG * 2)
  const brightFlames = new THREE.InstancedMesh(tongueGeo(), brightMat, TONG * 2)
  // the smoke: soft, lumpy, dark puffs, swelling as they climb
  const smokeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
  { const seed = attribute('seed', 'float'), life = attribute('life', 'float'), q = uv()
    const r = q.sub(0.5).length().add(sin(q.x.mul(9).add(seed.mul(30))).mul(sin(q.y.mul(8).sub(seed.mul(20)))).mul(0.12))
    smokeMat.colorNode = vec3(0.07); smokeMat.opacityNode = smoothstep(0.5, 0.1, r).mul(life).mul(0.6) }
  const smoke = new THREE.InstancedMesh(instAttrs(new THREE.PlaneGeometry(1, 1), SMK), smokeMat, SMK)
  const emberMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  { const life = attribute('life', 'float'); emberMat.colorNode = vec3(2.2, 1.7, 1.1); emberMat.opacityNode = smoothstep(0.5, 0.05, uv().sub(0.5).length()).mul(life) }
  const ember = new THREE.InstancedMesh(instAttrs(new THREE.PlaneGeometry(1, 1), EMB), emberMat, EMB)
  smoke.renderOrder = 1; darkFlames.renderOrder = 2; brightFlames.renderOrder = 3; ember.renderOrder = 4
  for (const m of [darkFlames, brightFlames, smoke, ember]) { m.frustumCulled = false; trails.add(m) }
  // every puff and spark faces the camera (a flat card turned edge-on would show it is flat)
  const camQ = new THREE.Quaternion(), wq = new THREE.Quaternion(), bq = new THREE.Quaternion()
  ember.onBeforeRender = (_r, _s, cam) => { camQ.copy(cam.quaternion) }
  const tongues = [...Array(TONG * 2)].map((_, i) => ({ side: i < TONG ? -1 : 1, u: ((i % TONG) + 0.3 + Math.random() * 0.4) / TONG, dx: (Math.random() - 0.5) * 0.04, h: 0.65 + Math.random() * 0.6, w: 0.75 + Math.random() * 0.5, thr: Math.random() }))
  const parts = [...Array(EMB + SMK)].map(() => ({ x: 0, y: 0, z: 0, vy: 0, vx: 0, life: 0, dec: 1, s: 0 }))
  const pm = new THREE.Matrix4(), ps = new THREE.Vector3(), pp = new THREE.Vector3()
  const lifeOf = (m: THREE.InstancedMesh) => m.geometry.getAttribute('life') as THREE.BufferAttribute
  let burnT = -1, tt = 0
  g.userData.timeJump = {
    vanish() { for (const o of gone) o.visible = false; trails.visible = true; burnT = 0 },
  }
  g.userData.update = (dt: number) => {
    if (burnT < 0) return
    const F = FIRE_LOOK
    burnT += dt; tt += dt
    drawn.value = Math.min(1.001, burnT / 0.35) // (they race back across the square in a third of a second)
    fire.value = burnT < F.burn ? 1 : Math.max(0, 1 - (burnT - F.burn) / 5) // (burning, then dying down over a few seconds)
    coal.value = burnT > F.burn ? Math.max(0, 1 - (burnT - F.burn) / 11) : 1 // (then the ground glows on, in patches, and cools)
    const len = sqR * 1.7, hot = fire.value, lingers = Math.max(hot, coal.value * 0.45)
    trails.getWorldQuaternion(wq); bq.copy(wq).invert().multiply(camQ)
    const dl = lifeOf(darkFlames), bl = lifeOf(brightFlames)
    tongues.forEach((T, i) => {
      const k = Math.min(1, Math.max(0, (hot - T.thr * 0.65) / 0.3)), born = Math.min(1, Math.max(0, (drawn.value - T.u) * 7))
      const e = k * born, flick = 0.8 + 0.2 * Math.sin(tt * 15 + i * 2.1) * Math.sin(tt * 7.3 + i)
      const h = F.height * T.h * e * flick, w = F.width * T.w * (0.6 + 0.4 * e)
      pp.set(T.side * 0.11 + T.dx, sqY + 0.006, (T.u - 0.5) * len)
      darkFlames.setMatrixAt(i, pm.compose(pp, bq, ps.set(w * 1.3, h * 1.1, 1)))
      brightFlames.setMatrixAt(i, pm.compose(pp, bq, ps.set(w, h * 0.92, 1)))
      dl.setX(i, e * 0.9); bl.setX(i, e)
    })
    darkFlames.instanceMatrix.needsUpdate = brightFlames.instanceMatrix.needsUpdate = true; dl.needsUpdate = bl.needsUpdate = true
    const sl = lifeOf(smoke), el = lifeOf(ember)
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], isSmoke = i >= EMB
      if (p.life <= 0 && Math.random() < dt * (isSmoke ? 9 * F.smoke * (0.2 + lingers) : 45 * F.embers * hot)) {
        const along = (Math.random() * Math.min(1, drawn.value) - 0.5) * len, side = Math.random() < 0.5 ? -0.11 : 0.11
        Object.assign(p, isSmoke
          ? { x: side + (Math.random() - 0.5) * 0.06, z: along, y: sqY + 0.06, vy: 0.08 + Math.random() * 0.08, vx: 0.03 + Math.random() * 0.05, life: 1, dec: 0.25 + Math.random() * 0.15, s: 0.8 + Math.random() * 0.6 }
          : { x: side, z: along, y: sqY + 0.03, vy: 0.3 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.1, life: 1, dec: 0.7 + Math.random() * 0.8, s: 0.012 + Math.random() * 0.012 })
      }
      if (p.life > 0) {
        p.life -= dt * p.dec; p.y += p.vy * dt
        p.x += (p.vx + (isSmoke ? 0 : Math.sin(tt * 5 + i) * 0.05)) * dt
        if (!isSmoke) p.vy *= 0.985
      }
      const alive = p.life > 0
      const a = !alive ? 0 : isSmoke ? Math.min(1, (1 - p.life) * 7) * p.life : p.life
      const sz = alive ? (isSmoke ? p.s * (0.1 + (1 - p.life) * 0.3) : p.s * (0.4 + 0.6 * p.life)) : 0
      pm.compose(pp.set(p.x, p.y, p.z), bq, ps.set(sz, sz, sz))
      if (isSmoke) { smoke.setMatrixAt(i - EMB, pm); sl.setX(i - EMB, a) } else { ember.setMatrixAt(i, pm); el.setX(i, a) }
    }
    smoke.instanceMatrix.needsUpdate = ember.instanceMatrix.needsUpdate = true; sl.needsUpdate = el.needsUpdate = true
  }
  return g
}
