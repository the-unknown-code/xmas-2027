/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import {
  abs, attribute, color, float, floor, fract, hash, mix, normalLocal, normalView, positionLocal, smoothstep, step, uniform, vec2, vec3,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLOBE, groundHeight } from '../core/dims'
import { glow, toon, toonShade } from '../render/materials'
import { BAUBLES, PINE_MAT, barbedTrunkGeometry, decorate, pine, raggedPineGeometry, starMesh } from './props'
import { type Rand, MAT, GEO, mesh, spot, ring, behindMiddle, fogSheet } from './shared'

/** Gable house with snow-covered roof and glowing windows. */
export function house(r: Rand, w: number, d: number, h: number, wallHex: string) {
  const g = new THREE.Group()
  g.add(mesh(GEO.box, toon(wallHex, { ao: true }), [w, h, d], [0, h / 2, 0]))
  const roofH = w * 0.55
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.03, 0), new THREE.Vector2(w / 2 + 0.03, 0), new THREE.Vector2(0, roofH)])
  const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: d + 0.06, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 })
  roofGeo.translate(0, 0, -(d + 0.06) / 2)
  const roof = new THREE.Mesh(roofGeo, toon('#7a2a22', { snow: 0.95, snowMode: 'up' }))
  roof.position.y = h
  g.add(roof)
  // windows + door on the front face (+z)
  const cols = Math.max(1, Math.round(w / 0.09))
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (w / cols) * (i + 0.5)
    if (r() < 0.85) g.add(mesh(GEO.box, MAT.window, [0.04, 0.05, 0.006], [x, h * 0.62, d / 2 + 0.002]))
  }
  g.add(mesh(GEO.box, MAT.woodDark, [0.045, 0.08, 0.006], [w * 0.22, 0.04, d / 2 + 0.002]))
  g.add(mesh(GEO.box, MAT.window, [0.03, 0.04, 0.006], [0, h + roofH * 0.35, d / 2 + 0.034]))
  // chimney
  const ch = mesh(GEO.box, toon('#5c3b30', { snow: 0.9, snowMode: 'up', ao: true }), [0.04, 0.12, 0.04], [w * 0.22, h + roofH * 0.6, -d * 0.15])
  g.add(ch)
  return g
}

// ---------------- scenes ----------------

export function tree(r: Rand) {
  const g = new THREE.Group()
  const y0 = groundHeight(0, 0)
  // red lacquer stand like the reference
  g.add(mesh(GEO.cyl, MAT.lacquer, [0.13, 0.06, 0.13], [0, y0 + 0.01, 0]))
  g.add(mesh(GEO.cyl, MAT.lacquer, [0.15, 0.015, 0.15], [0, y0 + 0.045, 0]))
  const hero = pine(r, 1.02, PINE_MAT.hero)
  decorate(hero, r, 22, 26)
  hero.position.set(0, y0 + 0.04, 0)
  g.add(hero)
  const star = starMesh(0.075)
  star.position.set(0, y0 + 0.04 + 1.02 * 1.02, 0)
  g.add(star)
  const halo = new THREE.PointLight('#ffcf7a', 0.6, 1.2, 2)
  halo.position.copy(star.position)
  g.add(halo)
  ring(g, r, 7, 0.45, [0.16, 0.28])
  for (let i = 0; i < 3; i++) {
    const p = spot(r, 0.55, 0.3)
    g.add(mesh(GEO.sphere, BAUBLES[i % BAUBLES.length], 0.03, [p.x, p.y + 0.02, p.z]))
  }
  return g
}

