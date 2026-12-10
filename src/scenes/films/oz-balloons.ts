/** the balloons drifting far off in the Tin Man (Oz) scene's sky: how many (up to 3), their height (screen heights,
 *  the nearest one), how high in the sky they fly, how fast they drift (picture widths a second) and how much they
 *  bob, and their tone (of the mist) */
export const OZ_BALLOONS = { count: 3, size: 0.11, high: 0.72, speed: 0.012, bob: 0.012, tone: 0.8 }

/**
 * Hot-air balloons, far off in the sky behind the Emerald City's land: soft silhouettes in a pale tone of the mist,
 * each at its own height and distance (the farther the smaller and slower), drifting slowly across the sky on the
 * wind and bobbing a little, coming round again from the other side. Painted by the backdrop (mood.ts), as the
 * NeverEnding rider is; this works out where each one is.
 */
export class OzBalloons {
  static url = new URL('../../assets/textures/oz-balloon.png', import.meta.url).href
  static ASPECT = 240 / 362
  static MAX = 3
  // each balloon's own distance (1 nearest), height in the sky, and where it starts
  private static ONE = [{ d: 1, y: 0, x: 0.15 }, { d: 0.62, y: 0.09, x: 0.62 }, { d: 0.42, y: 0.15, x: 0.9 }]

  /** balloon i at time t, in a picture half `half` screen heights wide: centre x, centre up, height, width (0 when not shown) */
  static at(i: number, t: number, half: number): [number, number, number, number] {
    const C = OZ_BALLOONS, b = OzBalloons.ONE[i]
    if (i >= Math.min(OzBalloons.MAX, Math.round(C.count))) return [99, 0, 0.01, 0]
    const h = C.size * b.d, span = 2 * half + 0.4 // (wraps round off one side and back in at the other)
    const x = (((b.x + t * C.speed * b.d) % 1) + 1) % 1 * span - span / 2
    const y = C.high + b.y - (1 - b.d) * 0.05 + C.bob * Math.sin(t * 0.7 * (0.8 + b.d) + i * 2.1)
    return [x, y, h, h * OzBalloons.ASPECT]
  }
}
