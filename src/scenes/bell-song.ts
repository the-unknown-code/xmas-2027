/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { abs, float, frontFacing, mix, select, step, texture, uniform, uv, vec3 } from 'three/tsl'

/**
 * The bell's song: "Jingle Bells" (James Lord Pierpont, 1857: long free), all of it — its four verses, the chorus after
 * each — played note by note, while its words, printed all over the inside of the glass (line after line round it, the
 * song begun again wherever it runs out), light up as they are sung: the word sung now in full ink, wherever it is
 * printed; the rest pale. The words are drawn once; which word is sung is only a number the shader matches.
 * on · after (the song begins this long after the bell comes, s: once Santa has spoken) · bpm · loud · rest (s between rounds) · radius (× the glass) · rows (lines of words, top to bottom) · from / to
 * (the latitudes they fill, °) · size (the letters, × a line) · dim (the unsung words: paled toward white) · follow (turn
 * the sung word round to the front) · turn (how quickly) · ink
 */
export const BELL_SONG = { on: true, after: 5.2, bpm: 160, loud: 0.8, rest: 3, radius: 0.9, rows: 11, from: -38, to: 62, size: 0.62, dim: 0.84, follow: true, turn: 1.2, ink: '#080808' }

// ── the song ── (words split into their sung syllables with '-'; each verse line is sung to its line of the tune)
const VERSES = [
  ['Dash-ing through the snow', 'In a one-horse o-pen sleigh,', 'O\'er the fields we go,', 'Laugh-ing all the way;', 'Bells on bob-tail ring,', 'Mak-ing spir-its bright,', 'What fun it is to ride and sing', 'A sleigh-ing song to-night!'],
  ['A day or two a-go', 'I thought I\'d take a ride,', 'And soon, Miss Fan-ny Bright', 'Was seat-ed by my side;', 'The horse was lean and lank,', 'Mis-for-tune seemed his lot,', 'He got in-to a drift-ed bank,', 'And then we got up-sot.'],
  ['A day or two a-go,', 'The sto-ry I must tell', 'I went out on the snow', 'And on my back I fell;', 'A gent was rid-ing by', 'In a one-horse o-pen sleigh,', 'He laughed as there I sprawl-ing lie,', 'But quick-ly drove a-way.'],
  ['Now the ground is white,', 'Go it while you\'re young,', 'Take the girls to-night', 'And sing this sleigh-ing song;', 'Just get a bob-tailed bay,', 'Two-for-ty as his speed,', 'Hitch him to an o-pen sleigh', 'And crack! you\'ll take the lead.'],
]
/** each verse line's tune (traditional): its notes [semitones from C, beats]; a line sung over more syllables than
 *  notes takes the extra as quick pick-up notes on its first pitch, just before it */
const VERSE_TUNE: [number, number][][] = [
  [[-5, 1], [4, 1], [2, 1], [0, 1], [-5, 3]],
  [[-5, 1], [4, 1], [2, 1], [0, 1], [-3, 3]],
  [[-3, 1], [5, 1], [4, 1], [2, 1], [-1, 3]],
  [[7, 1], [7, 1], [5, 1], [2, 1], [4, 3]],
  [[-5, 1], [4, 1], [2, 1], [0, 1], [-5, 3]],
  [[-5, 1], [4, 1], [2, 1], [0, 1], [-3, 3]],
  [[-3, 1], [-3, 1], [5, 1], [4, 1], [2, 1], [7, 1], [7, 1]],
  [[9, 1], [7, 1], [5, 1], [2, 1], [0, 3]],
]
const CHORUS = 'Jin-gle bells, jin-gle bells, jin-gle all the way. Oh, what fun it is to ride in a one-horse o-pen sleigh, hey! Jin-gle bells, jin-gle bells, jin-gle all the way. Oh, what fun it is to ride in a one-horse o-pen sleigh.'
const CHORUS_TUNE: [number, number][] = [
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, .5], [5, 1], [4, 1], [4, 1], [4, .5], [4, .5], [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2],
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, .5], [5, 1], [4, 1], [4, 1], [4, .5], [4, .5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4],
]

/** the words (each printed once per part of the song: the chorus's the same words each time, so it lights the same) and
 *  the notes, in beats, each with the word it sings */
