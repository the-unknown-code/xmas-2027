import { openingLength } from './opening-title'
import { cursorUrl } from './cursor-urls'
import { GLASS_LESSON } from './glass-lesson'
/**
 * The opening and the lesson: after the preloader, the title card — SNOWREEL, "A Christmas Experiment" — then a short
 * guided lesson in the manner of a silent film's intertitles. Each step is a small card at the foot of the picture with
 * a drawn illustration (not the real thing pointed at): a globe and a paper hand acting out the move. The step waits for
 * the visitor to do it for real (shake, spin, hold still for the menu), ticks, and the next comes. Santa says each step
 * when his line is there (assets/audio/hints/tut-shake, tut-spin, tut-menu). Skippable; by default shown once per browser.
 *
 * lessonAt: the lesson comes in once the ink has opened this much of the scene (0 … 1) (s) · lightsUp: then the room's light comes back over (s) · dark: how dark the room goes behind the lesson's cards (0 … 1) · on: the title card and lesson play at all · once: the lesson only on the first visit (the title card always) · ink: the
 * title is alone on black this long, then the ink opens the scene behind it (s) · fade (s) · after: the lesson starts this long after the title has gone (s) · min: each step
 * stays at least this long before it can be done (s) · shake: how hard a shake counts (0 … 1) · spin: how fast a spin
 * counts (turns a second) · done: the tick held before the next step (s)
 */
/** (the gold ribbon in the lesson: round the globe left to right at the turning step, round the hint button at its step —
 *  first after `ribbonAt` s, then every `ribbonEvery` s until it is done) */
/** where the lesson's card sits and what is behind it: inGlobe — in the globe, in its lower part (off: at the foot of
 *  the picture) · down (how far below the glass's middle, × its radius) · smoke (black smoke in the glass behind it while
 *  the steps are up: 0 none … 1 full — at full the scene inside is hidden) */
export const TUTORIAL_PLACE = { inGlobe: true, down: 0.38, lift: 15, smoke: 0.8, clear: 2.2, skipDown: 1.08, skipLift: 20 } // (skipDown: the skip button's middle, below the globe's (× its radius): on the base; skipLift: then up by (px)) // (clear: s the smoke takes to thin away at the end) // (lift: px higher still)
export const TUTORIAL_RIBBON = { on: true, ribbonAt: 0, ribbonEvery: 5, hintRead: 4, learn: 4.5, stagger: 0.18 }
export const TUTORIAL = { on: true, once: true, dark: 0.85, lightsUp: 3, ink: 0, lessonAt: 0.29, fade: 1.2, after: 0, min: 1.2, spin: 0.5, done: 1.3, spinSound: 2.5 }

export type TutorialProbe = { glassAway?: (on: boolean) => void; glass?: (text: string | null) => void; glassWipe?: () => void; ribbon: (what: 'spin' | 'hint' | 'knock' | 'ribbon') => void; hints: () => number; shook: () => boolean; knocks: () => number; train: () => boolean; spinRate: () => number; menuOpen: () => boolean; say: (key: string) => void; reveal: () => void; titleTime: () => number; ink: () => { k: number; spots: { x: number; y: number }[]; far: number }; title: (on: boolean) => void; black: () => void; empty: (on: boolean) => void; fill: () => void; shake: () => void; spun: (dir: number, loud: number) => void }

