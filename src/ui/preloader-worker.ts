/** The preloader's own thread: it draws the snow globe, then the opening title, on canvases handed over by the page,
 *  frame after frame, however busy the page is loading and compiling. */
import { GlobeDrawer } from './preloader-draw'
import { TitleCard } from './preloader-title'

let drawer: GlobeDrawer | null = null
let title: TitleCard | null = null
let raf = 0
let last = 0
let titleOn = false
let drawnSaid = false
self.onmessage = (e: MessageEvent) => {
  const m = e.data
  if (m.canvas) {
    drawer = new GlobeDrawer((m.canvas as OffscreenCanvas).getContext('2d')!)
    drawer.W = m.W; drawer.H = m.H; drawer.scale = m.scale ?? 1
    if (m.titleCanvas) { title = new TitleCard(m.titleCanvas); title.onDone = () => self.postMessage({ introDone: true }) }
    const tick = (now: number) => {
      if (last && now - last > 40) self.postMessage({ gap: [Math.round(now), Math.round(now - last)] }) // TEMP-GAP
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now
      if (!titleOn) drawer!.frame(now) // (once the title is up, the globe is no longer drawn)
      if (!drawnSaid) { drawnSaid = true; self.postMessage({ drawn: true }) } // (the globe is on screen: the lines under it may start)
      title?.frame(dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }
  if (!drawer) return
  if (m.size) { drawer.W = m.W; drawer.H = m.H }
  if (m.k !== undefined) drawer.set(m.k)
  if (m.shake) drawer.shake()
  if (m.stir) drawer.stir()
  if (m.gold) drawer.gold()
  if (m.ribbon) drawer.ribbon()
  if (m.intro) { if (title) { titleOn = true; title.start(m.W, m.H) } else self.postMessage({ introDone: true }) }
  if (m.skip) title?.skip()
  if (m.stop) cancelAnimationFrame(raf)
}
