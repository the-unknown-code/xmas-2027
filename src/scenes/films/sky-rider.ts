import { softCutout } from '../../render/soft-cutout'

/** the rider on the long dragon, far off in the backdrop sky: height (screen heights, at the far end of its lap),
 *  laps a second, how high it flies (up the picture) and how much it dips, how wide it ranges (of the half-width),
 *  how much bigger it is at the near end of its lap, its blur (spread of the soft edge), tone (of the mist) and body ripple */
export const SKY_RIDER = { size: 0.07, speed: 0.03, high: 0.8, dip: 0.05, span: 0.8, near: 1.6, blur: 1, tone: 0.78, wave: 0.03 }

/**
 * A rider on a long antlered sky dragon, a soft far silhouette in the backdrop of the NeverEnding scene: it flies
 * across the sky away from us, small and high, turns, and comes back across a little nearer and bigger, then turns
 * again — facing the way it flies (it flips as it turns). Painted by the backdrop (mood.ts) behind the film's lands,
 * in a tone of the mist, blurred like the far pieces; this works out where it is.
 */
export class SkyRider {
  static url = new URL('../../assets/textures/sky-rider.png', import.meta.url).href
  static ASPECT = 512 / 325

  /** its picture: a soft-edged cut-out (pre-blurred, smooth when drawn small or large), with mips for the blur */
  static texture() { return softCutout(SkyRider.url) }

  /** at time t, in a picture half `half` screen heights wide: centre x, centre up, height, signed width (− = flipped) */
  static at(t: number, half: number): [number, number, number, number] {
    const C = SKY_RIDER, s = t * C.speed * Math.PI * 2
    const near = 0.5 - 0.5 * Math.cos(s) // 0 far … 1 near
    const h = C.size * (1 + (C.near - 1) * near)
    const x = half * C.span * Math.sin(s)
    const y = C.high - C.dip * near + 0.015 * Math.sin(2 * s + 0.7)
    // the picture faces left: flipped while it flies right (sin rising: cos s > 0), easing through each turn
    const w = -Math.tanh(Math.cos(s) * 5) * h * SkyRider.ASPECT
    return [x, y, h, w]
  }
}
