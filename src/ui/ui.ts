import { FoundCounter, FOUND_FILMS, filmPoints } from './found-counter'
import { riseWhenShown } from './icon-fit'
import { IconBar } from './icon-bar'
import { ShareCard, SHARE } from './share-card'
import { FOUND } from './found-counter'
import { WindowShake, CAN_SHAKE } from './window-shake'
import { FrameShake } from './frame-shake'
import { SCENES, encode, seedLabel, type GlobeConfig } from '../core/config'
import type { Experience } from '../core/experience'
import { SCENE_LABEL } from '../scenes/scenes'
/** the page opened with ?debug (dev only): no lesson on the way in */
const DEBUG_PAGE = !import.meta.env.PROD && new URLSearchParams(location.search).has('debug')
import { ShakeInput } from '../physics/shake'

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) => {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  el.append(...kids)
  return el
}
export class UI {
  private root = h('div', { class: 'ui' })
  private readout = h('div', { class: 'readout' })
  private hint = h('div', { class: 'hint' })
  private toastEl = h('div', { class: 'toast', role: 'status' })
  private card = h('div', { class: 'card', role: 'dialog' })
  private gate = h('div', { class: 'gate' })
  private giftPending = false

  constructor(private xp: Experience) {
    document.body.append(this.root)
    this.buildChrome()
    this.root.append(this.toastEl, this.card, this.gate)

    xp.onChange = (cfg) => {
      this.sync(cfg)
    }
    xp.onSettled = () => {
      if (this.giftPending) {
        this.giftPending = false
        this.showCard()
      }
    }
    this.sync(xp.config)

  }

  /** Decide the opening state: gift reveal, motion permission, or straight in. */
  start(isGift: boolean) {
    const cfg = this.xp.config
    const needsTap = isGift || (ShakeInput.isTouch && ShakeInput.needsMotionPermission)
    if (!needsTap) {
      if (!this.xp.tutorial.play(false, DEBUG_PAGE)) this.xp.playIntro() // (the title card opens the scene with the ink, when on; ?debug: the title, but no lesson)
      if (ShakeInput.isTouch) this.xp.shake.enableMotion()
      return
    }
    document.body.classList.remove('intro-hold') // (the gate is part of the chrome: shown; the opening hides the chrome again)
    this.gate.replaceChildren(
      ...(isGift
        ? [
            h('p', { class: 'eyebrow' }, 'Snowreel — Xmas 2026'),
            h('h1', {}, cfg.from ? `A globe from ${cfg.from}` : 'A globe for you'),
            cfg.to ? h('p', { class: 'meta' }, `For ${cfg.to}`) : '',
          ]
        : [h('p', { class: 'eyebrow' }, 'Snowreel — Xmas 2026'), h('h1', {}, 'Shake to snow')]),
      h('button', { class: 'btn btn--solid' }, isGift ? 'Tap to open' : 'Tap to enable shake'),
    )
    this.gate.classList.add('is-open')
    this.gate.querySelector('button')!.addEventListener('click', async () => {
      await this.xp.shake.enableMotion()
      this.gate.classList.remove('is-open')
      if (isGift || DEBUG_PAGE || !this.xp.tutorial.play()) this.xp.playIntro()
      if (isGift && (cfg.message || cfg.from)) {
        this.giftPending = true
        this.hint.textContent = ShakeInput.isTouch ? 'Shake to reveal the message' : 'Drag to shake & reveal the message'
        this.hint.classList.add('is-pulse')
      }
    }, { once: true })
  }

  // ---------------- chrome ----------------