export function village(r: Rand) {
  const g = new THREE.Group()
  const walls = ['#c9894a', '#d9a05a', '#b8743e']
  const spots: [number, number, number][] = [[-0.28, -0.05, 0.35], [0.05, -0.22, -0.1], [0.32, 0.02, -0.4]]
  spots.forEach(([x, z, rot], i) => {
    const w = 0.2 + r() * 0.08
    const hh = house(r, w, 0.16 + r() * 0.05, 0.12 + r() * 0.08, walls[i])
    hh.position.set(x, groundHeight(x, z) - 0.01, z)
    hh.rotation.y = rot
    g.add(hh)
  })
  const t = pine(r, 0.48)
  t.position.set(-0.05, groundHeight(-0.05, -0.45), -0.45)
  g.add(t)
  // fence with fairy lights along the front
  const bulb = glow('#ffcf7a', 5)
  for (let i = 0; i < 11; i++) {
    const x = -0.45 + i * 0.09
    const z = 0.38 - Math.abs(x) * 0.2
    const y = groundHeight(x, z)
    g.add(mesh(GEO.box, MAT.wood, [0.012, 0.06, 0.012], [x, y + 0.02, z]))
    if (i < 10) {
      g.add(mesh(GEO.box, MAT.wood, [0.09, 0.008, 0.008], [x + 0.045, y + 0.04, z - 0.009]))
      g.add(mesh(GEO.sphere, bulb, 0.008, [x + 0.045, y + 0.053, z]))
    }
  }
  ring(g, r, 6, 0.58, [0.14, 0.24], true)
  return g
}

export function cabin(r: Rand) {
  const g = new THREE.Group()
  const hh = house(r, 0.26, 0.2, 0.15, '#9a5a32')
  hh.position.set(0, groundHeight(0, 0) - 0.01, -0.02)
  g.add(hh)
  const light = new THREE.PointLight('#ffb35c', 0.8, 0.7, 2)
  light.position.set(0, groundHeight(0, 0) + 0.1, 0.2)
  g.add(light)
  for (const x of [-0.36, 0.38]) {
    const t = pine(r, 0.62 + r() * 0.08)
    t.position.set(x, groundHeight(x, -0.1) - 0.01, -0.1)
    g.add(t)
  }
  ring(g, r, 5, 0.55, [0.12, 0.2], true)
  return g
}

export function buildingMaterial(seed: number) {
  const m = new THREE.MeshBasicNodeMaterial()
  const s = uniform(seed)
  const u = positionLocal.x.add(positionLocal.z).mul(34)
  const v = positionLocal.y.mul(30)
  const win = step(0.35, fract(u)).mul(step(0.4, fract(v)))
  const lit = step(0.4, hash(floor(u).add(floor(v).mul(57)).add(s)))
  const side = step(abs(normalLocal.y), float(0.5))
  const base = toonShade(color('#d8b48a') as unknown as ReturnType<typeof vec3>, { ao: true })
  m.colorNode = base.add(color('#ffc76b').mul(win.mul(lit).mul(side).mul(2.4)))
  return m
}

export function city(r: Rand) {
  const g = new THREE.Group()
  // clock tower
  const y0 = groundHeight(-0.12, -0.12)
  const tower = new THREE.Group()
  tower.add(mesh(GEO.box, buildingMaterial(3), [0.12, 0.5, 0.12], [0, 0.25, 0]))
  tower.add(mesh(GEO.cyl, glow('#fff1c4', 2), [0.04, 0.006, 0.04], [0, 0.4, 0.062]).rotateX(Math.PI / 2))
  const spire = mesh(GEO.cone, toon('#3a3f4a', { snow: 0.8, snowMode: 'up' }), [0.1, 0.16, 0.1], [0, 0.58, 0])
  spire.rotation.y = Math.PI / 4
  tower.add(spire)
  tower.position.set(-0.12, y0 - 0.02, -0.12)
  g.add(tower)
  for (let i = 0; i < 7; i++) {
    const p = spot(r, 0.55, 0.18)
    const w = 0.1 + r() * 0.07
    const h = 0.12 + r() * 0.2
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), buildingMaterial(r() * 999))
    b.position.set(p.x, p.y + h / 2 - 0.02, p.z)
    b.rotation.y = Math.atan2(p.x, p.z)
    b.add(mesh(GEO.box, MAT.snow, [w * 1.04, 0.015, w * 1.04], [0, h / 2 + 0.007, 0]))
    g.add(b)
  }
  // red double-decker
  const bus = new THREE.Group()
  bus.add(mesh(GEO.box, MAT.bus, [0.2, 0.1, 0.07], [0, 0.065, 0]))
  bus.add(mesh(GEO.box, MAT.window, [0.18, 0.02, 0.072], [0, 0.085, 0]))
  bus.add(mesh(GEO.box, MAT.window, [0.18, 0.02, 0.072], [0, 0.045, 0]))
  bus.add(mesh(GEO.box, MAT.snow, [0.2, 0.012, 0.07], [0, 0.118, 0]))
  for (const x of [-0.06, 0.06]) bus.add(mesh(GEO.cyl, MAT.coal, [0.018, 0.074, 0.018], [x, 0.016, 0]).rotateX(Math.PI / 2))
  bus.position.set(0.05, groundHeight(0.05, 0.32) - 0.005, 0.32)
  bus.rotation.y = -0.25
  g.add(bus)
  ring(g, r, 5, 0.6, [0.12, 0.2], true)
  return g
}

