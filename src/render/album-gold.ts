/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import { Fn, If, attribute, float, int, mix, normalWorld, screenUV, smoothstep, step, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'

/**
 * Gold in the collection's glass: the broken sides of its pieces — the glass's thickness, where it broke — and the found
 * films' pictures on their faces take the colour of gold, while their light stays the glass's own (its reflections, its
 * depth, the room sliding over them): gold catching the light, not lines drawn on. On the GPU: the pieces drawn again,
 * small (half the screen's pixels), into a mask — how gold, and how lit — and the picture pass tints by it, after the
 * grade (which would grey it otherwise). Only while the pieces are out; nothing at all otherwise.
 * on · amount (the sides) · colour (the gold where lit) · deep (the gold in shade) · films: the found films' faces gold
 * too · filmAmount: how gold
 */
export const ALBUM_GOLD = { on: true, amount: 1, colour: '#f0c46a', deep: '#b07a22', films: true, filmAmount: 0.85 }

export class AlbumGold {
  /** read by the picture pass: the mask, how much of it shows (0: none — not even read), and the two golds */
  readonly k = uniform(0)
  readonly mask = texture(new THREE.Texture())
  readonly lit = uniform(new THREE.Color(ALBUM_GOLD.colour))
  readonly deep = uniform(new THREE.Color(ALBUM_GOLD.deep))
  private sideU = uniform(1)
  private filmU = uniform(0.85)
  private scene = new THREE.Scene()
  private rt: THREE.RenderTarget | null = null
  private copies: THREE.Mesh[] = []
  private mat: THREE.MeshBasicNodeMaterial | null = null
  constructor() { this.scene.background = new THREE.Color(0) }
  /** which pieces' films are found (the album's own uniform array, by piece) */
  setFound(found: any) {
    const m = (this.mat = new THREE.MeshBasicNodeMaterial())
    m.colorNode = Fn(() => {
      const kind = attribute('kind', 'float'), cell = attribute('cell', 'float')
      const side: any = step(1.5, kind), face: any = step(kind, 0.5).mul(found.element(int(cell)))
      const light: any = normalWorld.normalize().dot(vec3(-0.5, 0.8, 0.6).normalize()).max(0)
      return vec3(side.mul(this.sideU).max(face.mul(this.filmU)), light, 0)
    })()
    m.fog = false
  }

  /** each frame the pieces are out: drawn into the mask, as they stand (at `k`, 0 … 1) */
  render(renderer: THREE.WebGPURenderer, pieces: THREE.Mesh[], camera: THREE.Camera, k: number) {
    const G = ALBUM_GOLD
    this.k.value = G.on ? k : 0
    if (this.k.value <= 0.002 || !this.mat) return
    this.sideU.value = G.amount; this.filmU.value = G.films ? G.filmAmount : 0
    this.lit.value.set(G.colour); this.deep.value.set(G.deep)
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(1, Math.ceil(size.x / 2)), h = Math.max(1, Math.ceil(size.y / 2))
    if (!this.rt) { this.rt = new THREE.RenderTarget(w, h); this.mask.value = this.rt.texture }
    else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h)
    while (this.copies.length < pieces.length) { const c = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); c.matrixAutoUpdate = false; c.frustumCulled = false; this.scene.add(c); this.copies.push(c) }
    pieces.forEach((p, i) => { const c = this.copies[i]; c.visible = p.visible; c.geometry = p.geometry; p.updateMatrixWorld(); c.matrixWorld.copy(p.matrixWorld) })
    const was = renderer.getRenderTarget()
    renderer.setRenderTarget(this.rt); renderer.render(this.scene, camera); renderer.setRenderTarget(was)
  }

  /** the picture (linear light, after the grade) with the gold laid in: the mask's colour, the picture's own light */
  node(rgb: any) {
    return Fn(() => {
      const out = vec3(rgb).toVar()
      If(this.k.greaterThan(0.002), () => {
        const s = this.mask.sample(vec2(screenUV.x, screenUV.y.oneMinus())) as any // (the mask drawn as a picture: its rows the other way up)
        const gold = mix(vec3(this.deep as any), vec3(this.lit as any), s.g.mul(0.8).add(0.2))
        const tint = gold.div(gold.dot(vec3(0.2126, 0.7152, 0.0722)).max(0.001))
        const lum = vec3(rgb).dot(vec3(0.2126, 0.7152, 0.0722))
        out.assign(mix(out, vec3(lum).mul(tint), smoothstep(0, 1, s.r).mul(this.k)))
      })
      return vec4(out, float(1)).rgb
    })()
  }
}

/** the one there is (the picture pass reads it; the collection draws it) */
export const albumGold = new AlbumGold()
