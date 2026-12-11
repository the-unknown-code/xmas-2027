/** The mouse trail, drawn off the main thread on the canvas the page handed over. */
import { TrailPainter, type TrailMsg } from './trail-painter'

let painter: TrailPainter | null = null
self.onmessage = (e: MessageEvent<TrailMsg>) => {
  const m = e.data
  if (m.k === 'init') painter = new TrailPainter(m.canvas, m.cfg, m.w, m.h)
  else painter?.handle(m)
}
