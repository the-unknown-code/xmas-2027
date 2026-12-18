import { cursorUrl } from './cursor-urls'
/** The share card: the globe as it is right now, lifted out of the scene into a postcard, with a rank (Snowflake … Santa Claus) by points.
 *  Shutter flash → the frame flies off the glass into the card, developing like a print → the card's words come in from the middle → snow keeps falling in it.
 *  Only the image to download. */
export const SHARE = { flash: 0.55, lift: 1.25, develop: 1.8, size: 440, border: 12, bottom: 34, gap: 26, out: 0.3, tilt: 6, flakes: 18, crop: 1.3, lower: 0.5, dim: 0.55, blur: 14 }
/** the striped edge's two colours: grey for every rank, red and dark green once you are Santa Claus */
export const SHARE_STRIPES = { plain: ['#d9d9d6', '#2a2a2a'], santa: ['#b3121b', '#163d24'] }
let stripes = SHARE_STRIPES.plain
export const RANKS = [
  { name: 'Snowflake', from: 0, say: 'Every storm begins with one.' },
  { name: 'Stocking Stuffer', from: 10, say: 'Small, but you found your way in.' },
  { name: 'Elf', from: 30, say: 'Quick hands. The workshop noticed.' },
  { name: 'Toymaker', from: 55, say: 'Now you make the wonders.' },
  { name: 'Reindeer Keeper', from: 85, say: 'They only follow those who listen.' },
  { name: 'Sleigh Pilot', from: 115, say: 'Steady hands. The night is yours.' },
  { name: 'Santa Claus', from: 150, say: 'Ho. You have seen it all.' },
  { name: 'Christmas Legend', from: 200, say: 'They will tell stories of you.' }, // (everything found: every film, every secret)
]
export const rankOf = (p: number) => RANKS.reduce((i, r, k) => (p >= r.from ? k : i), 0)

export type Shot = { img: HTMLCanvasElement; x: number; y: number; w: number; h: number }
export type ShareStats = { films: number; filmsOf: number; filmPts: number; secrets: number; secretsOf: number; points: number }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

