/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import {
  float, frontFacing, hash, mix, select, smoothstep, step, texture, time, uniform, uv, vec2, vec3, userData,
} from 'three/tsl'
import { GLOBE } from '../core/dims'
import { texNoise } from '../render/noise'

/**
 * The studio's mark, standing in the globe as a black paper cut-out a few sheets thick. It is not
 * there at first: it comes up out of the snow while ink soaks outward through it from the middle,
 * so the horse, the pole and the letter appear as a spreading blot rather than all at once.
 */
/** A flat mark standing in the snow: the studio's (square, black) by default, or any other picture with transparency — given its size, its grey, and how high its foot stands. */
export function freightScene(logo: THREE.Texture, look: { width?: number; height?: number; tone?: number; foot?: number } = {}) {
  const g = new THREE.Group()
  const soak = uniform(0)
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 })
  // seen from behind, the picture is flipped back so the letter never reads mirrored
  const at = vec2(select(frontFacing, uv().x, uv().x.oneMinus()), uv().y)
  const q = at.sub(0.5).mul(2)
  const rag = texNoise(vec3(q.x.mul(4), q.y.mul(4), 2.0)).mul(0.26).add(texNoise(vec3(q.x.mul(13), q.y.mul(13), 5.0)).mul(0.1))
  const soaked = smoothstep(0, 0.05, soak.mul(2.3).sub(0.4).sub(q.length().add(rag)))
  mat.colorNode = vec3(look.tone ?? 0.004)
  mat.opacityNode = texture(logo, at).a.mul(soaked)
  mat.fog = false
  const H = look.height ?? 1.14
  const stand = new THREE.Group()
  const sheet = new THREE.PlaneGeometry(look.width ?? H, H)
  for (let k = 0; k < 6; k++) {
    const m = new THREE.Mesh(sheet, mat)
    m.position.z = (k - 2.5) * 0.012
    stand.add(m)
  }
  const restY = GLOBE.groundY + H / 2 + (look.foot ?? -H * 0.04) // the mark's feet are 3.5% above the bottom of the picture
  stand.position.y = restY
  g.add(stand)

  let t = 0
  g.userData.update = (dt: number) => {
    t += dt
    // up out of the snow, overshooting a little and settling
    const k = Math.min(1, t / 1.3)
    const back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
    stand.position.y = restY - 0.55 * (1 - back)
    const s = Math.min(1, Math.max(0, (t - 0.1) / 1.9))
    soak.value = 1 - (1 - s) ** 2
  }
  g.userData.update(0)
  return g
}

/**
 * The title card of "Le Voyage dans la Lune", standing inside the globe: a sheet as wide and tall
 * as the glass allows, with the card's own frame round its edges (one corner of the real card,
 * mirrored into all four) and the film's title lettered across the middle. Its middle is open, so
 * the inside of the globe shows through. It is drawn in — first the outline of the opening as a
 * line, from the middle of each side round into the corners, then the card filling in behind it,
 * then the lettering — and it weaves and flickers a very little, as a projected card does.
 * `look` holds the settings it is drawn with (all live): how far it is drawn in, the card's
 * brightness, the weave, the line's width and grey, and the size of the corners.
 */
/** the title card's sheets: how many stand one behind another, and how far apart (globe radii) */
export const TITLE_CARD = { layers: 5, gap: 0.014 }
/** the same for its lettering, which has sheets of its own */
export const TITLE_TEXT = { layers: 3, gap: 0.014, /** how high it stands (0 = bottom of the glass … 1 = top) */ y: uniform(0.61) }

