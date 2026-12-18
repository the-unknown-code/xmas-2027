import { applyIcons, fitIcon, riseWhenShown } from './icon-fit'
/**
 * The page's few controls — sound, red/cyan 3-D and about — as minimal signs in a pale line, the weight of the mark's
 * own strokes, nothing round them.
 *  · hover: the sign rocks a little, as if nudged
 *  · press: it squashes and springs back
 *  · Santa's voice: his hat, the bobble bobbing; off, dimmed and crossed
 *  · each: a small white tooltip above it on hover (data-tip)
 *  · sound: a Christmas bell, swinging as loud as what is playing; off, still, crossed
 *  · 3-D: two lenses side by side, drifting a little apart and together; off, they slide into one, crossed
 *  · 3-D: shown only once it has been found (the window shaken)
 *  · about: a Didot "i" with a twinkling star for its dot; black smoke fills the globe with a few words written in it (a press anywhere, or Esc, clears it)
 */
/** while Santa talks: his icon gold, and rings pulsing out from behind it — on · size (how far they grow, × the icon) ·
 *  speed (s a ring) · alpha (how bright) */
export const VOICE_PULSE = { on: true, size: 2.8, speed: 2.2, alpha: 0.6, shake: 7 } // (shake: how far the hat wobbles, degrees)
export const ICON_BAR = { size: 34 } // (spacing and height: ICONS in ui/icon-fit.ts)
/** the hint button, on its own at the foot of the picture, in the middle: how much bigger than the other icons (×), and
 *  the room left between it and the gold words that come above it (px) */
export const HINT_DOCK = { scale: 2, gap: 10 }
/** the hint button drawn at its size, the icons fitted, and the gold words kept just above it */
export function fitHint() {
  const svg = document.querySelector<SVGSVGElement>('.hint-dock svg')
  if (svg) svg.dataset.scale = String(HINT_DOCK.scale)
  applyIcons()
  const h = document.querySelector('.hint-dock')?.getBoundingClientRect().height ?? 0
  document.documentElement.style.setProperty('--hint-h', `${Math.ceil(h + HINT_DOCK.gap)}px`)
  document.documentElement.style.setProperty('--hint-dock-h', `${Math.ceil(h)}px`) // (the lesson's skip, level with it)
}

const NS = 'http://www.w3.org/2000/svg'
const GLOBE = `<g class="ib__globe"><g class="ib__sign"></g></g>`