export let shareCard: ShareCard | null = null
let openCard: ShareCard | null = null
/** a postcard is up over the page (the globe keeps still meanwhile: no idling, no ribbons) */
export const postcardOpen = () => !!openCard
// (while the card is up nothing reaches the scene: caught here, first of all — registered on import, before the scene's own)
for (const t of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel', 'touchstart', 'touchmove', 'keydown'] as const)
  addEventListener(t, (e) => {
    if (!openCard || (e.target as Element | null)?.closest?.('.lil-gui')) return
    e.stopImmediatePropagation()
    openCard.input(e)
  }, { capture: true, passive: false })

export class ShareCard {
  private el: HTMLDivElement | null = null
  private from: Shot | null = null
  constructor(private get: { shot: (aspect: number) => Shot | null; stats: () => ShareStats; blocked: () => boolean }) {
    if (!document.getElementById('share-card-css')) { const s = document.createElement('style'); s.id = 'share-card-css'; s.textContent = CSS; document.head.append(s) }
    shareCard = this
  }
  get isOpen() { return !!this.el }

  open() {
    if (this.el || this.get.blocked()) return
    const s = this.get.stats(), r = rankOf(s.points), rank = RANKS[r], L = SHARE.lift
    const fl = document.createElement('div'); fl.className = 'sc-flash'; document.body.append(fl)
    fl.animate([{ opacity: 0 }, { opacity: SHARE.flash, offset: 0.15 }, { opacity: 0 }], { duration: 560, easing: 'ease-out' }).onfinish = () => fl.remove()

    stripes = r >= RANKS.findIndex((k) => k.name === "Santa Claus") ? SHARE_STRIPES.santa : SHARE_STRIPES.plain // (Santa Claus, and the Christmas Legend above him: red and green)
    const name = [...rank.name], mid = (name.length - 1) / 2
    const el = (this.el = document.createElement('div')); el.className = 'sc'
    const t = (k: number) => `${(L * k).toFixed(2)}s`
    el.style.cssText = `--cw:${SHARE.size}px;--b:${SHARE.border}px;--pb:${SHARE.bottom}px;--pg:${SHARE.gap}px;--blur:${SHARE.blur}px;--s1:${stripes[0]};--s2:${stripes[1]};--t1:${t(0.3)};--t2:${t(0.55)};--t3:${t(0.7)};--t4:${t(0.95)};--t5:${t(1.2)}`
    el.innerHTML = `<div class="sc__blur"></div><div class="sc__back"></div>
      <div class="sc__stage">
        <div class="sc__card">
          <div class="sc__paper"></div>
          <div class="sc__pic">
            <div class="sc__snow"></div><div class="sc__shade"></div><div class="sc__sheen"></div>
            <div class="sc__brand">Snowreel — An Unknown Christmas Experiment</div>
            <svg class="sc__mark" viewBox="0 0 120 80" aria-hidden="true">${MARK}</svg>
            <div class="sc__words">
              <div class="sc__title">${name.map((c, i) => `<i style="--l:${Math.abs(i - mid).toFixed(1)}">${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join('')}</div>
              <div class="sc__say">${esc(rank.say)}</div>
              <div class="sc__found">
                <span>Films</span><span><b data-n="${s.films}">0</b>/${s.filmsOf}</span><span><b data-n="${s.filmPts}">0</b> pts</span>
                <span>Secrets</span><span><b data-n="${s.secrets}">0</b>/${s.secretsOf}</span><span><b data-n="${s.points - s.filmPts}">0</b> pts</span>
                <i class="sc__rule"></i><span class="sc__sum">Points</span><span class="sc__sum"></span><span class="sc__sum">★ <b data-n="${s.points}">0</b></span>
              </div>
            </div>
          </div>
        </div>
        <div class="sc__acts"><button class="sc__copy sc__save" type="button"><span>Download</span></button></div>
      </div>
      <button class="sc__close" type="button" aria-label="Close">Close</button>`
    const pic = el.querySelector<HTMLDivElement>('.sc__pic')!
    document.body.append(el)
    // (the shot is cut to the picture's own shape, so it fills it edge to edge)
    const box = pic.getBoundingClientRect(), shot = this.get.shot(box.height / box.width)
    if (!shot) { el.remove(); this.el = null; return }
    this.from = shot
    pic.prepend(shot.img)
    openCard = this

    // the frame flies off the glass into the card (from exactly where the globe is), a print developing as it goes
    const to = pic.getBoundingClientRect()
    const k = shot.w / to.width
    pic.animate([{ transform: `translate(${shot.x - to.left}px,${shot.y - to.top}px) scale(${k})` }, { transform: 'none' }], { duration: L * 1000, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })
    shot.img.animate([{ filter: 'brightness(2.6) contrast(.55)' }, { filter: 'brightness(1.25) contrast(.9)', offset: 0.35 }, { filter: 'none' }], { duration: SHARE.develop * 1000, easing: 'ease-out' })
    el.querySelector<HTMLElement>('.sc__card')!.animate([{ transform: 'none' }, { transform: 'rotateX(9deg) rotateZ(-2.5deg) translateZ(40px)', offset: 0.45 }, { transform: 'none' }], { duration: L * 1000, easing: 'cubic-bezier(.3,.7,.2,1)' })
    el.querySelector<HTMLElement>('.sc__back')!.animate([{ opacity: 0 }, { opacity: SHARE.dim }], { duration: 700, easing: 'ease-out', fill: 'forwards' })
    requestAnimationFrame(() => el.classList.add('is-in'))

    // snow keeps falling inside the picture
    const snow = el.querySelector<HTMLDivElement>('.sc__snow')!, H = to.height
    for (let i = 0; i < SHARE.flakes; i++) {
      const f = document.createElement('i'), z = 1 + Math.random() * 2.2
      f.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;width:${z.toFixed(1)}px;height:${z.toFixed(1)}px;--h:${H + 8}px;--x:${((Math.random() - 0.5) * 30).toFixed(0)}px;--o:${(0.35 + z / 5).toFixed(2)};--d:${(5 + Math.random() * 6 / z * 2).toFixed(1)}s;--w:${(L * 0.6 + Math.random() * 5).toFixed(1)}s`
      snow.append(f)
    }
    // the light sweeps once across the print as it lands
    setTimeout(() => el.classList.add('is-landed'), L * 900); setTimeout(() => el.classList.add('is-swept'), L * 900 + 1700)
    // the numbers count up
    setTimeout(() => el.querySelectorAll<HTMLElement>('[data-n]').forEach((b) => {
      const n = +b.dataset.n!, t0 = performance.now()
      const step = (now: number) => { const p = Math.min(1, (now - t0) / 900); b.textContent = String(Math.round(n * (1 - (1 - p) ** 3))); if (p < 1 && this.el === el) requestAnimationFrame(step) }
      requestAnimationFrame(step)
    }), L * 950)
  }

  close() {
    const el = this.el, from = this.from; if (!el || !from) return
    this.el = null; openCard = null
    // (the card is page, not WebGL: no ink — a quick fade, card and room together)
    el.style.pointerEvents = 'none'
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHARE.out * 1000, easing: 'ease-out', fill: 'forwards' }).onfinish = () => el.remove()
  }

  /** everything that happens while the card is up comes through here */
  input(e: Event) {
    const el = this.el; if (!el) return
    const tg = e.target as Element
    if (e.type === 'keydown') { if ((e as KeyboardEvent).key === 'Escape') this.close(); return }
    if (e.type === 'wheel' || e.type === 'touchmove') { e.preventDefault(); return }
    if (e.type === 'pointermove' && (e as PointerEvent).pointerType === 'mouse') {
      const p = e as PointerEvent, card = el.querySelector<HTMLElement>('.sc__card')!
      const nx = p.clientX / innerWidth - 0.5, ny = p.clientY / innerHeight - 0.5
      card.style.setProperty('--ry', `${(nx * SHARE.tilt * 2).toFixed(2)}deg`); card.style.setProperty('--rx', `${(-ny * SHARE.tilt * 2).toFixed(2)}deg`)
      if (el.classList.contains('is-swept')) card.style.setProperty('--sx', `${(50 - nx * 160).toFixed(0)}%`)
      return
    }
    if (e.type !== 'click') return
    if (tg.closest('.sc__save')) { this.download(tg.closest('.sc__save') as HTMLButtonElement); return }
    if (tg.closest('.sc__close') || !tg.closest('.sc__card')) this.close()
  }

  /** the card as a picture (1080 wide): the same layout as on screen, read off the card's own elements and drawn again, sharp */
  private async download(b: HTMLButtonElement) {
    const el = this.el, shot = this.from; if (!el || !shot || b.classList.contains('is-busy')) return
    b.classList.add('is-busy')
    // (laid out again, hidden, at one fixed width — so the picture is the same whatever the window: same type, same places)
    const ghost = document.createElement('div'); ghost.className = 'sc is-in'
    ghost.style.cssText = `${el.style.cssText};visibility:hidden;pointer-events:none;z-index:-1`
    const card = el.querySelector<HTMLElement>('.sc__card')!.cloneNode(true) as HTMLElement
    card.style.cssText = `width:${DOWNLOAD_CSS_W}px;transform:none;transition:none`
    ghost.append(card); document.body.append(ghost)
    const cw = card.offsetWidth, ch = card.offsetHeight
    const W = 1080, k = W / cw, H = Math.round(ch * k)
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H
    const g = cv.getContext('2d')!
    // (where an element sits in the card, untilted)
    const at = (e: HTMLElement) => { let x = 0, y = 0, n: HTMLElement | null = e; while (n && n !== card) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null } return { x: x * k, y: y * k, w: e.offsetWidth * k, h: e.offsetHeight * k } }
    const r = 3 * k
    g.save(); g.beginPath(); g.roundRect(0, 0, W, H, r); g.clip()
    g.drawImage(shot.img, 0, 0, W, H)
    const sh = g.createLinearGradient(0, 0, 0, H)
    ;[[0, .6], [.22, 0], [.42, 0], [.62, .55], [1, .92]].forEach(([o, a]) => sh.addColorStop(o, `rgba(0,0,0,${a})`))
    g.fillStyle = sh; g.fillRect(0, 0, W, H)
    // the striped edge
    const bw = SHARE.border * k
    if (bw > 0) {
      g.save(); g.beginPath(); g.rect(0, 0, W, H); g.rect(bw, bw, W - bw * 2, H - bw * 2); g.clip('evenodd')
      g.fillStyle = '#efeeea'; g.fillRect(0, 0, W, H)
      const P = 36 * k * Math.SQRT2, L = W + H
      for (let c = -L; c < L * 2; c += P) for (const [a, z, col] of [[0, 13, stripes[0]], [18, 31, stripes[1]]] as const) {
        const c0 = c + a * k * Math.SQRT2, c1 = c + z * k * Math.SQRT2
        g.fillStyle = col; g.beginPath(); g.moveTo(c0, 0); g.lineTo(c1, 0); g.lineTo(c1 - L, L); g.lineTo(c0 - L, L); g.fill()
      }
      g.restore()
    }
    // words, each where it is on the card, in its own type
    const text = (e: HTMLElement, alpha: number, str?: string) => {
      const cs = getComputedStyle(e), p = at(e)
      let t = str ?? e.textContent ?? ''; if (cs.textTransform === 'uppercase') t = t.toUpperCase()
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`
      if ('letterSpacing' in g) (g as any).letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * k}px`
      g.globalAlpha = alpha; g.fillStyle = '#ececec'; g.textBaseline = 'middle'
      const right = cs.textAlign === 'right', mid = cs.textAlign === 'center'
      g.textAlign = right ? 'right' : mid ? 'center' : 'left'
      const lines: string[] = []; let line = ''
      for (const w of t.trim().split(/\s+/)) { const tryL = line ? `${line} ${w}` : w; if (line && g.measureText(tryL).width > p.w + 2) { lines.push(line); line = w } else line = tryL }
      lines.push(line)
      const lh = p.h / lines.length
      lines.forEach((l, i) => g.fillText(l, right ? p.x + p.w : mid ? p.x + p.w / 2 : p.x, p.y + lh * (i + 0.5)))
      g.globalAlpha = 1
    }
    const q = <T extends HTMLElement>(s: string) => card.querySelector<T>(s)!
    text(q('.sc__brand'), 0.7)
    text(q('.sc__title'), 1, [...q('.sc__title').querySelectorAll('i')].map((i) => i.textContent).join(''))
    text(q('.sc__say'), 0.7)
    q('.sc__found').querySelectorAll<HTMLElement>('span').forEach((sp) => {
      if (!sp.textContent?.trim()) return
      const c = sp.cloneNode(true) as HTMLElement; c.querySelectorAll<HTMLElement>('b').forEach((bb) => (bb.textContent = bb.dataset.n ?? bb.textContent))
      text(sp, 0.85, c.textContent ?? '')
    })
    { const rl = at(q('.sc__rule')); g.globalAlpha = 0.85; g.fillStyle = 'rgba(236,236,236,.25)'; g.fillRect(rl.x, rl.y, rl.w, Math.max(1, rl.h)); g.globalAlpha = 1 }
    // the postmark (its own drawing, tilted as on the card)
    try {
      const mw = 100 * k, p = { w: mw, h: (mw * 80) / 120, x: W - (SHARE.border + 8) * k - mw, y: (SHARE.border + 8) * k } // (as .sc__mark is placed: an svg has no offsets)
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" width="${Math.round(p.w)}" height="${Math.round(p.h)}">${MARK}</svg>`)
      await img.decode()
      g.save(); g.globalAlpha = 0.5; g.translate(p.x + p.w / 2, p.y + p.h / 2); g.rotate((-9 * Math.PI) / 180); g.drawImage(img, -p.w / 2, -p.h / 2, p.w, p.h); g.restore()
    } catch { /* (the card without its postmark) */ }
    g.restore()
    const fileName = `snowreel-${(q('.sc__title').textContent ?? 'card').toLowerCase().replace(/[^a-z]+/g, '-')}.png`
    ghost.remove()
    cv.toBlob((blob) => {
      b.classList.remove('is-busy'); if (!blob) return
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = fileName; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      b.classList.add('is-done'); b.firstElementChild!.textContent = 'Saved'; setTimeout(() => { b.classList.remove('is-done'); if (b.firstElementChild) b.firstElementChild.textContent = 'Download' }, 2200)
    }, 'image/png')
  }
}

