/**
 * Every icon along the bottom drawn the same height (ICONS.h px), whatever its shape: each sign's own outline is measured
 * (its strokes included, its off-stroke not) and its picture framed to it.
 */
/** the icons along the bottom: their height (px), the gap between them (px), how far in from the sides and up from the bottom (px) */
export const ICONS = { h: 15, gap: 12, side: 18, bottom: 14, hit: 10, markColor: '#ececec', markOpacity: 0.7, optical: 1 }
/** (hit: px of extra clickable area round each bottom icon, above and below; sideways up to half the gap) */
/** (optical: a wide icon — the 3-D glasses — is drawn a little shorter, so it weighs the same to the eye as the others: 0 = all the same height, 1 = evened by area) */
/** put ICONS into effect: the spacing (CSS variables) and every icon framed to the height again */
export function applyIcons() {
  const r = document.documentElement.style
  r.setProperty('--ic-gap', `${ICONS.gap}px`); r.setProperty('--ic-side', `${ICONS.side}px`); r.setProperty('--ic-bottom', `${ICONS.bottom}px`); r.setProperty('--ic-hit', `${ICONS.hit}px`); r.setProperty('--mark-color', ICONS.markColor); r.setProperty('--mark-opacity', String(ICONS.markOpacity))
  document.querySelectorAll<SVGSVGElement>('.ib svg, .fc svg').forEach((v) => fitIcon(v, ICONS.h * Number(v.dataset.scale ?? 1))) // (data-scale: drawn bigger — the hint button)
}

/** when the page's chrome comes back (the opening over, the lesson finished or skipped), the icons in `box` rise into
 *  place one after another (--i: their order; `from`: the first's number) */
export function riseWhenShown(box: HTMLElement, from = 0, lasts = 3) {
  ;[...box.children].forEach((c, i) => (c as HTMLElement).style.setProperty('--i', String(from + i)))
  const hidden = () => document.body.classList.contains('intro-hold') || 'lesson' in document.body.dataset
  let was = hidden()
  new MutationObserver(() => {
    const h = hidden()
    if (was && !h) { box.classList.remove('is-rising'); void box.offsetWidth; box.classList.add('is-rising'); setTimeout(() => box.classList.remove('is-rising'), lasts * 1000) }
    was = h
  }).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-lesson'] })
}

export function fitIcon(svg: SVGSVGElement, h = ICONS.h, evened = !svg.dataset.wide) {
  const parts = [...svg.querySelectorAll<SVGGraphicsElement>('path, circle, rect, ellipse, line, text')].filter((e) => !e.classList.contains('ib__cross') && !e.closest('.ib__hover, defs')) /* (crossing strokes and parts that only move on hover: not measured) */
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const e of parts) {
    let b: DOMRect
    try { b = e.getBBox() } catch { continue }
    if (!b.width && !b.height) continue
    const sw = parseFloat(getComputedStyle(e).strokeWidth) || 0, pad = getComputedStyle(e).stroke !== 'none' ? sw / 2 : 0
    // (a letter's box runs from ascender to descender: take the ink only — the cap height above the baseline)
    const isText = e.tagName === 'text'
    const top = isText ? b.y + b.height * 0.28 : b.y, bottom = isText ? b.y + b.height * 0.78 : b.y + b.height
    x0 = Math.min(x0, b.x - pad); x1 = Math.max(x1, b.x + b.width + pad); y0 = Math.min(y0, top - pad); y1 = Math.max(y1, bottom + pad)
  }
  if (!isFinite(x0)) return
  svg.setAttribute('viewBox', `${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}`)
  const aspect = (x1 - x0) / (y1 - y0)
  if (evened) h *= Math.pow(Math.min(1, Math.sqrt(1.25 / aspect)), ICONS.optical) // (wider than most: a little shorter, evened by eye — not for one that is meant to be wide)
  svg.style.height = `${h}px`; svg.style.width = `${((h * (x1 - x0)) / (y1 - y0)).toFixed(1)}px`
}
