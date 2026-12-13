import * as THREE from 'three/webgpu'
import { cameraPosition, color, float, hash, mix, normalWorld, positionWorld, smoothstep, step, uniform, uv, floor, vec3 } from 'three/tsl'
import { noiseAny } from './noise'
import { GLOBE } from '../core/dims'

/**
 * Stylized ("painterly toon") lighting shared by every diorama material.
 * Mood presets drive these uniforms so the whole picture shifts together.
 */
/**
 * The hand-drawn finish of the globe's base — how grimy its strokes are and how bright — shared by
 * everything made of the same stuff (the base, the Christmas balls on the floor, the rocket).
 */
export const DRAWN_LOOK = { grime: uniform(0.75), gain: uniform(1.78) }

export const LIGHT = {
  keyDir: uniform(new THREE.Vector3(-0.45, 0.8, 0.55).normalize()),
  key: uniform(new THREE.Color('#fff1dc')),
  shadow: uniform(new THREE.Color('#5d4a78')),
  ambTop: uniform(new THREE.Color('#ffffff')),
  ambBottom: uniform(new THREE.Color('#a05a5a')),
  rim: uniform(new THREE.Color('#ff9a7a')),
  snow: uniform(new THREE.Color('#f7f9ff')),
  /** falling flakes / mist (stays light even when the snow surfaces go dark) */
  flake: uniform(new THREE.Color('#ffffff')),
  /** world-space Y of the globe's inner ground, for contact AO (follows the globe) */
  groundY: uniform(GLOBE.groundY),
  /** where the middle of the globe is in the world (follows the globe) */
  center: uniform(new THREE.Vector3()),
}

export interface ToonOpts {
  /** 0..1 snow coverage */
  snow?: number
  /** 'up' = snow on upward faces (roofs, ground); 'hem' = frosted branch edges (pines) */
  snowMode?: 'up' | 'hem'
  /** 0..1 toon specular */
  gloss?: number
  /** contact darkening near the globe floor */
  ao?: boolean
  rim?: number
  emissive?: string
}

type N = THREE.Node<'vec3'>

export function toonShade(albedo: N, opts: ToonOpts = {}) {
  const n = normalWorld
  const v = cameraPosition.sub(positionWorld).normalize()
  const ndl = n.dot(LIGHT.keyDir).mul(0.5).add(0.5)
  const band = smoothstep(0.4, 0.62, ndl)
  const lit = mix(LIGHT.shadow, LIGHT.key, band)
  const amb = mix(LIGHT.ambBottom, LIGHT.ambTop, n.y.mul(0.5).add(0.5))
  let col = albedo.mul(lit.mul(0.68).add(amb.mul(0.2)))

  const fres = float(1).sub(n.dot(v).clamp(0, 1)).pow(3)
  col = col.add(LIGHT.rim.mul(fres).mul(0.45 * (opts.rim ?? 1)))

  if (opts.gloss) {
    const h = LIGHT.keyDir.add(v).normalize()
    const spec = smoothstep(0.965, 0.985, n.dot(h))
    col = col.add(vec3(spec.mul(opts.gloss)))
  }
  if (opts.ao) {
    const hgt = positionWorld.y.sub(LIGHT.groundY)
    col = col.mul(mix(float(0.62), float(1), smoothstep(0.0, 0.22, hgt)))
  }
  return col
}

export function toon(base: string, opts: ToonOpts = {}) {
  const m = new THREE.MeshBasicNodeMaterial({ side: opts.snowMode === 'hem' ? THREE.DoubleSide : THREE.FrontSide })
  let albedo: N = color(base) as unknown as N
  const snow = opts.snow ?? 0
  if (snow > 0) {
    const nz = noiseAny(positionWorld.mul(opts.snowMode === 'hem' ? 22 : 14)).mul(0.35)
    const mask =
      opts.snowMode === 'hem'
        ? smoothstep(0.75 - snow * 0.55, 0.9 - snow * 0.55, float(1).sub(uv().y).add(nz))
        : smoothstep(0.75 - snow * 0.5, 0.85 - snow * 0.5, normalWorld.y.add(nz))
    albedo = mix(albedo, LIGHT.snow, mask) as unknown as N
  }
  let col = toonShade(albedo, opts)
  if (opts.emissive) col = col.add(color(opts.emissive))
  m.colorNode = col
  return m
}

/** Snow surface: toon + cold shadows + tiny glints. */
export function snowSurface(density = 260) {
  const m = new THREE.MeshBasicNodeMaterial()
  const cell = floor(positionWorld.mul(density))
  const g = step(0.997, hash(cell.x.add(cell.y.mul(131)).add(cell.z.mul(517))))
  const v = cameraPosition.sub(positionWorld).normalize()
  const h = LIGHT.keyDir.add(v).normalize()
  const glint = g.mul(smoothstep(0.6, 0.95, normalWorld.dot(h))).mul(2.5)
  m.colorNode = toonShade((LIGHT.snow as unknown as N).mul(0.86), { ao: false, rim: 0.35 }).add(vec3(glint))
  return m
}

/** Glowing bulbs, windows, stars — feeds the bloom. */
export function glow(c: string, intensity = 3) {
  const m = new THREE.MeshBasicNodeMaterial()
  m.colorNode = color(c).mul(intensity)
  return m
}

/** Physically based glossy (baubles, lacquer, gold): reads the studio env map. */
export function glossy(c: string, o: { metal?: boolean; roughness?: number } = {}) {
  return new THREE.MeshPhysicalNodeMaterial({
    color: c,
    metalness: o.metal ? 1 : 0,
    roughness: o.roughness ?? 0.18,
    clearcoat: o.metal ? 0 : 1,
    clearcoatRoughness: 0.04,
  })
}

/**
 * Studio "softbox" environment: dark room, a few big emitters.
 * Gives the glass and lacquer crisp product-shot highlights.
 */
export function studioEnvironment(renderer: THREE.WebGPURenderer) {
  const env = new THREE.Scene()
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(10, 10, 10),
    new THREE.MeshBasicMaterial({ color: '#1a0f12', side: THREE.BackSide }),
  )
  env.add(room)
  const box = (w: number, h: number, c: string, i: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }))
    m.position.set(...p)
    m.lookAt(0, 0, 0)
    env.add(m)
  }
  box(3.2, 4.5, '#ffffff', 6, [-3.5, 2.5, 3.5]) // key softbox, upper left front
  box(1.2, 5, '#ffe2c4', 3, [4.6, 0.5, 1.5]) // warm strip right
  box(6, 1.2, '#ffffff', 2.5, [0, 4.9, 0]) // top
  box(5, 2, '#ff6a5a', 1.2, [0, -1, -4.9]) // red bounce behind
  box(8, 1.5, '#ffffff', 1.4, [0, -4.9, 0]) // snow bounce
  const pmrem = new THREE.PMREMGenerator(renderer)
  const tex = pmrem.fromScene(env, 0.02).texture
  pmrem.dispose()
  return tex
}