const KEY = 'snowreel-lesson-seen'
/** the lesson played to its end at least once in this browser: only then can it be skipped */
const DONE = 'snowreel-lesson-done'
const INK = '#050505', RIM = '#e8e8e8'
// the illustrations: a little globe on its base, and the hand — the site's own cut-paper cursors — acting out each step
const CUR = (k: string, x: number, y: number, size = 30) => `<image href="${cursorUrl(k)}" x="${x}" y="${y}" width="${size}" height="${size}"/>`
const globe = `<g fill="${INK}" stroke="${RIM}" stroke-width="1.2"><circle cx="40" cy="36" r="21"/><path d="M25 55 h30 l4 9 h-38 z"/></g>`
const flakes = `<g fill="${RIM}"><circle cx="33" cy="31" r="1.2"/><circle cx="46" cy="40" r="1"/><circle cx="39" cy="45" r="0.9"/><circle cx="48" cy="28" r="0.9"/><circle cx="31" cy="42" r="0.8"/></g>`
const ART: Record<string, string> = {
  shake: `<g class="tu-shake">${globe}${flakes}${CUR('grabbing', 27, 21)}</g>`,
  spin: `${globe}<ellipse class="tu-spin" cx="40" cy="36" rx="21" ry="21" fill="none" stroke="${RIM}" stroke-width="0.9" opacity="0.55"/><path d="M12 72 q28 9 56 0" fill="none" stroke="${RIM}" stroke-width="1" stroke-dasharray="2 3" opacity="0.7"/><path d="M68 72 l-6 -2 l2 5" fill="none" stroke="${RIM}" stroke-width="1" opacity="0.7"/><g class="tu-sweep">${CUR('grabbing', 10, 52, 24)}</g>`,
  // the hint: no picture of its own — the button itself, below, is the picture (two magnifying glasses would be one too many)
  hint: '',
  // the ribbon: a little globe, a gold ribbon curling round it, a twinkle where it ends
  ribbon: `${globe}${flakes}<ellipse class="tu-rib" cx="40" cy="38" rx="31" ry="10" fill="none" stroke="#e3b04b" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="44 120" transform="rotate(-12 40 38)"/><ellipse class="tu-rib tu-rib--b" cx="40" cy="38" rx="31" ry="10" fill="none" stroke="#e3b04b" stroke-width="0.9" stroke-linecap="round" stroke-dasharray="26 138" opacity=".6" transform="rotate(-12 40 38)"/>`,
  // (the hand closes on the globe and lifts it a hair — held — while the ring fills; then lets go)
  menu: `<g class="tu-held">${globe}${flakes}<circle class="tu-hold" cx="40" cy="36" r="28" fill="none" stroke="${RIM}" stroke-width="1.2" stroke-dasharray="176" stroke-dashoffset="176" transform="rotate(-90 40 36)"/><g class="tu-open">${CUR('grab', 28.5, 24, 24)}</g><g class="tu-shut">${CUR('grabbing', 28.5, 24, 24)}</g></g>`,
  knock: `<g class="tu-knock">${globe}${flakes}${CUR('grabbing', 27, 21)}</g><g class="tu-thud" fill="none" stroke="${RIM}" stroke-width="1.1" stroke-linecap="round"><path d="M18 70 l-6 3"/><path d="M62 70 l6 3"/><path d="M40 72 v5"/></g><g class="tu-count" fill="${RIM}"><circle cx="31" cy="78" r="2.2" opacity="0.25"/><circle cx="40" cy="78" r="2.2" opacity="0.25"/><circle cx="49" cy="78" r="2.2" opacity="0.25"/></g>`,
}
/** the lesson's steps (their words editable in the debug panel; | breaks the line) */
export const STEPS = [
  { art: 'shake', num: 'I', text: 'Take hold of the globe,|and shake it', key: 'tut-shake' },
  // (II: the gold ribbon — where it curls, something is hidden: it rings one of this scene's secrets, or the globe)
  { art: 'ribbon', num: 'II', text: 'Where a gold ribbon curls,|something is hidden', key: 'tut-ribbon' },
  { art: 'spin', num: 'III', text: 'Drag or scroll sideways|to turn it round', key: 'tut-spin' },
  { art: 'menu', num: 'IV', text: 'Hold it still, and the clock|tells its secrets', key: 'tut-menu' },
  // (IV: a film opened for real — three knocks bring the Polar Express, its title card shows what a film is, and the
  // other six become the hunt; the lesson ends as the train comes)
  // (IV: the hint button at the foot — pressed once, it gives this scene's riddle)
  { art: 'hint', num: 'V', text: 'Lost? The glass below|whispers a hint for this scene', key: 'tut-hint' },
  { art: 'knock', num: 'VI', text: 'Lift the globe, and drop it|three times in a row', key: 'tut-knock' },
]

