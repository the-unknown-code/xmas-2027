import { SparkleCaption } from './sparkle-caption'
/** The gold key at the foot of the picture, centred on the line of the bottom icons: a few words in gold.
 *  While the clock is open with gold on it: what the gold means. Now and then while it is not, if something can still be
 *  found from this scene: the riddle of one of them, at random — the clock's gold riddle — centred, on two lines at most.
 *  Never over the film-exit line; and while it is up,
 *  the captions above it are kept clear of it (`--cap-min`, read by sparkle-caption.ts). */
import { HOUR_MENU } from './hour-menu'

export const CLOCK_LEGEND = {
  on: true, text: 'Hidden in this scene/Click a gold hand to know more', after: 0.6, fade: 0.6, opacity: 0.95,
  /** the words' size (px), and whether they are set in the house serif, italic (off: small mono capitals) */
  size: 32, serif: true,
  /** …and their size while the clock menu is open (px): the key there smaller than the riddles outside it */
  menuSize: 24,
  /** line height (× the size), and how far up from where they sit (px; − down) */
  lineH: 0.92, up: 24,
  /** now and then, outside the clock, the riddle of something still hidden here: first after (s, from a scene's coming), then every (s), up for (s) */
  hint: true, hintFirst: 10, hintEvery: 15, hintStay: 6, afterClock: 2,
  /** asked for (the hint button, bottom right): how long it stays up (s), and what it says when nothing is left to find here */
  askStay: 4, none: 'Everything in this scene has been discovered',
  /** the soft sparkle sound it comes with (0 = none) */
  sparkle: 0.05,
  /** gold sparks popping up off the words as they come: how many, how high (px), for how long (s) */
  sparks: 16, sparkRise: 46, sparkLife: 1.3,
}

/** a riddle for the foot of the picture: its words, and the secret it is for (none: a film's) */
export type Riddle = { text: string; egg?: string; film?: string }

export class ClockLegend {
  private el = document.createElement('div')
  private label = document.createElement('span')
  private t = -1
  private scene = ''
  private since = 0
  private nextAt = 0
  private hintT = -1
  private words = ''
  private riddle = ''
  private source = ''
  private closedFor = 1e9
  /** the riddle up was asked for (the hint button), not one that came by itself */
  private asked = false
  private forced = false
  private stayFor = 4

