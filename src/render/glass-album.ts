/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { Fn, If, abs, acos, attribute, float, floor, fwidth, int, mix, normalView, positionLocal, positionView, pow, screenUV, sin, smoothstep, step, texture, uniform, uniformArray, uv, vec2, vec3, vec4, viewportTexture } from 'three/tsl'
import { REEL_FILMS, ICONS } from '../ui/film-reel'
import { drawIcon, EGG_ICONS } from '../ui/egg-icons'
import { albumGold } from './album-gold'
import { cursorUrl } from '../ui/cursor-urls'
const arrowCur = cursorUrl('arrow')

/**
 * The collection (the share button). The room goes dark; a point of stress glints on the glass; one crack ticks out of
 * it and stops — a held breath — then the cracks race across the globe in stutters, a light running at their tips, and
 * fine hairlines craze the glass round the blow. Then it bursts: the glass is seven solid pieces — real ones, thick,
 * each with its outer face, its inner face and its broken sides — flung a little apart, tipping and turning, settling,
 * never quite still. They are glass: what is behind is bent through them, their broken sides deep and green where the
 * eye looks along the glass, the room's light sliding over them. In each a film: its picture where it
 * has been found; where not, the piece is clear and the scene inside is seen through it. It breaks one of four ways,
 * never the same way twice running. Nothing in the scene answers the hand meanwhile. Closed, the pieces close up, the
 * cracks run back into the point they came from, and the glass is whole.
 * slow: the breaking played this much slower · gap: how far the pieces slide apart (radians over the glass) · twist:
 * how far each turns · tilt: how far each tips out of the sphere (its sides show) · push: how far each is pushed out ·
 * gems: the secrets strung round the globe (× radius): each its icon where found, a grey diamond where not · gemPx: their size
 * card: where "Make my postcard" sits, below the globe's middle (× radius: about 0.9 is on the base) · rise: how far the pieces lift clear of the base once burst (× radius) · alive: their drift afterwards · burst: the flash, ring, jolt · thick: the glass's thickness (× radius; cut anew) ·
 * pattern: which break (0 = a different one each time) · close (s) · dark: the room
 * edge: the broken sides' light · film · shine: the room in the glass · bend: how much it bends what is behind ·
 * hair: hairline cracks · line: the cracks' width
 */
export const ALBUM = {
  slow: 1, card: 0.88, gems: 1.14, gemPx: 18, gap: 0.03, twist: 0.05, tilt: 0.055, push: 0.03, rise: 0.32, alive: 1, burst: 1, thick: 0.07, pattern: 0, close: 0.9, dark: 1.25,
  edge: uniform(1.3), film: uniform(1.1), shine: uniform(1.7), bend: uniform(0.05), hair: uniform(0.6), line: uniform(0.0022),
}

/** the films' pictures for the pieces: src/assets/album/<scene>.jpg (or .png, .webp), square, 512 px. One missing: the film's mark is shown instead */
const FILM_PICS = import.meta.glob('../assets/album/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const filmPic = (scene: string) => { for (const k in FILM_PICS) if (k.replace(/^.*\//, '').replace(/\.\w+$/, '') === scene) return FILM_PICS[k]; return '' }

// ── the breaks (the globe's own frame, +z toward the camera) ──
const N = 7
const dirAt = (a: number, t: number) => new THREE.Vector3(Math.cos(a) * Math.sin(t), Math.sin(a) * Math.sin(t), Math.cos(t))
type Pattern = { impact: THREE.Vector3; seeds: THREE.Vector3[]; bias: number[]; t1: THREE.Vector3[]; t2: THREE.Vector3[]; delay: number[]; kick: { ph: number; k: number; tw: number; ta: number }[]; geo: THREE.BufferGeometry[] | null }
/** a break: where it is struck, and its seven pieces — one in the middle, six round it, of about the same size as seen */
function pattern(seed: number, ia: number, it: number, uneven: number): Pattern {
  let sd = seed
  const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280)
  const impact = dirAt(ia, it)
  // (seven pieces of about the same size as seen: one in the middle — a little above it, the base hides the foot — and six
  //  round it, evenly, at the angle where each takes a seventh of the face; turned so that no piece sits at the foot,
  //  behind the base: the foot falls on the crack between two. Each break only a little its own: its slight unevenness)
  const ring = 0.64, foot = -Math.PI / 2 + Math.PI / 6
  const seeds = [dirAt(Math.PI / 2, 0.1), ...[0, 1, 2, 3, 4, 5].map((k) => dirAt(foot + (k + (rnd() - 0.5) * 0.12) * (6.283 / 6), ring * (0.97 + rnd() * 0.06)))]
  const bias = seeds.map((_, i) => (i ? (rnd() - 0.5) * 2 * uneven : uneven * 0.3))
  const t1 = seeds.map((s) => new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), s).normalize()), t2 = seeds.map((s, i) => new THREE.Vector3().crossVectors(s, t1[i]))
  return { impact, seeds, bias, t1, t2, delay: seeds.map((s) => s.angleTo(impact)), kick: seeds.map(() => ({ ph: rnd() * 6.28, k: 0.6 + rnd() * 0.8, tw: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), ta: rnd() * 6.28 })), geo: null }
}
const PATTERNS = [
  pattern(7, 2.2, 0.42, 0.025), // struck up and to the left
  pattern(23, 1.45, 0.7, 0.03), // struck high: long cracks running down
  pattern(41, 5.2, 0.55, 0.02), // struck low and to the right
  pattern(67, 3.4, 0.3, 0.03), // struck by the middle
]
/** the hairlines: a finer breaking crowded round the blow (in the blow's own frame: it lies along +z) */
const HAIRS = (() => { let sd = 5; const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280); return Array.from({ length: 14 }, () => dirAt(rnd() * 6.283, 0.08 + rnd() * rnd() * 0.9)) })()
/** the cracks' wander (the same in the shader and in the cutting) */
const WARP = 0.035, W2 = 0.011
const warpJS = (p: THREE.Vector3, o = new THREE.Vector3()) => o.set(p.x + Math.sin(p.y * 4.1 + 1.3) * WARP + Math.sin(p.z * 13.7) * W2, p.y + Math.sin(p.z * 3.7 + 0.4) * WARP + Math.sin(p.x * 12.3 + 1) * W2, p.z + Math.sin(p.x * 4.5 + 2.1) * WARP + Math.sin(p.y * 14.1 + 2) * W2).normalize()
const warpN = (v: any) => vec3(v.x.add(sin(v.y.mul(4.1).add(1.3)).mul(WARP)).add(sin(v.z.mul(13.7)).mul(W2)), v.y.add(sin(v.z.mul(3.7).add(0.4)).mul(WARP)).add(sin(v.x.mul(12.3).add(1)).mul(W2)), v.z.add(sin(v.x.mul(4.5).add(2.1)).mul(WARP)).add(sin(v.y.mul(14.1).add(2)).mul(W2))).normalize()
const V = (v: THREE.Vector3) => vec3(v.x, v.y, v.z)

