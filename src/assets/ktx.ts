import * as THREE from 'three/webgpu'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { LITE } from '../core/lite'

/**
 * Every picture the page uses is a KTX2 file (Basis UASTC, zstd): it stays compressed on the GPU
 * (BC7 / ASTC / ETC2, whatever the device has), so it takes a quarter of the memory and uploads
 * without decoding. They are all loaded once, right after the renderer starts and before anything
 * is built with them; `ktx(name)` then hands out the texture. (The PNGs beside them are the sources.)
 */
const URLS: Record<string, string> = {
  'sf-logo': `${import.meta.env.BASE_URL}sf-logo.ktx2`,
  'voyage-title': new URL('./textures/voyage-title.ktx2', import.meta.url).href,
  'voyage-frame': new URL('./textures/voyage-frame.ktx2', import.meta.url).href,
  'polar-train': new URL('./textures/polar-train.ktx2', import.meta.url).href,
  'polar-ticket': new URL('./textures/polar-ticket.ktx2', import.meta.url).href,
  'wonka-bar': new URL('./textures/wonka-bar.ktx2', import.meta.url).href,
  'wonka-sprites': new URL('./textures/wonka-sprites.ktx2', import.meta.url).href,
  'oz-sprites': new URL('./textures/oz-sprites.ktx2', import.meta.url).href,
  'polar-sprites': new URL('./textures/polar-sprites.ktx2', import.meta.url).href,
  'melies-sprites': new URL('./textures/melies-sprites.ktx2', import.meta.url).href,
  'neverending-sprites': new URL('./textures/neverending-sprites.ktx2', import.meta.url).href,
  'western-sprites': new URL('./textures/western-sprites.ktx2', import.meta.url).href,
  'nightmare-sprites': new URL('./textures/nightmare-sprites.ktx2', import.meta.url).href,
  'moon-craters': new URL('./textures/moon-craters.ktx2', import.meta.url).href,
  'moon-struck': new URL('./textures/moon-struck.ktx2', import.meta.url).href,
  // (in colour: the moon cord's hand-colouring, and Home Alone's battle plan)
  'polar-ticket-colour': new URL('./textures/polar-ticket-colour.ktx2', import.meta.url).href,
  'wonka-bar-colour': new URL('./textures/wonka-bar-colour.ktx2', import.meta.url).href,
  'battle-plan': new URL('./textures/battle-plan.ktx2', import.meta.url).href,
}
/** the pictures that are colour (sRGB): the rest are greys read as they are */
const SRGB = new Set(['moon-struck', 'polar-ticket-colour', 'wonka-bar-colour', 'battle-plan'])
const loaded = new Map<string, THREE.Texture>()
/** a smartphone (lite): only the pictures its globe and backdrop use — the films' are never asked for there — and none
 *  sent to the graphics card bigger than 1024 (their largest steps dropped: a quarter or a sixteenth of the memory) */
const LITE_KEEP = new Set(['sf-logo', 'moon-craters', 'moon-struck', 'polar-train']), LITE_MAX = 1024
const wanted = () => Object.entries(URLS).filter(([name]) => !LITE || LITE_KEEP.has(name))
let blank: THREE.CanvasTexture | null = null
/** the pictures' bytes, fetched from the moment the page opens — while the graphics engine is still starting */
const bytes = new Map<string, Promise<ArrayBuffer>>()
export function prefetchTextures() {
  for (const [name, url] of wanted()) if (!bytes.has(name)) bytes.set(name, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer() }))
}

export async function preloadTextures(renderer: THREE.WebGPURenderer, onEach?: (done: number, total: number) => void) {
  const loader = new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).detectSupport(renderer)
  const total = wanted().length
  let done = 0
  await Promise.all(wanted().map(async ([name, url]) => {
    const pre = bytes.get(name)
    const t = (pre ? await new Promise((ok, no) => pre.then((b) => loader.parse(b, ok, no), () => loader.loadAsync(url).then(ok, no))) : await loader.loadAsync(url)) as THREE.Texture
    if (LITE && t.mipmaps && t.mipmaps.length > 1) { // (the largest steps dropped, down to 1024 at most)
      let k = 0; while (k < t.mipmaps.length - 1 && Math.max(t.mipmaps[k].width, t.mipmaps[k].height) > LITE_MAX) k++
      if (k) { t.mipmaps = t.mipmaps.slice(k); (t.image as { width: number; height: number }).width = t.mipmaps[0].width; (t.image as { width: number; height: number }).height = t.mipmaps[0].height }
    }
    t.colorSpace = SRGB.has(name) ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    t.minFilter = t.mipmaps && t.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
    t.magFilter = THREE.LinearFilter
    loaded.set(name, t)
    onEach?.(++done, total)
  }))
  loader.dispose()
}

export function ktx(name: string): THREE.Texture {
  const t = loaded.get(name)
  if (!t && LITE) { if (!blank) { const c = document.createElement('canvas'); c.width = c.height = 4; blank = new THREE.CanvasTexture(c); blank.colorSpace = THREE.NoColorSpace } return blank } // (lite: a film's picture, never seen — an empty one, sampled like any other)
  if (!t) throw new Error(`texture "${name}" asked for before preloadTextures()`)
  return t
}