  private buildChrome() {
    // the few controls that always show: sound, 3-D, about (tiny snow globes in the mark's shape)
    // top left, small: the name of the thing
    { // (letter by letter, slowly, as the icons come in: each its own span, --l its place)
      const boot = document.getElementById('boot-mark') // (already in the page since it opened: index.html)
      const m = boot ?? h('div', { class: 'top-mark' }), line = h('span', {})
      if (boot) { boot.removeAttribute('style'); boot.textContent = '' } // (from here the stylesheet places it, as before)
      ;[...'Snowreel — An Unknown Christmas Experiment'].forEach((c, i) => { const s = h('i', {}, c); s.style.setProperty('--l', String(i)); line.append(s) })
      m.append(line); if (!boot) document.body.append(m); riseWhenShown(m, 0, 5)
    }
    new FoundCounter(() => ({ films: FOUND_FILMS.filter((f) => this.xp.filmsFound.has(f)).length, secrets: this.xp.secretsFound.size, points: this.xp.score }))
    const shareCard = new ShareCard({
      shot: (aspect) => this.xp.globeShot(SHARE.crop, aspect, SHARE.lower),
      stats: () => ({ films: FOUND_FILMS.filter((f) => this.xp.filmsFound.has(f)).length, filmsOf: FOUND_FILMS.length, filmPts: filmPoints(this.xp.filmsFound), secrets: this.xp.secretsFound.size, secretsOf: FOUND.secrets, points: this.xp.score }),
      blocked: () => this.xp.tutorial.active,
    })
    this.xp.onPostcard = () => (this.xp.allFound ? this.xp.openHoloCard() : shareCard.open()) // (everything found: the holographic gold card)
    new IconBar({
      hint: () => this.xp.askHint(),
      share: () => this.xp.openAlbum(), // (the collection first: its postcard button opens the card)
      voice: () => this.xp.sound.voiceOn,
      setVoice: (on) => this.xp.sound.setVoice(on),
      sound: () => this.xp.sound.enabled,
      setSound: (on) => this.xp.sound.setEnabled(on),
      levels: (out) => this.xp.sound.levels(out),
      talking: () => this.xp.sound.talking,
      deep: () => this.xp.anaglyphOn,
      deepFound: () => this.xp.deepFound,
      shareFound: () => this.xp.filmsFound.size > 0,
      toggleDeep: () => this.xp.toggleAnaglyph(),
      info: (open) => this.xp.toggleInfo(open),
      infoShown: () => this.xp.infoShown,
    })
    const brand = h('span', { class: 'brand' },
      h('span', { class: 'brand__name' }, 'Snowreel'), h('span', { class: 'brand__tag' }, 'Xmas ’26'))
    const share = h('button', { class: 'btn' }, 'Share')
    share.addEventListener('click', () => this.share())
    const save = h('button', { class: 'btn' }, 'Save image')
    save.addEventListener('click', () => this.saveImage())
    const deep = h('button', { class: 'btn', 'aria-pressed': 'false', title: 'Red/cyan 3-D — needs red/cyan glasses' }, '3D')
    deep.addEventListener('click', () => {
      const on = this.xp.toggleAnaglyph()
      deep.setAttribute('aria-pressed', String(on))
      deep.classList.toggle('btn--solid', on)
    })
    // shaking the browser window itself (side to side or up and down): first it lets the two hidden ornaments fall; only
    // once they have, a shake turns the 3-D on (and the same again off). Never both from one shake. (Not in Home Alone:
    // there the window lets the paint cans go.)
    let fellAt = -1e9
    const windowShaken = () => {
      if (this.xp.tutorial.active) return // (the lesson: shaking the window does nothing)
      const now = performance.now() / 1000
      this.xp.windowShookAt = now
      if (this.xp.cans.group.visible && !this.xp.cans.down) return // (the cans still up: this shake is theirs)
      if (!this.xp.sky.allRevealed) { if (this.xp.sky.dropHidden()) { fellAt = now; this.xp.ropesFell() } return }
      if (now - fellAt < 2.5) return // (the same shake, still going: it brought the ornaments down, it does not also turn on the 3-D)
      deep.click()
      this.xp.armAuto3dOff() // (a shake's 3-D is a glimpse: back to normal after a moment)
    }
    // (Brave hides the window's place: there, dragging the dark around the globe shakes the frame instead — frame-shake.ts)
    new FrameShake((x, y) => { const c = this.xp.globeCircle(); return !!c && Math.hypot(x - c.x, y - c.y) < c.r * 1.05 }, this.xp.renderer.domElement).start()
    for (const ax of ['x', 'y'] as const) { const w = new WindowShake(ax).start(); w.onShake = windowShaken; w.onAlmost = (k) => this.xp.windowAlmost(k) } // (and a shake short of it: the picture jolts, the frame almost tips)
    // in Home Alone a small shake of the window, either way, lets the paint cans go
    new WindowShake('x', CAN_SHAKE).start().onShake = () => { if (this.xp.dropCans()) fellAt = performance.now() / 1000 } // (the same shake does not also turn on the 3-D)
    new WindowShake('y', CAN_SHAKE).start().onShake = () => { if (this.xp.dropCans()) fellAt = performance.now() / 1000 } // (the same shake does not also turn on the 3-D)
    const sound = h('button', { class: 'btn' + (this.xp.sound.enabled ? ' btn--solid' : ''), 'aria-pressed': String(this.xp.sound.enabled), title: 'Sound on / off' }, 'Sound')
    sound.addEventListener('click', () => {
      const on = !this.xp.sound.enabled
      this.xp.sound.setEnabled(on)
      sound.setAttribute('aria-pressed', String(on))
      sound.classList.toggle('btn--solid', on)
    })
    const shakeBtn = h('button', { class: 'btn btn--ghost' }, 'Shake')
    shakeBtn.addEventListener('click', () => this.xp.shakeNow(1))

    this.hint.textContent = ShakeInput.isTouch ? 'Shake your phone' : 'Drag the globe to shake — scroll sideways to turn it'

    this.root.append(
      h('div', { class: 'corner corner--tl' }, brand),
      h('div', { class: 'corner corner--bl' }, this.readout, this.hint),
      h('div', { class: 'corner corner--br' }, shakeBtn, save, share, sound, deep),
    )
  }