export const SIGNS = {
  // hint: a magnifying glass, a gold glint on its lens; on hover it tips over to look, pressed it jumps
  hint: `
    <g class="ib__mag">
      <circle class="ib__line" cx="94" cy="86" r="24"/>
      <path class="ib__line" d="M111 103 L130 122"/>
      <path class="ib__glint" d="M82 80 C84 73 89 70 95 69"/>
    </g>`,
  // share (the collection): one piece of broken glass, a crack across it, a gold glint; on hover it tips to catch the light, pressed it spins
  share: `
    <g class="ib__shard">
      <path class="ib__line" d="M87 42 L137 68 L122 132 L65 119 L58 79 Z"/>
      <path class="ib__line ib__crack" d="M87 42 L96 79 L58 79 M96 79 L122 132"/>
      <path class="ib__glint" d="M107 64 L121 71"/>
    </g>`,
  // Santa's voice: his hat, its tip bent over and the bobble bobbing while he may speak; off, crossed
  // Santa's voice: his hat, the bobble bobbing while he may speak; off, it dims and a stroke crosses it
  voice: `
    <path class="ib__ink-fill" d="M70 106 C72 84 86 62 110 56 C124 52 138 58 142 70 C143 74 140 77 136 76 C130 70 122 69 116 73 C106 80 102 92 102 106 Z"/>
    <rect class="ib__ink-fill" x="60" y="104" width="64" height="18" rx="9"/>
    <circle class="ib__ink-fill ib__bobble" cx="140" cy="84" r="9"/>
    <path class="ib__cross" d="M56 62 L144 126"/>`,
  // sound: a Christmas bell, swinging as loud as what is playing (its clapper a beat behind); off, still, crossed
  sound: `
    <g class="ib__bell">
      <path class="ib__line" d="M100 50 V58"/>
      <path class="ib__line" d="M72 112 C76 104 76 96 76 86 C76 72 86 60 100 60 C114 60 124 72 124 86 C124 96 124 104 128 112 Z"/>
      <circle class="ib__ink-fill ib__clapper" cx="100" cy="124" r="7"/>
    </g>
    <path class="ib__cross" d="M58 60 L142 124"/>`,
  // 3-D: a pair of paper 3-D glasses (our own drawing): a card frame, its arms folded back, red and cyan lenses
  deep: `
    <path class="ib__line ib__arm" d="M38 74 L22 60"/>
    <path class="ib__line ib__arm" d="M162 74 L178 60"/>
    <path class="ib__ink-fill" fill-rule="evenodd" d="M36 68 L164 68 L164 110 Q164 120 154 120 L120 120 Q112 120 108 112 L104 104 Q100 98 96 104 L92 112 Q88 120 80 120 L46 120 Q36 120 36 110 Z M48 80 L48 106 Q48 110 52 110 L84 110 Q88 110 89 106 L92 84 Q92 80 88 80 Z M152 80 L152 106 Q152 110 148 110 L116 110 Q112 110 111 106 L108 84 Q108 80 112 80 Z"/>
    <path class="ib__glass ib__glass--l" d="M48 80 L48 106 Q48 110 52 110 L84 110 Q88 110 89 106 L92 84 Q92 80 88 80 Z"/>
    <path class="ib__glass ib__glass--r" d="M152 80 L152 106 Q152 110 148 110 L116 110 Q112 110 111 106 L108 84 Q108 80 112 80 Z"/>
    <path class="ib__cross" d="M46 128 L154 60"/>`,
  // about: a Didot "i", its dot a small twinkling star
  info: `
    <text class="ib__glyph" x="98" y="130" text-anchor="middle">ı</text>
    <path class="ib__ink-fill ib__star" d="M104 44 L107.5 55.5 L119 59 L107.5 62.5 L104 74 L100.5 62.5 L89 59 L100.5 55.5 Z"/>`,
}

/** the tooltip (shared by every icon along the bottom): a small white label over the icon, settling in with a spring,
 *  a few sparks of snow rising off it as it comes — not while they are hidden or still coming in */
let tipEl: HTMLDivElement | null = null
export function tipShow(b: HTMLElement) {
  if (!b.dataset.tip || b.closest('.is-rising') || document.body.classList.contains('intro-hold') || 'lesson' in document.body.dataset) return
  const tip = (tipEl ??= (() => { const t = document.createElement('div'); t.className = 'ib-tip'; document.body.append(t); return t })())
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top - 8
  tip.textContent = b.dataset.tip ?? ''
  tip.style.left = `${x}px`; tip.style.top = `${y}px`
  tip.classList.remove('is-on'); void tip.offsetWidth; tip.classList.add('is-on')
  const w = tip.getBoundingClientRect().width || 60
  for (let i = 0; i < 7; i++) {
    const p = document.createElement('i'); p.className = 'ib-spark'
    const sx = x + (Math.random() - 0.5) * w, sy = y - 6 - Math.random() * 18, sz = 2 + Math.random() * 2.5
    p.style.cssText = `left:${sx}px;top:${sy}px;width:${sz}px;height:${sz}px;--x:${((Math.random() - 0.5) * 26).toFixed(1)}px;--y:${(-18 - Math.random() * 26).toFixed(1)}px;--d:${(0.7 + Math.random() * 0.6).toFixed(2)}s;animation-delay:${(Math.random() * 0.18).toFixed(2)}s`
    document.body.append(p); setTimeout(() => p.remove(), 1600)
  }
}
export function tipHide() { tipEl?.classList.remove('is-on') }
/** give an element the tooltip */
export function withTip(el: HTMLElement, text: string) {
  el.dataset.tip = text
  el.addEventListener('pointerenter', () => tipShow(el)); el.addEventListener('pointerleave', () => tipHide())
}

const TIPS: Record<string, string> = { share: 'Share', voice: 'Santa', sound: 'Sound', deep: '3D', info: 'Info' }
/** a new icon come into the bar (the 3-D glasses, once found): how long it is celebrated (s), and its gold ribbon — times round, strands */
export const NEW_ICON = { for: 3, loops: 1.3, strands: 2 }

export class IconBar {
  private root = document.createElement('div')
  private buttons = new Map<string, HTMLButtonElement>()