/**
 * The glass cut into a break's seven solid pieces. The sphere's own fine mesh is sorted by piece; every triangle a
 * crack runs through is cut along the crack itself (found on each of its sides, to a hair), so the pieces' rims are
 * clean lines, not the mesh's steps; and along every cut a wall is built from the outer face to the inner one.
 * Each vertex carries: its place, its normal, its place in the piece's film (uv), kind (0 outer face, 1 inner, 2 the
 * broken side), rim (1 on the cut), cell (which piece).
 */
function cutPieces(P: Pattern, thick: number) {
  const src = new THREE.IcosahedronGeometry(1, 22), pos = src.getAttribute('position') as THREE.BufferAttribute
  const w = new THREE.Vector3()
  const score = (p: THREE.Vector3, i: number) => warpJS(p, w).dot(P.seeds[i]) + P.bias[i]
  const cellOf = (p: THREE.Vector3) => { let b = 0, bd = -9; for (let i = 0; i < N; i++) { const d = score(p, i); if (d > bd) { bd = d; b = i } } return b }
  const out = Array.from({ length: N }, () => ({ p: [] as number[], n: [] as number[], uv: [] as number[], kind: [] as number[], rim: [] as number[] }))
  const Ro = 1.004 + thick * 0.5, Ri = 1.004 - thick * 0.5
  const put = (i: number, v: THREE.Vector3, r: number, nx: number, ny: number, nz: number, kind: number, rim: number) => {
    const o = out[i]
    o.p.push(v.x * r, v.y * r, v.z * r); o.n.push(nx, ny, nz); o.kind.push(kind); o.rim.push(rim)
    o.uv.push(0.5 + v.dot(P.t1[i]) / 1.25, 0.5 + v.dot(P.t2[i]) / 1.25)
  }
  type PV = { p: THREE.Vector3; cut: number; rim: number } // (cut: the piece across the crack that runs on from this corner; -1 none)
  // where the crack between pieces k and j crosses the line a → b (a inside k, b outside): on the sphere, refined once
  const cross = (a: THREE.Vector3, b: THREE.Vector3, k: number, j: number) => {
    const g = (p: THREE.Vector3) => score(p, k) - score(p, j)
    let ga = g(a), gb = g(b), lo = a, hi = b
    let m = new THREE.Vector3()
    for (let it = 0; it < 3; it++) {
      m = lo.clone().lerp(hi, ga / (ga - gb)).normalize()
      const gm = g(m)
      if (Math.abs(gm) < 1e-6) break
      if (gm > 0) { lo = m; ga = gm } else { hi = m; gb = gm }
    }
    return m
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), nrm = new THREE.Vector3()
  for (let t = 0; t < pos.count; t += 3) {
    A.fromBufferAttribute(pos, t).normalize(); B.fromBufferAttribute(pos, t + 1).normalize(); C.fromBufferAttribute(pos, t + 2).normalize()
    const ids = [cellOf(A), cellOf(B), cellOf(C)]
    for (const k of new Set(ids)) {
      let poly: PV[] = [{ p: A.clone(), cut: -1, rim: 0 }, { p: B.clone(), cut: -1, rim: 0 }, { p: C.clone(), cut: -1, rim: 0 }]
      if (!(ids[0] === k && ids[1] === k && ids[2] === k)) {
        for (let j = 0; j < N && poly.length; j++) {
          if (j === k) continue
          const inside = poly.map((v) => score(v.p, k) - score(v.p, j) >= 0)
          if (inside.every(Boolean)) continue
          const next: PV[] = []
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside[i], ib = inside[(i + 1) % poly.length]
            if (ia) { next.push(a); if (!ib) next.push({ p: cross(a.p, b.p, k, j), cut: j, rim: 1 }) }
            else if (ib) next.push({ p: cross(b.p, a.p, k, j), cut: a.cut, rim: 1 })
          }
          poly = next
        }
      }
      if (poly.length < 3) continue
      for (let i = 1; i + 1 < poly.length; i++) {
        const q = [poly[0], poly[i], poly[i + 1]]
        for (const v of q) put(k, v.p, Ro, v.p.x, v.p.y, v.p.z, 0, v.rim) // (outer face)
        for (const v of [q[0], q[2], q[1]]) put(k, v.p, Ri, v.p.x, v.p.y, v.p.z, 1, v.rim) // (inner face, seen from inside)
      }
      for (let i = 0; i < poly.length; i++) {
        const j = poly[i].cut
        if (j < 0) continue
        const p = poly[i].p, q = poly[(i + 1) % poly.length].p
        // (the broken side: from the outer rim down to the inner one. Its normal is the crack's own smooth direction —
        //  toward the piece across it — not each little length's, which would show as stripes down the side)
        nrm.subVectors(P.seeds[j], P.seeds[k]); const np = nrm.clone().addScaledVector(p, -nrm.dot(p)).normalize(), nq = nrm.clone().addScaledVector(q, -nrm.dot(q)).normalize()
        put(k, p, Ro, np.x, np.y, np.z, 2, 0); put(k, q, Ri, nq.x, nq.y, nq.z, 2, 1); put(k, q, Ro, nq.x, nq.y, nq.z, 2, 0)
        put(k, p, Ro, np.x, np.y, np.z, 2, 0); put(k, p, Ri, np.x, np.y, np.z, 2, 1); put(k, q, Ri, nq.x, nq.y, nq.z, 2, 1)
      }
    }
  }
  src.dispose()
  return out.map((o, i) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2))
    g.setAttribute('kind', new THREE.Float32BufferAttribute(o.kind, 1))
    g.setAttribute('rim', new THREE.Float32BufferAttribute(o.rim, 1))
    g.setAttribute('cell', new THREE.Float32BufferAttribute(new Float32Array(o.kind.length).fill(i), 1))
    g.computeBoundingSphere()
    return g
  })
}