  private sync(cfg: GlobeConfig) {
    const idx = String(SCENES.indexOf(cfg.scene) + 1).padStart(2, '0')
    this.readout.replaceChildren(
      h('span', {}, `${idx} / ${SCENE_LABEL[cfg.scene]}`),
      h('span', { class: 'dim' },
        `Seed ${seedLabel(cfg.seed)} · ${this.xp.isWebGPU ? 'WebGPU' : 'WebGL2'} · ${Math.round(this.xp.snowCount / 1000)}k flakes`),
    )
  }

  // ---------------- card / share ----------------

  private showCard() {
    const c = this.xp.config
    this.hint.classList.remove('is-pulse')
    this.hint.textContent = 'Shake again for a new world'
    const close = h('button', { class: 'btn btn--ghost' }, 'Close')
    close.addEventListener('click', () => this.card.classList.remove('is-open'))
    this.card.replaceChildren(
      c.to ? h('p', { class: 'eyebrow' }, `To ${c.to}`) : '',
      h('p', { class: 'card__msg' }, c.message || 'Merry Christmas.'),
      c.from ? h('p', { class: 'meta' }, `— ${c.from}`) : '',
      h('div', { class: 'card__actions' }, close),
    )
    this.card.classList.add('is-open')
  }

  private async share() {
    const url = `${location.origin}${location.pathname}#g=${encode(this.xp.config)}` // (the link carries the globe; the address bar stays clean)
    const c = this.xp.config
    const data = { title: 'A snow globe for you', text: c.from ? `${c.from} made you a snow globe` : 'Shake it ❄', url }
    if (navigator.share && ShakeInput.isTouch) {
      try {
        await navigator.share(data)
        return
      } catch {
        /* cancelled → fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      this.toast('Link copied')
    } catch {
      prompt('Copy this link', url)
    }
  }

  private async saveImage() {
    const blob = await this.xp.snapshot()
    if (!blob) return this.toast('Could not capture image')
    const a = h('a', { href: URL.createObjectURL(blob), download: `snowreel-globe-${seedLabel(this.xp.config.seed)}.png` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    this.toast('Image saved')
  }

  private toast(msg: string) {
    this.toastEl.textContent = msg
    this.toastEl.classList.add('is-open')
    setTimeout(() => this.toastEl.classList.remove('is-open'), 1800)
  }
}
