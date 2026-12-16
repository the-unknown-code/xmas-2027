import * as THREE from 'three/webgpu'
import { EGG_ICONS } from './egg-icons'
import { float, instancedBufferAttribute, mix, uniform, vec3 } from 'three/tsl'
import { ICONS, iconGeometry, REEL_FILMS } from './film-reel'
import { FILM_TITLE, FILM_TITLES } from './film-title'

/** the menu: hold the globe still and hour markers draw themselves round it, like a clock's face — seven big ones (the
 *  films, each with its clue at its tip) and between each two, four small ones (easter eggs, to come). Each can be
 *  pressed: it writes its words inside the glass. How long the hold (s); where the markers start (× the globe's radius,
 *  out from its rim), how long a big one and a small one is, how thick; how big the clues; how slowly they draw in
 *  (s, all of them); how fast the clues turn; how bright the markers */
/** (intro: what is lettered in the glass as it opens, as a film's title is ('/' breaks the line) — after how long (s), and
 *  how wide (× the glass's width)) */
export const HOUR_MENU = {
  /** the riddles' letter size (in the lettering's picture): one size for every hint — the secrets' and the opening line — and
   *  one for the films' riddles. Never shrunk to fit: lines break at a '|', or else wrap to the width at that size */
  hintPx: 80, filmPx: 88,
  /** the secrets' icons at the small markers' tips: how tall on screen (px) */
  eggPx: 24,
  /** show each secret's own icon at its marker (off: the question mark, as before — until secrets can be found) */
  eggIcons: false, intro: 'The clock knows/more than it shows.', introMore: 'Click the hands/to know more.', introAfter: 0.8, introWide: 0.78, enabled: true, dark: 1.4, filmDark: 1.65, smokeSeen: 1, smokeDelay: 0, smokeIn: 1.2, eggOpacity: 1, hold: 1.2, from: 1.1, big: 0.2, small: 0.07, thick: 2, icon: 1.15, stagger: 0.09, each: 1.1, slide: 1.1, travel: 0.1, tone: uniform(1.3), bigColor: uniform(new THREE.Color('#ffffff')), smallColor: uniform(new THREE.Color('#ffffff')), gold: uniform(new THREE.Color('#e3b04b')), goldPale: uniform(0.35), goldLong: 1.6, goldBold: 2.5, eggColor: uniform(new THREE.Color('#ffffff')) } // (drawn over everything: a face laid on the picture)
// (hold: seconds held for the dark to gather and the menu to open; thick: the markers' width in pixels; draw: seconds from
//  stagger: seconds between one marker starting and the next (on average: the ring is eased, so closer in the middle); each: how long one takes to draw its line; slide: how long it takes to move in
//  to its place; travel: how far out each starts, × its place)

/** While the menu is up the scene is locked: every press, move, wheel and key is caught here first — before anything
 *  else on the page hears it — and only the menu answers (and the debug panel, so its settings can be worked). Set up
 *  when this file loads, so it is the first listener of all. */
let lockedBy: HourMenu | null = null
const swallow = (e: Event) => {
  const m = lockedBy
  if (!m || (e.target as HTMLElement | null)?.closest?.('.lil-gui')) return
  e.stopImmediatePropagation()
  if (e.cancelable && e.type !== 'pointermove') e.preventDefault()
  const p = e as PointerEvent
  const play = (e.target as HTMLElement | null)?.closest?.('.glass-writer__play') as HTMLElement | null
  if (e.type === 'pointerdown') { if (play) m.play(play.dataset.scene!); else m.press(p.clientX, p.clientY) }
  else if (e.type === 'pointermove') { if (play) document.body.dataset.menu = 'point'; else m.hoverAt(p.clientX, p.clientY) }
  else if (e.type === 'keydown' && (e as KeyboardEvent).key === 'Escape') m.close()
}
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel', 'touchstart', 'touchmove', 'touchend', 'keydown', 'keyup'])
  addEventListener(t, swallow, { capture: true, passive: false })

