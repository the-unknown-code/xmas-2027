import type { Experience } from '../core/experience'
import { CLOCK_LEGEND } from '../ui/clock-legend'

/** the words over the phone's globe, and the start button's */
export const LITE_TEXT = {
  title: 'SNOWREEL',
  line: 'An unknown Christmas experience,|made for a computer.',
  more: 'Open it on your desktop for the full film.|Meanwhile — shake your phone.',
  start: 'Start',
  gold: '#e3b04b',
}

/** the phone's page over the real globe: a start button (motion and sound on), then the scene opens and the words say where the rest is */
export function startLite(xp: Experience) {
  CLOCK_LEGEND.hint = false // (no hints: there is nothing to find here)
  const css = document.createElement('style')
  css.textContent = `
    .lite-txt{position:fixed;left:0;right:0;bottom:max(6vh,calc(env(safe-area-inset-bottom) + 24px));z-index:50;text-align:center;color:#d8d8d8;
      font:400 12px/1.7 'Fragment Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;pointer-events:none;padding:0 24px;
      text-shadow:0 1px 8px rgba(0,0,0,.7)}
    .lite-title{color:${LITE_TEXT.gold};letter-spacing:.42em;font-size:13px;margin-bottom:12px}
    .lite-more{color:#9a9a9a;margin-top:12px;font-size:11px}
    .lite-start{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:none;border:1px solid ${LITE_TEXT.gold};
      color:${LITE_TEXT.gold};font:400 13px 'Fragment Mono',monospace;letter-spacing:.42em;text-transform:uppercase;padding:16px 34px 16px 40px;border-radius:999px}`
  document.head.append(css)
  const lines = (s: string) => s.split('|').map((l) => `<div>${l}</div>`).join('')
  // first, only a start button on the black: pressing it turns the phone's motion on (iOS asks leave here) and
  // sound, and the scene opens; then the words
  const start = document.createElement('button'); start.className = 'lite-start'; start.textContent = LITE_TEXT.start
  document.body.append(start)
  start.addEventListener('click', () => {
    start.disabled = true
    void xp.shake.enableMotion().finally(() => {
      start.remove()
      const txt = document.createElement('div'); txt.className = 'lite-txt'
      txt.innerHTML = `<div class="lite-title">${LITE_TEXT.title}</div>${lines(LITE_TEXT.line)}<div class="lite-more">${lines(LITE_TEXT.more)}</div>`
      document.body.append(txt)
      xp.playIntro()
    })
  }, { once: true })
}
