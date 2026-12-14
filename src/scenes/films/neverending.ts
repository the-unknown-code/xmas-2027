import * as THREE from 'three/webgpu'
import { type Rand } from '../shared'
import { PopupBook } from './popup-book'
import { PaperCloud } from './paper-cloud'

/** The NeverEnding Story: an old book lying open on the snow, its paper worlds standing up out of it, a page turning
 *  now and then onto the next (see PopupBook); the room round the globe is a library (see Library). */
export function neverending(_r: Rand) {
  const g = new THREE.Group()
  const book = new PopupBook()
  const cloud = new PaperCloud() // (hanging from the top of the glass, inside)
  g.add(book.group, cloud.group)
  g.userData.book = book
  g.userData.update = (dt: number) => { book.update(dt); cloud.update(dt) }
  g.name = 'neverending'
  return g
}
