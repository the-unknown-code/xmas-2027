import { SIGNS } from './icon-bar'

/**
 * Under the loading globe, once all is in: the choice of sound (browsers let a page play sound only after a click, so
 * it is asked, not assumed). A line in italic serif, the promise, its letters coming out of a blur one by one; under it
 * the choice, set symmetrically on the globe's axis: "With sound" (gold) — a hairline — the bell (the very icon that rings
 * the sound on and off in the bar later) — a hairline — "In silence". The hairlines draw out from the bell. It sways
 * gently while undecided; with the pointer on "With sound" it rings, waves coming off it, its hairline turning gold; on
 * "In silence" it stops still and a stroke crosses it. Picked with sound: it rings out (the gold bursting in the globe),
 * and the globe chimes; in silence: it stays crossed. Then it all goes, and the title begins. Enter picks sound; Escape,
 * silence (their keys shown, faint, under each).
 * lift: once loaded the globe rises this much (px) and the choice comes in under it, the spacing kept — the whole
 * block more centred · below: the whole block, how far under the globe's middle (× its radius; and 24 px more) · mid: the hairlines and bell up (−) or down (+) against the words (px) · gap: the line above the choice
 * (px; more: the line higher) · line, yes, no: the words
 */
/** where the choice stands: under the (lifted) globe */
export const gateTop = () => `calc(50% + ${(SOUND_GATE.below * 0.085).toFixed(4)} * min(100vw, 100vh) + ${24 - SOUND_GATE.lift}px)`

export const SOUND_GATE = { on: true, lift: 24, below: 2.3, gap: 26, mid: 0, line: 'Best with sound. Headphones, even better.', yes: 'With sound', no: 'In silence' }

export class SoundGate {
  /** shown under the globe in `root`; resolves with the choice (`pick` is called in the click itself, so sound may start) */
  ask(root: HTMLElement, pick: (on: boolean) => void): Promise<boolean> {
    if (!document.getElementById('sound-gate-css')) { const s = document.createElement('style'); s.id = 'sound-gate-css'; s.textContent = CSS; document.head.append(s) }
    const el = document.createElement('div'); el.className = 'sgate'
    el.style.top = gateTop() // (the loading globe's radius is 0.085 of the shorter side)
    const line = document.createElement('p'); line.className = 'sgate__line'
    ;[...SOUND_GATE.line].forEach((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.style.setProperty('--i', String(i)); line.append(s) })
    el.style.setProperty('--n', String(SOUND_GATE.line.length)); el.style.gap = `${SOUND_GATE.gap}px`; el.style.setProperty('--mid', `${SOUND_GATE.mid}px`)
    const row = document.createElement('div'); row.className = 'sgate__row'
    const button = (cls: string, text: string, key: string) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = `<span class="sgate__word"></span><span class="sgate__key">${key}</span>`; b.firstElementChild!.textContent = text; return b }
    const yes = button('sgate__yes', SOUND_GATE.yes, 'Enter'), no = button('sgate__no', SOUND_GATE.no, 'Esc')
    const rule = (side: string) => { const r = document.createElement('i'); r.className = `sgate__rule sgate__rule--${side}`; return r }
    const bell = document.createElement('div'); bell.className = 'sgate__bell'; bell.setAttribute('aria-hidden', 'true')
    bell.innerHTML = `<svg viewBox="48 40 104 100"><path class="sgate__wave sgate__wave--l" d="M64 70 Q56 86 64 102"/><path class="sgate__wave sgate__wave--r" d="M136 70 Q144 86 136 102"/>${SIGNS.sound}</svg>`
    row.append(yes, rule('l'), bell, rule('r'), no); el.append(line, row); root.append(el)
    for (const [b, cls] of [[yes, 'is-yes-hover'], [no, 'is-no-hover']] as const) {
      b.addEventListener('pointerenter', () => el.classList.add(cls)); b.addEventListener('pointerleave', () => el.classList.remove(cls))
      b.addEventListener('focus', () => el.classList.add(cls)); b.addEventListener('blur', () => el.classList.remove(cls))
    }
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')))
    return new Promise((done) => {
      let picked = false
      const choose = (on: boolean) => {
        if (picked) return; picked = true
        removeEventListener('keydown', key)
        pick(on) // (in the click: the sound may wake now)
        el.classList.remove('is-yes-hover', 'is-no-hover'); el.classList.add(on ? 'is-yes' : 'is-no')
        setTimeout(() => el.classList.add('is-out'), on ? 650 : 450)
        setTimeout(() => { el.remove(); done(on) }, on ? 1250 : 1050)
      }
      const key = (e: KeyboardEvent) => { if (e.key === 'Enter') choose(true); else if (e.key === 'Escape') choose(false) }
      addEventListener('keydown', key)
      yes.addEventListener('click', () => choose(true)); no.addEventListener('click', () => choose(false))
    })
  }
}

