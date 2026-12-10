import * as THREE from 'three/webgpu'
import { type Rand } from '../shared'
import { NeverBook } from './never-book'

/** The NeverEnding Story: the old book, floating in the middle of the globe, (its rider on a sky dragon flies in the backdrop: SkyRider). */
export function neverending(_r: Rand) {
  const g = new THREE.Group()
  g.add(NeverBook.build())
  g.name = 'neverending'
  return g
}
