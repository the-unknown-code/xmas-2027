export const GLOBE = {
  radius: 1,
  innerRadius: 0.96,
  // the snow bed sits just above the base collar, so no dark bowl shows under the scene
  groundY: -0.6,
  groundRadius: Math.sqrt(0.96 ** 2 - 0.6 ** 2),
  moundHeight: 0.1,
}

/** Height of the snowy mound at (x, z). */
export const groundHeight = (x: number, z: number) =>
  GLOBE.groundY + Math.max(0, 1 - (x * x + z * z) / GLOBE.groundRadius ** 2) * GLOBE.moundHeight