  constructor() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s)
    this.el.className = 'clock-legend'
    this.el.setAttribute('aria-live', 'polite')
    this.el.append(this.label)
    document.body.append(this.el)
  }

  /** `menu`: the clock open with gold on it · `quiet`: nothing else going on, and something still to be found from
   *  `scene` (the reminder may come) */
  /** a riddle has just come up: what it is for (the experience rings the ribbon to it, and the ting) */
  onRiddle: ((r: Riddle) => void) | null = null
  update(dt: number, menu: boolean, quiet: boolean, scene: string, riddles: readonly Riddle[]) {
    const L = CLOCK_LEGEND
    if (scene !== this.scene) { this.scene = scene; this.since = 0; this.nextAt = L.hintFirst; this.hintT = -1; this.asked = false; this.last = ''; this.prev = ''; this.bag = []; this.once.clear() } // (a new scene: a fresh pool)
    this.since += dt
    if (!L.on) return this.show(false)
    if (menu) { this.hintT = -1; this.asked = false; this.closedFor = 0; this.t = this.t < 0 ? 0 : this.t + dt; return this.show(this.t > L.after, L.text, L.menuSize) }
    this.t = -1
    this.closedFor += dt
    // (the riddle: never with the clock open (it has its own key), nor over another line there — the film-exit line, a
    //  caption, Santa's words — nor while the scene is busy (the waiting cursor); and gone as soon as what it hints at is found)
    const others = busy()
    // (and not until `afterClock` s after the clock has closed; one asked for comes whenever nothing else is up)
    const valid = (this.asked && this.forced) || riddles.some((r) => r.text === this.source) || (this.asked && !this.source) // (the lesson's riddle stays, whether or not its film is still to find here)
    const free = (this.asked ? this.forced || !others : quiet && L.hint && !others && this.closedFor >= L.afterClock) && (this.hintT < 0 || valid)
    if (this.hintT >= 0) {
      this.hintT += dt
      const stay = this.asked ? this.stayFor : L.hintStay
      if (!free || this.hintT > stay) {
        // (cut short — the clock opened, a caption came — before half its time: it goes back to come next, not lost from the round)
        if (!free && !this.asked && this.hintT < L.hintStay * 0.5 && riddles.some((r) => r.text === this.source)) { this.bag.unshift(this.last); this.last = this.prev; this.once.delete(this.source) }
        this.hintT = -1; this.asked = false; this.nextAt = this.since + L.hintEvery
      }
    } else if (free && this.since >= this.nextAt) {
      const riddle = this.next(riddles)
      if (riddle) { this.source = riddle.text; this.riddle = twoLines(riddle.text); this.hintT = 0; this.onRiddle?.(riddle) } else this.nextAt = this.since + L.hintEvery
    }
    this.show(this.hintT >= 0, this.riddle)
  }

  /** asked for (the hint button): a riddle of something still hidden in this scene, now — the next of the round — or, if
   *  nothing is left here, that. Not with the clock open, nor over another line. Returns whether it came. */
  ask(riddles: readonly Riddle[], force = false, stay = CLOCK_LEGEND.askStay) {
    if (!CLOCK_LEGEND.on || this.t >= 0 || (!force && busy())) return false // (force: the lesson's hint step — it must answer)
    const riddle = riddles.length ? this.next(riddles, true) : null
    this.source = riddle?.text ?? ''
    this.riddle = riddle ? twoLines(riddle.text) : CLOCK_LEGEND.none
    if (this.el.classList.contains('is-on')) this.el.classList.remove('is-on') // (one already up: it comes again, sparks and all)
    this.hintT = 0; this.asked = true; this.forced = force; this.stayFor = stay
    if (riddle) this.onRiddle?.(riddle)
    return true
  }

  /** gold sparks popping up off the words, from along their width, a little after each other */
  private sparkle(r: DOMRect) {
    const L = CLOCK_LEGEND, colour = this.el.style.color
    for (let i = 0; i < L.sparks; i++) {
      const p = document.createElement('i'); p.className = 'cl-spark'
      const sz = 1.5 + Math.random() * 2.5
      p.style.cssText = `left:${r.left + 8 + Math.random() * Math.max(10, r.width - 16)}px;top:${r.top + r.height * (0.3 + Math.random() * 0.5)}px;width:${sz}px;height:${sz}px;color:${colour};`
        + `--x:${((Math.random() - 0.5) * 30).toFixed(1)}px;--y:${(-L.sparkRise * (0.5 + Math.random() * 0.7)).toFixed(1)}px;--d:${(L.sparkLife * (0.6 + Math.random() * 0.5)).toFixed(2)}s;animation-delay:${(Math.random() * 0.35).toFixed(2)}s`
      document.body.append(p)
      setTimeout(() => p.remove(), (L.sparkLife * 1.2 + 0.5) * 1000)
    }
  }

  /** the next riddle: each of the pool once, in a shuffled order, before any comes again — never the same one twice running,
   *  not even across a fresh shuffle; a pool of one shown once only (per scene); what has been found meanwhile left out */
  private bag: string[] = []
  /** the one shown before the last (a riddle cut short goes back: it comes next again) */
  private prev = ''
  private last = ''
  private once = new Set<string>()
  private next(riddles: readonly Riddle[], asked = false) {
    // (every one of them, each round in a fresh random order — none again until the round is done; a new round never
    //  starts with the one the last ended on; what has been found meanwhile drops out)
    const texts = riddles.map((r) => r.text)
    if (!texts.length) return null
    if (texts.length === 1) { if (!asked) { if (this.once.has(texts[0])) return null; this.once.add(texts[0]) } this.prev = this.last; this.last = texts[0]; return riddles[0] }
    this.bag = this.bag.filter((t) => texts.includes(t) && t !== this.last)
    if (!this.bag.length) {
      this.bag = [...texts]
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]] }
      if (this.bag[0] === this.last) { const j = 1 + Math.floor(Math.random() * (this.bag.length - 1)); [this.bag[0], this.bag[j]] = [this.bag[j], this.bag[0]] } // (not the one just shown, first)
    }
    const t = this.bag.shift()!
    this.prev = this.last; this.last = t
    return riddles.find((r) => r.text === t) ?? null
  }



  private sizePx = ''
  private show(on: boolean, text = '', px = CLOCK_LEGEND.size) {
    const was = this.el.classList.contains('is-on')
    if (on && this.sizePx !== `${px}px`) { this.sizePx = `${px}px`; this.el.style.setProperty('--cl-size', this.sizePx) } // (the menu's key smaller than the riddles)
    if (on && text !== this.words) {
      this.words = text
      this.label.replaceChildren(...text.split(/[/|]/).map((t) => Object.assign(document.createElement('span'), { textContent: t.trim() }))) // (| or / = new line)
    }
    if (on === was) return
    if (on) {
      const L = CLOCK_LEGEND
      this.el.style.setProperty('--f', `${L.fade}s`); this.el.style.setProperty('--o', String(L.opacity)); this.el.classList.toggle('clock-legend--serif', L.serif); this.el.style.setProperty('--cl-lh', String(L.lineH)); this.el.style.setProperty('--cl-up', `${L.up}px`)
      this.el.style.color = '#' + HOUR_MENU.gold.value.getHexString()
      // (the captions kept above it while it is up)
      const r = this.el.getBoundingClientRect()
      document.documentElement.style.setProperty('--cap-min', `${Math.ceil(innerHeight - r.top + 14)}px`)
      this.sparkle(r)
    } else document.documentElement.style.removeProperty('--cap-min')
    this.el.classList.toggle('is-on', on)
  }
}