/** what each film's marker writes in the glass: not its name — a riddle of how it is found (in the films' order round the
 *  dial: Oz, the Polar Express, Home Alone, Willy Wonka, the NeverEnding Story, the Nightmare, the Moon) */
export const HOUR_HINTS = [
  "Some houses travel. Spin them fast enough.",
  "Lift and drop it three times, and the silence starts to hum.",
  "Leave the cabin alone for a moment. Absence is an invitation.",
  "A melody is a key. Play the hanging chimes in order, three times over.",
  "Leave it be until it dreams. Close your eyes before the story does.",
  "Wind the crooked clock forward to its last hour.",
  "The night has one eye. Send the rocket into it.",
]

/** the marks at the tips of markers not yet found: a padlock on a film's, a question mark on an easter egg's */
const LOCK = { parts: [['r', [-11, -2, 22, 18], 3], ['l', [-7, -2, -7, -10, -4, -14, 4, -14, 7, -10, 7, -2], 3, 3]] } as Parameters<typeof iconGeometry>[0]

// ── the riddles' lettering: measured as the film titles letter it (Didot, capitals, spaced), on their 2048 × 512 picture ──
const LW = 2048 * 0.92, LH = 512 * 0.88
const measurer = document.createElement('canvas').getContext('2d')!
function widthAt(line: string, px: number) {
  measurer.font = `500 ${px}px Didot, "Bodoni 72", "Playfair Display", Georgia, "Times New Roman", serif`
  const s = line.toUpperCase()
  return [...s].reduce((w, ch) => w + measurer.measureText(ch).width, 0) + Math.max(0, s.length - 1) * FILM_TITLE.spacing * px
}
/** a riddle broken into lines ('/' between them) at a letter size: at every '|' (or '/'), and wherever a line would run
 *  past the width, between words */
function lines(text: string, px: number) {
  const out: string[] = []
  for (const seg of text.split(/[|/]/)) {
    let line = ''
    for (const w of seg.trim().split(/\s+/).filter(Boolean)) { const t = line ? line + ' ' + w : w; if (line && widthAt(t, px) > LW) { out.push(line); line = w } else line = t }
    if (line) out.push(line)
  }
  return out.join('/')
}
/** does it fit, broken into lines at that size? (no line too wide for a word of its own, all the lines within the height) */
function fits(text: string, px: number) {
  const ls = lines(text, px).split('/')
  return ls.length * px * FILM_TITLE.lineHeight <= LH && ls.every((l) => widthAt(l, px) <= LW)
}
/** one letter size for a whole set of riddles: the one asked for, or — if any of them would not fit at it — the largest
 *  at which every one of them does (so they all stay the same size, and none is ever cut) */
export function sizeForAll(texts: string[], want: number) {
  let px = want
  while (px > 16 && !texts.every((t) => fits(t, px))) px *= 0.96
  return Math.floor(px)
}

export const BIG = 7, BETWEEN = 5
const N = BIG * (BETWEEN + 1) // (7 films and 5 small hours between each two: 42 in all, 35 of them small)
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10))
/** ease in and out (cubic): slow away, quick through the middle, slow to rest */
const inOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

/** `egg`: for a small marker, which secret's riddle it carries (EGG_ICONS, in order round the dial; −1 none) */
type Mark = { big: boolean; film: number; egg: number; a: number; hover: number; press: number; rang: boolean }