  constructor(private on: { hint: () => void; share: () => void; voice: () => boolean; setVoice: (on: boolean) => void; sound: () => boolean; setSound: (on: boolean) => void; levels: (out: number[]) => number[]; talking: () => boolean; deep: () => boolean; deepFound: () => boolean; shareFound: () => boolean; toggleDeep: () => boolean; info: (open?: boolean) => boolean; infoShown: () => boolean }) {
    if (!document.getElementById('icon-bar-css')) { const s = document.createElement('style'); s.id = 'icon-bar-css'; s.textContent = CSS; document.head.append(s) }
    this.root.className = 'icon-bar'
    this.add('hint', 'A hint for this scene', () => { this.on.hint(); return false }, false)
    this.add('share', 'Share', () => { this.on.share(); return false }, false)
    this.add('voice', "Santa's voice on / off", () => { const v = !this.on.voice(); this.on.setVoice(v); return v }, this.on.voice())
    this.add('sound', 'Sound on / off', () => { const v = !this.on.sound(); this.on.setSound(v); return v }, this.on.sound())
    this.add('deep', 'Red/cyan 3-D on / off — needs red/cyan glasses', () => this.on.toggleDeep(), this.on.deep())
    this.add('info', 'About', () => this.on.info(), false)
    document.body.append(this.root)
    // (the hint button: not in the row, but alone at the foot, in the middle, bigger — the gold words come just above it)
    { const b = this.buttons.get('hint')!, dock = document.createElement('div'); dock.className = 'hint-dock'; dock.append(b); document.body.append(dock); riseWhenShown(dock, 0) }
    requestAnimationFrame(() => fitHint()) // (all one height, and spaced: ICONS; the hint button bigger)
    riseWhenShown(this.root, 2) // (after the two on the left)
    // (the sign closes with Esc, or a press anywhere but on these controls)
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close() })
    addEventListener('pointerdown', (e) => { if (this.on.infoShown() && !(e.target as HTMLElement | null)?.closest?.('.icon-bar')) this.close() }, { capture: true })
    // (the 3-D can also be switched by shaking the window: keep the icon true to it)
    // (and the 3-D only once it has been found — shaking the window — and kept found in this browser)
    let deepWas = this.on.deepFound() // (already found on an earlier visit: simply there, no fuss)
    let shareWas = this.on.shareFound() // (the share: there once a first film has been found)
    setInterval(() => { this.set('voice', this.on.voice() && this.on.sound()) /* (no sound: no Santa either) */; this.set('deep', this.on.deep()); this.set('info', this.on.infoShown()); this.buttons.get('deep')!.hidden = !this.on.deepFound(); const d = this.buttons.get('deep')!; if (!d.hidden && !d.dataset.fit) { d.dataset.fit = '1'; fitIcon(d.querySelector('svg')!) }
      if (!deepWas && !d.hidden) { deepWas = true; this.announce(d) }
      { const sh = this.buttons.get('share')!; sh.hidden = !this.on.shareFound(); if (!sh.hidden && !sh.dataset.fit) { sh.dataset.fit = '1'; fitIcon(sh.querySelector('svg')!) }
        if (!shareWas && !sh.hidden) { shareWas = true; this.announce(sh) } } }, 400)
    this.buttons.get('deep')!.hidden = !this.on.deepFound()
    this.buttons.get('share')!.hidden = !this.on.shareFound()
    // the bell, live: it swings as loud as what is playing (a slow sway of its own when quiet), its clapper lagging
    const bell = this.buttons.get('sound')!.querySelector<SVGGElement>('.ib__bell')!, clap = bell.querySelector<SVGCircleElement>('.ib__clapper')!
    const lv = [0, 0, 0, 0, 0]; let amp = 0, ph = 0, last = performance.now(), cl = 0
    const tick = (now: number) => {
      requestAnimationFrame(tick)
      const dt = Math.min(0.1, (now - last) / 1000); last = now
      if (document.hidden) return
      const on = this.on.sound()
      { const vb = this.buttons.get('voice')!, talk = VOICE_PULSE.on && this.on.talking() // (Santa talking: gold, and the rings)
        if (vb.classList.contains('is-talking') !== talk) vb.classList.toggle('is-talking', talk)
        const st = vb.style; st.setProperty('--vp-size', String(VOICE_PULSE.size)); st.setProperty('--vp-speed', VOICE_PULSE.speed + 's'); st.setProperty('--vp-alpha', String(VOICE_PULSE.alpha)); st.setProperty('--vp-shake', VOICE_PULSE.shake + 'deg') }
      this.on.levels(lv)
      const loud = (lv[0] + lv[1] + lv[2] + lv[3] + lv[4]) / 5
      const want = on ? 4 + loud * 22 : 0 // (degrees)
      amp += (want - amp) * (1 - Math.exp(-dt * (want > amp ? 8 : 2)))
      ph += dt * (2.2 + loud * 3)
      const a = Math.sin(ph) * amp
      cl += (-a * 0.9 - cl) * (1 - Math.exp(-dt * 6))
      bell.style.transform = `rotate(${a.toFixed(2)}deg)`
      clap.style.transform = `translateX(${(cl * 0.35).toFixed(2)}px)`
    }
    requestAnimationFrame(tick)
  }

  /** a new icon arrives: it springs up out of nothing, a gold ribbon sweeps in from the corner and curls round it, and it glows gold a few times with sparks rising off it */
  private announce(b: HTMLButtonElement) {
    const T = Math.max(0.5, NEW_ICON.for)
    b.style.setProperty('--new-for', `${T}s`)
    b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new')
    setTimeout(() => this.ribbon(b, T), 250)
    const burst = () => {
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
      for (let i = 0; i < 9; i++) {
        const p = document.createElement('i'); p.className = 'ib-spark ib-spark--gold'
        const a = Math.random() * Math.PI * 2, d = 14 + Math.random() * 22, sz = 2 + Math.random() * 2.5
        p.style.cssText = `left:${x}px;top:${y}px;width:${sz}px;height:${sz}px;--x:${(Math.cos(a) * d).toFixed(1)}px;--y:${(Math.sin(a) * d - 14).toFixed(1)}px;--d:${(0.7 + Math.random() * 0.5).toFixed(2)}s;animation-delay:${(Math.random() * 0.15).toFixed(2)}s`
        document.body.append(p); setTimeout(() => p.remove(), 1500)
      }
    }
    for (let k = 0; k < 3; k++) setTimeout(burst, 150 + k * (T * 1000) / 3)
    setTimeout(() => b.classList.remove('is-new'), T * 1000 + 100)
  }

  /** the gold ribbon round it (see goldRibbon) */
  private ribbon(b: HTMLElement, T: number) { goldRibbon(b, T) }

  private tipShow(b: HTMLButtonElement) { tipShow(b) }
  private tipHide() { tipHide() }

  private close() { this.on.info(false); this.set('info', false) }

  private add(id: keyof typeof SIGNS, label: string, act: () => boolean, on: boolean) {
    const b = document.createElement('button')
    b.className = `ib ib--${id}`
    b.setAttribute('aria-label', label)
    if (TIPS[id]) b.dataset.tip = TIPS[id] // (the tooltip above it; no browser tooltip as well — none on the hint glass: it would cover the hint)
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('viewBox', '48 40 104 104')
    svg.innerHTML = GLOBE
    svg.querySelector('.ib__sign')!.innerHTML = SIGNS[id]
    if (id === 'deep') svg.dataset.wide = '1' // (the glasses: as tall as the others, however wide — see fitIcon)
    const hit = document.createElement('span'); hit.className = 'ib__hit' // (a bigger place to click than the icon itself: ICONS.hit)
    b.append(hit, svg)
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      b.classList.remove('is-pressed'); void b.offsetWidth; b.classList.add('is-pressed')
      this.set(id, act())
    })
    b.addEventListener('pointerenter', () => this.tipShow(b))
    b.addEventListener('pointerleave', () => this.tipHide())
    b.addEventListener('focus', () => this.tipShow(b)); b.addEventListener('blur', () => this.tipHide())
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
.hint-dock { position: fixed; left: 50%; bottom: var(--ic-bottom, 14px); transform: translateX(-50%); z-index: 70; display: flex; }
.hint-dock .ib { height: auto; }
.icon-bar { position: fixed; right: var(--ic-side, 18px); bottom: var(--ic-bottom, 14px); z-index: 70; display: flex; gap: var(--ic-gap, 12px); } /* (ICONS in ui/icon-fit.ts) */
.ib { height: ${ICON_BAR.size}px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 0; background: none; cursor: pointer; opacity: .82; transition: opacity .25s ease; -webkit-tap-highlight-color: transparent; }
.ib:hover { opacity: 1; }
.ib { position: relative; } .ib__hit { position: absolute; inset: calc(-1 * var(--ic-hit, 10px)) calc(-1 * min(var(--ic-hit, 10px), var(--ic-gap, 12px) / 2)); } /* (a bigger place to click than the icon itself: ICONS.hit) */
.ib__shard { transform-box: fill-box; transform-origin: 50% 50%; transition: transform .55s cubic-bezier(.3,1.6,.5,1); }
.ib__shard .ib__line { stroke-width: 11; }
body.all-found .ib--share .ib__line { stroke: #e3b04b; } body.all-found .ib--share .ib__glint { stroke: #fff3c9; } body.all-found .ib--share svg { filter: drop-shadow(0 0 6px rgba(227,176,75,.55)); } /* (everything found: the shard turns gold — its share the gold card) */
.ib__shard .ib__crack { stroke-width: 7.5; }
.ib__shard .ib__glint { stroke-width: 8; }
.ib--share:hover .ib__shard { transform: translateY(-6px) rotate(-14deg); }
.ib--share.is-pressed .ib__shard { animation: ib-chip .55s cubic-bezier(.4,0,.3,1); }
@keyframes ib-chip { 40% { transform: translateY(-10px) rotate(-120deg) scale(.9); } 100% { transform: translateY(0) rotate(-360deg); } }
.ib svg { overflow: visible; display: block; filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)); }
.ib__globe { transform-origin: 100px 120px; transform-box: view-box; }
.ib__ink-fill { fill: #ececec; }
.ib__wave, .ib__stem, .ib__cross { fill: none; stroke: #ececec; stroke-width: 8; stroke-linecap: round; }
.ib__line { fill: none; stroke: #ececec; stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
.ib__mag { transform-box: view-box; transform-origin: 94px 86px; transition: transform .45s cubic-bezier(.3,1.5,.5,1); }
.ib--hint:hover .ib__mag { transform: rotate(-14deg) scale(1.06); }
.ib--hint.is-pressed .ib__mag { animation: ib-look .5s cubic-bezier(.3,1.4,.5,1); }
@keyframes ib-look { 30% { transform: translateY(-8px) rotate(-18deg) scale(1.1); } 100% { transform: none; } }
.ib__glint { fill: none; stroke: #e3b04b; stroke-width: 6; stroke-linecap: round; }
.ib__bell { transform-box: view-box; transform-origin: 100px 50px; } .ib__clapper { transform-box: view-box; }
.ib__talk circle { transform-box: fill-box; transform-origin: center; }
.ib--voice.is-on .ib__talk circle { animation: ib-talk 1.1s ease-in-out infinite; } .ib--voice.is-on .ib__talk circle:nth-child(2) { animation-delay: .15s } .ib--voice.is-on .ib__talk circle:nth-child(3) { animation-delay: .3s }
/* (Santa talking: his icon gold, and gold rings pulsing out from behind it) */
.ib--voice { position: relative; isolation: isolate; }
.ib--voice::before, .ib--voice::after { content: ''; position: absolute; left: 50%; top: 50%; width: 78%; aspect-ratio: 1; border-radius: 50%; border: 1.5px solid #e3b04b; box-shadow: 0 0 10px rgba(227,176,75,.45); transform: translate(-50%,-50%) scale(.7); opacity: 0; z-index: -1; pointer-events: none; }
.ib--voice.is-talking::before { animation: ib-ring var(--vp-speed, 2.2s) cubic-bezier(.2,.6,.35,1) infinite; }
.ib--voice.is-talking::after { animation: ib-ring var(--vp-speed, 2.2s) cubic-bezier(.2,.6,.35,1) calc(var(--vp-speed, 2.2s) / 2) infinite; }
@keyframes ib-ring { 0% { transform: translate(-50%,-50%) scale(.7); opacity: var(--vp-alpha, .6); } 100% { transform: translate(-50%,-50%) scale(var(--vp-size, 2.8)); opacity: 0; } }
.ib--voice .ib__ink-fill, .ib--voice .ib__line, .ib--voice .ib__wave, .ib--voice .ib__glyph { transition: fill .35s ease, stroke .35s ease; }
.ib--voice.is-talking { opacity: 1; }
.ib--voice .ib__sign { transform-box: view-box; transform-origin: 92px 118px; }
.ib--voice.is-talking .ib__sign { animation: ib-chatter .62s ease-in-out infinite; } /* (the hat wobbles as he talks, as if nodding along) */
@keyframes ib-chatter { 0%,100% { transform: rotate(0) translateY(0) } 20% { transform: rotate(calc(var(--vp-shake, 7deg) * -1)) translateY(-1.5px) } 45% { transform: rotate(calc(var(--vp-shake, 7deg) * .7)) translateY(0) } 70% { transform: rotate(calc(var(--vp-shake, 7deg) * -.4)) translateY(-.8px) } }
.ib--voice.is-talking .ib__ink-fill, .ib--voice.is-talking .ib__glyph { fill: #e3b04b; }
.ib--voice.is-talking .ib__line, .ib--voice.is-talking .ib__wave { stroke: #e3b04b; }
@keyframes ib-talk { 0%,100% { transform: translateY(0); opacity: 1 } 40% { transform: translateY(-5px); opacity: .55 } }
.ib--voice:not(.is-on) .ib__talk { opacity: 0; transition: opacity .3s; }
.ib--voice:not(.is-on) .ib__ink-fill { opacity: .55; }
.ib__glyph { fill: #ececec; font: italic 400 92px Didot, 'Bodoni 72', 'Playfair Display', Georgia, serif; }
.ib__star { transform-box: fill-box; transform-origin: center; animation: ib-twinkle 3.2s ease-in-out infinite; }
@keyframes ib-twinkle { 0%,100% { transform: scale(1) rotate(0) } 45% { transform: scale(.7) rotate(20deg) } 55% { transform: scale(1.15) rotate(45deg) } }
.ib__bobble { transform-box: fill-box; transform-origin: 50% 0; }
.ib--voice.is-on .ib__bobble { animation: ib-bob 1.8s ease-in-out infinite; }
@keyframes ib-bob { 0%,100% { transform: translate(0,0) } 50% { transform: translate(-2px,4px) } }
.ib[hidden] { display: none; }
.ib-tip { position: fixed; z-index: 100001; left: 0; top: 0; pointer-events: none; padding: 6px 12px 7px; border-radius: 10px; background: #fff; color: #0a0a0a !important; -webkit-text-fill-color: #0a0a0a;
  font: italic 400 14px/1 Didot, 'Bodoni 72', 'Playfair Display', Georgia, serif; letter-spacing: .04em; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,.45);
  opacity: 0; transform: translate(-50%, calc(-100% + 6px)) scale(.86); transition: opacity .22s ease, transform .45s cubic-bezier(.3,1.6,.5,1); } /* (no blur filter: Safari draws text under one faint or not at all) */
.ib-tip.is-on { opacity: 1; transform: translate(-50%, -100%) scale(1); }
.ib-tip::after { content: ''; position: absolute; left: 50%; bottom: -4px; width: 8px; height: 8px; background: #fff; transform: translateX(-50%) rotate(45deg); border-radius: 1px; }
.ib-spark { position: fixed; z-index: 76; left: 0; top: 0; width: 4px; height: 4px; border-radius: 50%; background: #fff; pointer-events: none; box-shadow: 0 0 6px 1px rgba(255,255,255,.8); animation: ib-spark var(--d) ease-out forwards; }
@keyframes ib-spark { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.4) } 20% { opacity: 1 } 100% { opacity: 0; transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))) scale(1) } }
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
/* 3-D: paper glasses — red and cyan lenses, pale when off; on, the two colours drift apart and back (the 3-D shift) */
.ib__glass { transition: opacity .35s ease, transform .45s cubic-bezier(.3,1.4,.5,1); transform-box: view-box; opacity: .9; }
.ib__glass--l { fill: #c9483e; } .ib__glass--r { fill: #43aec0; }
.ib--deep .ib__cross { stroke-dasharray: 140; stroke-dashoffset: 140; } /* (its stroke is longer than the others': hidden whole when on) */
.ib__arm { stroke-width: 6; }
.ib--deep:not(.is-on) .ib__glass { opacity: .35; }
.ib--deep.is-on .ib__glass--l { animation: ib-lens-l 2.4s ease-in-out infinite; }
.ib--deep.is-on .ib__glass--r { animation: ib-lens-r 2.4s ease-in-out infinite; }
@keyframes ib-lens-l { 0%,100% { transform: translateX(0) } 50% { transform: translateX(-3px) } }
@keyframes ib-lens-r { 0%,100% { transform: translateX(0) } 50% { transform: translateX(3px) } }
/* a new icon: springs up, then glows gold three times */
.ib.is-new { opacity: 1; }
.ib.is-new svg { animation: ib-new-in .7s cubic-bezier(.3,1.6,.5,1) both, ib-new-glow calc(var(--new-for, 3s) / 3) ease-in-out .5s 3; }
@keyframes ib-new-in { 0% { transform: scale(0) rotate(-20deg) } 100% { transform: scale(1) rotate(0) } }
@keyframes ib-new-glow { 0%,100% { filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)) } 50% { filter: drop-shadow(0 0 8px rgba(227,176,75,.95)) drop-shadow(0 0 16px rgba(227,176,75,.5)) } }
.ib-spark--gold { background: #e3b04b; box-shadow: 0 0 6px 1px rgba(227,176,75,.85); }
`

/** the gold ribbon: strands sweeping in from the bottom-right corner, curling round the icon (wide, as the glasses are), drawing themselves along and gone */
export function goldRibbon(b: Element, T: number, z = 75) {
if (!document.getElementById('gold-ribbon-css')) { const st = document.createElement('style'); st.id = 'gold-ribbon-css'; st.textContent = RIBBON_CSS; document.head.append(st) }
  const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
  const rx = Math.max(24, r.width * 0.75), ry = Math.max(14, r.height * 0.75)
  const box = document.createElementNS(NS, 'svg'); box.setAttribute('class', 'ib-ribbon'); box.style.zIndex = String(z)
  box.setAttribute('width', String(innerWidth)); box.setAttribute('height', String(innerHeight))
  const n = Math.max(1, Math.round(NEW_ICON.strands)), dur = Math.min(T, 2.2)
  for (let k = 0; k < n; k++) {
    const pts: string[] = [], N = 120, a0 = 0.35 + k * 0.6
    for (let i = 0; i <= N; i++) {
      const t = i / N, enter = Math.min(1, t / 0.3), e = enter * enter * (3 - 2 * enter)
      const ang = a0 - t * NEW_ICON.loops * Math.PI * 2, s = (1 - 0.3 * t) * (1 + k * 0.15), wob = Math.sin(t * 8 + k * 2) * 2
      const lx = cx + Math.cos(ang) * (rx * s + wob), ly = cy + Math.sin(ang) * (ry * s + wob)
      const x = innerWidth + 8 + (lx - innerWidth - 8) * e, y = innerHeight + 8 + (ly - innerHeight - 8) * e // (from the corner, eased into the curl)
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
    }
    const p = document.createElementNS(NS, 'path'); p.setAttribute('class', 'ib-strand'); p.setAttribute('d', `M ${pts.join(' L ')}`)
    p.style.strokeWidth = `${(1.8 * (1 - k * 0.25)).toFixed(2)}px`; p.style.animationDuration = `${dur}s`; p.style.animationDelay = `${(k * 0.14).toFixed(2)}s`
    box.append(p)
  }
  document.body.append(box)
  box.querySelectorAll<SVGPathElement>('.ib-strand').forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L * 0.45} ${L * 2}`; p.style.setProperty('--len', `${L}`); p.style.setProperty('--seg', `${L * 0.45}`) })
  setTimeout(() => box.remove(), (dur + n * 0.14 + 0.4) * 1000)
}

const RIBBON_CSS = `
.ib-ribbon { position: fixed; left: 0; top: 0; z-index: 75; pointer-events: none; overflow: visible; }
.ib-strand { fill: none; stroke: #e3b04b; stroke-linecap: round; filter: drop-shadow(0 0 4px rgba(227,176,75,.8)); animation: ib-strand 2s cubic-bezier(.3,.6,.2,1) both; }
@keyframes ib-strand { 0% { stroke-dashoffset: calc(var(--seg) * 1px); opacity: 0 } 10% { opacity: 1 } 75% { opacity: .95 } 100% { stroke-dashoffset: calc(var(--len) * -1px); opacity: 0 } }
`
