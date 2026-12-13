/** Small number helpers shared across the CPU side (animation timing, sound, physics). */

/** x held between a and b (0 … 1 by default) */
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** smooth 0 → 1 as x goes 0 → 1 (held at the ends): slow out, slow in */
export const ease = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u) }

/** a → b as t goes 0 → 1 */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Safari (desktop or iOS) — not Chrome, Firefox or Edge — where a few things are done differently */
export const IS_SAFARI = typeof navigator !== 'undefined' && /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(navigator.userAgent)
