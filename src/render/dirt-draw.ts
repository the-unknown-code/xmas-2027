/**
 * The film dirt: specks, torn flecks and hairs, drawn once on a square that tiles (red = dark marks, green = pale
 * marks). Shared by the worker that draws it off the main thread and the page's own fallback.
 */
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export function drawDirt(g: Ctx, N: number) {
  g.fillStyle = '#000'
  g.fillRect(0, 0, N, N)
  g.globalCompositeOperation = 'lighter' // the two colours add up without disturbing each other
  let s = 20261205
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const u = N / 2048
  // everything is drawn nine times around the edges so the picture tiles
  const tiled = (x: number, y: number, draw: () => void) => {
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.save(); g.translate(x + ox, y + oy); draw(); g.restore()
    }
  }
  const layer = (colour: string, specks: number, flecks: number, hairs: number) => {
    g.fillStyle = g.strokeStyle = colour
    for (let i = 0; i < specks; i++) {
      const size = (0.7 + r() * r() * 3.2) * u
      const a = 0.35 + r() * 0.65, lumps = 1 + Math.floor(r() * 3)
      const parts = Array.from({ length: lumps }, () => [(r() - 0.5) * size * 1.4, (r() - 0.5) * size * 1.4, size * (0.5 + r() * 0.6)])
      tiled(r() * N, r() * N, () => {
        g.globalAlpha = a
        for (const [x, y, rad] of parts) { g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill() }
      })
    }
    for (let i = 0; i < flecks; i++) { // torn, flat bits
      const len = (5 + r() * 16) * u, wide = (1.2 + r() * 3) * u, turn = r() * Math.PI, a = 0.4 + r() * 0.6
      const pts = Array.from({ length: 7 }, (_, k) => {
        const t = (k / 7) * Math.PI * 2, j = 0.55 + r() * 0.7
        return [Math.cos(t) * len * 0.5 * j, Math.sin(t) * wide * j]
      })
      tiled(r() * N, r() * N, () => {
        g.globalAlpha = a
        g.rotate(turn)
        g.beginPath()
        pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.fill()
      })
    }
    for (let i = 0; i < hairs; i++) { // hairs and scratches: bent, thin, fading at one end
      const len = (18 + r() * 70) * u, bend = (r() - 0.5) * len * 0.7, turn = r() * Math.PI * 2, a = 0.25 + r() * 0.5, w = (0.6 + r() * 0.9) * u
      tiled(r() * N, r() * N, () => {
        g.globalAlpha = a
        g.lineWidth = w
        g.rotate(turn)
        g.beginPath()
        g.moveTo(-len / 2, 0)
        g.quadraticCurveTo(0, bend, len / 2, bend * 0.2)
        g.stroke()
      })
    }
  }
  layer('rgb(255,0,0)', 230, 34, 22)
  layer('rgb(0,255,0)', 190, 22, 16)
}