/** a postmark: a ring of words round the year, the cancel lines trailing off to the left */
const MARK = `<g fill="none" stroke="#ececec" stroke-width="1.1">
  <circle cx="84" cy="38" r="27"/><circle cx="84" cy="38" r="19"/>
  <path d="M2 26 q8 -5 16 0 t16 0 t16 0 t8 0 M2 38 q8 -5 16 0 t16 0 t16 0 t4 0 M2 50 q8 -5 16 0 t16 0 t16 0 t8 0"/></g>
  <defs><path id="sc-ring" d="M84 38 m-23 0 a23 23 0 1 1 46 0 a23 23 0 1 1 -46 0"/></defs>
  <text fill="#ececec" font-family="'Fragment Mono', monospace" font-size="6.4" letter-spacing="1.6"><textPath href="#sc-ring">NORTH POLE · AIR MAIL · SNOWREEL ·</textPath></text>
  <text x="84" y="36" fill="#ececec" text-anchor="middle" font-family="Didot, serif" font-style="italic" font-size="11">24 Dec</text>
  <text x="84" y="47" fill="#ececec" text-anchor="middle" font-family="'Fragment Mono', monospace" font-size="6.5" letter-spacing="1">2026</text>`
/** the width (css px) the downloaded card is laid out at, before it is drawn 1080 wide */
const DOWNLOAD_CSS_W = 440
const MONO = `'Fragment Mono', ui-monospace, monospace`
const DIDOT = `Didot, 'Bodoni 72', 'Bodoni Moda', serif`
const CSS = `
.sc { position: fixed; inset: 0; z-index: 100000; display: grid; place-items: center; perspective: 1400px; }
.sc__back { position: absolute; inset: 0; background: #0a0a0a; opacity: 0; }
.sc__blur { position: absolute; inset: 0; -webkit-backdrop-filter: blur(var(--blur)); backdrop-filter: blur(var(--blur)); opacity: 0; transition: opacity .7s ease-out; }
.sc.is-in .sc__blur { opacity: 1; } .sc.is-out .sc__blur { opacity: 0; }
.sc__stage { position: relative; display: flex; flex-direction: column; align-items: center; gap: 26px; }
.sc__card { position: relative; width: min(var(--cw), 88vw, calc((100vh - 150px) * .74)); aspect-ratio: 4 / 5.4; container-type: inline-size; color: #ececec; transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform .7s cubic-bezier(.2,.8,.2,1); transform-style: preserve-3d; }
/* air-mail paper: the striped edge (light, paper, dark, paper — the scene's greys), then a band of paper round the picture */
.sc__paper { position: absolute; inset: 0; border-radius: 3px; z-index: 2; pointer-events: none; background: repeating-linear-gradient(-45deg, var(--s1) 0 13px, #efeeea 13px 18px, var(--s2) 18px 31px, #efeeea 31px 36px) border-box; -webkit-mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); border: var(--b) solid transparent; box-shadow: 0 50px 90px -30px #000, 0 0 0 1px rgba(0,0,0,.4); opacity: 0; transform: scale(.94); transition: opacity 1s ease var(--t1), transform 1.2s cubic-bezier(.16,1,.3,1) var(--t1); }
.sc__pic { position: absolute; inset: 0; overflow: hidden; border-radius: 3px; transform-origin: 0 0; background: #000; }
.sc__pic canvas { display: block; width: 100%; height: 100%; object-fit: cover; }
.sc__snow, .sc__sheen, .sc__shade { position: absolute; inset: 0; pointer-events: none; }
.sc__shade { background: linear-gradient(rgba(0,0,0,.6), transparent 22%, transparent 42%, rgba(0,0,0,.55) 62%, rgba(0,0,0,.92)); opacity: 0; transition: opacity 1.2s ease var(--t2); }
.sc__snow i { position: absolute; top: -4px; border-radius: 50%; background: #fff; opacity: 0; animation: sc-fall var(--d) linear var(--w) infinite; }
@keyframes sc-fall { 0% { transform: translate(0, 0); opacity: 0 } 12%, 88% { opacity: var(--o) } 100% { transform: translate(var(--x), var(--h)); opacity: 0 } }
.sc__sheen { background: linear-gradient(112deg, transparent 38%, rgba(255,255,255,.17) 50%, transparent 62%); background-size: 300% 100%; background-position: var(--sx, 120%) 0; mix-blend-mode: screen; }
.sc.is-landed .sc__card { --sx: -20%; } .sc.is-landed .sc__sheen { transition: background-position 1.6s cubic-bezier(.4,0,.2,1); }
.sc.is-swept .sc__sheen { transition: background-position .8s ease-out; }
.sc__brand { position: absolute; left: calc(var(--b) + 14px); top: calc(var(--b) + 14px); right: 110px; font: 400 8px/1.5 ${MONO}; letter-spacing: .16em; text-transform: uppercase; opacity: 0; transition: opacity .9s ease var(--t2); }
.sc__mark { position: absolute; right: calc(var(--b) + 8px); top: calc(var(--b) + 8px); width: 100px; transform: rotate(-9deg); opacity: 0; transition: opacity 1s ease var(--t3); }
.sc__words { position: absolute; left: calc(var(--b) + 16px); right: calc(var(--b) + 16px); bottom: calc(var(--b) + var(--pb)); text-align: center; }
.sc__title { font: italic 400 8.5cqw/1.05 ${DIDOT}; }
.sc__title i { font-style: inherit; opacity: 0; transition: opacity 1.1s ease calc(var(--t3) + var(--l) * 70ms); }
.sc__say { margin-top: 6px; font: italic 400 13px/1.35 ${DIDOT}; opacity: 0; transition: opacity 1s ease var(--t4); }
.sc__found { display: grid; grid-template-columns: 1fr auto auto; gap: 7px 16px; margin: var(--pg) auto 0; max-width: 230px; text-align: left; font: 400 9px/1 ${MONO}; letter-spacing: .14em; text-transform: uppercase; opacity: 0; transition: opacity .9s ease var(--t4); }
.sc__found span:nth-of-type(3n) { text-align: right; } .sc__found b { font-weight: 400; }
.sc__rule { grid-column: 1 / -1; height: 1px; margin: 1px 0; background: rgba(236,236,236,.25); }
.sc.is-in .sc__paper { opacity: 1; transform: none; } .sc.is-in .sc__shade { opacity: 1; } .sc.is-in .sc__brand { opacity: .7; } .sc.is-in .sc__mark { opacity: .5; } .sc.is-in .sc__title i { opacity: 1; } .sc.is-in .sc__say { opacity: .7; } .sc.is-in .sc__found { opacity: .85; }
.sc__copy, .sc__close { position: relative; padding: 8px 2px; border: 0; background: none; color: #ececec; font: 400 10px/1 ${MONO}; letter-spacing: .22em; text-transform: uppercase; cursor: url("${cursorUrl('point')}") 17 4, pointer; opacity: 0; transition: opacity .9s ease var(--t5); }
.sc__copy::after { content: ''; position: absolute; left: 0; right: 0; bottom: 2px; height: 1px; background: currentColor; transform: scaleX(0); transition: transform 1s cubic-bezier(.16,1,.3,1) calc(var(--t5) + .2s); }
.sc.is-in .sc__copy { opacity: .8; } .sc.is-in .sc__copy::after { transform: scaleX(.35); } .sc__copy:hover { opacity: 1 !important; } .sc__copy:hover::after, .sc__copy.is-done::after { transform: scaleX(1); transition-delay: 0s; }
.sc__acts { display: flex; gap: 34px; }
/* Download: the word opens up, and a thread of snow drops into it from above, like a print slipping into your hand */
.sc__save { cursor: url("${cursorUrl('download')}") 20 20, pointer; }
.sc__save span { display: inline-block; transition: letter-spacing .7s cubic-bezier(.16,1,.3,1), transform .7s cubic-bezier(.16,1,.3,1); }
.sc__save:hover span { letter-spacing: .34em; transform: translateY(2px); }
.sc__save::before { content: ''; position: absolute; left: 50%; bottom: 100%; width: 1px; height: 16px; background: linear-gradient(transparent, currentColor); transform: translate(-50%, -10px) scaleY(0); transform-origin: 50% 0; opacity: 0; transition: transform .6s cubic-bezier(.16,1,.3,1), opacity .4s ease; }
.sc__save:hover::before { transform: translate(-50%, 0) scaleY(1); opacity: .8; }
.sc__save.is-busy span { opacity: .4; }
.sc__close { position: absolute; top: 22px; right: 26px; } .sc.is-in .sc__close { opacity: .45; } .sc__close:hover { opacity: 1 !important; }
.sc.is-out * { transition-delay: 0s !important; transition-duration: .35s !important; }
.sc-flash { position: fixed; inset: 0; z-index: 100002; background: #fff; pointer-events: none; opacity: 0; }
`
