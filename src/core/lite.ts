/** a phone or tablet: the same globe and backdrop, nothing else — no films, menu, hints, tutorial, chrome or voices
 *  (set by src/boot.ts before the experience loads; `?mobile` forces it, `?desktop` turns it off) */
export const LITE = typeof window !== 'undefined' && !!(window as unknown as { __snowreelLite?: boolean }).__snowreelLite

/** a phone's view: how much farther back the camera stands than on a computer (1 = the same) */
export const LITE_VIEW = { zoomOut: 1.1, up: 0.45, moonX: -0.07, moonY: 0.87 }
/** (moonX, moonY: where the moon hangs on a phone held upright — across, in screen heights from the middle, and up, 0 … 1;
 *  on a computer it is far out to the left, off a phone's narrow picture) */
/** (up: how far the globe is raised in the picture on a phone held upright, toward the top — the words sit under it) */