function build() {
  const words: string[] = [], notes: { at: number; semi: number; len: number; w: number }[] = []
  const flow: number[][] = [] // (the words in order, a part at a time: verse, chorus, verse, …)
  const syll = (w: string) => w.split('-').length, clean = (w: string) => w.replace(/-/g, '')
  const chorusWords = CHORUS.split(' '), chorusIds = chorusWords.map((w) => words.push(clean(w)) - 1)
  let at = 0
  for (const verse of VERSES) {
    const part: number[] = []
    verse.forEach((line, li) => {
      const ws = line.split(' '), ids = ws.map((w) => words.push(clean(w)) - 1)
      part.push(...ids)
      const syl: number[] = []; ws.forEach((w, i) => { for (let k = 0; k < syll(w); k++) syl.push(ids[i]) })
      const core = VERSE_TUNE[li], extra = Math.max(0, syl.length - core.length)
      for (let k = 0; k < extra; k++) notes.push({ at: at - (extra - k) * 0.5, semi: core[0][0], len: 0.5, w: syl[k] }) // (the pick-ups)
      let t = at; core.forEach(([semi, len], k) => { notes.push({ at: t, semi, len, w: syl[extra + Math.min(k, syl.length - extra - 1)] }); t += len })
      at += 8
    })
    flow.push(part)
    const sy: number[] = []; chorusWords.forEach((w, i) => { for (let k = 0; k < syll(w); k++) sy.push(chorusIds[i]) })
    let t = at; CHORUS_TUNE.forEach(([semi, len], k) => { notes.push({ at: t, semi, len, w: sy[k] }); t += len })
    at = t + 1
    flow.push(chorusIds)
  }
  return { words, notes, flow, beats: at }
}
const SONG = build()

/** the words as drawn (one byte a pixel), and for which layout: kept for the visit */
const WORDS_PX = { key: '', glyph: new Uint8Array(4096 * 1536), id: new Uint8Array(1024 * 384), first: new Map<number, number>() }

export class BellSong {
  readonly group = new THREE.Group()
  /** a note to play (semitones from C, loudness): the experience plays it */
  onNote: ((semi: number, level: number) => void) | null = null
  readonly ink = uniform(new THREE.Color(BELL_SONG.ink))
  private lit = uniform(-1); private dim = uniform(BELL_SONG.dim)
  private first = new Map<number, number>() // (each word's first place round the glass, 0 … 1: what the turning brings to the front)
  private mesh: THREE.Mesh
  // (one channel each on the graphics card, not four: the words 4096 × 1536 at 8 bits with their mip levels, about 8 MB,
  //  and their numbers 1024 × 384 — drawn on canvases for the moment of drawing only, then let go)
  //  (the words' bytes kept between visits, in memory: drawn once — ahead, when the bell's shaders are made after load —
  //  so the bell coming in only sends them up)
  private glyphs = new THREE.DataTexture(WORDS_PX.glyph, 4096, 1536, THREE.RedFormat, THREE.UnsignedByteType)
  private ids = new THREE.DataTexture(WORDS_PX.id, 1024, 384, THREE.RedFormat, THREE.UnsignedByteType)
  private built = ''
  private t = 0; private i = 0; private beat0 = 0; private turnNow = 0

