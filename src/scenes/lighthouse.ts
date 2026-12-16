import * as THREE from 'three/webgpu'
import { float, normalView, smoothstep, uniform, uv, vec3 } from 'three/tsl'
import { GLOBE, groundHeight } from '../core/dims'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { glow, toon } from '../render/materials'
import type { SceneFrame } from './shared'
import { IdleBeat, IDLE_BUSINESS } from './idle-business'
import { type Rand, GEO, mesh } from './shared'
import { mergeByMaterial } from '../render/merge-by-material'

/** the lighthouse (the beam's `start`: how wide it is where it leaves the lamp, filling the lantern): how big (next time it is built), the pirate ship's size, how fast it sails in, how much it rocks, how hard a shake must be to light it (turbulence), how long it stays lit after the last shake (s),
 *  how fast its beam goes round (turns a second), the beam's reach and spread (half angle, rad) and brightness, how
 *  high the waves are at rest and how hard they crash on a shake, and how much spray a crash throws */
export const LIGHTHOUSE = { size: 1.45, ship: 1.05, shipSpeed: 0.18, shipRock: 0.08, lightAt: 0.35, stay: 25, sweep: 0.22, reach: 1.2, spread: 0.24, start: 0.07, bright: 1.6, swell: 0.012, crash: 1, spray: 1, pirateLong: 1.7, pirateBright: 1.9 }

/** what the experience reads from the lighthouse each frame: whether the beam is on (0 … 1), and where it starts and
 *  which way it points (in the scene's own space, for the snow it lights) */
export interface LighthouseBeam { on: number; at: THREE.Vector3; dir: THREE.Vector3; cos: number; /** the pirates come (1) or go (0): set by the experience */ pirates: number }

/**
 * A lighthouse on a rock in a dark, heaving sea. Dark until the globe is shaken: then its lamp flickers into light and
 * its beam sweeps round and round the glass, catching the snowflakes as it passes (and going out a while after the
 * shaking stops). Every shake sends the waves crashing up against the rock in bursts of spray.
 */