const IN = 'calc(var(--n, 40) * 22ms + .15s)' // (the row comes in once the line has)
const CSS = `
.sgate { position: absolute; left: 0; right: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; gap: 26px; padding: 0 16px; }
.sgate__line { margin: 0; font: italic 400 17px/1.2 Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif; color: #8f8a82; letter-spacing: .02em; white-space: nowrap; }
.sgate__line span { display: inline-block; white-space: pre; opacity: 0; filter: blur(6px); transform: translateY(5px); }
.sgate.is-in .sgate__line span { opacity: 1; filter: blur(0); transform: none; transition: opacity .7s ease, filter .9s cubic-bezier(.2,.7,.2,1), transform .9s cubic-bezier(.2,.7,.2,1); transition-delay: calc(var(--i) * 22ms); }
/* the row: symmetric on the globe's axis — the bell in the middle, whatever the words' lengths */
.sgate__row { display: grid; grid-template-columns: 1fr auto auto auto 1fr; align-items: center; column-gap: 16px; width: min(560px, 100%); }
:where(.sgate) button { all: unset; cursor: pointer; position: relative; display: flex; flex-direction: column; gap: 9px; padding: 10px 2px; font: 400 11px/1 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .24em; text-transform: uppercase; transition: color .5s ease; opacity: 0; transform: translateX(var(--from)); }
.sgate.is-in button { opacity: 1; transform: none; transition: color .5s ease, opacity .9s ease ${IN}, transform 1.1s cubic-bezier(.2,.8,.2,1) ${IN}; }
.sgate__yes .sgate__key { right: 2px; } .sgate__no .sgate__key { left: 2px; }
.sgate__yes { justify-self: end; align-items: flex-end; text-align: right; --from: -10px; color: #c9a04f; }
.sgate__no { justify-self: start; align-items: flex-start; text-align: left; --from: 10px; color: #6d6862; }
.sgate__yes:hover, .sgate__yes:focus-visible { color: #f3c96a; } .sgate__no:hover, .sgate__no:focus-visible { color: #e6e1d8; }
.sgate__word { margin-right: -.24em; }
.sgate__no .sgate__word { margin-right: 0; }
.sgate__key { position: absolute; top: calc(100% - 3px); font-size: 8.5px; letter-spacing: .3em; color: #4a4743; transition: color .5s ease; }
:where(.sgate) button:hover .sgate__key, :where(.sgate) button:focus-visible .sgate__key { color: #77726b; }
/* the hairlines, drawn out from the bell */
.sgate__rule, .sgate__bell { translate: 0 var(--mid, 0px); }
.sgate__rule { width: 44px; height: 1px; background: #3a3835; transform: scaleX(0); transition: background .5s ease; }
.sgate__rule--l { transform-origin: 100% 50%; } .sgate__rule--r { transform-origin: 0 50%; }
.sgate.is-in .sgate__rule { transform: none; transition: background .5s ease, transform 1.2s cubic-bezier(.6,0,.2,1) ${IN}; }
.sgate.is-yes-hover .sgate__rule--l, .sgate.is-yes .sgate__rule--l { background: #e3b04b; }
.sgate.is-no-hover .sgate__rule--r { background: #8a857e; }
/* the bell: the bar's own icon */
.sgate__bell { position: relative; width: 30px; height: 29px; opacity: 0; transform: scale(.7); }
.sgate.is-in .sgate__bell { opacity: 1; transform: none; transition: opacity .8s ease ${IN}, transform 1s cubic-bezier(.2,.9,.25,1.3) ${IN}; }
.sgate__bell svg { width: 100%; height: 100%; overflow: visible; display: block; }
.sgate__bell .ib__line { fill: none; stroke: #d9d4cb; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; transition: stroke .4s ease; }
.sgate__bell .ib__ink-fill { fill: #d9d4cb; transition: fill .4s ease; }
.sgate__bell .ib__bell { transform-box: view-box; transform-origin: 100px 50px; animation: sgate-sway 2.6s ease-in-out infinite; }
.sgate__bell .ib__clapper { transform-box: fill-box; transform-origin: 50% 50%; animation: sgate-clap 2.6s ease-in-out infinite; }
.sgate__bell .ib__cross { fill: none; stroke: #d9d4cb; stroke-width: 7; stroke-linecap: round; stroke-dasharray: 110; stroke-dashoffset: 110; transition: stroke-dashoffset .45s cubic-bezier(.5,0,.3,1); }
.sgate__wave { fill: none; stroke: #e3b04b; stroke-width: 6; stroke-linecap: round; opacity: 0; transform-box: view-box; transform-origin: 100px 86px; }
@keyframes sgate-sway { 0%,100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes sgate-clap { 0%,100% { transform: translateX(3px); } 50% { transform: translateX(-3px); } }
/* on "With sound": it rings, gold, waves coming off it */
.sgate.is-yes-hover .ib__bell, .sgate.is-yes .ib__bell { animation: sgate-ring .42s ease-in-out infinite; }
.sgate.is-yes-hover .ib__clapper, .sgate.is-yes .ib__clapper { animation: sgate-clap .42s ease-in-out infinite reverse; }
.sgate.is-yes-hover .ib__line, .sgate.is-yes .ib__line { stroke: #e3b04b; } .sgate.is-yes-hover .ib__ink-fill, .sgate.is-yes .ib__ink-fill { fill: #e3b04b; }
.sgate.is-yes-hover .sgate__wave, .sgate.is-yes .sgate__wave { animation: sgate-wave .84s ease-out infinite; }
.sgate.is-yes-hover .sgate__wave--r, .sgate.is-yes .sgate__wave--r { animation-delay: .42s; }
@keyframes sgate-ring { 0%,100% { transform: rotate(-18deg); } 50% { transform: rotate(18deg); } }
@keyframes sgate-wave { 0% { opacity: 0; transform: scale(.8); } 30% { opacity: 1; } 100% { opacity: 0; transform: scale(1.35); } }
/* on "In silence": still, dimmed, crossed */
.sgate.is-no-hover .ib__bell, .sgate.is-no .ib__bell, .sgate.is-no-hover .ib__clapper, .sgate.is-no .ib__clapper { animation: none; transform: none; transition: transform .4s ease; }
.sgate.is-no-hover .ib__line, .sgate.is-no .ib__line { stroke: #77726b; } .sgate.is-no-hover .ib__ink-fill, .sgate.is-no .ib__ink-fill { fill: #77726b; }
.sgate.is-no-hover .ib__cross, .sgate.is-no .ib__cross { stroke-dashoffset: 0; }
.sgate.is-out { opacity: 0; filter: blur(4px); transform: translateY(-6px); transition: opacity .6s ease, filter .6s ease, transform .6s ease; pointer-events: none; }
`
