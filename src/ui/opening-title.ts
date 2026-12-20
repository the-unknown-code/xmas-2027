import * as THREE from 'three/webgpu'

/**
 * The opening title, cut like a film's trailer (drawn each frame on a canvas the size of the screen; the post lays it
 * into the black, the scene glimpsed under it, so the scene's ink takes it away with the black — see Post.titleShow).
 * Hard cuts, quickening: SEVEN FILMS / a flash of the snow globe itself / ONE GLOBE / a shorter flash / CAN YOU FIND
 * THEM ALL? / a shorter one still — each card small and never still: the first pushing in, the second pulling back, the
 * third pushing in harder. Then nothing, a beat of black; SNOWREEL cuts in, its light blooming the way film's does (the
 * red halation round bright things), the frame flashing. The words in Didot (Bodoni Moda where there is no Didot), every
 * one centred on the globe, across and up and down (its lines too: | breaks one).
 * First, before any word: the globe itself, in quick cuts — `shots` shots of `shotLen` (s) each, close and far, from below,
 * above, at a tilt, each drifting a little (shotDrift) — seen this bright (shotGlimpse); then `shotGap` of black.
 * Times in seconds (× speed): start (the first shot) · card1-3 (how long each card is up) · flash1-3 (each flash of the
 * globe after it) · beat (the black before the slam) · hold (the name held before the ink). push: how much a card grows
 * or shrinks while it is up (0 = still). word1-3, name: the words (| = new line) · col1-3, colName: their colours ·
 * whip: as the name lands, the white ribbons of a shake whip round the globe — whipIn s after it, for whipFor s, as hard as
 * a shake this fast (whipSpeed, globe units/s; a real shake's ribbons are full at 3) · sub: the line in mono under the name (colSub, subSize × screen height, subTrack × its size, subGap px under the name at
 * 720 high; in subIn s after the name, fading in over subFade s) · fill3, fillName: the third card / the name comes in as ink, soaking into its drawn outline from the middle outward, over
 * fillTime (s) · size1-3, size: their letters' height (× screen height) · track: the name's spacing (× its size) · glimpse: the globe under the black between
 * cuts · flashGlimpse: how bright it flashes · halation: the glow round the words · grain: film grain on the black
 */
export const OPENING = {
  speed: 1, start: 0.35, shots: 6, shotLen: 0.16, shotGap: 0.15, shotGlimpse: 0.8, shotDrift: 0.06, cardShots: true, cardDrift: 0.08, card1: 0.75, card2: 0.65, card3: 0.9, nameZoom: 1.05, flash1: 0.16, flash2: 0.13, flash3: 0.1, beat: 0.45, hold: 1.6,
  push: 0, fill3: false, fillName: true, fillTime: 1, word1: 'Seven films', word2: 'One globe', word3: 'Can you find them all?', name: 'SNOWREEL', sub: 'An unknown Christmas experience', colSub: '#9d978d', subSize: 0.0153, subTrack: 0.24, subGap: 12, subIn: 0.5, subFade: 0.7, whip: true, whipIn: 0, whipFor: 0.9, whipSpeed: 3.6,
  col1: '#f4efe6', col2: '#f4efe6', col3: '#f4efe6', colName: '#f4efe6', size1: 0.029, size2: 0.029, size3: 0.029, size: 0.05, track: 0.22, glimpse: 0.12, flashGlimpse: 0.85, halation: 0.6, grain: 0.06,
}

let MONO: string | undefined
const SERIF = "Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif"
const E = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const sp = () => Math.max(0.1, OPENING.speed)

/** the cut list (s, before speed): each card's start and length, and its flash's */
/** the globe's own shots, before the words: how far (× the usual distance), round (yaw, rad), up or down (pitch, rad),
 *  where it looks (× the globe's radius above its middle), tilted (roll, rad) — close, far, low, high, crooked */
const SHOTS = [
  { dist: 0.42, yaw: -0.55, pitch: 0.12, look: 0.35, roll: 0 },
  { dist: 0.62, yaw: 0.45, pitch: -0.22, look: -0.55, roll: 0 },
  { dist: 1.25, yaw: 1.05, pitch: 0.06, look: 0, roll: 0 },
  { dist: 0.7, yaw: -0.15, pitch: 0.85, look: 0, roll: 0 },
  { dist: 0.36, yaw: 0.7, pitch: 0.05, look: 0.15, roll: 0 },
  { dist: 0.85, yaw: -0.95, pitch: 0.2, look: 0, roll: 0.14 },
  { dist: 0.5, yaw: 0.2, pitch: 0.4, look: 0.5, roll: -0.08 },
  { dist: 1.05, yaw: -0.4, pitch: -0.12, look: -0.2, roll: 0 },
]