/** flat paint for a parcel: one grey, each face a step lighter or darker by which way it is turned, paling a little with distance */
export function wrapping(grey: number) {
  const m = new THREE.MeshBasicNodeMaterial()
  const turned = normalView.x.abs().mul(0.28).add(normalView.y.max(0).mul(0.5)).add(0.62) // side faces differ, tops are lightest
  m.colorNode = (vec3 as any)(float(grey).mul(turned).add(smoothstep(-0.2, 1.0, behindMiddle()).mul(0.07)))
  m.fog = false
  return m
}

export function gift(r: Rand, s: number) {
  const g = new THREE.Group()
  // every parcel its own shade, from near-black to pale grey, with a ribbon that stands out against it
  const shade = [0.02, 0.07, 0.14, 0.24, 0.38, 0.55][Math.floor(r() * 6)]
  const paper = wrapping(shade)
  const ribbon = wrapping(shade > 0.2 ? 0.015 : 0.6)
  const h = s * (0.7 + r() * 0.6)
  g.add(mesh(GEO.box, paper, [s, h, s], [0, h / 2, 0]))
  g.add(mesh(GEO.box, ribbon, [s * 1.01, h * 1.01, s * 0.14], [0, h / 2, 0]))
  g.add(mesh(GEO.box, ribbon, [s * 0.14, h * 1.01, s * 1.01], [0, h / 2, 0]))
  const loop = new THREE.TorusGeometry(s * 0.16, s * 0.05, 8, 20)
  for (const a of [-0.6, 0.6]) {
    const b = new THREE.Mesh(loop, ribbon)
    b.position.set(Math.sin(a) * s * 0.14, h + s * 0.1, 0)
    b.rotation.set(0, Math.PI / 2, a)
    g.add(b)
  }
  return { g, h }
}

export function gifts(r: Rand) {
  const g = new THREE.Group()
  // the big pile in the middle: four parcels, one on another
  let y = groundHeight(0, 0) - 0.01
  let s = 0.44
  for (let i = 0; i < 4; i++) {
    const { g: box, h } = gift(r, s)
    box.position.y = y
    box.rotation.y = r() * 1.2
    g.add(box)
    y += h
    s *= 0.7
  }
  // and many more all round it, large ones too, some carrying a second parcel — none standing in
  // another, none reaching through the glass
  const placed: { x: number; z: number; s: number }[] = [{ x: 0, z: 0, s: 0.44 }]
  for (let tries = 0; placed.length < 15 && tries < 400; tries++) {
    const p = spot(r, GLOBE.groundRadius * 0.93, 0.3)
    let size = 0.13 + r() * r() * 0.17
    // as tall as the glass allows at its outer corner
    const reach = Math.hypot(p.x, p.z) + size * 0.72
    const room = Math.sqrt(Math.max(0, 0.9 ** 2 - reach * reach)) - p.y
    if (reach > 0.86 || room < 0.1) continue
    size = Math.min(size, room / 1.35)
    if (placed.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (o.s + size) * 0.72)) continue
    placed.push({ x: p.x, z: p.z, s: size })
    const { g: box, h } = gift(r, size)
    box.position.set(p.x, p.y - 0.01, p.z)
    box.rotation.y = r() * 6
    g.add(box)
    if (size > 0.17 && r() < 0.5 && room > h + size * 0.9) {
      const { g: top } = gift(r, size * 0.6)
      top.position.set(p.x + (r() - 0.5) * size * 0.2, p.y - 0.01 + h, p.z + (r() - 0.5) * size * 0.2)
      top.rotation.y = r() * 6
      g.add(top)
    }
  }
  return g
}