export class GlassAlbum {
  readonly group = new THREE.Group()
  /** the room's dimming undone for the glass's own light (set each frame by the experience) */
  readonly boost = uniform(1)
  private front = uniform(0) // how far the cracks have run from the blow (radians)
  private flash = uniform(0) // the light at their tips; at the burst, over all the glass
  private stress = uniform(0) // the glint before it gives
  private dev = uniform(0) // the films surfacing (0 … 1)
  private ring = uniform(-1) // the burst's ring of light, running out from the blow (radians; < 0 none)
  private hover = uniform(-1)
  // the break in play, for the shaders
  private seedU = Array.from({ length: N }, () => uniform(new THREE.Vector3(0, 0, 1)))
  private biasU = Array.from({ length: N }, () => uniform(0))
  private impactU = uniform(new THREE.Vector3(0, 0, 1))
  private hairRot = uniform(new THREE.Matrix3())
  private foundArr = new Array(N).fill(0)
  private foundU = uniformArray(this.foundArr, 'float')
  private atlas = document.createElement('canvas')
  private atlasTex: THREE.CanvasTexture
  private lines: THREE.Mesh | null = null
  private pieces: THREE.Mesh[] = []
  /** how much of the gold in the pieces shows now (album-gold.ts) */
  private pat = PATTERNS[0]
  private last = -1
  private cutThick = -1
  private state: 'closed' | 'opening' | 'open' | 'closing' = 'closed'
  private t = 0
  private ticks = 0
  private partU = -1 // seconds since the burst (< 0: not burst yet)
  private up = 0 // how far the pieces have lifted clear of the base (× radius)
  private shut = 0 // closing: 0 parted … 1 back in place
  private frontWas = 3.5
  private burstDone = false
  /** how dark the room is for it (read by the experience) */
  dark = 0
  /** a crack running (0 … 1: how hard) and the burst, for their sounds; the picture's jolt after it (px) */
  onCrack: ((k: number) => void) | null = null
  onBurst: (() => void) | null = null
  /** the glass is in pieces (true) or one again (false): the globe's own whole glass is put away meanwhile */
  onSolid: ((on: boolean) => void) | null = null
  jolt = 0
  private el: HTMLDivElement
  private label: HTMLDivElement
  private gems: HTMLDivElement
  private gemsAt = ''
  private gemPos: [number, number][] = []
  private gemFound: boolean[] = []
  private ray = new THREE.Raycaster()
  private mouse = new THREE.Vector2(-9, -9)
  private mx = 0
  private my = 0
  private hov = -1
  private lift = new Array(N).fill(0)
  private qa = new THREE.Quaternion()
  private qb = new THREE.Quaternion()
  private qc = new THREE.Quaternion()
  private ax = new THREE.Vector3()
  private v = new THREE.Vector3()
  private afterClose: (() => void) | null = null