export function lighthouse(r: Rand) {
  const g = new THREE.Group()
  const y0 = groundHeight(0, 0)
  const L = LIGHTHOUSE
  const stone = toon('#3a3a40', { ao: true }), white = toon('#e9e7e2', { ao: true }), dark = toon('#1c1c20', { gloss: 0.5, ao: true })
  // the sea: a dark disc round the rock, its surface heaving (moved each frame), the swell bigger after a crash
  // (as wide as the inside of the glass is at the water's height, no wider: it never shows through the sides)
  const seaY = y0 + 0.06, seaR = Math.sqrt(GLOBE.innerRadius ** 2 - seaY ** 2) - 0.03
  // (a solid body of water: its surface in rings, so the waves can move it all over, and below it a wall down the
  // curve of the glass to the bottom — nothing seen through it, no snow bed showing underneath)
  const seaMat = toon('#26262c', { gloss: 0.9, own: true })
  seaMat.side = THREE.DoubleSide
  const seaGeo = new THREE.RingGeometry(0.0001, seaR, 72, 14)
  seaGeo.rotateX(-Math.PI / 2)
  const sea = new THREE.Mesh(seaGeo, seaMat)
  sea.position.y = seaY
  g.add(sea)
  const floorY = GLOBE.groundY - 0.05, floorR = Math.sqrt(Math.max(0, GLOBE.innerRadius ** 2 - floorY ** 2)) - 0.03
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(seaR, floorR, seaY - floorY, 72, 1, true), seaMat)
  wall.position.y = (seaY + floorY) / 2
  g.add(wall)
  const bed = new THREE.Mesh(new THREE.CircleGeometry(floorR, 72).rotateX(-Math.PI / 2), seaMat)
  bed.position.y = floorY
  g.add(bed)
  const base = Float32Array.from(seaGeo.attributes.position.array as Float32Array)
  // the rock: a heap of rough stone, wider at the foot — its surface one piece (the points shared by faces moved
  // together, by a lumpy pattern of where they are, so it never splits into shards), faceted
  const rockGeo = mergeVertices(new THREE.IcosahedronGeometry(0.3, 3))
  const rp = rockGeo.attributes.position, ph = r() * 10
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i)
    const k = 1 + 0.16 * Math.sin(x * 11 + ph) * Math.sin(z * 9 - ph) + 0.1 * Math.sin(y * 14 + x * 6) + 0.06 * Math.sin((x + z) * 23)
    rp.setXYZ(i, x * k * 1.3, Math.max(-0.04, y * k * 0.8), z * k * 1.3)
  }
  rockGeo.computeVertexNormals()
  const rock = new THREE.Mesh(rockGeo, stone)
  rock.position.y = y0 + 0.03
  g.add(rock)
  const rocks: THREE.Object3D[] = []
  for (let i = 0; i < 5; i++) { // (smaller rocks round it, half under the water)
    const a = r() * Math.PI * 2, d = 0.42 + r() * Math.max(0.02, seaR - 0.55), s = 0.04 + r() * 0.05
    const b = mesh(rockGeo, stone, [s / 0.3, s / 0.3 * 0.7, s / 0.3], [Math.cos(a) * d, y0 + 0.05, Math.sin(a) * d]); b.rotation.y = r() * 6
    g.add(b); rocks.push(b)
  }
  // the tower: tapering, in white and dark bands, a gallery with its rail, the lantern room, a dome and a vane
  const tower = new THREE.Group()
  tower.position.y = y0 + 0.16
  tower.scale.setScalar(L.size)
  const H = 0.58, rb = 0.1, rt = 0.065, bands = 4
  for (let i = 0; i < bands; i++) {
    const a = i / bands, b = (i + 1) / bands
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rb + (rt - rb) * b, rb + (rt - rb) * a, H / bands, 32), i % 2 ? dark : white)
    m.position.y = H * (a + b) / 2
    tower.add(m)
  }
  for (const y of [0.16, 0.34]) tower.add(mesh(GEO.box, dark, [0.022, 0.034, 0.01], [0, y, rb + (rt - rb) * (y / H) - 0.002])) // (windows)
  tower.add(mesh(GEO.cyl, dark, [0.095, 0.014, 0.095], [0, H + 0.007, 0])) // (the gallery)
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; tower.add(mesh(GEO.cyl, dark, [0.003, 0.04, 0.003], [Math.cos(a) * 0.09, H + 0.034, Math.sin(a) * 0.09])) }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.003, 4, 32), dark); rail.rotation.x = Math.PI / 2; rail.position.y = H + 0.054; tower.add(rail)
  // (how lit the lamp is, 0 … 1, and the beam's brightness: uniforms, so nothing is rebuilt as they change)
  const onU = uniform(0), brightU = uniform(L.bright)
  const lampMat = glow('#fff4d6', 1, true)
  lampMat.colorNode = vec3(1, 0.96, 0.84).mul(onU.mul(3.2).add(0.15))
  const lantern = mesh(GEO.cyl, lampMat, [0.05, 0.075, 0.05], [0, H + 0.052, 0])
  tower.add(lantern)
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; tower.add(mesh(GEO.box, dark, [0.006, 0.075, 0.006], [Math.cos(a) * 0.051, H + 0.052, Math.sin(a) * 0.051])) } // (the lantern's frame)
  tower.add(mesh(GEO.sphere, dark, [0.058, 0.04, 0.058], [0, H + 0.09, 0])) // (the dome)
  tower.add(mesh(GEO.cone, dark, [0.006, 0.05, 0.006], [0, H + 0.14, 0]))
  g.add(tower)
  // (fewer draws: the tower's bands, rails and frames, and the rocks round it — one mesh per material; the lamp kept)
  mergeByMaterial(tower, new Set<THREE.Object3D>([lantern])); mergeByMaterial(g, new Set(g.children.filter((c) => !rocks.includes(c))))
  // the beam: a long soft cone of light from the lamp, fading along its length and at its edges, turning round
  const beamPivot = new THREE.Group()
  beamPivot.position.set(0, tower.position.y + (H + 0.052) * L.size, 0)
  const beamMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  // (the cone's uv: v runs along it, from the lamp (1) to the far end (0); u round it)
  const along = uv().y
  beamMat.colorNode = vec3(1, 0.97, 0.88)
  // (bright through its middle, soft at its edges — where its surface is seen side on — and fading along its length)
  beamMat.opacityNode = smoothstep(float(0), float(0.85), along).mul(normalView.z.abs().pow(1.6)).mul(onU).mul(brightU).mul(0.42)
  // a cone cut off at the lamp: as wide as the lantern where it leaves it, opening out along +x (rebuilt when its
  // width or spread change)
  let beamKey = ''
  const beamGeoFor = () => {
    const end = Math.tan(L.spread) * L.reach + L.start, g2 = new THREE.CylinderGeometry(L.start, end, 1, 48, 6, true)
    g2.translate(0, -0.5, 0).rotateZ(Math.PI / 2)
    return g2
  }
  const beam = new THREE.Mesh(beamGeoFor(), beamMat)
  beamPivot.add(beam)
  g.add(beamPivot)
  // the spray: white scraps thrown up off the rock by a crash, falling back
  const sprayN = 70
  const spray = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicNodeMaterial({ color: '#f4f4f2', side: THREE.DoubleSide, transparent: true }), sprayN)
  spray.frustumCulled = false
  g.add(spray)
  const drops = Array.from({ length: sprayN }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }))
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3()

  // the pirate ship: sails in out of the dark behind the rock when the pirates come, rocking on the swell
  const ship = pirateShip()
  ship.visible = false
  g.add(ship)
  let shipK = 0
  let lit = 0, sinceShake = 99, swell = 0, angle = r() * Math.PI * 2, t = 0, flick = 0, wasCalm = true
  let pirK = 0
  const info: LighthouseBeam = { on: 0, at: beamPivot.position.clone(), dir: new THREE.Vector3(1, 0, 0), cos: Math.cos(L.spread), pirates: 0 }
  g.userData.beam = info
  const idle = new IdleBeat('lighthouse', 1.8)
  g.userData.update = (dt: number, f: SceneFrame) => {
    t += dt
    // the ship: in from the left behind the rock (in the water, its hull half under), out again when they go
    shipK = info.pirates ? Math.min(1, shipK + dt * L.shipSpeed) : Math.max(0, shipK - dt * L.shipSpeed * 1.5)
    ship.visible = shipK > 0.001
    if (ship.visible) {
      // (in from the left edge of the water to the left of the rock, a little behind it, broadside on — seen in full
      // against the light, not lost against the dark rock)
      const e = shipK * shipK * (3 - 2 * shipK), R = seaR - 0.12
      ship.position.set(-R * (1 - 0.3 * e), seaY - 0.01 + Math.sin(t * 1.3) * 0.006, -0.12 - 0.16 * e)
      ship.rotation.set(Math.sin(t * 1.1) * L.shipRock * 0.5, 0.75, Math.sin(t * 1.3 + 0.5) * L.shipRock) // (three-quarters on: its sails seen full, not edge on)
      ship.scale.setScalar(L.ship * (0.6 + 0.4 * e))
    }
    const turb = f.turbulence
    // a shake: the waves crash (spray thrown up round the rock, the swell up), and the lamp is lit
    if (turb > L.lightAt) {
      if (wasCalm || Math.random() < dt * 4 * turb) {
        const n = Math.round(14 * L.spray * Math.min(2, turb))
        for (let i = 0, j = 0; i < sprayN && j < n; i++) if (drops[i].life <= 0) {
          const a = Math.random() * Math.PI * 2, d = 0.3 + Math.random() * 0.12, up = (0.9 + Math.random() * 1.1) * L.crash * Math.min(1.6, 0.6 + turb)
          Object.assign(drops[i], { x: Math.cos(a) * d, y: y0 + 0.08, z: Math.sin(a) * d, vx: Math.cos(a) * 0.25 + f.push * 0.3, vy: up, vz: Math.sin(a) * 0.25, life: 1 })
          j++
        }
      }
      swell = Math.min(1, swell + dt * 3 * turb)
      sinceShake = 0
      wasCalm = false
    } else { sinceShake += dt; if (turb < L.lightAt * 0.5) wasCalm = true }
    swell = Math.max(0, swell - dt * 0.35)
    // the lamp: flickers into light on a shake, stays lit `stay` s after the last, then dims away (never while the pirates are here)
    if (info.pirates) sinceShake = 0
    const want = sinceShake < L.stay ? 1 : 0
    if (want && lit < 1) flick += dt
    lit = want ? Math.min(1, lit + dt * 1.4) : Math.max(0, lit - dt * 0.5)
    const on = lit * (lit < 1 && want ? (Math.sin(flick * 47) > -0.2 ? 1 : 0.3) : 1)
    if (!want) flick = 0
    // with the pirates here, the beam reaches farther and burns brighter (coming in and going out over a second or two)
    pirK += ((info.pirates ? 1 : 0) - pirK) * (1 - Math.exp(-dt * 1.5))
    const longer = 1 + (L.pirateLong - 1) * pirK
    onU.value = on; brightU.value = L.bright * (1 + (L.pirateBright - 1) * pirK)
    { // (idle: the keeper walks past the lamp — lit, it dims as he goes by; dark, a candle carried past glows faintly)
      const ip = info.pirates ? -1 : idle.step(dt, f)
      if (ip >= 0) { const b = Math.sin(Math.PI * Math.min(1, Math.max(0, (ip - 0.15) / 0.7))) ** 2 * IDLE_BUSINESS.amount
        onU.value = on > 0.5 ? on * (1 - 0.7 * Math.min(1, b)) : Math.max(on, 0.22 * b * (0.85 + 0.15 * Math.sin(t * 31))) }
    }
    // the beam goes round and round
    angle += dt * L.sweep * Math.PI * 2
    beamPivot.rotation.y = angle
    const bk = `${L.start}|${L.spread}|${L.reach}`
    if (bk !== beamKey) { beamKey = bk; beam.geometry.dispose(); beam.geometry = beamGeoFor() }
    beam.scale.set(L.reach * longer, longer, longer) // (longer, keeping its angle)
    beam.visible = on > 0.01
    info.on = on
    info.dir.set(Math.cos(angle), 0, -Math.sin(angle))
    info.cos = Math.cos(L.spread)
    // the sea heaves (more after a crash), and the spray flies and falls back
    const p = seaGeo.attributes.position, amp = L.swell * (1 + swell * 4 * L.crash)
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2], d = Math.hypot(x, z)
      const edge = 1 - Math.pow(Math.min(1, d / seaR), 6) // (still at the very edge, where it meets the wall: no gap)
      p.setY(i, (Math.sin(x * 9 + t * 1.7) * amp + Math.sin(z * 7 - t * 1.3) * amp * 0.7 + Math.sin(d * 18 - t * 4) * amp * swell * 1.5) * edge)
    }
    p.needsUpdate = true
    for (let i = 0; i < sprayN; i++) {
      const s = drops[i]
      if (s.life > 0) {
        s.vy -= 3.2 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt * 0.9
        if (s.y < y0 + 0.06) s.life = 0
      }
      const sz = s.life > 0 ? 0.018 * (0.6 + s.life * 0.6) : 0
      m4.compose(pv.set(s.x, s.y, s.z), q.setFromAxisAngle(sv.set(0.3, 1, 0.2).normalize(), t * 6 + i), sv.set(sz, sz, sz))
      spray.setMatrixAt(i, m4)
    }
    spray.instanceMatrix.needsUpdate = true
  }
  return g
}