export class HourMenu {
  readonly group = new THREE.Group()
  private dial = new THREE.Group()
  /** lifts the markers back up out of the room's dark (set from the darkening, so they stay bright) */
  readonly boost = uniform(1)
  private ticks: THREE.InstancedMesh
  private icons: THREE.Mesh[] = []
  private iconFade: any[] = []
  private locks!: THREE.InstancedMesh
  /** each secret's own little icon, at the tip of its small marker (EGG_ICONS, drawn `eggPx` px tall on screen) */
  private eggs: THREE.Mesh[] = []
  private eggMat: THREE.Material | null = null
  /** the secrets of the scene in the globe now (their ids): their markers, icons and riddles are drawn gold */
  sceneEggs = new Set<string>()
  /** the films that can be come to from this scene and are not found yet: their markers and riddles gold too */
  sceneFilms = new Set<string>()
  /** per marker: 1 = gold (one of this scene's secrets) */
  private goldA = new THREE.InstancedBufferAttribute(new Float32Array(N), 1)
  private eggGoldMat: THREE.MeshBasicNodeMaterial | null = null
  /** the secrets found (by id): their markers show their icons in place of the question mark */
  secrets: Set<string> = new Set()
  private zero = new THREE.Matrix4().makeScale(0, 0, 0)
  private charged = 0 // (the hold, before it opens: 0 … 1)
  private marks: Mark[] = []
  private t = 0 // seconds since it was opened (or, closing, how far back it has run)
  private want = 0
  /** going away: where the clock's timer stood when it was closed, and how much of the icons is left (1 … 0) */
  private closeFrom = 1
  private iconsOut = 1
  /** 0 … 1: how far open (the glass darkens with it) */
  k = 0
  private hovered = -1
  /** the dial drawn in to fit the page (1: as set) */
  private fit = 1
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private v = new THREE.Vector3()
  private s = new THREE.Vector3()
  private writer: GlassWriter
  /** what a press on a marker writes in the glass (by its place round the dial, 0 = twelve o'clock, clockwise) */
  onPick: ((i: number, film: string | null, known: boolean) => void) | null = null
  /** the words to letter in the glass ('/' between lines) */
  onText: ((text: string, kind: 'title' | 'main' | 'secret', px: number, gold?: boolean) => void) | null = null
  /** a marker picked: the found secret's id (its picture behind the words), or null */
  onEgg: ((id: string | null) => void) | null = null
  /** the letter sizes the riddles are actually set at (worked out as the menu opens: see sizeForAll) */
  private hintSize = 80
  /** the opening line, broken and sized as the secrets' riddles are */
  /** the opening line, and under it how to go on (its own setting, so an older saved opening line cannot lose it) */
  get introText() {
    const a = HOUR_MENU.intro, b = HOUR_MENU.introMore.trim()
    return !b || a.includes(b) ? a : `${a}/${b}`
  }
  introLines() { return lines(this.introText, this.hintSize) }
  get introPx() { return this.hintSize }
  private filmSize = 88
  /** it has been put away (the scene is let go again) */
  onClose: (() => void) | null = null
  /** the play button under a found film's title: go to its scene */
  onPlay: ((scene: string) => void) | null = null
  play(scene: string) { this.close(); this.onPlay?.(scene) }
  /** it opens; and each marker, as it starts to draw (for their sounds) */
  onOpen: (() => void) | null = null
  onTick: ((big: boolean, step: number, pan: number) => void) | null = null