  constructor(private get: {
    camera: () => THREE.PerspectiveCamera
    globe: () => { position: THREE.Vector3; scale: number } | null
    circle: () => { x: number; y: number; r: number } | null
    films: () => { has(s: string): boolean }
    secrets: () => { has(s: string): boolean }
    postcard: () => void
  }) {
    this.atlas.width = 2048; this.atlas.height = 1024
    this.atlasTex = new THREE.CanvasTexture(this.atlas); this.atlasTex.colorSpace = THREE.SRGBColorSpace; this.atlasTex.generateMipmaps = false; this.atlasTex.minFilter = THREE.LinearFilter
    this.group.visible = false
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s)
    this.el = document.createElement('div'); this.el.className = 'album'
    this.el.innerHTML = `<div class="album__buttons"><button class="album__card" type="button">Make my postcard</button></div>`
    document.body.append(this.el)
    this.label = document.createElement('div'); this.label.className = 'album__label'; document.body.append(this.label)
    this.gems = document.createElement('div'); this.gems.className = 'album__gems'; document.body.append(this.gems)
    this.el.querySelector('.album__card')!.addEventListener('click', (e) => { e.stopPropagation(); if (this.state !== 'open') return; this.get.postcard(); this.carding = true; this.el.classList.remove('is-on') }) // (the postcard is of the glass as it is: broken)
    // while it is open nothing reaches the scene (the globe can't be taken hold of): caught first, before the scene's own
    for (const t of ['pointermove', 'mousemove', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick', 'contextmenu', 'wheel', 'touchstart', 'touchmove', 'keydown'] as const)
      addEventListener(t, (e) => {
        if (t === 'pointermove') { const p = e as PointerEvent; this.mx = p.clientX; this.my = p.clientY; this.mouse.set((p.clientX / innerWidth) * 2 - 1, -(p.clientY / innerHeight) * 2 + 1) }
        if (this.state === 'closed' || this.carding || (e.target as Element | null)?.closest?.('.album__buttons, .lil-gui')) return // (the postcard, open over it, has the hand)
        e.stopImmediatePropagation()
        if ((t === 'keydown' && (e as KeyboardEvent).key === 'Escape') || (t === 'click' && this.t > 0.4)) this.close() // (a click anywhere closes it, like the menu)
      }, { capture: true, passive: false } as any)
  }

  /** the glass made: the cracks' sheet and the seven pieces (once, in a quiet moment after the page has loaded, or at the
   *  first opening); the other breaks are cut one by one in idle moments after it */
  prepare() {
    if (this.lines) return
    const lm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    lm.colorNode = this.lineShader(); lm.fog = false
    this.lines = new THREE.Mesh(new THREE.SphereGeometry(1.006, 96, 64), lm)
    this.lines.frustumCulled = false; this.lines.renderOrder = 50
    this.group.add(this.lines)
    const gm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true })
    gm.colorNode = this.glassShader(); gm.fog = false; gm.alphaTest = 0.5
    for (let i = 0; i < N; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), gm); m.frustumCulled = false; m.renderOrder = 51; m.visible = false; this.group.add(m); this.pieces.push(m) }
    this.use(0)
    gm.mrtNode = albumGold.pieceNode(this.foundU) // (their gold, written beside their colour)
    // the sheet of films, drawn once: each piece's square — the film's picture (loaded now, ahead of the first opening), its mark until it is in
    const g = this.atlas.getContext('2d')!
    g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024)
    REEL_FILMS.forEach((f, i) => {
      const x = (i % 4) * 512, y = Math.floor(i / 4) * 512, src = filmPic(f.scene)
      g.fillStyle = '#0c0d0d'; g.fillRect(x, y, 512, 512); g.fillStyle = g.strokeStyle = '#cfcfcf'; drawIcon(g, ICONS[i] as any, x + 256, y + 256, 192)
      if (src) { const im = new Image(); im.onload = () => { g.drawImage(im, x, y, 512, 512); this.atlasTex.needsUpdate = true }; im.src = src }
    })
    this.atlasTex.needsUpdate = true
    let k = 1
    const more = () => { if (k >= PATTERNS.length) return; if (this.state === 'closed') this.cut(PATTERNS[k++]); setTimeout(more, 1500) }
    setTimeout(more, 3000)
  }

  /** drawn for a moment too small to see, inside the picture, while the preloader is up: its shaders made as they are
   *  really drawn — with the gold beside the colour (compiled ahead, apart from the picture, that shader cannot be made) */
  peek(on: boolean) {
    if (on) {
      this.prepare(); if (!this.pieces[0].geometry.getAttribute('position')) { const was = this.last; this.use(Math.max(0, PATTERNS.indexOf(this.pat))); this.last = was } // (its pieces given their glass; the next break still chosen as before)
      this.peekScale = this.group.scale.x; this.group.scale.setScalar(1e-5)
      this.group.visible = true; this.pieces.forEach((m) => (m.visible = true))
    } else if (this.state === 'closed') {
      this.group.visible = false; this.group.scale.setScalar(this.peekScale); this.pieces.forEach((m) => (m.visible = false))
    }
  }
  private peekScale = 1
  private cut(P: Pattern) { if (P.geo && this.cutThick === ALBUM.thick) return; P.geo?.forEach((g) => g.dispose()); P.geo = cutPieces(P, ALBUM.thick) }
  /** a break put in play: its pieces on the meshes, its lines in the shaders */
  private use(k: number) {
    if (this.cutThick !== ALBUM.thick) { for (const P of PATTERNS) { P.geo?.forEach((g) => g.dispose()); P.geo = null } this.cutThick = ALBUM.thick }
    const P = (this.pat = PATTERNS[k]); this.last = k
    this.cut(P)
    P.seeds.forEach((s, i) => { (this.seedU[i].value as THREE.Vector3).copy(s); this.biasU[i].value = P.bias[i]; this.pieces[i].geometry = P.geo![i] })
    ;(this.impactU.value as THREE.Vector3).copy(P.impact)
    const q = new THREE.Quaternion().setFromUnitVectors(P.impact, new THREE.Vector3(0, 0, 1)) // (the glass turned so the blow lies along +z: the hairlines' frame)
    ;(this.hairRot.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q))
  }

  /** the hairlines at a point of the glass: 0 … 1 */
  private hairAt(p: any, angI: any) {
    const hp = (this.hairRot as any).mul(p)
    const h1 = float(-9).toVar(), h2 = float(-9).toVar(), hs1 = vec3(0, 0, 1).toVar(), hs2 = vec3(0, 1, 0).toVar()
    HAIRS.forEach((s) => {
      const d = hp.dot(V(s))
      If(d.greaterThan(h1), () => { h2.assign(h1); hs2.assign(hs1); h1.assign(d); hs1.assign(V(s)) }).ElseIf(d.greaterThan(h2), () => { h2.assign(d); hs2.assign(V(s)) })
    })
    const hEdge = h1.sub(h2).div(hs1.sub(hs2).length().max(0.05)), haa = fwidth(hEdge).mul(1.2).max(0.0004)
    return float(1).sub(smoothstep(ALBUM.line.mul(0.45), ALBUM.line.mul(0.45).add(haa), hEdge)).mul(smoothstep(0.85, 0.1, angI)).mul(ALBUM.hair)
  }

  /** before it bursts: the cracks running over the whole glass (drawn for each pixel: sharp at any size) */
  private lineShader() {
    const A = ALBUM
    return Fn(() => {
      const pw = positionLocal.normalize(), p = warpN(pw)
      const b1 = float(-9).toVar(), b2 = float(-9).toVar(), s1 = vec3(0, 0, 1).toVar(), s2 = vec3(0, 1, 0).toVar()
      this.seedU.forEach((s, i) => {
        const d = p.dot(s as any).add(this.biasU[i] as any)
        If(d.greaterThan(b1), () => { b2.assign(b1); s2.assign(s1); b1.assign(d); s1.assign(s as any) }).ElseIf(d.greaterThan(b2), () => { b2.assign(d); s2.assign(s as any) })
      })
      const edge = b1.sub(b2).div(s1.sub(s2).length().max(0.05)), aa = fwidth(edge).mul(1.2).max(0.0004)
      const angI = acos(pw.dot(this.impactU as any).clamp(-1, 1))
      const lag = sin(pw.x.mul(7).add(pw.y.mul(5))).mul(0.5).add(sin(pw.z.mul(9).sub(pw.y.mul(3))).mul(0.5)).mul(0.14)
      const reach = angI.add(lag)
      const rev = smoothstep(this.front, this.front.sub(0.03), reach)
      const tip = smoothstep(0.16, 0, abs(reach.sub(this.front))).mul(this.flash)
      const line = float(1).sub(smoothstep(A.line, A.line.add(aa), edge))
      const glints = smoothstep(0.55, 1, sin(pw.x.mul(61).add(pw.y.mul(47)).add(pw.z.mul(53)))).mul(0.8).add(0.35)
      const hair = this.hairAt(pw, angI).mul(rev)
      const glow = tip.mul(smoothstep(0.03, 0, edge)).mul(0.9)
      const st = smoothstep(0.07, 0, angI).mul(this.stress)
      const v = line.mul(glints).mul(rev).mul(tip.mul(3).add(0.9)).add(hair.mul(0.55)).add(glow).add(st.mul(1.4))
      const a = line.mul(rev).add(hair.mul(0.6)).add(glow).add(st)
      return vec4(vec3(0.9, 1, 0.97).mul(v).mul(this.boost), a.clamp(0, 1))
    })()
  }

  /** the pieces: glass. What is behind, bent through it; the room's light on it; its broken sides deep and green; a film in it */
  private glassShader() {
    const A = ALBUM, behind = viewportTexture()
    return Fn(() => {
      const kind = attribute('kind', 'float'), rim = attribute('rim', 'float'), cell = attribute('cell', 'float')
      const side = step(1.5, kind) // 1 on a broken side
      const n = normalView.normalize(), vdir = positionView.normalize().negate()
      const ndv = n.dot(vdir).abs().clamp(0, 1)
      const r = n.mul(n.dot(vdir).mul(2)).sub(vdir)
      // the room: a soft window up and to the left, a smaller light to the right, a thin horizon
      const room = smoothstep(0.35, 0.95, r.dot(vec3(-0.42, 0.62, 0.66))).add(smoothstep(0.6, 0.98, r.dot(vec3(0.7, 0.2, 0.68))).mul(0.35)).add(smoothstep(0.12, 0, abs(r.y.add(0.05))).mul(0.15)).add(0.03).mul(A.shine)
      const fres = pow(float(1).sub(ndv), 5).mul(0.96).add(0.04)
      const green = vec3(0.6, 0.92, 0.8)
      // a face: what is behind, bent a little, a breath of green; the room reflected the more the flatter the eye looks along it
      const bg = behind.sample(screenUV.add(vec2(n.x, n.y.negate()).mul(A.bend).mul(float(1).sub(ndv).add(0.25)))).rgb
      const pl = positionLocal.normalize()
      const angI = acos(pl.dot(this.impactU as any).clamp(-1, 1))
      const hair = this.hairAt(pl, angI)
      const lip = smoothstep(0.5, 1, rim).mul(0.8)
      const ringK = smoothstep(0.25, 0, abs(angI.sub(this.ring))).mul(step(0, this.ring)).mul(smoothstep(3.6, 2.4, this.ring))
      const own = vec3(room.mul(fres).add(lip).add(hair.mul(0.5)).add(ringK.mul(0.35)).add(this.flash.mul(0.25)))
      let face: any = bg.mul(mix(vec3(1, 1, 1), green, 0.1)).add(own.mul(this.boost))
      // its film (one sheet of all seven), surfacing in its turn, darker toward the rim; the room's light still over it
      const q = uv().clamp(0.02, 0.98), col4 = cell.mod(4), row = floor(cell.div(4))
      const film = texture(this.atlasTex, vec2(col4.add(q.x).div(4), float(1).sub(row.add(float(1).sub(q.y)).div(2)))).rgb
      const found = (this.foundU as any).element(int(cell))
      // it comes up like a print developing: each piece in its turn, from its middle outward, a soft line of light at the
      // edge of what has come, the picture over-bright at first and settling
      const p = smoothstep(0, 1, this.dev.mul(2.8).sub(cell.mul(0.3)).clamp(0, 1))
      const far = uv().sub(0.5).length().mul(2)
      const come = float(1).sub(smoothstep(p.mul(1.9).sub(0.45), p.mul(1.9), far)).mul(found)
      const shown = come.mul(smoothstep(0, 0.15, p))
      const lit = come.mul(float(1).sub(come)).mul(4).mul(float(1).sub(p)).mul(found)
      const isHover = float(1).sub(smoothstep(0.4, 0.6, abs(cell.sub(this.hover))))
      face = mix(face, film.mul(A.film).mul(float(1).sub(p).mul(0.7).add(1)).mul(float(1).sub(rim.mul(0.5))).mul(isHover.mul(0.25).add(1)).add(own.mul(0.55)).mul(this.boost), shown.mul(0.93)).add(vec3(0.9, 1, 0.97).mul(lit).mul(0.6).mul(this.boost))
      // a broken side: the eye looks along the glass — deep green, dark, lit where it turns to the light,
      // what is behind showing through only dimly and bent hard
      const bg2 = behind.sample(screenUV.add(vec2(n.x, n.y.negate()).mul(A.bend).mul(2.5))).rgb
      const depth = rim // (0 at the outer lip … 1 at the inner)
      const wall = bg2.mul(green).mul(0.4).add(green.mul(room.mul(0.85).add(pow(float(1).sub(ndv), 2).mul(0.3)).add(0.05).add(smoothstep(0.1, 0, depth).mul(0.5)).add(smoothstep(0.9, 1, depth).mul(0.25)).mul(mix(float(1), float(0.6), depth)).add(ringK.mul(0.6)).add(this.flash.mul(0.4))).mul(A.edge).mul(this.boost))
      return vec4(mix(face, wall, side), step(-0.06, pl.z)) // (the far half of the glass is not drawn: nothing round behind the pieces)
    })()
  }

  get isOpen() { return this.state !== 'closed' }
  /** the gold in the pieces drawn into its mask, as they stand this frame (just before the picture) */
  /** burst and standing open (its own sounds — the cracks, the burst — done): the world's sounds and idling wait */
  get settled() { return this.state === 'open' }
  /** the postcard is open over it (its own words and diamonds put away meanwhile) */
  private carding = false
  open(): void {
    if (this.state !== 'closed') return
    this.prepare()
    // which break: the one asked for, or a different one from last time
    let k = Math.round(ALBUM.pattern) - 1
    if (k < 0 || k >= PATTERNS.length) { do k = Math.floor(Math.random() * PATTERNS.length); while (k === this.last && PATTERNS.length > 1) }
    this.use(k)
    const films = this.get.films()
    REEL_FILMS.forEach((f, i) => { this.foundArr[i] = films.has(f.scene) ? 1 : 0 })
    { // the secrets round the globe: found, its icon (gold); not yet, a grey diamond
      const sec = this.get.secrets(), d = Math.min(2, devicePixelRatio || 1), px = Math.round(ALBUM.gemPx)
      this.gems.textContent = ''; this.gemsAt = ''; this.gemFound = EGG_ICONS.map((e) => sec.has(e.id))
      EGG_ICONS.forEach((e, i) => {
        const it = document.createElement('i'); it.style.setProperty('--d', `${(i * 0.025).toFixed(3)}s`)
        if (this.gemFound[i]) {
          const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(px * d); cv.style.width = cv.style.height = `${px}px`
          const g = cv.getContext('2d')!; g.fillStyle = g.strokeStyle = '#e3b04b'; drawIcon(g, e, cv.width / 2, cv.height / 2, cv.width * 0.86, 1.5 * d); it.append(cv)
        } else it.append(document.createElement('b'))
        this.gems.append(it)
      }) }
    this.state = 'opening'; this.t = 0; this.ticks = 0
    this.burstDone = false; this.partU = -1; this.shut = 0; this.ring.value = -1; this.jolt = 0
    this.front.value = 0; this.dev.value = 0; this.flash.value = 0; this.stress.value = 0
    this.show(false)
    this.group.visible = true
    document.body.classList.add('album-open')
  }

  /** the secrets drawn into a picture of the screen (the postcard): `x, y` the picture's corner on screen, `k` its pixels per screen pixel */
  stampGems(g: CanvasRenderingContext2D, x: number, y: number, k: number) {
    const px = Math.round(ALBUM.gemPx)
    this.gemPos.forEach(([gx, gy], i) => {
      const cx = (gx - x) * k, cy = (gy - y) * k, cv = this.gems.children[i]?.firstElementChild
      if (cv instanceof HTMLCanvasElement) g.drawImage(cv, cx - (px * k) / 2, cy - (px * k) / 2, px * k, px * k)
      else { g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); g.fillStyle = '#4a4a4a'; g.fillRect(-3.5 * k, -3.5 * k, 7 * k, 7 * k); g.restore() }
    })
  }

  /** the solid pieces shown (burst), or the cracks' sheet (before it, and as it heals) */
  private show(solid: boolean) { this.onSolid?.(solid); if (this.lines) this.lines.visible = !solid; for (const m of this.pieces) m.visible = solid }

  close(then?: () => void) {
    if (this.state === 'closed' || this.state === 'closing') return
    this.afterClose = then ?? null
    this.frontWas = this.front.value
    this.state = 'closing'; this.t = 0
    this.el.classList.remove('is-on'); this.label.classList.remove('is-on')
  }

  update(dt: number) {
    if (this.state === 'closed') { this.dark = 0; albumGold.update(0); return }
    const G = this.get.globe(), cam = this.get.camera()
    if (!G) return
    const A = ALBUM, S = Math.max(0.2, A.slow)
    this.t += dt
    const t = this.t / S
    const ramp = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))
    const ease = (x: number) => x * x * (3 - 2 * x)
    if (this.state === 'opening') {
      // 0 … 0.55 the room darkens, a point of stress gathers · 0.55 the first crack ticks out and stops · 0.95, 1.2, 1.38
      // the cracks race on in stutters, each faster and further · 1.85 it bursts · 2.6 the films surface
      this.dark = ease(ramp(t, 0, 0.5)) * A.dark
      this.stress.value = t < 0.55 ? ease(ramp(t, 0.15, 0.55)) * (0.8 + Math.sin(t * 60) * 0.2) : Math.max(0, 1 - (t - 0.55) * 6)
      const K: [number, number][] = [[0.55, 0], [0.61, 0.2], [0.95, 0.23], [1.03, 0.7], [1.2, 0.76], [1.3, 1.6], [1.38, 1.66], [1.62, 3.5]]
      let f = 0
      for (let i = 0; i < K.length; i++) { if (t >= K[i][0]) f = i + 1 < K.length ? K[i][1] + (K[i + 1][1] - K[i][1]) * ease(ramp(t, K[i][0], K[i + 1][0])) : K[i][1] }
      this.front.value = f
      const jumps = [0.55, 0.95, 1.2, 1.38]
      let since = 9; jumps.forEach((j, i) => { if (t >= j) { since = t - j; if (this.ticks <= i) { this.ticks = i + 1; this.onCrack?.(0.35 + i * 0.2) } } })
      this.flash.value = Math.exp(-since * 5)
      const u = t - 1.85
      if (u > 0) {
        // the burst: the thump and the shatter, the picture jolts, the glass is pieces, a ring of light runs out over them
        if (!this.burstDone) { this.burstDone = true; this.show(true); this.onBurst?.(); this.jolt = 9 * A.burst }
        this.partU = u * S
        this.ring.value = u * 5.5
        this.flash.value = Math.exp(-u * 4) * A.burst
      }
      this.dev.value = ramp(t, 2.4, 5.4)
      if (t > 2.9 && !this.el.classList.contains('is-on')) this.el.classList.add('is-on')
      if (t > 5.5) this.state = 'open'
    } else if (this.state === 'open') { this.partU += dt; this.dark = A.dark; this.dev.value = 1; this.flash.value = 0; this.stress.value = 0; this.ring.value = -1 }
    else {
      // the pieces close up; they are one glass again, cracked; the cracks run back into the point they came from
      const u = this.t / Math.max(0.1, A.close)
      this.partU += dt; this.shut = ease(ramp(u, 0, 0.5)); this.ring.value = -1
      if (u >= 0.5 && this.pieces[0]?.visible) { this.show(false); this.frontWas = 3.5 }
      this.dev.value = Math.min(this.dev.value, 1 - ramp(u, 0, 0.35))
      this.front.value = this.frontWas * (1 - ease(ramp(u, 0.5, 1)))
      this.flash.value = ramp(u, 0.45, 0.6) * (1 - ramp(u, 0.85, 1)) * 0.6
      this.dark = A.dark * (1 - ease(ramp(u, 0.3, 1)))
      if (u >= 1) { document.body.classList.remove('album-open'); this.state = 'closed'; this.group.visible = false; const f = this.afterClose; this.afterClose = null; this.dark = 0; this.jolt = 0; if (f) requestAnimationFrame(() => requestAnimationFrame(f)); return } // (after the globe is whole again on screen: the postcard photographs it)
    }
    this.jolt *= Math.exp(-dt * 9)
    this.up = this.partU > 0 ? (1 - Math.exp(-this.partU * 2.5)) * (1 - this.shut) * A.rise : 0
    { const c = this.get.circle(); if (c) this.el.style.transform = `translate(${c.x.toFixed(1)}px, ${(c.y + c.r * A.card).toFixed(1)}px) translate(-50%, -50%)` } // ("Make my postcard": on the globe's base)
    // on the globe itself, its front to the camera
    this.group.position.copy(G.position); this.group.position.y += this.up * G.scale; this.group.scale.setScalar(G.scale)
    this.group.lookAt(cam.position)
    // the piece under the pointer: it comes forward a little, its film's name by it
    this.hov = -1
    if (this.carding && !document.querySelector('.sc, .hc')) { this.carding = false; this.el.classList.add('is-on') } // (the postcard put away: the collection again)
    this.gems.classList.toggle('is-on', this.el.classList.contains('is-on'))
    { // the secrets strung round the globe's outline, over its top from side to side (lifted with the pieces)
      const c = this.get.circle()
      if (c) { const k = `${c.x | 0},${c.y | 0},${c.r | 0},${A.gems},${this.up.toFixed(3)}`
        if (k !== this.gemsAt) { this.gemsAt = k; const n = this.gems.children.length, R = c.r * A.gems, cy = c.y - c.r * this.up; this.gemPos = []
          for (let i = 0; i < n; i++) { const a = Math.PI * (1.17 - (1.34 * i) / Math.max(1, n - 1)), x = c.x + Math.cos(a) * R, y = cy - Math.sin(a) * R
            this.gemPos.push([x, y]); (this.gems.children[i] as HTMLElement).style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)` } } } }
    if (this.state === 'open' && !this.carding) {
      this.group.updateMatrixWorld(true)
      this.ray.setFromCamera(this.mouse, cam)
      const hit = this.ray.intersectObjects(this.pieces, false)[0]
      if (hit) this.hov = this.pieces.indexOf(hit.object as THREE.Mesh)
    }
    this.hover.value = this.hov
    { const e = Math.min(1, Math.max(0, this.partU / 0.8)), k = this.pieces[0]?.visible ? e * e * (3 - 2 * e) * (this.state === 'closing' ? 1 - Math.min(1, this.shut * 2) : 1) : 0
      albumGold.update(k) } // (the gold in the pieces: each writes its own)
    let gh = -1 // (a secret under the pointer: its name, if found)
    if (this.state === 'open' && !this.carding && this.hov < 0) { const r = A.gemPx * 0.8; this.gemPos.forEach(([x, y], i) => { if (Math.hypot(x - this.mx, y - this.my) < r) gh = i }) }
    if (gh >= 0) { // (the pieces themselves carry no name)
      this.label.textContent = this.gemFound[gh] ? EGG_ICONS[gh].name : 'A secret, not found yet'
      this.label.style.transform = `translate(${this.mx + 16}px, ${this.my - 10}px)`
      this.label.classList.add('is-on')
    } else this.label.classList.remove('is-on')
    this.move(dt)
  }

  /** where each piece is: flung out from the blow over the glass (fast, too far, back, settling — its own moment in the
   *  wave), pushed out from the middle, tipped out of the sphere so its broken sides show, turned about its own middle
   *  with a wobble that dies away; and afterwards drifting, never quite still */
  private move(dt: number) {
    const A = ALBUM, P = this.pat, now = performance.now() / 1000, keep = 1 - this.shut
    P.seeds.forEach((s, i) => {
      const K = P.kick[i], u = Math.max(0, this.partU - P.delay[i] * 0.1)
      this.lift[i] += ((i === this.hov ? 1 : 0) - this.lift[i]) * (1 - Math.exp(-dt * 8))
      const out = (1 - Math.exp(-u * 16)) * (1 + 0.55 * Math.exp(-u * 2.4) * Math.cos(u * 5.2 + K.ph * 0.3)) // (the fling: out at once, a slow swing settling)
      const live = Math.min(1, u * 0.5) * A.alive
      const slide = (A.gap * K.k * out + Math.sin(now * 0.42 + K.ph) * 0.004 * live) * keep
      const spun = (1 - Math.exp(-u * 12)) * (1 + 0.9 * Math.exp(-u * 1.7) * Math.sin(u * 6.3 + K.ph))
      const twist = (A.twist * K.tw * spun + Math.sin(now * 0.31 + K.ph * 2) * 0.012 * live) * keep
      const tip = (A.tilt * K.k * (1 - Math.exp(-u * 9)) * (1 + 0.7 * Math.exp(-u * 2) * Math.cos(u * 4.4 + K.ph)) + Math.sin(now * 0.5 + K.ph * 3) * 0.02 * live) * keep
      const push = (A.push * out + this.lift[i] * 0.05) * keep + Math.abs(Math.sin(tip)) * 0.75 // (and out by as much as its tipping dips its edge: it never sinks into the globe)
      // slide: about the axis that carries the piece's middle away from the blow · tip: about an axis lying in the glass, through its middle
      this.ax.crossVectors(P.impact, s); if (this.ax.lengthSq() < 1e-4) this.ax.set(0, 1, 0); this.ax.normalize()
      this.qa.setFromAxisAngle(this.ax, slide)
      this.v.set(Math.cos(K.ta), Math.sin(K.ta), 0); this.v.addScaledVector(s, -this.v.dot(s)).normalize()
      this.qb.setFromAxisAngle(this.v, tip)
      this.qc.setFromAxisAngle(s, twist)
      const m = this.pieces[i]
      m.quaternion.copy(this.qa).multiply(this.qb).multiply(this.qc)
      // (the tip turns it about its own middle, not the globe's: its middle put back where it was, then pushed out)
      this.v.copy(s).applyQuaternion(this.qb).negate().add(s).addScaledVector(s, push).applyQuaternion(this.qa)
      m.position.copy(this.v)
    })
  }
}

const CSS = `
body.album-open, body.album-open *, body.album-open[data-cursor] #webgl { cursor: url("${arrowCur}") 6 4, default !important; } body.album-open .wait-cursor { display: none !important; } /* (the collection open: only the plain pointer, everywhere) */
body.album-open .hr-cv, body.album-open .hr-g, body.album-open .mr-cv, body.album-open .cl-spark, body.album-open .clock-legend, body.album-open .hint-dock, body.album-open .wonka-cue, body.album-open .film-exit { opacity: 0 !important; transition: opacity .3s; pointer-events: none; }
.album { position: fixed; left: 0; top: 0; z-index: 90; pointer-events: none; opacity: 0; transition: opacity .9s ease; }
.album.is-on { opacity: 1; }
.album.is-on .album__buttons { pointer-events: auto; }
.album__card { position: relative; padding: 8px 2px; border: 0; background: none; color: #e3b04b; font: 400 10px/1 'Fragment Mono', ui-monospace, monospace; letter-spacing: .22em; text-transform: uppercase; cursor: pointer; opacity: .8; transition: opacity .4s ease; }
.album__card::after { content: ''; position: absolute; left: 0; right: 0; bottom: 2px; height: 1px; background: currentColor; transform: scaleX(.35); transition: transform 1s cubic-bezier(.16,1,.3,1); }
.album__card:hover { opacity: 1; } .album__card:hover::after { transform: scaleX(1); }
.album__label { position: fixed; left: 0; top: 0; z-index: 91; pointer-events: none; padding: 5px 11px; border-radius: 8px; background: rgba(10,10,10,.75); color: #ececec; font: italic 400 14px Didot, 'Bodoni 72', 'Playfair Display', Georgia, serif; opacity: 0; transition: opacity .2s; white-space: nowrap; }
.album__label.is-on { opacity: 1; }
.album__gems { position: fixed; left: 0; top: 0; z-index: 90; pointer-events: none; opacity: 0; transition: opacity .3s; }
.album__gems.is-on { opacity: 1; }
.album__gems i { position: absolute; left: 0; top: 0; display: grid; place-items: center; }
.album__gems i > * { display: block; transform: scale(0); }
.album__gems.is-on i > * { animation: album-gem .5s cubic-bezier(.3,1.6,.5,1) var(--d) forwards; }
.album__gems b { width: 7px; height: 7px; background: #4a4a4a; rotate: 45deg; }
@keyframes album-gem { to { transform: scale(1); } }
`
