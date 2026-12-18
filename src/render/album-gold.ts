import * as THREE from 'three/webgpu'

/**
 * Gold in the collection's glass: the broken sides of its pieces — the glass's thickness, where it broke — take the
 * colour of gold, while their light stays the glass's own (its reflections, its depth, the room sliding over them): so
 * they read as gold catching the light, not as lines drawn on. Laid flat over the picture in the colour blend (its hue,
 * the picture's light: the picture's grade would grey it otherwise), only the sides facing us, only while the pieces
 * are out — and the found films' pictures on their faces, toned in gold the same way. on · amount · colour (the gold where
 * lit) · deep (the gold in shade) · films: the found films' faces gold too · filmAmount: how gold
 */
export const ALBUM_GOLD = { on: true, amount: 1, colour: '#f0c46a', deep: '#b07a22', films: true, filmAmount: 0.85 }

type Tris = Float32Array // (a broken side's triangles: three corners and the face's outward direction, 12 numbers each, in the piece's own space)

export class AlbumGold {
  private cv: HTMLCanvasElement | null = null
  private tris = new WeakMap<THREE.BufferGeometry, Tris>()
  private drawn = false
  private v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  private n = new THREE.Vector3(); private eye = new THREE.Vector3(); private to = new THREE.Vector3(); private light = new THREE.Vector3(-0.5, 0.8, 0.6).normalize()

  /** a piece's broken sides (its triangles of kind 2) — or its outer face (kind 0) */
  private faces = new WeakMap<THREE.BufferGeometry, Tris>()
  private sides(g: THREE.BufferGeometry, kind = 2): Tris {
    const store = kind === 2 ? this.tris : this.faces
    let t = store.get(g); if (t) return t
    const P = g.getAttribute('position'), Nn = g.getAttribute('normal'), K = g.getAttribute('kind'), out: number[] = []
    for (let i = 0; i + 2 < P.count; i += 3) {
      if (K.getX(i) !== kind) continue
      for (let k = 0; k < 3; k++) out.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k))
      const nx = Nn.getX(i) + Nn.getX(i + 1) + Nn.getX(i + 2), ny = Nn.getY(i) + Nn.getY(i + 1) + Nn.getY(i + 2), nz = Nn.getZ(i) + Nn.getZ(i + 1) + Nn.getZ(i + 2), l = Math.hypot(nx, ny, nz) || 1
      out.push(nx / l, ny / l, nz / l)
    }
    t = new Float32Array(out); store.set(g, t); return t
  }

  private ctx() {
    if (!this.cv) { const c = this.cv = document.createElement('canvas'); c.className = 'album-gold'; c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:58;pointer-events:none;mix-blend-mode:color'; document.body.append(c) }
    if (this.cv.width !== innerWidth || this.cv.height !== innerHeight) { this.cv.width = innerWidth; this.cv.height = innerHeight }
    return this.cv.getContext('2d')!
  }

  clear() { if (this.drawn && this.cv) { this.cv.getContext('2d')!.clearRect(0, 0, this.cv.width, this.cv.height); this.drawn = false } }

  /** each frame the pieces are out: their broken sides in gold, at `k` (0 … 1) */
  draw(pieces: THREE.Mesh[], camera: THREE.Camera, k: number, found: number[] = []) {
    const G = ALBUM_GOLD
    if (!G.on || k <= 0.002 || !pieces.length) { this.clear(); return }
    const g = this.ctx(), W = innerWidth, H = innerHeight
    g.clearRect(0, 0, W, H); this.drawn = true
    camera.getWorldPosition(this.eye)
    const lit = new THREE.Color(G.colour), deep = new THREE.Color(G.deep), c = new THREE.Color()
    for (const [kind, amt] of [[0, G.films ? G.filmAmount : 0], [2, G.amount]] as const) {
    if (amt <= 0) continue
    g.globalAlpha = Math.min(1, k * amt)
    for (const [pi, m] of pieces.entries()) {
      if (!m.visible || (kind === 0 && !found[pi])) continue // (the faces: only the found films')
      m.updateMatrixWorld()
      const t = this.sides(m.geometry, kind), M = m.matrixWorld
      for (let i = 0; i < t.length; i += 12) {
        for (let q = 0; q < 3; q++) this.v[q].set(t[i + q * 3], t[i + q * 3 + 1], t[i + q * 3 + 2]).applyMatrix4(M)
        this.n.set(t[i + 9], t[i + 10], t[i + 11]).transformDirection(M)
        if (this.n.dot(this.to.copy(this.eye).sub(this.v[0]).normalize()) < -0.05) continue // (only the sides facing us)
        // (warmer and paler where the side turns to the light, deeper where it turns away: the hue the blend takes)
        c.copy(deep).lerp(lit, Math.max(0, this.n.dot(this.light)) * 0.8 + 0.2)
        g.fillStyle = `#${c.getHexString()}`
        g.beginPath()
        for (let q = 0; q < 3; q++) { const p = this.v[q].project(camera), x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H; if (q) g.lineTo(x, y); else g.moveTo(x, y) }
        g.closePath(); g.fill()
      }
    }
    }
    g.globalAlpha = 1
  }
}
