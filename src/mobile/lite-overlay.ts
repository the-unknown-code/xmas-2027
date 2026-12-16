import type { Experience } from '../core/experience'
import { CLOCK_LEGEND } from '../ui/clock-legend'

/** the words over the phone's globe */
export const LITE_TEXT = {
  title: 'SNOWREEL',
  line: 'An unknown Christmas experiment', // (the desktop's own subtitle)
  more: 'Enjoy the desktop version,|full of easter eggs and fun.|Meanwhile, shake the globe.',
}

/** the phone's page over the real globe: the scene opens and the words say where the rest is */
export function startLite(xp: Experience) {
  CLOCK_LEGEND.hint = false // (no hints: there is nothing to find here)
  const css = document.createElement('style')
  css.textContent = `
    .lite-txt{position:fixed;left:0;right:0;bottom:max(6vh,calc(env(safe-area-inset-bottom) + 24px));z-index:50;text-align:center;color:#d8d8d8;
      font:400 12px/1.7 'Fragment Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;pointer-events:none;padding:0 24px;
      text-shadow:0 1px 8px rgba(0,0,0,.7)}
    .lite-title{color:#f2f2ee;font:400 clamp(34px,11vw,52px)/1 Didot,'Bodoni 72','Playfair Display',Georgia,serif;letter-spacing:.16em;margin:0 0 14px .16em} /* (as the desktop's opening title) */
    .lite-line{font-family:var(--sf-font-mono,'Fragment Mono'),ui-monospace,monospace;letter-spacing:.38em;font-size:10px} /* (as its subtitle) */
    .lite-more{color:#9a9a9a;margin-top:12px;font-size:11px}
    .wait-cursor{display:none!important} #webgl{cursor:auto!important} /* (no pointer icons on a phone) */
    *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important;-webkit-tap-highlight-color:transparent} /* (nothing selected or called up by a long press) */
  `
  document.head.append(css)
  const lines = (s: string) => s.split('|').map((l) => `<div>${l}</div>`).join('')
  // the scene opens at once, with the words; the globe is shaken by touching the glass (the phone's own motion is not read)
  const txt = document.createElement('div'); txt.className = 'lite-txt'
  txt.innerHTML = `<div class="lite-title">${LITE_TEXT.title}</div><div class="lite-line">${lines(LITE_TEXT.line)}</div><div class="lite-more">${lines(LITE_TEXT.more)}</div>`
  document.body.append(txt)
  xp.playIntro()
}
