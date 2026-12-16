/** Lens breathing: as a real lens racks its focus, the picture grows or shrinks a little — pulled close (onto the globe)
 *  it grows; as the opening shot comes into focus it settles back. amount: how much at the most (0.035 = 3.5%) */
export const LENS_BREATH = { on: true, amount: 0.035 }

/** Startle: the globe set down hard on the table — the scene inside jumps, as a cartoon character takes a fright,
 *  and drops back with a wobble. amount: how high (× the knock) · spring: how quick · damp: how soon it settles */
export const STARTLE = { on: true, amount: 0.035, spring: 15, damp: 0.32 }

/** Méliès, shot as the old film was: the picture moves `fps` times a second, its light flickering as a hand-cranked
 *  projector's does (how much: `flicker`, the frame's edges darker and lighter from frame to frame) */
export const MELIES_FILM = { fps: 16, flicker: 0.18 }

/** Scene changes cut on the music: the change waits up to `wait` s, so the new scene lands on a beat (0 = never waits) */
export const BEAT_CUT = { on: true, wait: 0.3 }

export class Startle {
  private y = 0
  private v = 0
  /** a knock on the table, `hit` as hard as the landing's own measure */
  knock(hit: number) { if (STARTLE.on && hit > 0) this.v += Math.min(1.5, hit) * STARTLE.amount * 20 }
  reset() { this.y = 0; this.v = 0 }
  /** how far up the scene is now (world units) */
  update(dt: number) {
    dt = Math.min(dt, 1 / 30)
    const S = STARTLE
    this.v += (-S.spring * S.spring * this.y - 2 * S.spring * S.damp * this.v) * dt
    this.y += this.v * dt
    if (Math.abs(this.y) < 1e-5 && Math.abs(this.v) < 1e-4) { this.y = 0; this.v = 0 }
    return this.y
  }
}
