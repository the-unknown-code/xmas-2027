import type { Experience } from '../core/experience'

/**
 * Debug only (?debug): labels on every hanging ornament saying what it does, and a line at the top saying
 * where the Willy Wonka sequence stands. The chimes are numbered in the order they must be pulled
 * (1 → 2 → 3: Bb6, A5, Bb5 — the opening figure of Pure Imagination); the one wanted next is ringed.
 */
const PITCH = ['1881 Hz Bb6', '879 Hz A5', '938 Hz Bb5']

export class OrnamentDebug {
  private root = document.createElement('div')
  private hud = document.createElement('div')
  private tags: HTMLDivElement[] = []
  private raf = 0

  constructor(private xp: Experience) {
    this.root.className = 'orn-debug'
    this.hud.className = 'orn-debug__hud'
    this.root.append(this.hud)
    document.body.append(this.root)
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    const tick = () => { this.update(); this.raf = requestAnimationFrame(tick) }
    this.raf = requestAnimationFrame(tick)
  }

  private update() {
    const info = this.xp.sky.ornamentInfo()
    const pr = this.xp.wonkaProgress()
    while (this.tags.length < info.length) {
      const t = document.createElement('div')
      t.className = 'orn-debug__tag'
      this.root.append(t)
      this.tags.push(t)
    }
    info.forEach((o, i) => {
      const t = this.tags[i]
      t.style.display = o.shown ? '' : 'none'
      t.style.transform = `translate3d(${o.x}px, ${o.y + o.r + 10}px, 0) translateX(-50%)`
      const label = o.role === 'chime' ? `♪ ${o.note + 1} · ${PITCH[o.note]}` : o.role === 'balls' ? 'balls' : o.role === 'moon' ? 'moon' : '—'
      if (t.textContent !== label) t.textContent = label
      t.classList.toggle('is-next', o.role === 'chime' && o.note === pr.next)
    })
    const line = `Wonka: pull ♪1 → ♪2 → ♪3 · next ♪${pr.next + 1} · rounds ${pr.done}/${pr.rounds} (rounds 1–2 show a caption, 3 changes the scene)`
    if (this.hud.textContent !== line) this.hud.textContent = line
  }

  dispose() { cancelAnimationFrame(this.raf); this.root.remove() }
}

const CSS = `
.orn-debug { position: fixed; inset: 0; pointer-events: none; z-index: 30; font: 600 11px/1.2 ui-monospace, Menlo, monospace; }
.orn-debug__tag { position: absolute; left: 0; top: 0; padding: 2px 6px; border-radius: 3px; background: rgba(0,0,0,.65); color: #fff; white-space: nowrap; }
.orn-debug__tag.is-next { outline: 2px solid #fff; }
.orn-debug__hud { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); padding: 4px 8px; border-radius: 3px; background: rgba(0,0,0,.65); color: #fff; white-space: nowrap; }
`
