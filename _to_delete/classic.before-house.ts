/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { smoothstep, vec3 } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLOBE, groundHeight } from '../core/dims'
import { glow, toon } from '../render/materials'
import { barbedTrunkGeometry, pine, raggedPineGeometry, starMesh } from './props'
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

export function cabin(r: Rand) {
  const g = new THREE.Group()
  // the house, much bigger: it fills the middle of the globe (details and all scaled with it)
  const S = 1.9
  const hh = house(r, 0.26, 0.2, 0.15, '#9a5a32')
  hh.scale.setScalar(S)
  hh.position.set(0, groundHeight(0, 0) - 0.02, -0.06)
  g.add(hh)
  const light = new THREE.PointLight('#ffb35c', 1.4, 1.3, 2)
  light.position.set(0, groundHeight(0, 0) + 0.18, 0.36)
  g.add(light)
  for (const x of [-0.6, 0.62]) {
    const t = pine(r, 0.6 + r() * 0.08)
    t.position.set(x, groundHeight(x, -0.16) - 0.01, -0.16)
    g.add(t)
  }
  ring(g, r, 5, 0.66, [0.1, 0.18], true)
  return g
}

export function snowman(r: Rand) {
  const g = new THREE.Group()
  const y0 = groundHeight(0, 0)
  const body = new THREE.Group()
  // three balls of packed snow, each a little squashed under the one above and a little lumpy, sitting into each other
  const sizes = [0.3, 0.22, 0.155]
  const at: number[] = []
  let y = y0 - 0.06
  sizes.forEach((s, i) => {
    y += i === 0 ? s * 0.9 : sizes[i - 1] * 0.78 + s * 0.82
    at.push(y)
    const ball = mesh(GEO.sphere, MAT.snow, s, [0, y, 0])
    ball.scale.set(s * (1 + (r() - 0.5) * 0.06), s * (0.92 - i * 0.02), s * (1 + (r() - 0.5) * 0.06))
    ball.rotation.y = r() * 6
    body.add(ball)
  })
  const [, mid, head] = at, [, sm, sh] = sizes
  // coal buttons down the middle ball, on its curve
  for (const a of [0.55, 0.25, -0.05]) body.add(mesh(GEO.sphere, MAT.coal, 0.019, [0, mid + Math.sin(a) * sm * 0.9, Math.cos(a) * sm * 0.97]))
  // the face: coal eyes, a carrot nose, a smile of coal pieces
  for (const sd of [-1, 1]) body.add(mesh(GEO.sphere, MAT.coal, 0.017, [sd * sh * 0.34, head + sh * 0.28, sh * 0.9]))
  const nose = mesh(GEO.cone, MAT.carrot, [0.024, 0.15, 0.024], [0, head + sh * 0.05, sh + 0.06])
  nose.rotation.set(Math.PI / 2 - 0.12, 0, 0.08)
  body.add(nose)
  for (let k = 0; k < 7; k++) {
    const a = -0.55 + (k / 6) * 1.1, sy = -0.22 - 0.12 * Math.cos(a * 2.6)
    body.add(mesh(GEO.sphere, MAT.coal, 0.011, [Math.sin(a) * sh * 0.72, head + sh * sy, Math.cos(a) * sh * 0.72 + sh * 0.2]))
  }
  // twig arms out of the middle ball, each with a forked hand
  const twig = toon('#2a1f17', { ao: true })
  for (const sd of [-1, 1]) {
    const arm = new THREE.Group()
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
  body.add(hat)
  body.rotation.y = (r() - 0.5) * 0.4
  g.add(body)
  ring(g, r, 7, 0.62, [0.12, 0.2])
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
