import * as THREE from 'three/webgpu'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'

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
/** the pictures' bytes, fetched from the moment the page opens — while the graphics engine is still starting */
const bytes = new Map<string, Promise<ArrayBuffer>>()
export function prefetchTextures() {
  for (const [name, url] of Object.entries(URLS)) if (!bytes.has(name)) bytes.set(name, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer() }))
}

export async function preloadTextures(renderer: THREE.WebGPURenderer, onEach?: (done: number, total: number) => void) {
  const loader = new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).detectSupport(renderer)
  const total = Object.keys(URLS).length
  let done = 0
  await Promise.all(Object.entries(URLS).map(async ([name, url]) => {
    const pre = bytes.get(name)
    const t = (pre ? await new Promise((ok, no) => pre.then((b) => loader.parse(b, ok, no), () => loader.loadAsync(url).then(ok, no))) : await loader.loadAsync(url)) as THREE.Texture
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
  if (!t) throw new Error(`texture "${name}" asked for before preloadTextures()`)
  return t
}
