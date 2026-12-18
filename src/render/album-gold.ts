/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fn, If, attribute, float, int, mix, mrt, normalWorld, step, uniform, vec3, vec4 } from 'three/tsl'
import * as THREE from 'three/webgpu'

/**
 * Gold in the collection's glass: the broken sides of its pieces — the glass's thickness, where it broke — and the found
 * films' pictures on their faces take the colour of gold, while their light stays the glass's own: gold catching the
 * light, not lines drawn on. Each piece writes its own gold (how gold, how lit) into a second picture as it is drawn —
 * the very pixels it covers, hidden where anything stands in front — and the picture pass colours those, after the grade
 * (which would grey it otherwise).
 * on · amount (the sides) · colour (the gold where lit) · deep (the gold in shade) · films: the found films' faces gold
 * too · filmAmount: how gold
 */
export const ALBUM_GOLD = { on: true, amount: 1, colour: '#f0c46a', deep: '#b07a22', films: true, filmAmount: 0.85 }

export class AlbumGold {
  /** how much shows (0: none — not even read), and the two golds */
  readonly k = uniform(0)
  readonly lit = uniform(new THREE.Color(ALBUM_GOLD.colour))
  readonly deep = uniform(new THREE.Color(ALBUM_GOLD.deep))
  private sideU = uniform(1)
  private filmU = uniform(0.85)

  /** the pieces' own gold, written beside their colour (found: the album's uniform array, by piece) */
  pieceNode(found: any) {
    return mrt({ gold: Fn(() => {
      const kind = attribute('kind', 'float'), cell = attribute('cell', 'float')
      const side: any = step(1.5, kind), face: any = step(kind, 0.5).mul(found.element(int(cell)))
      const light: any = normalWorld.normalize().dot(vec3(-0.5, 0.8, 0.6).normalize()).max(0)
      return vec4(side.mul(this.sideU).max(face.mul(this.filmU)), light, 0, 1)
    })() })
  }

  /** each frame the pieces are out (k, 0 … 1) */
  update(k: number) {
    const G = ALBUM_GOLD
    this.k.value = G.on ? k : 0
    this.sideU.value = G.amount; this.filmU.value = G.films ? G.filmAmount : 0
    this.lit.value.set(G.colour); this.deep.value.set(G.deep)
  }

  /** the picture (linear light, after the grade) with the gold laid in where the pieces wrote it */
  node(rgb: any, gold: any) {
    return Fn(() => {
      const out = vec3(rgb).toVar()
      If(this.k.greaterThan(0.002), () => {
        const s = gold as any
        const g = mix(vec3(this.deep as any), vec3(this.lit as any), s.g.mul(0.8).add(0.2))
        const tint = g.div(g.x.max(g.y).max(g.z).max(0.001)) // (brightest channel 1: white highlights turn bright gold)
        const lum = vec3(rgb).dot(vec3(0.2126, 0.7152, 0.0722))
        out.assign(mix(out, vec3(lum).mul(tint), s.r.clamp(0, 1).mul(this.k)))
      })
      return vec4(out, float(1)).rgb
    })()
  }
}

/** the one there is (the picture pass reads it; the collection writes it) */
export const albumGold = new AlbumGold()
