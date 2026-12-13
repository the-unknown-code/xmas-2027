import * as THREE from 'three/webgpu'
import { fwidth, mx_noise_float, smoothstep, texture, texture3D, vec2, vec3 } from 'three/tsl'
import { QUALITY } from '../core/quality'

/**
 * Smooth noise for the shaders. Computing it per pixel is the most expensive thing the glass and
 * the snow veils do (measured: the glass alone was a third of the frame on the phone tier), so on
 * the low tier it is read from a small pre-made tiling picture instead: one texture read per call.
 */
const SIZE = 256
const CELLS = 32

function makeNoiseTexture() {
  // classic 2-D gradient noise, wrapped so the picture tiles
  let s = 1234567
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const grad: [number, number][] = []
  for (let i = 0; i < CELLS * CELLS; i++) {
    const a = rand() * Math.PI * 2
    grad.push([Math.cos(a), Math.sin(a)])
  }
  const g = (x: number, y: number) => grad[(y % CELLS) * CELLS + (x % CELLS)]
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const data = new Uint8Array(SIZE * SIZE)
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const x = (px / SIZE) * CELLS
      const y = (py / SIZE) * CELLS
      const x0 = Math.floor(x)
      const y0 = Math.floor(y)
      const fx = x - x0
      const fy = y - y0
      const d = (ix: number, iy: number) => {
        const [gx, gy] = g(x0 + ix, y0 + iy)
        return gx * (fx - ix) + gy * (fy - iy)
      }
      const u = fade(fx)
      const v = fade(fy)
      const n = (d(0, 0) * (1 - u) + d(1, 0) * u) * (1 - v) + (d(0, 1) * (1 - u) + d(1, 1) * u) * v
      data[py * SIZE + px] = Math.max(0, Math.min(255, Math.round((n * 1.4 * 0.5 + 0.5) * 255)))
    }
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

let tex: THREE.DataTexture | null = null

/** noise in about −1…1 from a 3-D point; the third coordinate slides the pattern on the low tier */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
/**
 * Real 3-D gradient noise, baked once into a small 3-D texture (64³, 16 cells a side, tiling): one
 * read of it looks like mx_noise_float — the same kind of noise, the same range — at a fraction of
 * the cost (that one works out eight gradients and a quintic blend for every call, and the glass
 * calls it a dozen times per pixel). `?finenoise` brings the computed one back, to compare.
 */
const C3 = 16, S3 = 64
let tex3: THREE.Data3DTexture | null = null
function makeNoise3D() {
  let s = 7654321
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const grad: number[] = []
  for (let i = 0; i < C3 * C3 * C3; i++) {
    // a random direction on the sphere
    const z = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(1 - z * z)
    grad.push(r * Math.cos(a), r * Math.sin(a), z)
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const data = new Uint8Array(S3 * S3 * S3)
  const k = S3 / C3
  for (let pz = 0; pz < S3; pz++) for (let py = 0; py < S3; py++) for (let px = 0; px < S3; px++) {
    const x = px / k, y = py / k, z = pz / k
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z)
    const fx = x - x0, fy = y - y0, fz = z - z0
    const d = (ix: number, iy: number, iz: number) => {
      const g = (((z0 + iz) % C3) * C3 * C3 + ((y0 + iy) % C3) * C3 + ((x0 + ix) % C3)) * 3
      return grad[g] * (fx - ix) + grad[g + 1] * (fy - iy) + grad[g + 2] * (fz - iz)
    }
    const u = fade(fx), v = fade(fy), w = fade(fz)
    const l = (a: number, b: number, t: number) => a + (b - a) * t
    const n = l(l(l(d(0, 0, 0), d(1, 0, 0), u), l(d(0, 1, 0), d(1, 1, 0), u), v), l(l(d(0, 0, 1), d(1, 0, 1), u), l(d(0, 1, 1), d(1, 1, 1), u), v), w)
    data[(pz * S3 + py) * S3 + px] = Math.max(0, Math.min(255, Math.round((n * 1.15 * 0.5 + 0.5) * 255)))
  }
  const t = new THREE.Data3DTexture(data, S3, S3, S3)
  t.format = THREE.RedFormat
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}
const FINE = !import.meta.env.PROD && new URLSearchParams(location.search).has('finenoise') // (testing: the computed noise, to compare)
export function noise3(p: any): any {
  if (QUALITY.tier === 'low') return texNoise(p)
  if (FINE) return mx_noise_float(p)
  tex3 ??= makeNoise3D()
  return texture3D(tex3, p.div(C3)).r.mul(2).sub(1)
}

/** drop-in for mx_noise_float (a 2-D or 3-D point; a 2-D one lies at z = 0): the baked noise, one texture read */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const noiseAny = (p: any): any => noise3(vec3(p))

/** texNoise from three separate coordinates */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const texNoiseXYZ = (x: any, y: any, z: any): any => texNoise(vec3(x, y, z))

/** the cheap texture noise on every tier, for full-screen uses */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function texNoise(p: any): any {
  tex ??= makeNoiseTexture()
  const at = vec2(p.x, p.y).div(CELLS).add(vec2(0.173, 0.291).mul(p.z))
  return texture(tex, at).r.mul(2).sub(1)
}

/**
 * Fine detail drawn by a shader (hair-lines, brush streaks) is not smoothed by the renderer's
 * anti-aliasing, which only knows about the edges of shapes. When such detail gets finer than the
 * pixels — a small window, a lowered resolution, the rim of the glass — it turns into crawling
 * jagged noise. This says how much of a pattern may be shown: 1 while one step of `coord` (one
 * cell of the pattern) covers a few pixels, falling to 0 as it shrinks to a pixel, so the pattern
 * fades to its average tone instead of breaking up.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const fineEnough = (coord: any): any => smoothstep(0.85, 0.3, fwidth(coord))