/** the globe's shot at `t` (s, real) before the words: its framing and how far through it (0 … 1), or null */
export function openingShot(t: number) {
  const O = OPENING, u = t * sp() - O.start, n = Math.min(SHOTS.length, Math.max(0, Math.round(O.shots)))
  if (u < 0 || u >= n * O.shotLen) return null
  const i = Math.floor(u / O.shotLen)
  return { ...SHOTS[i], k: (u - i * O.shotLen) / O.shotLen, drift: O.shotDrift }
}

/** under the three cards and their flashes, the globe framed again each time — a framing under each card, a new one cut
 *  to at its flash (none under the name: there the scene's own pose, as the ink will open on it) */
const CARD_SHOTS = [
  { dist: 0.78, yaw: 0.6, pitch: 0.18, look: 0.1, roll: 0.05 },
  { dist: 0.4, yaw: -0.35, pitch: 0.02, look: 0.3, roll: 0 },
  { dist: 1.15, yaw: -0.8, pitch: 0.32, look: 0, roll: -0.06 },
  { dist: 0.55, yaw: 0.95, pitch: -0.18, look: -0.35, roll: 0 },
  { dist: 0.9, yaw: 0.15, pitch: 0.6, look: 0, roll: 0.1 },
  { dist: 0.46, yaw: -0.7, pitch: 0.08, look: 0.2, roll: 0 },
]

/** the camera's framing at `t` (s, real) through the title: the first shots, then a framing under each card and its
 *  flash (cardShots); null before them, in the beat and under the name */
export function openingFrame(t: number) {
  const sh = openingShot(t); if (sh || !OPENING.cardShots) return sh
  const u = t * sp(), T = timeline()
  for (let i = 0; i < T.cards.length; i++) {
    const c = T.cards[i], f = u - c.at
    if (f >= 0 && f < c.len) return { ...CARD_SHOTS[i * 2], k: f / c.len, drift: OPENING.cardDrift }
    if (f >= c.len && f < c.len + c.flash) return { ...CARD_SHOTS[i * 2 + 1], k: (f - c.len) / c.flash, drift: OPENING.cardDrift * 0.5 }
  }
  return null
}

/** under the name: the whole picture's zoom at `t` (s, real), from nameZoom when it lands, easing down to 1 by the ink */
export function openingZoom(t: number) {
  const O = OPENING, T = timeline(), f = (t * sp() - T.slam) / Math.max(0.01, T.end - T.slam)
  if (f < 0 || f >= 1 || O.nameZoom <= 1) return 1
  const e = Math.sin(f * Math.PI / 2) // (gentle all the way: slow, landing soft)
  return O.nameZoom + (1 - O.nameZoom) * e
}

/** as the name lands: whether the shake's white ribbons whip round the globe at `t` (s, real) */
export function openingWhip(t: number) {
  const O = OPENING; if (!O.whip) return false
  const s = t * sp() - timeline().slam - O.whipIn
  return s >= 0 && s < O.whipFor
}

function timeline() {
  const O = OPENING, cards: { at: number; len: number; flash: number }[] = []
  const n = Math.min(SHOTS.length, Math.max(0, Math.round(O.shots)))
  let t = O.start + (n ? n * O.shotLen + O.shotGap : 0)
  for (const [len, flash] of [[O.card1, O.flash1], [O.card2, O.flash2], [O.card3, O.flash3]]) { cards.push({ at: t, len, flash }); t += len + flash }
  const slam = t + O.beat
  return { cards, slam, end: slam + O.hold }
}

/** how long the title runs, all of it seen (s, real): the name slammed in and held — the scene's ink waits for it */
export function openingLength() { return timeline().end / sp() }

/** the title's beats (s, real), for its score: each card's cut, each flash (and its length), the slam */
export function openingBeats() {
  const T = timeline(), r = (x: number) => x / sp()
  const n = Math.min(SHOTS.length, Math.max(0, Math.round(OPENING.shots)))
  return { shots: [...Array(n)].map((_, i) => r(OPENING.start + i * OPENING.shotLen)), cuts: T.cards.map((c) => r(c.at)), flashes: T.cards.map((c) => r(c.at + c.len)), flashLen: T.cards.map((c) => r(c.flash)), slam: r(T.slam), end: r(T.end) }
}

/** the scene under the black at `t` (s, real): how much of it shows, and how soft — dim between the cuts, bright in a flash, none in the beat before the slam */
export function openingGlimpse(t: number) {
  const O = OPENING, T = timeline(), u = t * sp()
  if (openingShot(t)) return { glimpse: O.shotGlimpse, soft: 0.12, grain: O.grain } // (the globe's own shots: bright, near sharp)
  const flash = T.cards.some((c) => u >= c.at + c.len && u < c.at + c.len + c.flash)
  const beat = u > T.slam - O.beat && u < T.slam
  const firstCard = T.cards[0].at
  return { glimpse: flash ? O.flashGlimpse : beat || (u < firstCard && u > O.start) ? 0 : O.glimpse * E(u / 0.5), soft: flash ? 0.3 : 0.9, grain: O.grain }
}