  constructor() {
    const G = this.glyphs; G.generateMipmaps = true; G.minFilter = THREE.LinearMipmapLinearFilter; G.magFilter = THREE.LinearFilter; G.anisotropy = 8
    const I = this.ids; I.magFilter = I.minFilter = THREE.NearestFilter; I.generateMipmaps = false
    // (cut-out letters, not see-through: the globe's contents are drawn solid. In ink, as its other dark shapes, read
    //  against its light; the word sung now full ink wherever it is printed, the rest paled toward white; from behind,
    //  through the glass, paler still)
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.45 })
    const id = texture(this.ids, uv()).r.mul(255).sub(1), on = float(1).sub(step(0.5, abs(id.sub(this.lit))))
    const pale = mix(vec3(this.ink as any), vec3(0.93), this.dim), col = mix(pale, vec3(this.ink as any), on)
    m.colorNode = select(frontFacing, col, mix(col, vec3(0.93), 0.9))
    m.opacityNode = texture(this.glyphs, uv()).r
    m.fog = false
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); this.mesh.renderOrder = 52
    this.group.add(this.mesh)
    this.layout()
  }

  /** the words, line after line all round the glass, the song begun again until the lines are full; and beside them,
   *  each word's number, for the lighting */
  private layout() {
    const S = BELL_SONG, key = [S.radius, S.rows, S.from, S.to, S.size].join()
    if (key === this.built) return
    this.built = key
    const fresh = WORDS_PX.key !== key
    if (fresh) {
      const gc = document.createElement('canvas'); gc.width = 4096; gc.height = 1536
      const ic = document.createElement('canvas'); ic.width = 1024; ic.height = 384
      const g = gc.getContext('2d')!, d = ic.getContext('2d')!, W = gc.width, H = gc.height, k = ic.width / W
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H); d.fillStyle = '#000'; d.fillRect(0, 0, ic.width, ic.height)
      const rows = Math.max(2, Math.round(S.rows)), rowH = H / rows, lat = (r: number) => THREE.MathUtils.degToRad(S.to - ((r + 0.5) / rows) * (S.to - S.from))
      const font = (px: number) => `400 ${px}px Didot, "Bodoni 72", "Playfair Display", Georgia, serif`
      // (down the picture spans (to − from)°, across it 360°: the letters drawn wider or narrower to make up the
      //  difference, and wider still toward the top, so on the sphere they stand as they should)
      const fix = ((S.to - S.from) / H) / (360 / W), px = rowH * S.size
      const order = SONG.flow.flat()
      let n = 0
      this.first.clear()
      for (let r = 0; r < rows; r++) {
        const stretch = fix / Math.max(0.25, Math.cos(lat(r))), y = (r + 0.55) * rowH
        g.font = font(px); const gap = g.measureText(' ').width * stretch
        let x = 8
        for (;;) {
          const w = order[n % order.length], word = SONG.words[w], ww = g.measureText(word).width * stretch
          if (x + ww > W - 8) break
          g.save(); g.translate(x, y); g.scale(stretch, 1); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(word, 0, 0); g.restore()
          const v = (w + 1) / 255; d.fillStyle = `rgb(${Math.round(v * 255)},0,0)`; d.fillRect(Math.floor(x * k) - 1, Math.floor((y - px * 0.62) * k), Math.ceil(ww * k) + 2, Math.ceil(px * 1.24 * k))
          if (!this.first.has(w)) this.first.set(w, (x + ww / 2) / W)
          x += ww + gap * (/[.;!,]$/.test(word) ? 2.2 : 1); n++
        }
      }
      // (only their red kept, and the rows turned over: a texture's first row is its bottom, a canvas's its top)
      const red = (cv: HTMLCanvasElement, out: Uint8Array) => {
        const w = cv.width, h = cv.height, px = cv.getContext('2d')!.getImageData(0, 0, w, h).data
        for (let y = 0; y < h; y++) { const src = (h - 1 - y) * w * 4, dst = y * w; for (let x = 0; x < w; x++) out[dst + x] = px[src + x * 4] }
      }
      red(gc, this.glyphs.image.data as Uint8Array); red(ic, this.ids.image.data as Uint8Array)
      gc.width = gc.height = ic.width = ic.height = 1 // (the canvases let go)
      WORDS_PX.key = key; WORDS_PX.first = new Map(this.first)
    } else this.first = new Map(WORDS_PX.first)
    this.glyphs.needsUpdate = true; this.ids.needsUpdate = true
    // the sphere they are printed on: only the band of latitudes they fill
    const a0 = THREE.MathUtils.degToRad(90 - S.to), a1 = THREE.MathUtils.degToRad(90 - S.from)
    const geo = new THREE.SphereGeometry(S.radius * 0.96, 128, 48, Math.PI / 2, Math.PI * 2, a0, a1 - a0)
    this.mesh.geometry.dispose(); this.mesh.geometry = geo
  }

  update(dt: number) {
    const S = BELL_SONG
    this.group.visible = S.on; this.dim.value = S.dim; this.ink.value.set(S.ink)
    if (!S.on) return
    this.layout()
    // the song: note by note at its tempo, from its first verse to its last chorus, a rest, and again
    this.t += dt
    const beat = 60 / Math.max(30, S.bpm), b = (this.t - this.beat0) / beat
    const N = SONG.notes
    while (this.i < N.length && N[this.i].at + 1 <= b) { // (the first pick-ups come a beat in)
      const nt = N[this.i++]
      this.onNote?.(nt.semi, S.loud)
      this.lit.value = nt.w
    }
    if (this.i >= N.length && b > SONG.beats + 1 + S.rest / beat) { this.i = 0; this.beat0 = this.t; this.lit.value = -1 }
    // turning the sung word round to the front
    if (S.follow && this.lit.value >= 0) {
      const u = this.first.get(this.lit.value) ?? 0, want = -(u * Math.PI * 2)
      let dd = want - this.turnNow; dd = Math.atan2(Math.sin(dd), Math.cos(dd))
      this.turnNow += dd * (1 - Math.exp(-dt * S.turn))
      this.group.rotation.y = this.turnNow
    }
  }

  /** its drawn pictures (the words, their numbers): let go with the scene (disposeScene) — 35 MB on the graphics card */
  get textures() { return [this.glyphs, this.ids] }
}
