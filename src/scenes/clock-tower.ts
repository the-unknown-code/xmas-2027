import * as THREE from 'three/webgpu'
import { float, mix, normalView, sin, smoothstep, step, texture, time, uniform, uv, vec3 } from 'three/tsl'
import { GLOBE, groundHeight } from '../core/dims'
import { glow, toon } from '../render/materials'
import { type Rand, GEO, mesh, ring } from './shared'

/** the town square: the clock's stopped time (hours, minutes), the hall's size, how much snow lies on its ledges and
 *  roof, how far the cable sags, how many trees stand round the square, and the angle the fire trails run at (degrees
 *  from straight across: they cross the square on a diagonal) */
/** the town hall's colours, changeable while it runs: stone (columns, pediment, cornices), the snow on its ledges,
 *  the brick (a tint over its picture), the dark trim (clock rim, door frame), the lamppost, and how much its faces
 *  are shaded by the way they turn (0 flat … 1 strongly) */
export const HALL_LOOK = { stone: uniform(new THREE.Color('#8e8b85')), snow: uniform(new THREE.Color('#c9c9c7')), brick: uniform(new THREE.Color('#6a5f58')), trim: uniform(new THREE.Color('#2a2a2e')), post: uniform(new THREE.Color('#7a7a80')), shade: uniform(0.45) }
export const CLOCK_TOWER = { hour: 10, minute: 4, size: 1.3, snow: 0.75, sag: 0.035, trees: 4, angle: 38 }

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
  const LH = 0.58
  post.add(mesh(GEO.cyl, pale, [0.016, 0.04, 0.016], [0, 0.02, 0]))
  post.add(mesh(GEO.cyl, pale, [0.008, LH, 0.008], [0, LH / 2, 0]))
  post.add(mesh(GEO.sphere, glow('#ffe6b8', 2.4), 0.024, [0, LH + 0.024, 0]))
  post.add(mesh(GEO.cyl, pale, [0.016, 0.008, 0.016], [0, LH + 0.05, 0]))
  hall.updateMatrixWorld(true)
  const a = new THREE.Vector3(0, entY + 0.05 + PH + 0.055, PZ - 0.02).applyMatrix4(hall.matrix)
  const b = new THREE.Vector3(lx, ly - 0.01 + LH + 0.05, lz)
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 24; i++) { const t = i / 24, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * C.sag; pts.push(p) }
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
  g.userData.textures = [brickTex, faceTex]
  // the time jump (88): the hall, the lamppost and the wire are gone — and two trails of fire burn across the snow
  // where it stood, straight back, then die down to scorched lines
  const gone: THREE.Object3D[] = [hall, post]
  const wireMesh = g.children.find((o) => (o as THREE.Mesh).geometry instanceof THREE.TubeGeometry)
  if (wireMesh) gone.push(wireMesh)
  const fire = uniform(0), drawn = uniform(0)
  const trailMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  const along = uv().y, across = uv().x
  const flick = sin(along.mul(60).sub(time.mul(18))).mul(0.25).add(sin(along.mul(23).add(time.mul(11))).mul(0.2)).add(0.75)
  const core = smoothstep(0.5, 0.1, across.sub(0.5).abs())
  trailMat.colorNode = vec3(1, 0.86, 0.6).mul(core.mul(flick).mul(fire).mul(2.4))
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
    // the flames standing up off each trail: a ragged sheet, its tips flickering
    const sheet = new THREE.PlaneGeometry(len, 0.1, 40, 1)
    // (dark soot at the foot, white-hot tips: in black and white it is the dark under the bright that reads as fire)
    const flameMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    const fu = uv().x, fv = uv().y
    const tips = sin(fu.mul(90).add(time.mul(14))).mul(0.3).add(sin(fu.mul(37).sub(time.mul(9))).mul(0.3)).add(0.55)
    const body = smoothstep(tips, tips.mul(0.3), fv) // (the flame's shape: ragged tips)
    flameMat.colorNode = mix(vec3(0.04), vec3(1.7, 1.5, 1.3), smoothstep(0.05, 0.6, fv.div(tips.max(0.05)))).mul(fire.mul(0.6).add(0.4))
    flameMat.opacityNode = step(fu.oneMinus(), drawn).mul(body).mul(fire)
    const f = new THREE.Mesh(sheet, flameMat); f.rotation.y = Math.PI / 2; f.position.set(sx * 0.11, sqY + 0.05, 0); trails.add(f)
  }
  // embers flying up off the burning trails, and smoke rolling up dark above them
  const EMB = 90, SMK = 26
  const ember = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicNodeMaterial({ color: '#fff3d8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), EMB)
  const smokeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
  { const su = uv().sub(0.5).length(); smokeMat.colorNode = vec3(0.12); smokeMat.opacityNode = smoothstep(0.5, 0.1, su).mul(0.35) }
  const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), smokeMat, SMK)
  ember.frustumCulled = smoke.frustumCulled = false
  trails.add(smoke, ember)
  const parts = [...Array(EMB + SMK)].map(() => ({ x: 0, y: 0, z: 0, vy: 0, vx: 0, life: 0, s: 0 }))
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), ps = new THREE.Vector3(), pp = new THREE.Vector3()
  let burnT = -1
  g.userData.timeJump = {
    vanish() { for (const o of gone) o.visible = false; trails.visible = true; burnT = 0 },
  }
  g.userData.update = (dt: number) => {
    if (burnT < 0) return
    burnT += dt
    drawn.value = Math.min(1.001, burnT / 0.35) // (they race back across the square in a third of a second)
    fire.value = burnT < 1.5 ? 1 : Math.max(0, 1 - (burnT - 1.5) / 4) // (burning, then dying down over a few seconds)
    // (new embers and puffs where the trails are burning, more while they burn hot; each rises, drifts and fades)
    const len = sqR * 1.7, hot = fire.value
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], isSmoke = i >= EMB
      if (p.life <= 0 && Math.random() < dt * (isSmoke ? 6 : 40) * hot) {
        const along = (Math.random() - 0.5) * len, side = Math.random() < 0.5 ? -0.11 : 0.11
        Object.assign(p, { x: side, z: along, y: sqY + 0.02, vy: isSmoke ? 0.12 + Math.random() * 0.1 : 0.35 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.15, life: 1, s: isSmoke ? 0.08 + Math.random() * 0.06 : 0.006 + Math.random() * 0.006 })
      }
      if (p.life > 0) { p.life -= dt * (isSmoke ? 0.45 : 1.3); p.y += p.vy * dt; p.x += p.vx * dt; p.vy *= isSmoke ? 1 : 0.985 }
      const sz = p.life > 0 ? p.s * (isSmoke ? 1 + (1 - p.life) * 1.5 : p.life) : 0
      pm.compose(pp.set(p.x, p.y, p.z), pq.identity(), ps.set(sz, sz, sz))
      if (isSmoke) smoke.setMatrixAt(i - EMB, pm); else ember.setMatrixAt(i, pm)
    }
    ember.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true
  }
  return g
}