export class Tutorial {
  private el: HTMLDivElement | null = null
  private raf = 0
  private alive = false
  /** the title card or the lesson is up: nothing else can be done meanwhile */
  get active() { return this.alive }
  /** the lesson's steps are up (after the title) */
  get inLesson() { return this.alive && this.stepping }
  private stepping = false
  private stepKey = ''
  private get steps() { return STEPS }
  /** the knock step (VI) is up: knocks on the floor count (toward the train) */
  get knockOk() { return this.alive && this.stepKey === 'knock' }
  /** the menu may be opened: not during the lesson, but for its step III */
  /** the hint step (V) is up: the hint button may be pressed */
  get hintOk() { return this.alive && this.stepKey === 'hint' }
  get menuOk() { return !this.alive || this.stepKey === 'menu' }
  /** skip it (Esc) */
  /** it may be skipped: played to its end before, in this browser */
  get canSkip() { try { return localStorage.getItem(DONE) === '1' } catch { return false } }
  skip() { if (!this.canSkip) return; this.remember(); this.probe.shake(); this.stop() } // (skipped: the globe is shaken — and if still empty, the woods come in with it)

  constructor(private probe: TutorialProbe) {}
  /** the knock step: its three dots light as the knocks land (always true: it only updates the card) */
  private knocked(card: HTMLElement) {
    const n = this.probe.train() ? 3 : this.probe.knocks()
    card.querySelectorAll<SVGCircleElement>('.tu-count circle').forEach((c, k) => c.setAttribute('opacity', k < n ? '1' : '0.25'))
    return true
  }