/** something else is up where the riddle would go, or the page is busy: the film-exit line, Santa's words, the waiting
 *  cursor, the opening (preloader, title card, lesson) */
export function legendBusy() { return busy() }
function busy() {
  const b = document.body
  return 'secret' in b.dataset || SparkleCaption.showing || !!document.querySelector('.film-exit.is-on') || b.dataset.cursor === 'wait' // (a caption up — Santa's, Willy Wonka's — or still fading: never under it)
    || 'lesson' in b.dataset || b.classList.contains('intro-hold') || b.classList.contains('pre-open')
}

/** a riddle on two lines at most: its own breaks undone, then broken once, at the space nearest its middle (one line if short) */
function twoLines(t: string) {
  const s = t.replace(/[|/]/g, ' ').replace(/\s+/g, ' ').trim()
  if (s.length <= 38) return s
  let at = -1
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (at < 0 || Math.abs(i - s.length / 2) < Math.abs(at - s.length / 2))) at = i
  return at < 0 ? s : `${s.slice(0, at)}/${s.slice(at + 1)}`
}

const CSS = `
.clock-legend { position: fixed; left: 50%; bottom: calc(var(--ic-bottom, 14px) + var(--hint-h, 0px) + var(--cl-up, 0px)); min-height: 34px; display: flex; align-items: center; justify-content: center; text-align: center; transform: translate(-50%, 4px); z-index: 9100; pointer-events: none;
  white-space: nowrap; font: 400 var(--cl-size, 16px)/1.15 var(--sf-font-mono, ui-monospace, monospace); letter-spacing: .18em; text-transform: uppercase;
  text-shadow: 0 1px 3px rgba(0,0,0,.6); opacity: 0; filter: blur(3px); transition: opacity var(--f, .6s) ease, filter var(--f, .6s) ease, transform var(--f, .6s) cubic-bezier(.16,1,.3,1); }
.clock-legend--serif { font: italic 400 var(--cl-size, 32px)/var(--cl-lh, 1.2) Didot, 'Bodoni 72', 'Bodoni Moda', Georgia, serif; letter-spacing: .01em; text-transform: none; text-shadow: 0 1px 2px rgba(0,0,0,.85), 0 0 18px rgba(0,0,0,.75); } /* (elegant and big, read at a glance: the lesson's own letters) */
.clock-legend--serif > span { gap: 0; }
.clock-legend > span { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; } /* (centred, line under line) */
.clock-legend.is-on { opacity: var(--o, .95); filter: blur(0); transform: translate(-50%, 0); }
.cl-spark { position: fixed; z-index: 9101; border-radius: 50%; background: currentColor; box-shadow: 0 0 6px 1px currentColor; pointer-events: none; opacity: 0; animation: cl-spark var(--d, 1.2s) cubic-bezier(.2,.7,.3,1) both; }
@keyframes cl-spark { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.4) } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1.2) } 100% { opacity: 0; transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))) scale(.6) } }
@media (max-width: 560px) { .clock-legend { bottom: calc(var(--ic-bottom, 14px) + 40px); } }
`
