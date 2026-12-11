/**
 * The page's few controls — sound, red/cyan 3-D and about — as minimal signs in a pale line, the weight of the mark's
 * own strokes, nothing round them.
 *  · hover: the sign rocks a little, as if nudged
 *  · press: it squashes and springs back
 *  · sound: two sound waves ripple out from a small speaker; off, they fold away and a stroke crosses it
 *  · 3-D: two lenses side by side, drifting a little apart and together; off, they slide into one, crossed
 *  · about: a small "i"; black smoke fills the globe with a few words written in it (a press anywhere, or Esc, clears it)
 */
export const ICON_BAR = { size: 34, gap: 6, right: 16, bottom: 14 }

const NS = 'http://www.w3.org/2000/svg'
const GLOBE = `<g class="ib__globe"><g class="ib__sign"></g></g>`

const SIGNS = {
  sound: `
    <path class="ib__ink-fill" d="M62 80 h14 l20 -18 v60 l-20 -18 h-14 z"/>
    <path class="ib__wave ib__wave--1" d="M108 76 q10 16 0 32"/>
    <path class="ib__wave ib__wave--2" d="M122 66 q18 26 0 52"/>
    <path class="ib__cross" d="M110 70 L140 114"/>`,
  deep: `
    <circle class="ib__lens ib__lens--l" cx="84" cy="92" r="24"/>
    <circle class="ib__lens ib__lens--r" cx="116" cy="92" r="24"/>
    <path class="ib__cross" d="M60 122 L140 62"/>`,
  info: `
    <circle class="ib__ink-fill" cx="100" cy="60" r="8"/>
    <path class="ib__stem" d="M100 80 V124"/>`,
}

export class IconBar {
  private root = document.createElement('div')
  private buttons = new Map<string, HTMLButtonElement>()

  constructor(private on: { sound: () => boolean; setSound: (on: boolean) => void; deep: () => boolean; toggleDeep: () => boolean; info: (open?: boolean) => boolean; infoShown: () => boolean }) {
    if (!document.getElementById('icon-bar-css')) { const s = document.createElement('style'); s.id = 'icon-bar-css'; s.textContent = CSS; document.head.append(s) }
    this.root.className = 'icon-bar'
    this.add('sound', 'Sound on / off', () => { const v = !this.on.sound(); this.on.setSound(v); return v }, this.on.sound())
    this.add('deep', 'Red/cyan 3-D on / off — needs red/cyan glasses', () => this.on.toggleDeep(), this.on.deep())
    this.add('info', 'About', () => this.on.info(), false)
    document.body.append(this.root)
    // (the sign closes with Esc, or a press anywhere but on these controls)
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close() })
    addEventListener('pointerdown', (e) => { if (this.on.infoShown() && !(e.target as HTMLElement | null)?.closest?.('.icon-bar')) this.close() }, { capture: true })
    // (the 3-D can also be switched by shaking the window: keep the icon true to it)
    setInterval(() => { this.set('deep', this.on.deep()); this.set('info', this.on.infoShown()) }, 400)
  }

  private close() { this.on.info(false); this.set('info', false) }

  private add(id: keyof typeof SIGNS, label: string, act: () => boolean, on: boolean) {
    const b = document.createElement('button')
    b.className = `ib ib--${id}`
    b.setAttribute('aria-label', label)
    b.title = label
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('viewBox', '48 40 104 104')
    svg.innerHTML = GLOBE
    svg.querySelector('.ib__sign')!.innerHTML = SIGNS[id]
    b.append(svg)
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      b.classList.remove('is-pressed'); void b.offsetWidth; b.classList.add('is-pressed')
      this.set(id, act())
    })
    this.buttons.set(id, b)
    this.root.append(b)
    this.set(id, on)
  }

  private set(id: string, on: boolean) {
    const b = this.buttons.get(id)
    if (!b) return
    b.classList.toggle('is-on', on)
    b.setAttribute('aria-pressed', String(on))
  }
}

const CSS = `
.icon-bar { position: fixed; right: ${ICON_BAR.right}px; bottom: ${ICON_BAR.bottom}px; z-index: 70; display: flex; gap: ${ICON_BAR.gap}px; }
.ib { width: ${ICON_BAR.size}px; height: ${ICON_BAR.size}px; padding: 6px; border: 0; background: none; cursor: pointer; opacity: .82; transition: opacity .25s ease; -webkit-tap-highlight-color: transparent; }
.ib:hover { opacity: 1; }
.ib svg { width: 100%; height: 100%; overflow: visible; display: block; filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)); }
.ib__globe { transform-origin: 100px 120px; transform-box: view-box; }
.ib__ink-fill { fill: #ececec; }
.ib__wave, .ib__stem, .ib__cross, .ib__lens { fill: none; stroke: #ececec; stroke-width: 8; stroke-linecap: round; }
.ib__lens { stroke-width: 7; }
.ib:hover .ib__globe { animation: ib-rock 0.9s ease-in-out; }
.ib:focus-visible { outline: 1px solid #ececec; outline-offset: 2px; border-radius: 6px; }
.ib.is-pressed svg { animation: ib-press .45s cubic-bezier(.3,1.5,.5,1); }
@keyframes ib-rock { 0%,100% { transform: rotate(0) } 25% { transform: rotate(-8deg) } 60% { transform: rotate(6deg) } 85% { transform: rotate(-2deg) } }
@keyframes ib-press { 0% { transform: scale(1,1) } 30% { transform: scale(1.1,.84) } 65% { transform: scale(.95,1.06) } 100% { transform: scale(1,1) } }
/* off: dimmer */
.ib:not(.is-on):not(.ib--info) { opacity: .5; }
.ib:not(.is-on):not(.ib--info):hover { opacity: .8; }
/* sound */
.ib__wave { transition: opacity .3s ease, transform .4s ease; transform-box: view-box; transform-origin: 96px 92px; }
.ib--sound.is-on .ib__wave--1 { animation: ib-wave 1.6s ease-in-out infinite; }
.ib--sound.is-on .ib__wave--2 { animation: ib-wave 1.6s ease-in-out .25s infinite; }
.ib--sound:not(.is-on) .ib__wave { opacity: 0; transform: scale(.6); }
@keyframes ib-wave { 0%,100% { opacity: 1; transform: scale(1) } 50% { opacity: .45; transform: scale(1.08) } }
.ib__cross { stroke-dasharray: 120; stroke-dashoffset: 120; transition: stroke-dashoffset .35s ease; }
.ib:not(.is-on) .ib__cross { stroke-dashoffset: 0; }
.ib--info .ib__cross { display: none; }
/* 3-D: two lenses, drifting apart and together when on; slid into one when off */
.ib__lens { transition: transform .45s cubic-bezier(.3,1.4,.5,1); transform-box: view-box; }
.ib--deep:not(.is-on) .ib__lens--l { transform: translateX(14px); }
.ib--deep:not(.is-on) .ib__lens--r { transform: translateX(-14px); }
.ib--deep.is-on .ib__lens--l { animation: ib-lens-l 2.4s ease-in-out infinite; }
.ib--deep.is-on .ib__lens--r { animation: ib-lens-r 2.4s ease-in-out infinite; }
@keyframes ib-lens-l { 0%,100% { transform: translateX(0) } 50% { transform: translateX(-6px) } }
@keyframes ib-lens-r { 0%,100% { transform: translateX(0) } 50% { transform: translateX(6px) } }
body.intro-hold .icon-bar { opacity: 0; pointer-events: none; }
body.intro-show .icon-bar { animation: intro-show 1.4s ease both; }
`