/**
 * A pirate ship in silhouette: a deep hull with a raised stern, a bowsprit, three masts with square sails bellied by
 * the wind, rigging down to the rails, and a black flag with a white skull and crossbones at the top of the mainmast.
 * About 0.6 long (x), its waterline at y 0.
 */
function pirateShip() {
  const g = new THREE.Group()
  const hullMat = toon('#141418', { ao: true }), sailMat = toon('#bdbab2', { ao: true, own: true }), rope = toon('#0c0c0e')
  sailMat.side = THREE.DoubleSide
  // the hull: a side profile (a long low bow, a high stern castle) given depth, its bottom under the water
  const prof = new THREE.Shape()
  prof.moveTo(-0.3, 0.07); prof.lineTo(-0.27, 0.13); prof.lineTo(-0.16, 0.13); prof.lineTo(-0.15, 0.08)
  prof.lineTo(0.2, 0.075); prof.quadraticCurveTo(0.3, 0.08, 0.33, 0.1); prof.lineTo(0.3, 0.03)
  prof.quadraticCurveTo(0.22, -0.05, 0.0, -0.05); prof.quadraticCurveTo(-0.24, -0.05, -0.3, 0.07)
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.01, bevelSegments: 2, curveSegments: 10 }), hullMat)
  hull.position.z = -0.05
  g.add(hull)
  for (let i = 0; i < 4; i++) g.add(mesh(GEO.box, toon('#5a5a60'), [0.025, 0.018, 0.13], [-0.08 + i * 0.07, 0.04, 0])) // (gun ports, a pale stripe)
  // the bowsprit
  const bs = mesh(GEO.cyl, hullMat, [0.006, 0.18, 0.006], [0.38, 0.13, 0]); bs.rotation.z = -1.15; g.add(bs)
  // the masts, the yards and the sails (each bellied forward a little), the rigging
  const sail = (w: number, h: number) => {
    const geo = new THREE.PlaneGeometry(w, h, 6, 4), p = geo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, y = p.getY(i) / h; p.setZ(i, (1 - 4 * x * x) * (1 - 4 * y * y) * w * 0.18) }
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, sailMat); m.rotation.y = Math.PI / 2
    return m
  }
  const masts: [number, number][] = [[-0.12, 0.42], [0.04, 0.5], [0.19, 0.38]]
  for (const [x, h] of masts) {
    g.add(mesh(GEO.cyl, hullMat, [0.007, h, 0.007], [x, 0.08 + h / 2, 0]))
    for (const [y, w, sh] of [[0.12, 0.2, 0.12], [0.26, 0.16, 0.1], [0.37, 0.11, 0.07]] as const) {
      if (y + sh / 2 > h) continue
      const s = sail(w, sh); s.position.set(x + 0.012, 0.08 + y, 0); g.add(s)
      const yard = mesh(GEO.cyl, hullMat, [0.003, w * 1.05, 0.003], [x + 0.004, 0.08 + y + sh / 2, 0]); yard.rotation.x = Math.PI / 2; g.add(yard)
    }
    for (const sd of [-1, 1]) { // (the shrouds, from the masthead down to the rails)
      const a = new THREE.Vector3(x, 0.08 + h, 0), b = new THREE.Vector3(x - 0.03, 0.09, sd * 0.06), d = b.clone().sub(a)
      const l = mesh(GEO.cyl, rope, [0.0015, d.length(), 0.0015], [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2])
      l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(l)
    }
  }
  // the flag: black, a white skull and crossbones (drawn once)
  const c = document.createElement('canvas'); c.width = 128; c.height = 88
  const x = c.getContext('2d')!
  x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, 128, 88)
  x.fillStyle = '#f2f2f2'; x.strokeStyle = '#f2f2f2'; x.lineWidth = 9; x.lineCap = 'round'
  x.beginPath(); x.moveTo(36, 66); x.lineTo(92, 78); x.moveTo(92, 66); x.lineTo(36, 78); x.stroke()
  x.beginPath(); x.arc(64, 36, 22, 0, Math.PI * 2); x.fill(); x.fillRect(52, 46, 24, 16)
  x.fillStyle = '#0a0a0a'; x.beginPath(); x.arc(55, 35, 6, 0, Math.PI * 2); x.arc(73, 35, 6, 0, Math.PI * 2); x.fill()
  const tex = new THREE.CanvasTexture(c)
  const flagMat = new THREE.MeshBasicNodeMaterial({ map: tex, side: THREE.DoubleSide })
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.055), flagMat)
  flag.position.set(0.04 - 0.045, 0.08 + 0.5 - 0.03, 0); flag.rotation.y = Math.PI / 2
  g.add(flag)
  mergeByMaterial(g) // (the ship only moves as a whole: its hull, masts, yards, sails and lines one mesh per material)
  g.userData.textures = [tex]
  return g
}