export function snowman(r: Rand) {
  const g = new THREE.Group()
  const y0 = groundHeight(0, 0)
  const sizes = [0.2, 0.15, 0.11]
  let y = y0 - 0.03
  const body = new THREE.Group()
  sizes.forEach((s, i) => {
    y += s * (i === 0 ? 1 : 1.55)
    body.add(mesh(GEO.sphere, MAT.snow, s, [0, y, 0]))
    if (i === 1) for (const by of [-0.05, 0.03]) body.add(mesh(GEO.sphere, MAT.coal, 0.014, [0, y + by, s * 0.97]))
  })
  const head = y
  body.add(mesh(GEO.sphere, MAT.coal, 0.014, [-0.04, head + 0.03, 0.1]))
  body.add(mesh(GEO.sphere, MAT.coal, 0.014, [0.04, head + 0.03, 0.1]))
  const nose = mesh(GEO.cone, MAT.carrot, [0.018, 0.12, 0.018], [0, head, 0.16])
  nose.rotation.x = Math.PI / 2
  body.add(nose)
  const scarfMat = toon('#c8141c', { ao: true })
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.03, 10, 32), scarfMat)
  scarf.rotation.x = Math.PI / 2
  scarf.position.y = head - 0.08
  body.add(scarf)
  body.add(mesh(GEO.cyl, MAT.coal, [0.13, 0.012, 0.13], [0, head + 0.09, 0]))
  body.add(mesh(GEO.cyl, MAT.coal, [0.08, 0.12, 0.08], [0, head + 0.15, 0]))
  body.add(mesh(GEO.cyl, scarfMat, [0.081, 0.025, 0.081], [0, head + 0.11, 0]))
  body.rotation.y = (r() - 0.5) * 0.5
  g.add(body)
  ring(g, r, 7, 0.45, [0.16, 0.28])
  return g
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
  const hero = new THREE.Mesh(raggedPineGeometry(r), new THREE.MeshBasicNodeMaterial({ color: '#000000', side: THREE.DoubleSide }))
  hero.scale.setScalar(treeH)
  hero.position.set(0, y0 - 0.02, -0.12)
  hero.rotation.y = r() * 6.28
  g.add(hero)
  const star = starMesh(0.06)
  star.material = glow('#ffffff', 7)
  star.position.set(0, y0 + treeH + 0.03, -0.12)
  g.add(star)

  // Depth, the way Limbo builds it: what is near is black, what is far is grey. The tone of every
  // trunk is worked out from where it really is in the globe as seen from here — how far behind
  // the middle of the glass — so when the globe is turned, a trunk darkens as it comes round to the
  // front and pales as it goes round to the back.
  const trunkMat = new THREE.MeshBasicNodeMaterial()
  trunkMat.colorNode = (vec3 as any)(smoothstep(-0.15, 1.0, behindMiddle()).pow(1.4).mul(0.3))
  trunkMat.fog = false

  // Nothing may poke out through the glass: a trunk standing at (x, z) can only be as tall as the
  // globe is high above that spot (less a little for its lean and its barbs).
  const fits = (x: number, z: number, foot: number, want: number) =>
    Math.max(0.06, Math.min(want, Math.sqrt(Math.max(0, 0.9 ** 2 - x * x - z * z)) - foot - 0.03))

  // Young pines all round the tree — each one a Christmas tree, tiered and pointed. Tallest nearest it,
  // shorter toward the glass; and across the front, where they would stand between the viewer and
  // the tree, only low ones. (Four shapes, each drawn as one instanced mesh.)
  const N = 34
  const kinds = [0, 1, 2, 3].map(() => raggedPineGeometry(r, 8))
  const at: THREE.Matrix4[][] = kinds.map(() => [])
  const mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), et = new THREE.Euler()
  for (let i = 0; i < N; i++) {
    const a = ((i + r() * 0.7) / N) * Math.PI * 2 // angle round the tree; 0 = straight in front
    const facing = Math.cos(a) // 1 in front … −1 behind
    const d = 0.24 + r() ** 0.8 * (GLOBE.groundRadius * 0.97 - 0.24) // out to the very edge of the floor, by the glass
    const x = Math.sin(a) * d
    const z = -0.12 * (1 - d / GLOBE.groundRadius) + Math.cos(a) * d
    const open = THREE.MathUtils.smoothstep(facing, 0.25, 0.8) // how much it would be in the way
    const want = (1.16 - (d - 0.24) * 0.9) * (0.82 + r() * 0.3) * (1 - open * 0.8)
    const foot = groundHeight(x, z) - 0.03
    const h = fits(x, z, foot, want * 0.72) // (lower than the tree in the middle, which must stand out)
    qt.setFromEuler(et.set((r() - 0.5) * 0.06, r() * 6.28, -Math.sin(a) * (0.01 + r() * 0.03))) // leaning a touch outward
    // (as wide as it is tall allows: a Christmas tree's proportions at every height)
    at[i % kinds.length].push(mt.clone().compose(new THREE.Vector3(x, foot, z), qt, new THREE.Vector3(h * 0.85, h, h * 0.85)))
  }
  kinds.forEach((geo, k) => {
    const im = new THREE.InstancedMesh(geo, trunkMat, at[k].length)
    at[k].forEach((m, i) => im.setMatrixAt(i, m))
    im.instanceMatrix.needsUpdate = true
    g.add(im)
  })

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
  for (const row of rows) {
    const half = Math.sqrt(Math.max(0.05, GLOBE.groundRadius ** 2 - row.z ** 2)) * 0.95 // (the row ends where the snow floor does)
    for (let i = 0; i < row.n; i++) {
      const x = ((i + 0.5) / row.n - 0.5) * 2 * half + (r() - 0.5) * 0.09
      const z = row.z + (r() - 0.5) * 0.06
      const t = new THREE.Mesh(barbedTrunkGeometry(r), trunkMat)
      t.scale.set(row.thin, fits(x, z, GLOBE.groundY - 0.03, row.tall * (0.75 + r() * 0.45)), row.thin)
      t.position.set(x, GLOBE.groundY - 0.03, z)
      t.rotation.set(0, r() * 6.28, (r() - 0.5) * 0.12)
      g.add(t)
    }
  }
  for (const [z, amount, seed] of [[-0.27, 0.2, 1], [-0.47, 0.24, 2], [-0.64, 0.28, 3]] as const) g.add(fogSheet(z, amount, seed))

  return g
}

