/** Draws the film dirt off the main thread and hands back the picture. */
import { drawDirt } from './dirt-draw'

self.onmessage = (e: MessageEvent<{ N: number }>) => {
  const { N } = e.data
  const c = new OffscreenCanvas(N, N)
  drawDirt(c.getContext('2d')!, N)
  const bmp = c.transferToImageBitmap()
  ;(self as unknown as Worker).postMessage(bmp, [bmp])
}