  constructor(private circle: () => { x: number; y: number; r: number } | null) {
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, depthTest: false })
    const isBig = new Float32Array(N); for (let i = 0; i < N; i++) isBig[i] = i % (BETWEEN + 1) === 0 ? 1 : 0
    mat.colorNode = mix(mix((HOUR_MENU.smallColor as any), (HOUR_MENU.bigColor as any), instancedBufferAttribute(new THREE.InstancedBufferAttribute(isBig, 1)) as any), mix(HOUR_MENU.gold as any, vec3(1), HOUR_MENU.goldPale) as any, instancedBufferAttribute(this.goldA) as any).mul(HOUR_MENU.tone).mul(this.boost)
    mat.opacityNode = float(1)
    mat.fog = false
    // one bar, standing on its foot, a unit long: each marker a copy of it, stretched and turned
    const bar = new THREE.BoxGeometry(1, 1, 1); bar.translate(0, 0.5, 0)
    this.ticks = new THREE.InstancedMesh(bar, mat, N)
    this.ticks.frustumCulled = false
    this.ticks.renderOrder = 20
    let egg = 0
    for (let i = 0; i < N; i++) {
      const big = i % (BETWEEN + 1) === 0
      this.marks.push({ big, film: big ? i / (BETWEEN + 1) : -1, egg: big ? -1 : egg < EGG_ICONS.length ? egg++ : -1, a: (i / N) * Math.PI * 2, hover: 0, press: 0, rang: false })
    }
    // each film's clue, at the tip of its marker
    for (let f = 0; f < BIG; f++) {
      // (flat: the clue's outline only, no depth — a stamp, laid on the face)
      const fade = uniform(0)
      const im = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, depthTest: false, side: THREE.DoubleSide })
      im.colorNode = (HOUR_MENU.bigColor as any).mul(HOUR_MENU.tone).mul(this.boost)
      im.opacityNode = fade
      im.fog = false
      this.iconFade.push(fade)
      const geo = iconGeometry(ICONS[f % ICONS.length]); geo.scale(1, 1, 0.001)
      const ic = new THREE.Mesh(geo, im)
      ic.renderOrder = 21
      this.icons.push(ic)
      this.dial.add(ic)
    }
    // (one copy of each mark per marker, scaled in as the marker settles: no material each)
    const mm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, depthTest: false, side: THREE.DoubleSide })
    mm.colorNode = mix(mix(HOUR_MENU.smallColor as any, HOUR_MENU.bigColor as any, instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => (i % (BETWEEN + 1) === 0 ? 1 : 0)), 1)) as any), mix(HOUR_MENU.gold as any, vec3(1), HOUR_MENU.goldPale) as any, instancedBufferAttribute(this.goldA) as any).mul(HOUR_MENU.tone) /* (a film to be found from here: its padlock gold) */.mul(this.boost)
    mm.fog = false
    const flat = (d: Parameters<typeof iconGeometry>[0]) => { const g = iconGeometry(d); g.scale(1, 1, 0.001); return g }
    this.locks = new THREE.InstancedMesh(flat(LOCK), mm, N)
    for (const im of [this.locks]) { im.frustumCulled = false; im.renderOrder = 21; this.dial.add(im) }
    { const em = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, depthTest: false, side: THREE.DoubleSide })
      em.colorNode = (HOUR_MENU.eggColor as any).mul(HOUR_MENU.tone).mul(this.boost); em.fog = false; this.eggMat = em
      const eg = em.clone(); eg.colorNode = mix(HOUR_MENU.gold as any, vec3(1), HOUR_MENU.goldPale).mul(HOUR_MENU.tone).mul(this.boost); eg.fog = false; this.eggGoldMat = eg // (this scene's secrets: gold)
      for (const e of EGG_ICONS) { const m = new THREE.Mesh(flat(e), em); m.renderOrder = 21; m.frustumCulled = false; this.eggs.push(m); this.dial.add(m) } }
    this.dial.add(this.ticks)
    this.group.add(this.dial)
    this.group.visible = false
    this.writer = new GlassWriter(circle)
  }

  get isOpen() { return this.want > 0 }
  /** the films found so far: only theirs show their icon at the tip (a film not yet found is a bare marker) */
  private found = new Set<string>()
  /** this scene's secrets picked out in gold: their markers and their icons */
  private markGold() {
    const a = this.goldA.array as Float32Array
    for (let i = 0; i < N; i++) { const mk = this.marks[i]; a[i] = (mk.big ? this.sceneFilms.has(REEL_FILMS[mk.film]?.scene ?? '') : mk.egg >= 0 && this.sceneEggs.has(EGG_ICONS[mk.egg]?.id)) ? 1 : 0 }
    this.goldA.needsUpdate = true
    this.eggs.forEach((m, k) => { m.material = this.sceneEggs.has(EGG_ICONS[k].id) && this.eggGoldMat ? this.eggGoldMat : this.eggMat! })
  }
  open(found?: Set<string>) { if (this.want) return; this.markGold(); this.hintSize = sizeForAll([this.introText, ...EGG_ICONS.map((e) => e.hint)], HOUR_MENU.hintPx); this.filmSize = sizeForAll(HOUR_HINTS, HOUR_MENU.filmPx); this.found = new Set(found ?? []); lockedBy = this; document.body.dataset.menu = 'close'; this.marks.forEach((m) => (m.rang = false)); this.onOpen?.(); this.want = 1; this.t = 0; this.group.visible = true; this.writer.clear() }
  /** while the globe is held, before it opens: the dark gathers with the hold (0 … 1) */
  charge(p: number) { if (p > 0 && !this.charged) this.onGather?.(); else if (p <= 0 && this.charged > 0 && !this.want) this.onLetGo?.(); this.charged = p }
  /** the hold let go before it opened */
  onLetGo: (() => void) | null = null
  /** the hold has begun (the sounds are fetched now, ready for the first tick) */
  onGather: (() => void) | null = null
  close() { if (!this.want) return; lockedBy = null; delete document.body.dataset.menu; this.onClose?.(); this.want = 0; this.t = Math.min(this.t, HOUR_MENU.stagger * N + Math.max(HOUR_MENU.each, HOUR_MENU.slide)); this.closeFrom = this.t; this.hovered = -1; this.writer.clear() }

  /** which marker is under the pointer (−1: none) — by its angle round the globe's middle, within the ring */
  private markAt(x: number, y: number, c: { x: number; y: number; r: number } | null) {
    if (!c || !this.want || this.t < HOUR_MENU.stagger * N * 0.5) return -1
    const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) / (c.r * this.fit)
    const C = HOUR_MENU
    if (d < C.from - 0.06 || d > C.from + C.big + C.icon * 0.2 + 0.1) return -1
    let a = Math.atan2(dx, -dy); if (a < 0) a += Math.PI * 2 // (clockwise from twelve)
    const i = Math.round((a / (Math.PI * 2)) * N) % N
    // (a small marker only when the pointer is close in on it; a big one within its own reach)
    return this.marks[i].big || d < C.from + C.small + 0.1 ? i : -1
  }
  hoverAt(x: number, y: number) {
    this.hovered = this.markAt(x, y, this.circle())
    document.body.dataset.menu = this.hovered >= 0 ? 'point' : 'close'
  }
  /** a press: on a marker it writes; anywhere else puts the menu away */
  press(x: number, y: number) {
    const i = this.markAt(x, y, this.circle())
    if (i < 0) { this.close(); return }
    const mk = this.marks[i]
    mk.press = 1
    const film = mk.big ? REEL_FILMS[mk.film]?.name ?? null : null
    // a film found: its title, lettered as on its own title card; not yet found: Santa's riddle of how to find it
    const scene = mk.big ? REEL_FILMS[mk.film]?.scene ?? '' : ''
    const known = mk.big && this.found.has(scene)
    this.onPick?.(i, film, known)
    { const id = !mk.big && mk.egg >= 0 ? EGG_ICONS[mk.egg]?.id : undefined; this.onEgg?.(id && this.secrets.has(id) ? id : null) } // (a secret found: its picture fills the glass)
    // lettered in the glass as a film's title is (see onText): the film's own title, or the riddle, set on a few lines;
    // under a found film's title, the play mark
    const text = known ? FILM_TITLES[scene] ?? film ?? '' : mk.big ? HOUR_HINTS[mk.film] ?? '…' : EGG_ICONS[mk.egg]?.hint ?? '…' // (a small marker: its secret's riddle)
    const px = mk.big ? this.filmSize : this.hintSize
    const gold = mk.big ? !known && this.sceneFilms.has(scene) : mk.egg >= 0 && this.sceneEggs.has(EGG_ICONS[mk.egg]?.id) // (to be found from here: its riddle in gold)
    this.onText?.(known ? text : lines(text, px), known ? 'title' : mk.big ? 'main' : 'secret', px, gold) // (a found film's title: fitted as ever; a film's riddle: the main size; a secret's: the other)
    if (known) this.writer.write('', true, scene); else this.writer.clear()
  }

  update(dt: number, globe: THREE.Vector3, radius: number, camera: THREE.Camera) {
    const C = HOUR_MENU
    // the dark: gathering slowly as the globe is held, full once it is open, lifting as the markers go
    const dark = this.want ? 1 : this.t > 0 ? Math.min(1, this.t / (C.each * 0.8)) : smooth(this.charged)
    this.k += (dark - this.k) * (1 - Math.exp(-dt * (this.want || this.charged > 0 ? 4 : 2.5)))
    this.t += this.want ? dt : -dt * 1.4 // (it goes away a little quicker than it came)
    // (going away, every icon fades and shrinks together over the first half of it — not the first ones held to the last and
    //  then gone at once while the markers draw back; coming in, each comes with its own marker)
    this.iconsOut = this.want ? 1 : Math.max(0, Math.min(1, (this.t / Math.max(1e-3, this.closeFrom) - 0.5) * 2))
    if (!this.want && this.t <= 0) { this.t = 0; this.group.visible = false; this.writer.update(); return }
    this.group.visible = true
    // the dial faces us, wherever the camera is: it stands on the globe's middle
    this.group.position.copy(globe)
    this.group.quaternion.copy(camera.quaternion)
    // (always all of it on screen: where the globe sits large or near an edge — a film's closer view — the whole dial is
    // drawn in, about the globe's middle, until its outermost icons clear the edges of the page)
    const c = this.circle()
    if (c) {
      const outer = HOUR_MENU.from + HOUR_MENU.big + HOUR_MENU.icon * 0.2 + 0.05, room = Math.min(c.x, innerWidth - c.x, c.y, innerHeight - c.y) - 18
      this.fit = Math.max(0.55, Math.min(1, room / (c.r * outer)))
    }
    this.dial.scale.setScalar(this.fit)
    // (a pixel, at the globe's distance: the markers are drawn a fixed few pixels wide, as a line would be)
    const cam = camera as THREE.PerspectiveCamera
    const px = (2 * camera.position.distanceTo(globe) * Math.tan(THREE.MathUtils.degToRad(cam.fov ?? 35) / 2)) / innerHeight
    const R = radius
    for (let i = 0; i < N; i++) {
      const mk = this.marks[i]
      // one after another round from twelve: each comes in from a little further out and settles, drawing its length as it goes
      // (the whole ring eased in and out too: the first markers start slowly, the middle ones come quick, the last settle in)
      const at = inOut(i / N) * C.stagger * N
      const g = inOut((this.t - at) / C.each) // (its line drawing)
      const gp = inOut((this.t - at) / C.slide) // (its move in to its place)
      if (this.want && !mk.rang && this.t >= at) { mk.rang = true; this.onTick?.(mk.big, mk.big ? mk.film : i, Math.sin(mk.a) * 0.7) }
      mk.hover += ((this.hovered === i ? 1 : 0) - mk.hover) * (1 - Math.exp(-dt * 10))
      mk.press = Math.max(0, mk.press - dt * 1.5)
      // (one of this scene's secrets, found or not: its marker longer and bolder as well as gold, so its riddle is the one to read)
      const gold = (this.goldA.array as Float32Array)[i] > 0 ? 1 : 0
      const len = (mk.big ? C.big : C.small) * R * g * (1 + mk.hover * 0.2 + mk.press * 0.2) * (1 + gold * (C.goldLong - 1))
      const th = C.thick * px * (mk.big ? 1.25 : 1) * (1 + mk.hover * 0.5) * (1 + gold * (C.goldBold - 1))
      const out = (C.from * (1 + C.travel * (1 - gp)) + mk.hover * 0.02) * R
      const sx = Math.sin(mk.a), sy = Math.cos(mk.a)
      this.q.setFromAxisAngle(this.v.set(0, 0, 1), -mk.a)
      // (drawn from its outer end in toward the glass: its foot runs in, its tip stays put)
      const full = (mk.big ? C.big : C.small) * R * (1 + mk.hover * 0.2 + mk.press * 0.2) * (1 + gold * (C.goldLong - 1))
      const foot = out + full - len
      this.m.compose(this.v.set(sx * foot, sy * foot, 0), this.q, this.s.set(g > 0.001 ? th : 0, Math.max(1e-4, len), th))
      this.ticks.setMatrixAt(i, this.m)
      if (mk.big) {
        // its clue fades in at the tip as the marker settles, upright and flat; a little larger under the pointer
        const ic = this.icons[mk.film]
        const p = Math.min(inOut((this.t - at - C.each * 0.5) / C.each), this.iconsOut)
        const tip = out + (C.big * R) * (1 + mk.hover * 0.2) + C.icon * 0.1 * R
        ic.position.set(sx * tip, sy * tip, 0)
        ic.scale.setScalar(C.icon * 0.11 * R * (0.85 + 0.15 * p) * (1 + mk.hover * 0.25 + mk.press * 0.2))
        ic.rotation.set(0, 0, 0)
        const known = this.found.has(REEL_FILMS[mk.film]?.scene ?? '')
        ic.visible = known
        this.iconFade[mk.film].value = known ? p : 0
        // not found yet: a padlock in its place
        this.m.compose(this.v.copy(ic.position), this.q.identity(), this.s.setScalar(known ? 0 : C.icon * 0.085 * R * p * (1 + mk.hover * 0.25 + mk.press * 0.2)))
        this.locks.setMatrixAt(i, known ? this.zero : this.m)
      } else {
        // an easter egg: its icon at the tip once found (nothing there until then)
        const p = Math.min(inOut((this.t - at - C.each * 0.5) / C.each), this.iconsOut)
        const tip = out + C.small * R * (1 + mk.hover * 0.2) + C.icon * 0.07 * R
        this.locks.setMatrixAt(i, this.zero)
        const eg = HOUR_MENU.eggIcons || (mk.egg >= 0 && this.secrets.has(EGG_ICONS[mk.egg].id)) ? this.eggs[mk.egg] : undefined
        for (const e of this.eggs) if (e !== eg && mk.egg >= 0 && e === this.eggs[mk.egg]) e.visible = false
        if (eg) {
          // its secret's icon, its 56-unit drawing box a fixed `eggPx` px tall whatever the size of the page (1.344 units)
          const k = (HOUR_MENU.eggPx * px) / this.fit / 1.344 * p * (1 + mk.hover * 0.3 + mk.press * 0.2)
          const t2 = tip + (HOUR_MENU.eggPx * 0.5 * px) / this.fit
          eg.position.set(sx * t2, sy * t2, 0); eg.scale.setScalar(Math.max(1e-4, k)); eg.visible = p > 0.001
        }
      }
    }
    if (this.eggMat) this.eggMat.opacity = HOUR_MENU.eggOpacity
    if (this.eggGoldMat) this.eggGoldMat.opacity = HOUR_MENU.eggOpacity
    this.locks.instanceMatrix.needsUpdate = true
    this.ticks.instanceMatrix.needsUpdate = true
    this.writer.update()
  }
}

