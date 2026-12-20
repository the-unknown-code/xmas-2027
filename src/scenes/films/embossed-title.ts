import * as THREE from 'three/webgpu'
import { float as float1, texture, uniform, vec3, reflectVector, mix } from 'three/tsl'
import { LIGHT } from '../../render/materials'

/** the title pressed into the lower front board: its words ('|' breaks the line), letter size, place and how deep it reads */
export const BOOK_TITLE = { text: 'Once Upon|a Snowfall', size: 1, down: 0.15, depth: 1.5, relief: 0.3, shine: 1, sharp: 20 }

/**
 * A title blind-pressed into the leather: the letters sit lower than the board, so inside each one the upper
 * edge falls into shadow and the lower edge catches the light. Drawn once to a canvas (fill, inner shadow, inner
 * light, cut to the letters) and laid on the board as a cut-out decal (alpha-tested, never transparent: the
 * globe does not draw transparent things inside it).
 */
export class EmbossedTitle {
  static all = new Set<EmbossedTitle>()
  static W = 0.32; static H = 0.16

  canvas = document.createElement('canvas')
  tex = new THREE.CanvasTexture(this.canvas)
  relief = uniform(BOOK_TITLE.relief)
  shine = uniform(BOOK_TITLE.shine)
  sharp = uniform(BOOK_TITLE.sharp)
  mesh: THREE.Mesh

  constructor() {
    this.canvas.width = 1024
    this.canvas.height = 512
    this.tex.colorSpace = THREE.NoColorSpace
    this.tex.anisotropy = 4
    const mat = new THREE.MeshBasicNodeMaterial()
    const t = texture(this.tex)
    // gold leaf: r is the letter's floor, g its lit lower lip, the upper edge (neither) a touch darker — a shallow press.
    // It reflects: a sharp glint where the key light mirrors in it, and broad streaks that slide as the book sways.
    const shade = t.r.add(t.g.mul(0.6)).mul(this.relief).add(float1(1).sub(this.relief))
    const R = reflectVector
    const glint = R.dot(LIGHT.keyDir).max(0).pow(this.sharp)
    const streak = R.y.mul(9).add(R.x.mul(6)).sin().mul(0.5).add(0.5)
    const gold = mix(vec3(0.42, 0.29, 0.1), vec3(0.85, 0.66, 0.3), streak)
    mat.colorNode = gold.mul(shade).add(vec3(1, 0.9, 0.62).mul(glint.mul(this.shine)))
    mat.opacityNode = t.a
    mat.alphaTest = 0.5
    mat.fog = false
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(EmbossedTitle.W, EmbossedTitle.H).rotateX(-Math.PI / 2), mat)
    this.mesh.userData.textures = [...(((this.mesh.userData.textures as THREE.Texture[] | undefined) ?? [])), this.tex] // (freed with the scene: see disposeScene)
    this.draw()
    EmbossedTitle.all.add(this)
  }

  draw() {
    const C = BOOK_TITLE, cv = this.canvas, w = cv.width, h = cv.height
    const lines = C.text.split('|').slice(0, 3)
    const px = Math.round((h / Math.max(2, lines.length)) * 0.72 * C.size)
    const letters = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
      ctx.font = `600 ${px}px Georgia, 'Times New Roman', serif`
      ;(ctx as any).fontVariantCaps = 'small-caps'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      lines.forEach((l, i) => ctx.fillText(l, w / 2 + dx, h / 2 + (i - (lines.length - 1) / 2) * px * 1.05 + dy))
    }
    const layer = (color: string, dx: number, dy: number) => {
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      const x = c.getContext('2d')!
      x.fillStyle = color
      x.fillRect(0, 0, w, h)
      x.globalCompositeOperation = 'destination-out'
      x.fillStyle = '#000'
      letters(x, dx, dy) // what stays: the letter's rim facing away from the shift
      x.globalCompositeOperation = 'destination-in'
      letters(x, 0, 0)
      return c
    }
    const d = C.depth
    const ctx = cv.getContext('2d')!
    ctx.clearRect(0, 0, w, h)
    // floor of the letters (red), the lit lower lip (green): shift up, keep the bottom rim
    ctx.fillStyle = '#ff0000'
    letters(ctx, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    ctx.drawImage(layer('#00ff00', 0, -d), 0, 0)
    // the shadowed upper edge: floor taken away there (shift down, keep the top rim)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.filter = 'blur(1px)'
    ctx.drawImage(layer('rgba(255,0,0,1)', 0, d), 0, 0)
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#000'
    letters(ctx, 0, 0) // (the shadowed rim stays part of the letter, black)
    ctx.globalCompositeOperation = 'source-over'
    this.tex.needsUpdate = true
  }

  /** after a debug change: redraw every title, set its tones */
  static refresh() {
    for (const t of EmbossedTitle.all) {
      t.relief.value = BOOK_TITLE.relief
      t.shine.value = BOOK_TITLE.shine
      t.sharp.value = BOOK_TITLE.sharp
      t.draw()
      t.place()
    }
  }

  place() {
    this.mesh.position.z = BOOK_TITLE.down
  }
}