  private seen() { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
  private remember() { try { localStorage.setItem(KEY, '1') } catch { /* (no storage: shown again next time) */ } }
  /** forget it was seen (debug) */
  reset() { try { localStorage.removeItem(KEY) } catch { /* */ } }

  /** the title card, then the lesson (if on, and — when `once` — not seen before); `force` plays it regardless */
  /** returns false when off (then the caller opens the scene itself) */
  /** (`lessonOnly`: straight to the lesson's steps, no title — the debug panel's) */
  play(force = false, titleOnly = false, lessonOnly = false) {
    if (this.alive) this.stop()
    if (!force && !TUTORIAL.on) return false
    this.alive = true
    document.body.dataset.lesson = '1' // (the 3-D and about buttons stand aside: style.css)
    void this.run(force, titleOnly, lessonOnly)
    return true
  }
  private async run(force: boolean, titleOnly = false, lessonOnly = false) {
    const el = this.build()
    if (lessonOnly) { this.lift?.remove(); this.lift = null; this.revealed = true; this.probe.empty(true); await this.lesson(el); return } // (the scene stays as it is: no black, no title)
    this.probe.black() // (black again — played a second time, the scene is already open)
    this.probe.empty(true) // (the globe empty: the first shake brings the woods in)
    await this.titleCard(el)
    if (!this.alive) return
    if (titleOnly || (!force && TUTORIAL.once && this.seen())) { await new Promise<void>((r) => { const w = () => (!this.alive || this.probe.ink().k >= 0.999 ? r() : requestAnimationFrame(w)); w() }); if (this.alive) this.stop(); return } // (the title alone, no lesson: kept until the ink has taken it)
    await this.wait(TUTORIAL.after)
    await this.lesson(el)
  }
  private async lesson(el: HTMLElement) {
    this.stepping = true
    for (let i = 0; i < this.steps.length && this.alive; i++) await this.step(el, i)
    this.stepping = false
    if (this.alive) { this.remember(); try { localStorage.setItem(DONE, '1') } catch { /* */ } this.stop() }
  }
  private revealed = false
  private lift: HTMLDivElement | null = null
  /** the ink opens the scene (once) */
  private reveal() {
    if (this.revealed) return
    this.revealed = true
    const lift = this.lift; lift?.classList.add('is-off'); setTimeout(() => { lift?.remove(); if (this.lift === lift) this.lift = null }, 2000) // (the page's black lifts off as the ink opens)
    this.probe.reveal()
  }

  /** skip / switch off now */
  stop() {
    // (the page's chrome back at once — not waiting for the opening shot's own end: style.css intro-hold)
    if (document.body.classList.contains('intro-hold')) { document.body.classList.remove('intro-hold'); document.body.classList.add('intro-show') }
    delete document.body.dataset.lesson
    this.stepping = false
    this.stepKey = ''
    this.probe.glass?.(null) // (what is on the glass dries away)
    this.reveal()
    this.probe.title(false)
    this.probe.empty(false) // (stopped during the black: the scene opens anyway)
    this.alive = false
    cancelAnimationFrame(this.raf)
    const el = this.el; this.el = null
    const out = Math.max(0.9, TUTORIAL.fade) // (all of it — drawing, words, strip, skip — fading out together)
    if (el) { el.style.transition = `opacity ${out}s ease`; el.style.opacity = '0'; setTimeout(() => el.remove(), out * 1000) }
  }

  private build() {
    this.el?.remove()
    const el = document.createElement('div'); el.className = 'tutorial'
    el.style.setProperty('--tu-fade', `${TUTORIAL.fade}s`)
    this.revealed = false
    el.innerHTML = `<div class="tu-card"><svg class="tu-art" viewBox="0 0 80 80" width="86" height="86"></svg><div class="tu-words"><div class="tu-text"><span></span></div><div class="tu-strip">${this.steps.map(() => '<i></i>').join('')}</div></div></div>
<button class="tu-skip" type="button" aria-label="Skip the lesson"><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M5 4 L15 12 L5 20 Z M17 4 L27 12 L17 20 Z" /><path class="tu-skip__bar" d="M32 4 V20"/></svg></button>`
    el.querySelector('.tu-skip')!.addEventListener('click', () => this.skip())
    document.body.appendChild(el); this.el = el
    // (the lift sits straight on the page, not in the lesson's layer: a blend inside a layer of its own sees nothing under it)
    this.lift?.remove(); this.lift = document.createElement('div'); this.lift.className = 'tu-lift'; document.body.appendChild(this.lift)
    return el
  }

  private wait(s: number) { return new Promise<void>((r) => setTimeout(r, s * 1000)) }

  /** the title, in ink on the black (drawn in the picture itself: see ui/opening-title.ts), always moving while it is up —
   *  then the scene's ink opens, and takes the title away with the black as it spreads */
  private async titleCard(_el: HTMLElement) {
    await this.wait(0.05); this.probe.title(true)
    // (the ink waits for the whole title — its dare written out and held — or longer, if TUTORIAL.ink says so; timed on the title's own clock)
    await new Promise<void>((r) => { const w = () => (!this.alive || this.probe.titleTime() >= Math.max(TUTORIAL.ink, openingLength()) ? r() : requestAnimationFrame(w)); w() })
    if (!this.alive) return
    this.reveal()
    await new Promise<void>((done) => {
      const tick = () => { if (!this.alive || this.probe.ink().k >= TUTORIAL.lessonAt) return done(); this.raf = requestAnimationFrame(tick) }
      this.raf = requestAnimationFrame(tick)
    })
    // (the title stays until the ink has taken it all; the lesson comes in meanwhile)
    const wait = () => (!this.alive || this.probe.ink().k >= 0.999 ? this.probe.title(false) : requestAnimationFrame(wait))
    wait()
  }

  private step(el: HTMLElement, i: number) {
    const s = this.steps[i], card = el.querySelector<HTMLElement>('.tu-card')!
    card.querySelector('.tu-art')!.innerHTML = ART[s.art]
    card.querySelector<SVGElement>('.tu-art')!.style.visibility = ART[s.art] ? '' : 'hidden' // (no picture: its room kept, so the card stays put)
    const span = card.querySelector('.tu-text span')!
    // always two lines: where | says, else at the space nearest the middle (or after a comma or stop near it)
    let parts = s.text.split('|').map((t) => t.trim())
    if (parts.length < 2) {
      const t = s.text, mid = t.length / 2
      const at = [...t.matchAll(/ /g)].map((m) => m.index!).map((i) => ({ i, d: Math.abs(i - mid) - (/[,.…;]/.test(t[i - 1]) ? t.length * 0.12 : 0) })).sort((a, b) => a.d - b.d)[0]?.i
      parts = at ? [t.slice(0, at), t.slice(at + 1)] : [t]
    }
    span.replaceChildren(...parts.flatMap((t, k) => (k ? [document.createElement('br'), t] : [t])))
    if (this.probe.glass && GLASS_LESSON.on) { this.probe.glass(parts.join('|')); card.classList.add('tu-on-glass') } else card.classList.remove('tu-on-glass') // (the words written on the glass instead: glass-lesson.ts)
    el.querySelector('.tu-skip')!.classList.toggle('is-on', this.canSkip) // (skip: only once the lesson has been played to its end before, and then from the first step)
    card.querySelectorAll('.tu-strip i').forEach((d, k) => d.classList.toggle('is-done', k < i))
    card.classList.add('tu-snap'); card.classList.remove('is-done', 'is-out'); void card.offsetWidth; card.classList.remove('tu-snap'); card.classList.add('is-on', 'is-shown') // (back to its start at once — not wiped back — then the wipe in)
    this.probe.say(s.key)
    this.stepKey = s.art
    document.body.dataset.lesson = s.art === 'hint' ? 'hint' : '1' // (the hint step: its button shows, and works: style.css)
    return new Promise<void>((done) => {
      const t0 = performance.now(), wasOpen = this.probe.menuOpen(), hints0 = this.probe.hints()
      let ringAt = TUTORIAL_RIBBON.ribbonAt
      const tick = () => {
        if (!this.alive) return done()
        // (the turning step and the hint step: the gold ribbon shows where — round the globe, round the button)
        if ((s.art === 'spin' || s.art === 'hint' || s.art === 'knock' || s.art === 'ribbon') && TUTORIAL_RIBBON.on && (performance.now() - t0) / 1000 > ringAt) { ringAt += Math.max(1, TUTORIAL_RIBBON.ribbonEvery); this.probe.ribbon(s.art as 'spin' | 'hint' | 'knock' | 'ribbon') }
        const ok = (performance.now() - t0) / 1000 > TUTORIAL.min && (
          s.art === 'knock' ? this.knocked(card) && this.probe.train()
          : s.art === 'shake' ? this.probe.shook()
            : s.art === 'spin' ? Math.abs(this.probe.spinRate()) / (Math.PI * 2) > TUTORIAL.spin
              : s.art === 'hint' ? this.probe.hints() > hints0
              : s.art === 'ribbon' ? (performance.now() - t0) / 1000 > TUTORIAL_RIBBON.learn // (nothing to do: watched, then on)
                : this.probe.menuOpen() && !wasOpen)
        if (!ok) { this.raf = requestAnimationFrame(tick); return }
        if (s.art === 'menu') {
          // the clock is open: the card steps aside; the next step only once the clock is closed again
          this.probe.say('tut-welcome') // (Santa wakes, and welcomes you: assets/audio/hints/tut-welcome.mp3, when there)
          card.querySelectorAll('.tu-strip i')[i]?.classList.add('is-done')
          card.classList.remove('is-on'); card.classList.add('is-out', 'is-away')
          this.probe.glassAway?.(true) // (the words on the glass out of the clock's way)
          const closed = () => { if (!this.alive) return done(); if (this.probe.menuOpen()) { this.raf = requestAnimationFrame(closed); return } card.classList.remove('is-away'); this.probe.glassAway?.(false); setTimeout(done, 500) }
          this.raf = requestAnimationFrame(closed)
          return
        }
        if (s.art === 'hint') {
          // pressed: the button goes back out of reach; the card gets out of the riddle's way at once, and the last step
          // waits while it is read
          document.body.dataset.lesson = '1'
          card.querySelectorAll('.tu-strip i')[i]?.classList.add('is-done')
          card.style.transition = 'opacity .25s ease'; card.style.opacity = '0'
          setTimeout(() => { card.classList.remove('is-on'); card.classList.add('is-out', 'tu-snap'); card.style.transition = card.style.opacity = ''; done() }, TUTORIAL_RIBBON.hintRead * 1000)
          return
        }
        card.classList.add('is-done')
        this.probe.glassWipe?.() // (done: the glass wiped clean by hand)
        card.querySelectorAll('.tu-strip i')[i]?.classList.add('is-done')
        if (i === 0) this.probe.fill() // (the first shake: the woods come into the empty globe)
        if (s.art === 'spin' && TUTORIAL.spinSound > 0) this.probe.spun(Math.sign(this.probe.spinRate()) || 1, TUTORIAL.spinSound) // (done: a swirl of air the way it turned, and glass bells)
        if (i === this.steps.length - 1) { setTimeout(done, TUTORIAL.done * 1000); return } // (the last: no wipe — everything fades out together, stop())
        setTimeout(() => { card.classList.remove('is-on'); card.classList.add('is-out'); setTimeout(done, 950) }, TUTORIAL.done * 1000) // (out: the wipe carries on and takes it away)
      }
      this.raf = requestAnimationFrame(tick)
    })
  }
}