/**
 * The Columbus skyline, done the way the woods are: flat dark shapes whose tone says how far back
 * they stand, a few lit windows, no other detail. From the left: the two stepped towers with
 * pyramid roofs, the tall art-deco tower with its crown and spire, the twin dark slabs, the tower
 * with the cut-away top, the low pale block in front of them, the cluster to the right ending in
 * the big banded office block and a crane — and across the front, the bridge on its three arches,
 * carried at each end by a small hill.
 */
export function columbus(r: Rand) {
  const g = new THREE.Group()
  // tone by depth, like the trunks of the woods — and windows: a few of them lit, in a grid that
  // belongs to each building (every building carries its own number, so no two light up alike)
  const mat = new THREE.MeshBasicNodeMaterial()
  const cell = floor(vec2(positionLocal.x.add(positionLocal.z), positionLocal.y).mul(34))
  const pane = fract(vec2(positionLocal.x.add(positionLocal.z), positionLocal.y).mul(34)).sub(0.5).abs()
  const litUp = step(0.955, hash(cell.x.mul(17.3).add(cell.y.mul(31.7)).add(attribute('seed', 'float').mul(7.1))))
    .mul(step(pane.x, 0.26)).mul(step(pane.y, 0.3)).mul(step(normalLocal.y.abs(), 0.5))
  const behind = behindMiddle()
  const far = smoothstep(-0.5, 0.85, behind).pow(1.2).mul(0.42) // black in front … grey at the back
  mat.colorNode = (vec3 as any)(mix(far, float(0.85).sub(smoothstep(-0.3, 1.0, behind).mul(0.45)), litUp))
  mat.fog = false
  const plain = new THREE.MeshBasicNodeMaterial() // the same, without windows (roofs, bridge, hills, crane)
  plain.colorNode = (vec3 as any)(far)
  plain.fog = false

  const room = (x: number, z: number) => Math.sqrt(Math.max(0, 0.9 ** 2 - x * x - z * z)) // how high the glass is above (x, z)
  let serial = 0
  /** the whole skyline stands this far behind the middle of the globe, so it greys with distance and the bridge in front stays black against it */
  const BACK = -0.2
  /** a block standing on the snow at (x, z): w wide, d deep, h tall (less if the glass is lower there); returns its top */
  const block = (x: number, z: number, w: number, d: number, h: number, from?: number, m: THREE.Material = mat) => {
    z += BACK
    const foot = from ?? groundHeight(x, z) - 0.02
    const top = Math.min(foot + h, Math.min(room(x - w / 2, z), room(x + w / 2, z)) - 0.03)
    const hh = Math.max(0.01, top - foot)
    const geo = new THREE.BoxGeometry(w, hh, d)
    geo.translate(0, hh / 2, 0)
    geo.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(++serial + r()), 1))
    const b = new THREE.Mesh(geo, m)
    b.position.set(x, foot, z)
    g.add(b)
    return foot + hh
  }
  /** a four-sided pointed roof on top of whatever ends at `y` */
  const peak = (x: number, z: number, w: number, y: number, h: number) => {
    z += BACK
    if (y + h > room(x, z) - 0.02) h = Math.max(0.01, room(x, z) - 0.02 - y)
    const c = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, h, 4), plain)
    c.rotation.y = Math.PI / 4
    c.position.set(x, y + h / 2, z)
    g.add(c)
  }

  // far left: two stepped towers under pyramid roofs
  let t = block(-0.6, -0.16, 0.1, 0.1, 0.5)
  t = block(-0.6, -0.16, 0.075, 0.075, 0.08, t)
  peak(-0.6, -0.16, 0.075, t, 0.07)
  t = block(-0.49, -0.2, 0.11, 0.11, 0.56)
  t = block(-0.49, -0.2, 0.085, 0.085, 0.07, t)
  peak(-0.49, -0.2, 0.085, t, 0.08)
  // the art-deco tower: broad shoulders, a tall shaft, setbacks, a crown, a spire
  block(-0.31, -0.12, 0.2, 0.12, 0.3)
  t = block(-0.25, -0.14, 0.1, 0.1, 0.86)
  t = block(-0.25, -0.14, 0.078, 0.078, 0.12, t)
  t = block(-0.25, -0.14, 0.056, 0.056, 0.09, t)
  t = block(-0.25, -0.14, 0.036, 0.036, 0.06, t, plain)
  peak(-0.25, -0.14, 0.03, t, 0.1)
  // a lower glass tower beside it
  t = block(-0.12, -0.26, 0.11, 0.1, 0.6)
  block(-0.12, -0.26, 0.07, 0.07, 0.05, t, plain)
  // the twin dark slabs, one a little taller
  block(0.0, -0.32, 0.075, 0.1, 1.02)
  block(0.085, -0.3, 0.075, 0.1, 1.08)
  // the tower with the cut-away top: it steps in on one side as it rises
  t = block(0.22, -0.26, 0.15, 0.13, 0.98)
  t = block(0.205, -0.26, 0.12, 0.13, 0.05, t)
  t = block(0.19, -0.26, 0.09, 0.13, 0.05, t)
  block(0.18, -0.26, 0.06, 0.13, 0.04, t, plain)
  // the low pale block and its neighbours, in front of the towers
  block(-0.02, 0.02, 0.3, 0.12, 0.3)
  block(-0.3, 0.06, 0.2, 0.1, 0.2)
  block(0.24, 0.04, 0.26, 0.1, 0.22)
  // the right-hand cluster
  block(0.36, -0.2, 0.07, 0.08, 0.5)
  t = block(0.44, -0.24, 0.09, 0.09, 0.62)
  block(0.44, -0.24, 0.05, 0.05, 0.04, t, plain)
  block(0.4, -0.06, 0.12, 0.1, 0.4)
  // the big banded office block
  t = block(0.57, -0.1, 0.2, 0.14, 0.8)
  block(0.6, -0.1, 0.08, 0.1, 0.04, t, plain)
  // a crane beyond it: mast, jib, counter-jib, and the line it hangs
  {
    const x = 0.6
    const z = -0.44
    const foot = groundHeight(x, z)
    const top = Math.min(foot + 0.62, room(x, z) - 0.06)
    const bar = (cx: number, cy: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008), plain)
      m.position.set(cx, cy, z)
      g.add(m)
    }
    bar(x, (foot + top) / 2, 0.012, top - foot)
    bar(x - 0.07, top, 0.24, 0.01)
    bar(x - 0.12, top - 0.05, 0.004, 0.1)
  }

  // the bridge across the front: a thin deck on three shallow arches, each a pair of ribs
  {
    const z = 0.36
    const half = 0.6
    const deck = groundHeight(0, z) + 0.13
    const road = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.014, 0.07), plain)
    road.position.set(0, deck, z)
    g.add(road)
    // a small hill at each end carries it: the deck runs into their crowns, and the arches spring
    // from their flanks across the hollow between
    for (const side of [-1, 1]) {
      const x = side * 0.5
      const foot = groundHeight(x, z) - 0.02
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), plain)
      hill.scale.set(0.19, deck + 0.012 - foot, 0.17)
      hill.position.set(x, foot, z)
      g.add(hill)
    }
    for (let i = 0; i <= 24; i++) { // railing posts
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.003), plain)
      post.position.set(-half + (i / 24) * half * 2, deck + 0.015, z + 0.032)
      g.add(post)
    }
    const reach = 0.4 // the arches cross only the hollow between the hills
    const span = (reach * 2) / 3
    for (let s = 0; s < 3; s++) {
      const x0 = -reach + s * span
      for (const dz of [-0.026, 0.026]) {
        const pts: THREE.Vector3[] = []
        for (let k = 0; k <= 16; k++) {
          const u = k / 16
          const x = x0 + u * span
          pts.push(new THREE.Vector3(x, Math.max(groundHeight(x, z) - 0.01, deck - 0.11 + Math.sin(u * Math.PI) * 0.1), z + dz))
        }
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.009, 6), plain))
      }
      if (s > 0) { // a pier where two arches meet
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.08), plain)
        pier.position.set(x0, groundHeight(x0, z) + 0.015, z)
        g.add(pier)
      }
    }
  }
  return g
}
