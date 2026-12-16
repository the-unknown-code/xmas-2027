import type { Experience } from '../core/experience'
import { ShakeInput } from '../physics/shake'
import { CLOCK_LEGEND } from '../ui/clock-legend'

/** the words over the phone's globe, and what it says; the button only where the phone asks leave to read its motion (iOS) */
export const LITE_TEXT = {
  title: 'SNOWREEL',
  line: 'An unknown Christmas experience,|made for a computer.',
  more: 'Open it on your desktop for the full film.|Meanwhile — shake your phone.',
  ask: 'Tap to shake with your phone',
  gold: '#e3b04b',
}

/** the phone's page over the real globe: the scene opens, motion is switched on, and the words say where the rest is */
export function startLite(xp: Experience) {
  CLOCK_LEGEND.hint = false // (no hints: there is nothing to find here)
  const css = document.createElement('style')
  css.textContent = `
    .lite-txt{position:fixed;left:0;right:0;bottom:max(6vh,calc(env(safe-area-inset-bottom) + 24px));z-index:50;text-align:center;color:#d8d8d8;
      font:400 12px/1.7 'Fragment Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;pointer-events:none;padding:0 24px;
      text-shadow:0 1px 8px rgba(0,0,0,.7)}
    .lite-title{color:${LITE_TEXT.gold};letter-spacing:.42em;font-size:13px;margin-bottom:12px}
    .lite-more{color:#9a9a9a;margin-top:12px;font-size:11px}
    .lite-ask{position:fixed;left:50%;top:max(6vh,calc(env(safe-area-inset-top) + 20px));transform:translateX(-50%);z-index:51;background:rgba(5,5,7,.6);
      border:1px solid #555;color:${LITE_TEXT.gold};font:400 11px 'Fragment Mono',monospace;letter-spacing:.2em;text-transform:uppercase;padding:10px 16px;border-radius:999px}`
  document.head.append(css)
  const lines = (s: string) => s.split('|').map((l) => `<div>${l}</div>`).join('')
  const txt = document.createElement('div'); txt.className = 'lite-txt'
  txt.innerHTML = `<div class="lite-title">${LITE_TEXT.title}</div>${lines(LITE_TEXT.line)}<div class="lite-more">${lines(LITE_TEXT.more)}</div>`
  document.body.append(txt)
  xp.playIntro()
  if (ShakeInput.needsMotionPermission) {
    const b = document.createElement('button'); b.className = 'lite-ask'; b.textContent = LITE_TEXT.ask
    b.addEventListener('click', () => { void xp.shake.enableMotion().finally(() => b.remove()) }, { once: true })
    document.body.append(b)
  } else void xp.shake.enableMotion()
}
