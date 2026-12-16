/** a phone or tablet: the same globe and backdrop, nothing else — no films, menu, hints, tutorial, chrome or voices
 *  (set by src/boot.ts before the experience loads; `?mobile` forces it, `?desktop` turns it off) */
export const LITE = typeof window !== 'undefined' && !!(window as unknown as { __snowreelLite?: boolean }).__snowreelLite