export function titleCardScene(title: THREE.Texture, frame: THREE.Texture, look: { card: any; title: any; tone: any; weave: any; stroke: any; strokeTone: any; size: any }) {
  const g = new THREE.Group()
  // The sheet is exactly the inside of the glass, cut through its middle — the whole round of it.
  // The card is bent to fit — its square stretched onto the circle — so its frame lies right
  // against the glass all the way round, its four corners on the diagonals. The lowest part of it
  // is under the snow: the frame runs down the glass on both sides and into the snow bed, as
  // anything standing in the globe does (no lower edge hanging in the air above it).
  const RIM = GLOBE.innerRadius - 0.004 // how far out the glass is
  const DOWN = RIM
  const W = RIM * 2, H = RIM + DOWN
  const tick = time.mul(16).floor()
  const weave = vec2(hash(tick.add(1.3)).sub(0.5), hash(tick.add(7.7)).sub(0.5)).mul(0.012).mul(look.weave)
  const flatUV = uv()
  const py = flatUV.y.mul(H).sub(DOWN) // height above the middle of the globe
  const e = vec2(flatUV.x.sub(0.5).mul(2), py.div(select(py.greaterThan(0), float(RIM), float(DOWN)))) // −1 … 1 across the shape
  const inOval = smoothstep(1.0, 0.992, e.length())
  // (a round laid out square: the "elliptical grid" mapping, which keeps the middle undistorted)
  const k2 = 2 * Math.SQRT2
  const base = e.x.mul(e.x).sub(e.y.mul(e.y))
  const sqx = base.add(2).add(e.x.mul(k2)).max(0).sqrt().sub(base.add(2).sub(e.x.mul(k2)).max(0).sqrt()).mul(0.5)
  const sqy = base.negate().add(2).add(e.y.mul(k2)).max(0).sqrt().sub(base.negate().add(2).sub(e.y.mul(k2)).max(0).sqrt()).mul(0.5)
  const at = vec2(sqx, sqy).clamp(-1, 1).mul(0.5).add(0.5).add(weave)
  // the frame: each corner reaches half-way up the sheet
  const TILE = 555 / 900 // the corner picture's width to its height
  const corner = vec2(at.x.min(at.x.oneMinus()).mul(W / (0.5 * H * TILE)), at.y.min(at.y.oneMinus()).div(0.5)).div(look.size.mul(1.5)) // (in here the corners are half as big again as their setting, to read at this size)
  const card = texture(frame, corner.min(0.998))
  const flick = hash(tick.add(5.5)).sub(0.5).mul(0.16).mul(look.weave).add(1)
  const paper = card.r.pow(2.2).mul(look.tone).mul(2.2) // (bright: it has the globe's dark inside to shine through)
  const away = card.b.oneMinus().mul(12)
  const line = smoothstep(look.stroke, look.stroke.sub(1.3), away).mul(step(0.01, look.stroke))
  // the lettering, across the middle (it comes last, soaking in from its own middle outward)
  const LW = 0.56 // of the sheet's width
  const lu = vec2(at.x.sub(0.5).div(LW).add(0.5), at.y.sub(TITLE_TEXT.y).mul(H / (W * LW * (420 / 1210))).add(0.5))
  const inLetters = step(0, lu.x).mul(step(lu.x, 1)).mul(step(0, lu.y)).mul(step(lu.y, 1))
  // The title's entrance (look.title, 0 → 1, begun once the frame is complete): it is struck into
  // being like a match — a ragged front of white heat runs out from the middle of the lettering,
  // the letters appearing behind it, over-bright at first and cooling to their own white — while
  // its sheets, flung far apart in depth and a third too big, rush together and settle (see update).
  const lq = vec2(lu.x.sub(0.5).mul(1210 / 420), lu.y.sub(0.5))
  const rag = texNoise(vec3(lq.x.mul(3), lq.y.mul(3), 2.0)).mul(0.34).add(texNoise(vec3(lq.x.mul(11), lq.y.mul(11), 5.0)).mul(0.12))
  const burn = look.title.mul(2.4).sub(lq.length().add(rag))
  const lettering = texture(title, lu).a.mul(inLetters).mul(step(0, burn))
  const heat = smoothstep(0.3, 0.0, burn).mul(4).add(look.title.oneMinus().pow(3).mul(3))
  // Two things, each on sheets of its own: the frame, and the lettering. Neither relies on a sheet
  // being seen from behind: every sheet is there twice, back to back, each copy showing its face
  // only — so from any side the frames are all there, and the lettering never reads mirrored.
  // (They are cut-outs — solid where there is card or lettering, nothing elsewhere — and take
  // their place in depth, so whatever is nearer the eye hides what is behind it: turned to the
  // side, the frames in front cover parts of the title.)
  const sided = () => new THREE.MeshBasicNodeMaterial({ side: THREE.FrontSide, alphaTest: 0.5 })
  const frameMat = sided()
  frameMat.colorNode = vec3(mix(paper, look.strokeTone.mul(1.6), line).mul(flick))
  // The frames grow in one after another, from the outermost to the innermost: the largest (the
  // one through the globe's middle) first, then those either side of it, and so on toward the
  // front and the back. And each one grows inward from the glass — a ragged edge creeping from
  // its rim toward the opening until the whole band is there. (Each sheet carries its own place
  // in that order, 0 first … 1 last.)
  const order: any = userData('order', 'float')
  const grown = look.card.mul(1.7).sub(order.mul(0.7)).clamp(0, 1) // this sheet's own progress
  const creep = texNoise(vec3(e.x.mul(2.5), e.y.mul(2.5), 3.0)).mul(0.1).add(texNoise(vec3(e.x.mul(9), e.y.mul(9), 6.0)).mul(0.04))
  const inward = step(float(1.02).sub(grown.mul(0.9)), e.length().add(creep)).mul(step(0.001, grown))
  frameMat.opacityNode = card.a.max(line).mul(inOval).mul(inward)
  frameMat.fog = false
  const textMat = sided()
  textMat.colorNode = vec3(float(1.9).add(heat).mul(flick))
  textMat.opacityNode = lettering.mul(inOval)
  textMat.fog = false
  // Each sheet is a slice of the globe at its own depth, so each is made just as big as the glass
  // is there — smaller the further it is from the middle, toward the front and toward the back
  // alike — and a frame still lies exactly against the glass. How many sheets and how far apart:
  // TITLE_CARD for the frames, TITLE_TEXT for the lettering.
  const geo = new THREE.PlaneGeometry(W, H)
  const textSheets: { sheet: THREE.Mesh; z: number }[] = []
  const stack = (mat: THREE.Material, set: { layers: number; gap: number }) => {
    const n = Math.max(1, Math.round(set.layers))
    for (let k = 0; k < n; k++) {
      const z = THREE.MathUtils.clamp((k - (n - 1) / 2) * set.gap, -RIM * 0.97, RIM * 0.97)
      for (const turned of [false, true]) {
        const sheet = new THREE.Mesh(geo, mat)
        sheet.position.set(0, 0, z)
        if (turned) sheet.rotation.y = Math.PI
        sheet.scale.setScalar(Math.sqrt(RIM * RIM - z * z) / RIM)
        if (mat === textMat) textSheets.push({ sheet, z })
        sheet.userData.order = n > 1 ? Math.abs(k - (n - 1) / 2) / ((n - 1) / 2) : 0
        g.add(sheet)
      }
    }
  }
  g.userData.layout = () => {
    g.clear()
    textSheets.length = 0
    stack(frameMat, TITLE_CARD)
    stack(textMat, TITLE_TEXT)
  }
  let settled = -1
  g.userData.update = () => {
    const k = look.title.value as number
    if (k === settled) return // (nothing to do once it has arrived)
    settled = k
    const e = 1 - (1 - k) ** 3
    const apart = 1 + (1 - e) * 14 // how many times their resting distance apart
    const big = 1 + (1 - e) * 0.35 + Math.sin(e * Math.PI) * 0.05
    for (const { sheet, z } of textSheets) {
      const at = THREE.MathUtils.clamp(z * apart + (1 - e) * 0.25, -RIM * 0.9, RIM * 0.9)
      sheet.position.z = at
      sheet.scale.setScalar(big)
    }
  }
  g.userData.card = TITLE_CARD
  g.userData.layout()
  return g
}
