import type { Experience } from '../core/experience'
import { CLOCK_LEGEND } from '../ui/clock-legend'
import { LITE_HINTS, liteBand } from '../core/lite'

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
    html,body,body.pre-open{background:#000} /* (the band: the same pure black as the frame round the screen's edge) */
    .hr-cv{height:var(--lite-h,100vh)!important} /* (the ribbons over the picture only, as tall as it) */
    .lite-txt{position:fixed;left:0;right:0;bottom:0;height:var(--lite-band,auto);padding-bottom:env(safe-area-inset-bottom);box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;z-index:50;text-align:center;color:#d8d8d8;
      font:400 12px/1.7 'Fragment Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;pointer-events:none;padding:0 24px;
      text-shadow:0 1px 8px rgba(0,0,0,.7)}
    .lite-title{color:#f2f2ee;font:400 clamp(34px,11vw,52px)/1 Didot,'Bodoni 72','Playfair Display',Georgia,serif;letter-spacing:.16em;margin:0 0 -2px .16em} /* (as the desktop's opening title) */
    .lite-line{font-family:var(--sf-font-mono,'Fragment Mono'),ui-monospace,monospace;letter-spacing:.38em;font-size:10px} /* (as its subtitle) */
    .lite-more{color:#9a9a9a;margin-top:12px;font-size:11px}
    .wait-cursor{display:none!important} #webgl{cursor:auto!important} /* (no pointer icons on a phone) */
    *{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important;-webkit-tap-highlight-color:transparent} /* (nothing selected or called up by a long press) */
    #webgl{touch-action:none}
    .lite-sound{position:fixed;top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));z-index:55;width:44px;height:44px;padding:6px;
      background:none;border:0;color:#fff;mix-blend-mode:difference;opacity:.8} /* (it takes the opposite of what is behind it: seen on the light sky and the dark) */
    .lite-sound svg{width:100%;height:100%;overflow:visible} .lite-sound path,.lite-sound circle{fill:none;stroke:currentColor;stroke-width:7;stroke-linecap:round;stroke-linejoin:round}
    .lite-sound .clap{fill:currentColor;stroke:none} .lite-sound .cross{opacity:0;transition:opacity .2s} .lite-sound.is-off .cross{opacity:1} .lite-sound.is-off{opacity:.55}
  `
  document.head.append(css)
  const lines = (s: string) => s.split('|').map((l) => `<div>${l}</div>`).join('')
  // the scene opens at once, with the words; the globe is shaken by touching the glass (the phone's own motion is not read)
  const txt = document.createElement('div'); txt.className = 'lite-txt'
  txt.innerHTML = `<div class="lite-title">${LITE_TEXT.title}</div><div class="lite-line">${lines(LITE_TEXT.line)}</div><div class="lite-more">${lines(LITE_TEXT.more)}</div>`
  document.body.append(txt)
  xp.playIntro()
  // (the band's size, for the page's own layout: the words in it, the ribbons over the picture only)
  const fit = () => { const r = document.documentElement.style; r.setProperty('--lite-h', innerHeight + 'px'); r.setProperty('--lite-band', liteBand(document.documentElement.clientHeight) + 'px') }
  fit(); addEventListener('resize', fit)
  // a long press: no magnifier, no selection, no menu — on the canvas, nothing but the globe's own handling
  const stop = (e: Event) => e.preventDefault()
  document.addEventListener('selectstart', stop); document.addEventListener('contextmenu', stop)
  document.getElementById('webgl')?.addEventListener('touchstart', stop, { passive: false })
  // the sound: off to begin with; the bell top right turns it on (the tap that does so lets the browser start it)
  xp.sound.setEnabled(false)
  const bell = document.createElement('button'); bell.className = 'lite-sound is-off'; bell.setAttribute('aria-label', 'Sound')
  bell.innerHTML = `<svg viewBox="50 40 100 100"><path d="M100 50 V58"/><path d="M72 112 C76 104 76 96 76 86 C76 72 86 60 100 60 C114 60 124 72 124 86 C124 96 124 104 128 112 Z"/><circle class="clap" cx="100" cy="124" r="7"/><path class="cross" d="M58 60 L142 124"/></svg>`
  bell.addEventListener('click', () => { const on = bell.classList.contains('is-off'); xp.sound.setEnabled(on); bell.classList.toggle('is-off', !on); bell.setAttribute('aria-pressed', String(on)) })
  document.body.append(bell)
  // now and then, a ribbon: spin it, then lift it, in turn — not while a finger is on it, nor just after
  let touchedAt = performance.now(), turn: 'spin' | 'lift' = 'spin', nextAt = performance.now() + LITE_HINTS.first * 1000
  addEventListener('pointerdown', () => { touchedAt = performance.now() }, { capture: true })
  addEventListener('pointerup', () => { touchedAt = performance.now() }, { capture: true })
  setInterval(() => {
    const now = performance.now()
    if (!LITE_HINTS.on || document.hidden || now < nextAt || now - touchedAt < LITE_HINTS.calm * 1000) return
    if (xp.liteRibbon(turn)) { turn = turn === 'spin' ? 'lift' : 'spin'; nextAt = now + LITE_HINTS.every * 1000 }
  }, 500)
}
