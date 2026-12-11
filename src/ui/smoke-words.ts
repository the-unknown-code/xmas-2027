/**
 * Words written in the black smoke that fills the globe (the "about" sign): white, a little uneven, each line
 * condensing out of a blur, letter by letter, as if the smoke drew it, and drifting a touch while it is there;
 * gone again in a breath when the smoke clears. Placed over the glass, wherever the globe is on screen.
 */
export const SMOKE_WORDS = {
  lines: ['Snowreel', 'Drag the globe to shake it.', 'Scroll sideways to turn it.', 'Films hide in here — pull, knock, spin, listen…', '…and sometimes, shake the whole world.', 'Studio Freight · Christmas 2027'],
  size: 1,
}

export class SmokeWords {
  private el = document.createElement('div')
  constructor(private circle: () => { x: number; y: number; r: number } | null) {
    if (!document.getElementById('smoke-words-css')) { const s = document.createElement('style'); s.id = 'smoke-words-css'; s.textContent = CSS; document.head.append(s) }
    this.el.className = 'smoke-words'
    this.el.setAttribute('aria-live', 'polite')
    document.body.append(this.el)
  }
  show(delay = 0.8) {
    const c = this.circle()
    if (!c) return
    const k = SMOKE_WORDS.size, w = c.r * 1.45
    Object.assign(this.el.style, { left: `${c.x - w / 2}px`, top: `${c.y - c.r * 0.62}px`, width: `${w}px`, height: `${c.r * 1.24}px`, fontSize: `${Math.max(11, c.r * 0.075 * k)}px` })
    this.el.innerHTML = ''
    let n = 0
    SMOKE_WORDS.lines.forEach((line, i) => {
      const p = document.createElement('p')
      p.className = i === 0 ? 'smoke-words__title' : i === SMOKE_WORDS.lines.length - 1 ? 'smoke-words__dim' : ''
      // (word by word, so a line wraps between words and keeps its spaces; each letter its own moment)
      line.split(' ').forEach((word, wi) => {
        if (wi) { p.append(document.createTextNode(' ')); n++ }
        const w = document.createElement('span')
        w.className = 'smoke-words__word'
        for (const ch of word) {
          const s = document.createElement('span')
          s.className = 'smoke-words__ch'
          s.textContent = ch
          s.style.animationDelay = `${delay + n++ * 0.018 + i * 0.12}s`
          w.append(s)
        }
        p.append(w)
      })
      this.el.append(p)
    })
    this.el.classList.remove('is-out')
    this.el.classList.add('is-on')
  }
  hide() { this.el.classList.add('is-out'); this.el.classList.remove('is-on') }
}

const CSS = `
.smoke-words { position: fixed; z-index: 45; pointer-events: none; display: flex; flex-direction: column; justify-content: center; align-items: center;
  text-align: center; color: #f0f0f0; font-family: Georgia, 'Times New Roman', serif; font-style: italic; line-height: 1.5; opacity: 0; transition: opacity .6s ease; }
.smoke-words.is-on { opacity: 1; }
.smoke-words.is-out { opacity: 0; transition: opacity .5s ease; }
.smoke-words p { margin: 0 0 .25em; text-shadow: 0 0 8px rgba(255,255,255,.35); animation: smoke-words-drift 6s ease-in-out infinite alternate; }
.smoke-words__title { font: italic 1.9em/1.2 Didot, 'Bodoni 72', Georgia, serif; letter-spacing: .03em; margin-bottom: .45em !important; }
.smoke-words__dim { color: #9c9c9c; font-size: .8em; margin-top: .6em !important; font-style: normal; letter-spacing: .04em; }
.smoke-words__word { display: inline-block; white-space: nowrap; }
.smoke-words__ch { display: inline-block; opacity: 0; filter: blur(6px); transform: translateY(.25em) scale(1.15); }
.smoke-words.is-on .smoke-words__ch { animation: smoke-words-in 1.1s cubic-bezier(.2,.7,.3,1) forwards; }
@keyframes smoke-words-in { 0% { opacity: 0; filter: blur(6px); transform: translateY(.25em) scale(1.15) } 60% { opacity: .9; filter: blur(1px) } 100% { opacity: 1; filter: blur(0); transform: none } }
@keyframes smoke-words-drift { from { transform: translateX(-.12em) } to { transform: translateX(.12em) } }
`
