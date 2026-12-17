/**
 * Switches in the address, for finding what is heavy on a device (a phone): each turns one part of the picture off, so
 * the frame rate with and without it can be compared with ?fps. They work in production too.
 *   ?nosnow      the snow inside the globe: not moved, not drawn
 *   ?nopost      the picture effects (brush strokes, grain, dirt, blur, rays…): the scene drawn straight to the screen
 *   ?noglass     the glass of the globe (and its bending of what is behind it)
 *   ?nobackdrop  the backdrop: drawn once, never again
 *   ?nomusic     the films' music: not fetched (nor decoded) in the background
 *   ?noloop      nothing drawn at all after loading: only the browser's own frames are timed (the floor)
 *   ?fps30       drawn every other frame: a steady 30 a second instead of an uneven 50
 */
const Q = new URLSearchParams(location.search)
export const TEST = {
  nosnow: Q.has('nosnow'),
  nopost: Q.has('nopost'),
  noglass: Q.has('noglass'),
  nobackdrop: Q.has('nobackdrop'),
  nomusic: Q.has('nomusic'),
  noloop: Q.has('noloop'),
  fps30: Q.has('fps30'),
}
/** the switches that are on, by name */
export const TEST_ON = (Object.keys(TEST) as (keyof typeof TEST)[]).filter((k) => TEST[k])