export class OpeningTitle {
  readonly canvas = document.createElement('canvas')
  readonly tex: THREE.CanvasTexture
  private g: CanvasRenderingContext2D
  private k = 1
  /** where the globe is on the screen (css px): the words are centred on it */
  at: (() => { x: number; y: number; r: number } | null) | null = null

  constructor() {
    this.canvas.width = this.canvas.height = 2
    this.g = this.canvas.getContext('2d')!
    this.tex = new THREE.CanvasTexture(this.canvas)
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter
    void document.fonts?.load(`400 40px ${SERIF}`) // (the words' face fetched ahead)
  }

  /** made ready for a showing: the screen's size (at most 1920 wide: one pixel a pixel) */
  start() {
    const s = Math.min(1, 1920 / innerWidth), W = Math.round(innerWidth * s), H = Math.round(innerHeight * s)
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; this.tex.dispose() }
    this.ink.width = W; this.ink.height = H
    // the ink's blots for this showing: where each drop lands (over the words, −0.5 … 0.5 of their box), its size, its ragged lobes
    this.blots = Array.from({ length: 22 }, () => { const x = Math.random() - 0.5, y = (Math.random() - 0.5) * 0.9; return { x, y, r: 0.55 + Math.random() * 0.7, lobes: Array.from({ length: 5 }, () => ({ a: Math.random() * 6.283, d: 0.35 + Math.random() * 0.5, r: 0.3 + Math.random() * 0.4 })) } }).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    this.k = H / 720 // (the glow's reach, for the screen's size)
  }

  private ink = document.createElement('canvas')
  private blots: { x: number; y: number; r: number; lobes: { a: number; d: number; r: number }[] }[] = []

  /** the canvas let go (its pixels, its picture on the graphics card) once the ink has taken the title */
  stop() { this.ink.width = this.ink.height = 1; this.canvas.width = this.canvas.height = 2; this.tex.dispose() }

  /** the frame at `t` seconds into the title */
  draw(t: number) {
    const O = OPENING, T = timeline(), g = this.g, W = this.canvas.width, H = this.canvas.height, k = this.k
    t *= sp()
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H) // (opaque black: the post adds it onto the scene glimpsed under it)
    // the globe's middle on this canvas: every word centred on it, across and up and down
    const c = this.at?.(), sc = W / innerWidth, cx = c ? c.x * sc : W / 2, cy = c ? c.y * sc : H / 2
    // a block of words (| = a new line), centred on the globe, the glow film gives bright things (red-orange, wide) under it;
    // never wider than the screen (made smaller to fit)
    const block = (text: string, heightK: number, trackK: number, col: string, scale = 1, glow = 1, fill = 1) => {
      const lines = text.toUpperCase().split('|').map((l) => l.trim())
      let px = H * heightK
      g.font = `400 ${Math.round(px)}px ${SERIF}`; ;(g as any).letterSpacing = `${(px * trackK).toFixed(1)}px`
      const widest = Math.max(...lines.map((l) => g.measureText(l).width)); if (widest > W * 0.92) px *= (W * 0.92) / widest
      const tr = px * trackK, lh = px * 1.18
      g.save(); g.translate(cx, cy); g.scale(scale, scale)
      g.font = `400 ${Math.round(px)}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; ;(g as any).letterSpacing = `${tr.toFixed(1)}px`
      const ys = lines.map((_, i) => (i - (lines.length - 1) / 2) * lh)
      if (fill >= 1) {
        lines.forEach((l, i) => {
          if (O.halation > 0 && glow > 0) { g.globalAlpha = Math.min(1, O.halation * glow); g.shadowColor = 'rgba(255,90,40,.9)'; g.shadowBlur = 26 * k * glow; g.fillStyle = col; g.fillText(l, tr / 2, ys[i]) }
          g.shadowBlur = 0; g.globalAlpha = 1; g.fillStyle = col; g.fillText(l, tr / 2, ys[i])
        })
      } else {
        // coming in as ink: its outline drawn first, faint; the ink soaking in from drops over it, the middle first, each
        // spreading in ragged lobes until the letters are full
        g.globalAlpha = 0.4 * Math.min(1, fill * 6); g.strokeStyle = col; g.lineWidth = Math.max(0.8, px * 0.012)
        lines.forEach((l, i) => g.strokeText(l, tr / 2, ys[i]))
        const ic = this.ink.getContext('2d')!, bw = Math.max(...lines.map((l) => g.measureText(l).width)), bh = lh * lines.length
        ic.setTransform(1, 0, 0, 1, 0, 0); ic.globalCompositeOperation = 'source-over'; ic.clearRect(0, 0, W, H)
        ic.translate(cx, cy); ic.scale(scale, scale); ic.fillStyle = '#fff'
        const reach = Math.max(bw / Math.sqrt(this.blots.length) * 0.8, bh * 0.6)
        this.blots.forEach((b, j) => {
          const u = (fill - (j / this.blots.length) * 0.6) / 0.4; if (u <= 0) return
          const e = 1 - Math.pow(1 - Math.min(1, u), 3), r = reach * b.r * e, x = b.x * bw, y = b.y * bh
          ic.beginPath(); ic.arc(x, y, r, 0, 6.283)
          for (const lo of b.lobes) { const lx = x + Math.cos(lo.a) * r * lo.d, ly = y + Math.sin(lo.a) * r * lo.d; ic.moveTo(lx + r * lo.r, ly); ic.arc(lx, ly, r * lo.r, 0, 6.283) }
          ic.fill()
        })
        ic.globalCompositeOperation = 'source-in'; ic.font = g.font; ic.textAlign = 'center'; ic.textBaseline = 'middle'; ;(ic as any).letterSpacing = `${tr.toFixed(1)}px`; ic.fillStyle = col
        lines.forEach((l, i) => ic.fillText(l, tr / 2, ys[i]))
        ;(ic as any).letterSpacing = '0px'
        g.restore(); g.save(); g.globalAlpha = 1; g.drawImage(this.ink, 0, 0)
      }
      ;(g as any).letterSpacing = '0px'; g.restore()
      return ys[ys.length - 1] + px * 0.36 // (how far below the middle its last line's capitals end, before `scale`)
    }
    // the cards: hard cut in (and, if push is set, growing, shrinking, growing while up)
    const cards = [[O.word1, O.size1, O.col1], [O.word2, O.size2, O.col2], [O.word3, O.size3, O.col3]] as const
    T.cards.forEach((cd, i) => {
      const u = (t - cd.at) / cd.len; if (u < 0 || u >= 1) return
      const e = 1 - Math.pow(1 - u, 2), amt = O.push * (i === 2 ? 1.6 : 1)
      block(cards[i][0], cards[i][1], 0.3, cards[i][2], i === 1 ? 1 + amt * (1 - e) : 1 + amt * e, 1, i === 2 && O.fill3 ? (t - cd.at) / Math.max(0.05, O.fillTime) : 1)
    })
    // the name, cut in; the frame flashing with its light, its glow flaring and calming
    const s = t - T.slam
    if (s >= 0) {
      const z = 1 // (the name cut in at its size: no scaling)
      const low = block(O.name, O.size, O.track, O.colName, z, 1 + 2.5 * Math.exp(-s * 5), O.fillName ? s / Math.max(0.05, O.fillTime) : 1)
      // under it, in mono: the line (in a little after, fading up)
      const a = Math.min(1, Math.max(0, (s - O.subIn) / Math.max(0.05, O.subFade)))
      if (O.sub && a > 0) {
        const px = H * O.subSize, tr = px * O.subTrack, e = 1 - Math.pow(1 - a, 3)
        MONO ??= (getComputedStyle(document.documentElement).getPropertyValue('--sf-font-mono').trim() || 'ui-monospace, Menlo, monospace')
        g.save(); g.globalAlpha = e; g.fillStyle = O.colSub; g.font = `400 ${Math.max(6, Math.round(px))}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'top'; ;(g as any).letterSpacing = `${tr.toFixed(1)}px`
        let w = g.measureText(O.sub.toUpperCase()).width; if (w > W * 0.92) { g.font = `400 ${Math.max(6, Math.round(px * W * 0.92 / w))}px ${MONO}` }
        // (letter by letter, each on a whole pixel: spaced by fractions of a pixel, some letters fell sharp and others
        // blurred across two, so a word looked set in another face)
        const txt = O.sub.toUpperCase(), y = Math.round(cy + low + O.subGap * k)
        ;(g as any).letterSpacing = '0px'; g.textAlign = 'left'
        const adv = g.measureText('M').width + tr, x0 = cx - (txt.length * adv - tr) / 2
        for (let i = 0; i < txt.length; i++) if (txt[i] !== ' ') g.fillText(txt[i], Math.round(x0 + i * adv), y)
        g.restore()
      }
      const f = Math.exp(-s * 10); if (f > 0.01) { g.globalAlpha = f * 0.45; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
    }
    this.tex.needsUpdate = true
  }

}
