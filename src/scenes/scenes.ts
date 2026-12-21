import * as THREE from 'three/webgpu'
import { rng, type SceneId } from '../core/config'
import { BAUBLES, PINE_MAT, PROP_SHARED } from './props'
import { type Rand, MAT, GEO } from './shared'
import { cabin, homeAlone, snowman, woods } from './classic'
import { rocket } from './films/rocket'
import { musicBox } from './music-box'
import { lighthouse } from './lighthouse'
import { clockTower } from './clock-tower'
import { crookedClock } from './crooked-clock'
import { plasma } from './plasma'
import { igloo } from './igloo'
import { modelHouse } from './model-house'
import { emerald } from './films/oz'
import { polar } from './films/polar'
import { wonka } from './films/wonka'
import { neverending } from './films/neverending'
import { nightmare } from './films/nightmare'

export const SCENE_LABEL: Record<SceneId, string> = {
  crooked: 'Crooked Clock',
  plasma: 'Plasma Globe',
  woods: 'Dark Woods',
  cabin: 'The House',
  snowman: 'Snowman',
  rocket: 'Rocket',
  musicbox: 'Music Box',
  lighthouse: 'Lighthouse',
  clocktower: 'Clock Tower',
  igloo: 'Igloo',
  modelhouse: 'Model House',
  emerald: 'Oz ★',
  scrooge: 'Scrooge ★',
  polar: 'Polar Express ★',
  homealone: 'Home Alone ★',
  wonka: 'Willy Wonka ★',
  neverending: 'The NeverEnding Story ★',
  nightmare: 'Nightmare Before Christmas ★',
}

export const empty = () => new THREE.Group()
export const BUILDERS: Record<SceneId, (r: Rand) => THREE.Group> = { crooked: crookedClock, plasma, woods, cabin, snowman, rocket, musicbox: musicBox, lighthouse, clocktower: clockTower, igloo, modelhouse: modelHouse, emerald, scrooge: empty, polar, homealone: homeAlone, wonka, neverending, nightmare }

export function buildScene(id: SceneId, seed: number) {
  return (BUILDERS[id] ?? woods)(rng(seed))
}

export const SHARED = new Set<unknown>([...Object.values(GEO), ...Object.values(MAT), ...BAUBLES, ...Object.values(PINE_MAT)])

export function disposeScene(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh
    const keep = (x: unknown) => SHARED.has(x) || PROP_SHARED.has(x)
    if (m.geometry && !keep(m.geometry)) m.geometry.dispose()
    // (materials are NOT disposed: disposing one lets the renderer throw away the compiled shader it shares with
    // other scenes' materials, and the next scene that needs it — or a kept scene coming back — then compiles it
    // again, stopping the picture for a second. The compiled shaders are few and are kept for the visit.)
    // (instanced meshes hold their own buffers; a scene's own drawn pictures — canvases made for it — go too)
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose()
    for (const t of (o.userData.textures as THREE.Texture[] | undefined) ?? []) t.dispose()
    ;(o.userData.dispose as (() => void) | undefined)?.() // (anything it set up for itself outside the scene: registries, canvases)
  })
}

// what the rest of the experience uses from here
export { type SceneFrame, setReflections, TIN } from './shared'
export { titleCardScene, TITLE_CARD } from './title-card'
export { bellScene, BELL } from './bell-scene'
export { ROCKET, placeRocket } from './films/rocket'
export { MUSIC_BOX, type MusicBoxControl } from './music-box'
export { witchHat } from './films/oz'
export { conductorCap, FOIL, FESTOON } from './films/polar'
export { wonkaHat, WONKA_BAR, WONKA_BAR_HOLD, OOMPAS, OOMPA_TWIST } from './films/wonka'