/** words written inside the glass, letter by letter as by a hand, a breath of light on each as it comes */
class GlassWriter {
  private el = document.createElement('div')
  constructor(private circle: () => { x: number; y: number; r: number } | null) {
    if (!document.getElementById('glass-writer-css')) { const s = document.createElement('style'); s.id = 'glass-writer-css'; s.textContent = CSS; document.head.append(s) }
    this.el.className = 'glass-writer'
    this.el.setAttribute('aria-live', 'polite')
    document.body.append(this.el)
  }
  /** `title`: a film's name, set as its title card is (capitals, Didot, wide; '/' breaks the line) */
  write(text: string, title = false, play = '', after = 0) {
    this.el.textContent = ''
    this.el.classList.toggle('glass-writer--title', title)
    const p = document.createElement('p')
    let i = 0
    ;(title ? text.split('/') : [text]).forEach((line, li) => {
      if (li) p.append(document.createElement('br'))
      line.trim().split(' ').forEach((word, wi) => {
        if (wi) { p.append(document.createTextNode(' ')); i++ }
        const w = document.createElement('span'); w.className = 'glass-writer__word'
        for (const ch of word) { const s = document.createElement('span'); s.textContent = ch; s.style.animationDelay = `${after + 0.1 + i++ * 0.045}s`; w.append(s) }
        p.append(w)
      })
    })
    if (text) this.el.append(p)
    this.el.classList.toggle('glass-writer--below', !text && !!play) // (only the play mark: under the title lettered in the glass)
    if (play) { // (under a found film's title: a small play mark, to go into its scene)
      const b = document.createElement('button'); b.className = 'glass-writer__play'; b.dataset.scene = play; b.setAttribute('aria-label', 'Play')
      b.style.animationDelay = `${0.3 + i * 0.045}s`
      b.innerHTML = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M9.5 7v10l8-5z" fill="currentColor"/></svg>'
      this.el.append(b)
    }
    this.update()
  }
  clear() { this.el.textContent = '' }
  update() {
    const c = this.circle()
    if (!c || !this.el.firstChild) return
    Object.assign(this.el.style, { left: `${c.x - c.r * 0.68}px`, top: `${c.y - c.r * 0.45}px`, width: `${c.r * 1.36}px`, height: `${c.r * 0.9}px`, fontSize: `${Math.max(13, c.r * 0.085)}px` })
  }
}

