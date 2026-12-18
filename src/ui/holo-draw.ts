/** The gold card's foil, drawn over its paper at a tilt (holo-card.ts). tx, ty: the tilt (−1 … 1) · t: time (s) */
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Glint = { x: number; y: number; ph: number; s: number }
export type FoilLook = { holo: number; grating: number; glare: number; tilt: number }
export const CARD_W = 600, CARD_H = 840, CARD_R = 21 // (the card's own pixels, 5 × 7, and its corners' radius)

/** the picture on the card (the globe, live): its place, filled, darkened at its edges, its rounded frame */
export function drawPicture(g: Ctx, img: CanvasImageSource | null, iw: number, ih: number) {
  const px = 46, py = 46, pw = CARD_W - 92, ph = 470
  g.save(); g.beginPath(); g.roundRect(px, py, pw, ph, 6); g.clip()
  g.fillStyle = '#000'; g.fillRect(px, py, pw, ph)
  if (img && iw && ih) { const s = Math.max(pw / iw, ph / ih), w = iw * s, h = ih * s; g.drawImage(img, px + (pw - w) / 2, py + (ph - h) / 2, w, h) }
  const vg = g.createRadialGradient(CARD_W / 2, py + ph / 2, ph * 0.3, CARD_W / 2, py + ph / 2, ph * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(px, py, pw, ph)
  g.restore()
  g.strokeStyle = '#3d2908'; g.lineWidth = 3; g.beginPath(); g.roundRect(px - 1.5, py - 1.5, pw + 3, ph + 3, 7.5); g.stroke() // (its frame as round at the corners as the picture)
}

export function drawFoil(g: Ctx, base: CanvasImageSource, tx: number, ty: number, t: number, glints: Glint[], H: FoilLook) {
  const CW = CARD_W, CH = CARD_H
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  g.drawImage(base, 0, 0, CW, CH) // (its paper may be drawn at a finer measure)
  // the gold bands: pale and deep, across it, sliding as it tilts
  const off = tx * CW * 0.9 + ty * CH * 0.4
  const rb = g.createLinearGradient(-CW + off, -CH * 0.2, CW * 2 + off, CH * 1.2)
  for (let i = 0; i <= 12; i++) rb.addColorStop(i / 12, `hsl(${40 + Math.sin(i * 1.7) * 6}, ${80 + (i % 2) * 15}%, ${i % 2 ? 82 : 34}%)`)
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = H.holo; g.fillStyle = rb; g.fillRect(0, 0, CW, CH)
  g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = H.holo * 0.35; g.fillRect(0, 0, CW, CH)
  // the grating: fine slanted lines, their light running along with the tilt
  g.globalCompositeOperation = 'screen'; g.globalAlpha = H.grating
  g.strokeStyle = '#ffffff'; g.lineWidth = 1
  const sh = (tx * 40 + ty * 25) % 6
  g.beginPath(); for (let x = -CH + sh; x < CW; x += 6) { g.moveTo(x, 0); g.lineTo(x + CH * 0.5, CH) } g.stroke()
  // the glare, where the light falls on it
  const gx = CW * (0.5 - tx * 0.6), gy = CH * (0.5 - ty * 0.6)
  const gl = g.createRadialGradient(gx, gy, 0, gx, gy, CW * 0.7); gl.addColorStop(0, 'rgba(255,244,205,.95)'); gl.addColorStop(0.35, 'rgba(255,226,150,.3)'); gl.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalAlpha = H.glare; g.fillStyle = gl; g.fillRect(0, 0, CW, CH)
  // glints: points of light, each lit at its own angle
  g.globalCompositeOperation = 'lighter'
  for (const p of glints) {
    const a = Math.max(0, Math.sin(p.ph + tx * 4 + ty * 3 + t * 0.6)) ** 12
    if (a < 0.02) continue
    g.globalAlpha = a; g.fillStyle = '#fff6dc'
    const r = p.s * 3.2
    g.beginPath(); g.moveTo(p.x - r, p.y); g.lineTo(p.x, p.y - r * 0.18); g.lineTo(p.x + r, p.y); g.lineTo(p.x, p.y + r * 0.18); g.closePath(); g.fill()
    g.beginPath(); g.moveTo(p.x, p.y - r); g.lineTo(p.x + r * 0.18, p.y); g.lineTo(p.x, p.y + r); g.lineTo(p.x - r * 0.18, p.y); g.closePath(); g.fill()
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
}
