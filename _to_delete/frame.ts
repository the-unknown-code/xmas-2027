import { Vector2 } from 'three/webgpu'
import { cameraViewMatrix, max, screenUV, step, uniform, vec2, vec4 } from 'three/tsl'

/**
 * The 3-D window frame: a border round the screen that the world outside the globe is cut off by,
 * while the globe itself and the nearer snow pass in front of it. It is not an object — each thing
 * that must stop at the frame simply fades itself out inside the border — so the globe, which does
 * not, is always in front. Width 0 means there is no frame.
 */
export const FRAME = {
  /** side borders: width as a fraction of the screen's width */
  x: uniform(0),
  /** top and bottom borders: height as a fraction of the screen's height */
  top: uniform(0),
  bottom: uniform(0),
  /** distance from the camera at which the frame stands (where the two eyes' views meet) */
  meet: uniform(6),
  /** the glass on screen: its middle (0…1 across and down), its radius in screen heights, and the screen's width ÷ height */
  globe: uniform(new Vector2(0.5, 0.5)),
  rim: uniform(0),
  aspect: uniform(1),
}

/**
 * 1 inside the picture, 0 on the border. The disc of the glass counts as inside even where it
 * overlaps the border: looking through the globe you see the world behind it, never the frame.
 */
export const insideFrame = () => {
  const picture = step(FRAME.x, screenUV.x).mul(step(screenUV.x, FRAME.x.oneMinus()))
    .mul(step(FRAME.top, screenUV.y)).mul(step(screenUV.y, FRAME.bottom.oneMinus()))
  const glass = step(screenUV.sub(FRAME.globe).mul(vec2(FRAME.aspect, 1)).length(), FRAME.rim)
  return max(picture, glass)
}

/** 1 for a point nearer the viewer than the frame (it may cross the border), else 0 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const beforeFrame = (worldPosition: any) => step(FRAME.meet.negate(), cameraViewMatrix.mul(vec4(worldPosition, 1)).z)