const CSS = `
.glass-writer { position: fixed; z-index: 5; pointer-events: none; display: flex; align-items: center; justify-content: center; text-align: center;
  color: #f4f4f4; font-family: Georgia, 'Times New Roman', serif; font-style: italic; letter-spacing: .02em; line-height: 1.15; }
.glass-writer p { margin: 0; }
.glass-writer { flex-direction: column; gap: .9em; }
.glass-writer__play { pointer-events: auto; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; width: 2.6em; height: 2.6em; padding: 0; border: 1px solid rgba(255,255,255,.7); border-radius: 50%; background: none; color: #f4f4f4; font-size: .9em; opacity: 0; animation: glass-write .8s cubic-bezier(.2,.7,.2,1) forwards; transition: background .3s, color .3s; }
.glass-writer__play:hover { background: rgba(255,255,255,.92); color: #000; }
.glass-writer--below { transform: translateY(46%); }
.glass-writer__word { display: inline-block; white-space: nowrap; }
.glass-writer--title { font-family: Didot, 'Bodoni 72', 'Playfair Display', Georgia, 'Times New Roman', serif; font-style: normal; font-weight: 500; text-transform: uppercase; letter-spacing: .16em; line-height: 1.05; font-size: 1.15em; white-space: nowrap; }
.glass-writer__word span { display: inline-block; white-space: pre; opacity: 0; filter: blur(6px); transform: translateY(.25em) rotate(-4deg);
  animation: glass-write .7s cubic-bezier(.2,.7,.2,1) forwards; text-shadow: 0 0 .35em rgba(255,255,255,.45); }
@keyframes glass-write { 60% { opacity: 1; filter: blur(0); } to { opacity: 1; filter: blur(0); transform: none; text-shadow: 0 0 .12em rgba(255,255,255,.25); } }
`
