import * as THREE from 'three/webgpu'
import { type Rand } from '../shared'
import { PopupBook } from './popup-book'

/** The NeverEnding Story: an old book lying open on the snow, its paper worlds standing up out of it, a page turning
 *  now and then onto the next (see PopupBook); the room round the globe is a library (see Library). */
export function neverending(_r: Rand) {
  const g = new THREE.Group()
  const book = new PopupBook()
  g.add(book.group)
  g.userData.book = book
  g.userData.update = (dt: number) => book.update(dt)
  g.name = 'neverending'
  return g
}
