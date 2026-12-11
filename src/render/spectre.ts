/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three/webgpu'
import {
  cameraPosition, float, Fn, If, mix, mx_noise_float, smoothstep, step, texture, time, uniform, uv, vec2, vec3, vec4,
} from 'three/tsl'

/** where the light inside the smoke sits (in globe radii; 0 = the middle) */
const LIGHT_Y = -0.12
/** how far in front of the globe's middle the sheet the smoke is drawn on stands */
const SHEET = 1.02
/** the word in the smoke: how high it hangs and how far in front of the middle (in globe radii), and how much taller than drawn it is stretched */
const WORD = { y: 0.03, depth: 0.12, tall: 1.3 }
/** how many steps the view takes through the smoke, front to back */
const STEPS = 7
/** each step stands for a thicker slice than when there were nine: its smoke is made that much denser */
const SLICE = 9 / STEPS

/**
 * What happens when the globe is left alone: lit smoke breaks out at the heart of the globe, swells
 * to fill it, and then turns, very slowly, without end.
 *
 * The smoke is a real volume, not a flat pattern: a ball of it turning about its upright axis, with
 * folds within folds. It is lit from a light in its middle that flickers like a flame — bright
 * close to it, fading with distance, and whatever hangs between the light and the viewer stands
 * dark against it.
 *
 * It is drawn on a sheet just in front of the glass. (It cannot be drawn inside: where nothing
 * solid stands behind it, the glass replaces whatever is in the globe with its own view of the
 * backdrop.)
 */
export class Spectre {
  /** 0 = clear glass … 1 = the globe is full of smoke */
  readonly smoke = uniform(0)
  /** 0 = the light inside is out … 1 = it burns */
  readonly lit = uniform(0)
  /** how strong the light inside is */
  readonly glow = uniform(1)
  /** how fast the whole body of smoke turns (turns per minute) */
  readonly turn = uniform(1)
  /** 0 = lit smoke … 1 = its negative: black smoke, with two white eyes of smoke in it */
  readonly night = uniform(0)
  /** the black smoke's two white eyes: there (1) or not (0 — the black smoke the about card is written on) */
  readonly eyes = uniform(1)
  /** the owl's look: where the pointer is from the middle of the glass (x right, y up; length ≤ 1), eased (set by the experience) */
  readonly look = uniform(new THREE.Vector2())
  /** how far the two eyes drift toward the pointer (in globe radii) */
  readonly follow = uniform(0.04)
  /** the small white puffs through the black smoke (only in the 3-D picture; see update) */
  private motes = uniform(0)
  /** how far the whole picture is dimmed after this is drawn (1 = not): the black smoke is drawn that much lighter, so its folds and its eyes survive the dimming instead of sinking into one flat black */
  readonly dim = uniform(1)
  /** how far out toward the rim of the glass the smoke reaches (1 = right to the edge) */
  readonly rim = uniform(0.9)
  /** how much of the glass the smoke covers (1 = all of it; less leaves clear gaps between the clouds) */
  readonly amount = uniform(0.75)
  /** 0 = no word in the smoke … 1 = it is there (only in the red/cyan 3-D picture) */
  readonly word = uniform(0)
  /** where the word sits in the 3-D picture: 0 = the middle of the globe, 1 = at the front of the glass, more = out in front of it, less than 0 = behind */
  readonly wordDepth = uniform(0.12)
  /** how big the word is written (smaller number = bigger word), and how strongly the ball bends it toward the rim (0 = flat) */
  readonly wordSize = uniform(2.6)
  readonly wordBulge = uniform(0.8)
  /** how much darker than the smoke the word is (0 = no darker, 1 = black) */
  readonly ink = uniform(0.5)
  /** how much the two eyes of the 3-D picture differ (0 in the normal picture), set every frame */
  private parallax = uniform(0)
  /** extra light for a moment as it breaks out (0 = none), set by whoever starts it */
  burst = 0
  /** the flame's brightness now (flicker and all), set every frame */
  private flame = uniform(0)
  private sheet: THREE.Mesh
  private q = new THREE.Quaternion()
  private v = new THREE.Vector3()
  private clock = 0

  /**
   * `eyeMid`, `eyeRight`: where the middle of the two eyes is and which way is sideways, for the
   * red/cyan 3-D picture — each eye then sees every depth of the smoke from its own side.
   */
  constructor(private globe: THREE.Group, eyeMid: any, eyeRight: any) {
    const flame = this.flame
    const q0 = uv().sub(0.5).mul(2) // −1…1 across the glass
    const r = q0.length()

    // For every point of the glass the view is followed through the globe in a few steps, and at
    // each step the smoke there is looked up — in space, turned about the upright axis, so the near
    // side slides one way and the far side the other, as a real turning cloud does.
    const reach = r.mul(r).oneMinus().max(0).sqrt() // how deep the globe is here, front to middle
    const eye = cameraPosition.sub(eyeMid).dot(eyeRight).mul(this.parallax) // which eye is drawing (0 in the normal picture)
    const angle = time.mul(this.turn).mul((Math.PI * 2) / 60)
    const ca = angle.cos()
    const sa = angle.sin()
    const churn = time.mul(0.035)
    // The word. It is written in smoke: its letters are trails of puffs, not type (see wordTexture),
    // and here they sway as a whole with the air, shed wisps upward, and have their edges eaten by
    // the smoke around them. It hangs at one depth in the cloud, a little in front of the middle,
    // and each eye of the 3-D picture sees it from its own side like everything else.
    const sway = vec2(mx_noise_float(vec3(q0.x.mul(1.6), q0.y.mul(1.6), churn.mul(3))), mx_noise_float(vec3(q0.x.mul(1.6).add(5.2), q0.y.mul(1.6), churn.mul(3)))).mul(0.05)
    const wx = q0.x.sub(eye.mul(float(SHEET).sub(this.wordDepth))) // (its depth in the 3-D picture has its own control)
    // it is never still: slow currents carry its puffs about, larger ones bending whole letters,
    // smaller ones working along the strokes
    const flow = vec2(mx_noise_float(vec3(q0.x.mul(3.4), q0.y.mul(3.4), time.mul(0.07))), mx_noise_float(vec3(q0.x.mul(3.4).add(9.1), q0.y.mul(3.4), time.mul(0.07).add(4)))).mul(0.03)
      .add(vec2(mx_noise_float(vec3(q0.x.mul(8), q0.y.mul(8).sub(time.mul(0.05)), time.mul(0.11))), mx_noise_float(vec3(q0.x.mul(8).add(3.3), q0.y.mul(8).sub(time.mul(0.05)), time.mul(0.11).add(7)))).mul(0.012))
    // It fills the globe, and it is seen the way a ball of glass shows what is inside it: large and
    // open in the middle, drawn together and bent round toward the rim, so the word wraps the
    // inside of the sphere instead of lying flat across it.
    const flat = vec2(wx, q0.y.sub(WORD.y))
    const bent = flat.div(flat.dot(flat).mul(this.wordBulge).mul(this.wordBulge).oneMinus().max(0.02).sqrt())
    const tu = vec2(bent.x.div(this.wordSize).add(0.5), bent.y.div(this.wordSize.mul(0.5 * WORD.tall)).add(0.5)).add(sway).add(flow)
    // and it thins and thickens: gaps open in the strokes, drift, and close again
    const gaps = mx_noise_float(vec3(q0.x.mul(5.5).add(time.mul(0.04)), q0.y.mul(5.5).sub(time.mul(0.07)), time.mul(0.09)))
    const inWord = (at: any) => step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1))
    const puffs = (at: any) => (texture(wordTexture(), at) as any).r.mul(inWord(at))
    const rise = vec2(mx_noise_float(vec3(q0.x.mul(4), q0.y.mul(2).sub(time.mul(0.12)), 3.0)).mul(0.03), -0.09)
    const shape = puffs(tu).add(puffs(tu.add(rise)).mul(0.3)).add(puffs(tu.add(rise.mul(2.1))).mul(0.12))
    const swell = mix(float(1.9), float(1.0), this.smoke.pow(0.7)) // how much smaller than full size the cloud still is
    // The eyes of the black smoke: two round balls of white smoke hanging in the middle of the
    // cloud. They sway with it and their edges are eaten by it, but they stay round and wide open.
    // (and they drift a little toward the pointer, wherever it is on the page: they watch it)
    const gazeOff = this.look.mul(this.follow)
    const eyeShape = (side: number) => {
      const c = vec2(q0.x.sub(eye.mul(SHEET - 0.1)), q0.y).add(sway.mul(0.8)).sub(vec2(0.27 * side, 0.1)).sub(gazeOff)
      return smoothstep(1.2, 0.25, c.length().div(0.15))
    }
    const whites = eyeShape(-1).max(eyeShape(1)).mul(this.night).mul(this.eyes)
    // white smoke keeps rising off them
    const upQ = vec2(mx_noise_float(vec3(q0.x.mul(5), q0.y.mul(3).sub(time.mul(0.25)), 7.0)).mul(0.035), -0.075)
    const wisps = (side: number) => {
      const c = vec2(q0.x.sub(eye.mul(SHEET - 0.1)), q0.y).add(sway.mul(0.8)).add(upQ).sub(vec2(0.27 * side, 0.1)).sub(gazeOff)
      return smoothstep(1.2, 0.2, c.length().div(0.12))
    }
    const trail = wisps(-1).max(wisps(1)).mul(0.5).mul(this.night).mul(this.eyes)

    // Against the glass at the sides the globe is shallow, and the smoke there would be too thin to
    // see: from a little above the middle down to the base it is thickened toward the rim, so the
    // cloud lies right up to the glass on the left and on the right.
    const pooled = smoothstep(0.55, 0.9, r).mul(smoothstep(0.4, -0.05, q0.y))
    // In the 3-D picture the black smoke has more than its two eyes: a score of small white puffs
    // hang all through it, three to each depth of the cloud, each at its own distance from the viewer.
    const MOTES: [number, number, number][][] = (() => {
      let n = 7
      const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647)
      const rows: [number, number, number][][] = []
      for (let i = 0; i < STEPS; i++) {
        const row: [number, number, number][] = []
        while (row.length < 3) {
          const a = rnd() * 6.283, d = 0.2 + 0.58 * Math.sqrt(rnd())
          const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.9
          const nearEye = Math.min(Math.hypot(x - 0.27, y - 0.1), Math.hypot(x + 0.27, y - 0.1)) < 0.27
          const crowded = rows.flat().concat(row).some(([px, py]) => Math.hypot(px - x, py - y) < 0.16)
          if (!nearEye && !crowded && y > -0.6) row.push([x, y, 0.03 + rnd() * 0.028])
        }
        rows.push(row)
      }
      return rows
    })()

    /** the smoke over steps `from` … `to` (0 = nearest): its light, and how much still shows through it */
    const march = (from: number, to: number) => {
      let seen: any = float(1)
      let col: any = float(0)
      let got: any = float(0) // whether the growing cloud has reached this part of the glass at all
      for (let i = from; i <= to; i++) {
        const z = reach.mul(1 - (2 * (i + 0.5)) / STEPS) // 1 = front … −1 = back
        const x = q0.x.sub(eye.mul(float(SHEET).sub(z))) // (seen from this eye, deeper things sit further across)
        // While it is breaking out, the whole cloud is a smaller copy of itself that swells from the
        // heart — so its folds travel outward as it grows, the way a real puff unrolls.
        const hx = x.mul(swell)
        const hy = q0.y.sub(LIGHT_Y).mul(swell).add(LIGHT_Y)
        const hz = z.mul(swell)
        // this point of the globe, turned about the upright axis
        const p = vec3(hx.mul(ca).add(hz.mul(sa)), hy, hz.mul(ca).sub(hx.mul(sa)))
        const big = mx_noise_float(vec3(p.x.mul(1.35), p.y.mul(1.35).sub(churn), p.z.mul(1.35).add(churn.mul(0.6))))
        const w = p.add(big.mul(0.22)) // folds within folds
        const med = mx_noise_float(vec3(w.x.mul(2.9), w.y.mul(2.9).sub(churn.mul(2)), w.z.mul(2.9)))
        const thick = smoothstep(-0.18, 0.62, big.mul(0.72).add(med.mul(0.28))).add(pooled.mul(0.55)).min(1) // soft: no hard edges, no fine texture
        // only the steps near its depth carry the word, its edge eaten by the smoke there — so
        // whatever drifts in front of it hides it
        const letters = smoothstep(0.22, 0.62, shape.add(med.mul(0.16)).add(big.mul(0.08)).add(gaps.mul(0.2)))
          .mul(smoothstep(0.42, 0.08, z.sub(WORD.depth).abs())).mul(this.word)
        // …and there is only smoke as far as the cloud has got: a ball in space, not a disc on the
        // glass, its surface billowed by the same folds
        const out = vec3(x, q0.y.sub(LIGHT_Y), z).length()
        const within = smoothstep(0.0, 0.32, this.smoke.mul(1.5).add(0.03).sub(out).add(big.mul(0.3)).add(med.mul(0.14)))
        const gazeD = smoothstep(0.3, 0.75, whites.max(trail).add(med.mul(0.42)).add(big.mul(0.18))).mul(smoothstep(0.5, 0.1, z.sub(0.1).abs())) // (the eyes are thick smoke too)
        let mote: any = float(0)
        for (const [mx, my, ms] of MOTES[i]) mote = mote.max(smoothstep(1.2, 0.25, vec2(x, q0.y).add(sway.mul(0.8)).sub(vec2(mx, my)).length().div(ms)))
        const gaze = gazeD.max(smoothstep(0.3, 0.75, mote.add(med.mul(0.42)).add(big.mul(0.18))).mul(this.motes))
        const a = thick.mul(0.42).mul(reach.max(mix(float(0.45), float(1), pooled))).mul(1.1).max(letters.mul(0.7)).max(gaze.mul(0.85)).min(1).mul(within).oneMinus().pow(SLICE).oneMinus() // (kept thick enough at the rim to be seen there)
        // its light is the flame's: strong near it, weaker with distance, and smoke that hangs on
        // the viewer's side of the flame is seen against the light, so it is dark. (Before the
        // flame catches, the smoke is seen by the dim light of the room.)
        const away = vec3(q0.x, q0.y.sub(LIGHT_Y), z)
        const reached = float(1.5).div(away.dot(away).mul(3.2).add(1)).mul(flame).add(mix(float(0.24), float(0.1), this.lit))
        const against = smoothstep(0.7, -0.35, z).mul(0.85).add(0.15)
        const litTone = reached.mul(against).mul(thick.mul(-0.6).add(1.1))
        // in its negative the smoke is black, a little less so where it is thin; and the eyes are white
        const tone = mix(mix(litTone, thick.oneMinus().mul(0.3).add(0.02).div(this.dim), this.night), mix(float(3.0), float(1.4).div(this.dim), this.night), gaze)
        // it is the same smoke, only darker than what is behind it
        col = col.add(seen.mul(a).mul(tone.mul(letters.mul(this.ink).oneMinus())))
        seen = seen.mul(a.oneMinus())
        got = got.max(within)
      }
      return { col, seen, got }
    }
    // out toward the rim of the glass as far as `rim` says, and not over the base
    const low = smoothstep(0.75, -0.05, q0.y)
    const rimAt = mix(this.rim, float(1.0), low) // (from a little above the middle down, it goes right to the glass…
    const inGlass = smoothstep(rimAt, rimAt.sub(mix(float(0.14), float(0.035), low)), r).mul(smoothstep(-0.77, -0.68, q0.y)) // …with hardly any fade before it; and it stops at the ground, not over the base)
    // the view ends in the light that comes straight through the thin places
    const from = vec2(q0.x, q0.y.sub(LIGHT_Y))
    const beyond = mix(float(1.0).div(from.dot(from).mul(2.6).add(1)).mul(flame).add(mix(float(0.12), float(0.06), this.lit)), float(0.02), this.night)
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
    // It does not have to hide everything: where the smoke is thin it can be clear, so what is in
    // the globe shows between the clouds. `amount` says how much of the glass ends up covered.
    const from0 = mix(float(1.05), float(-0.3), this.amount)
    // (nothing is worked out for the corners of the sheet and the strip over the base, where there is no glass)
    mat.colorNode = Fn(() => {
      const shown = (vec4 as any)(0).toVar()
      If(inGlass.greaterThan(0.001), () => {
        const all = march(0, STEPS - 1)
        const body = all.seen.oneMinus()
        const clouds = mix(smoothstep(from0.sub(0.15), from0.add(0.4), body), float(1), pooled) // (a soft threshold: thin places fade, they do not punch holes)
        shown.assign((vec4 as any)((vec3 as any)(all.col.add(all.seen.mul(beyond))), inGlass.mul(clouds).mul(all.got))) // (never anything where the cloud has not yet come)
      })
      return shown
    })()
    mat.fog = false
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    this.sheet.renderOrder = 4.5 // after the glass
    this.sheet.frustumCulled = false
    globe.add(this.sheet)
  }

  /** every frame: the light, and the sheet kept facing the viewer, exactly covering the globe */
  update(camera: THREE.PerspectiveCamera, dt: number, stereo: boolean) {
    // The light breathes, slowly, and now and then dips — nothing quick, nothing that reads as noise.
    const t = (this.clock += dt)
    const gutter = 1 - 0.18 * THREE.MathUtils.smoothstep(Math.sin(t * 0.9) * Math.sin(t * 0.37), 0.9, 1)
    const tremble = 0.95 + 0.04 * Math.sin(t * 2.3) * Math.sin(t * 1.3) + 0.02 * Math.sin(t * 5.1 + 1)
    this.flame.value = tremble * gutter * this.lit.value * this.glow.value * (1 + this.burst)

    const g = this.globe
    const toCam = this.v.copy(camera.position).sub(g.position)
    const dist = toCam.length()
    const off = SHEET // just in front of the glass, sized so the rim lies on the globe's outline
    const radius = (dist - off) * Math.tan(Math.asin(Math.min(0.99, 1 / dist)))
    g.getWorldQuaternion(this.q).invert()
    const m = this.sheet
    m.position.copy(toCam).multiplyScalar(off / dist).applyQuaternion(this.q)
    m.quaternion.copy(this.q).multiply(camera.quaternion)
    m.scale.setScalar(radius)
    m.visible = this.smoke.value > 0.001
    this.parallax.value = stereo ? 1 / (dist * radius) : 0
    // the word is only there in the 3-D picture
    // the word belongs to the pale idle smoke, the puffs to the black one — both only in the 3-D picture
    const black = this.night.value > 0.5
    this.word.value += ((stereo && !black ? 1 : 0) - this.word.value) * (1 - Math.exp(-dt * 1.5))
    if (black) this.word.value = 0
    this.motes.value += ((stereo && black ? 1 : 0) - this.motes.value) * (1 - Math.exp(-dt * 1.5))
  }
}

let wordTex: THREE.CanvasTexture | null = null

/**
 * "SO?" written the way smoke would write it: no typeface, just the path of each letter laid down
 * as a trail of soft puffs of different sizes, a little off the line, thicker here and thinner
 * there. (White = smoke.) The shader makes it move.
 */
function wordTexture() {
  if (wordTex) return wordTex
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 1024, 512)
  g.scale(2, 2) // (drawn on a 512 × 256 plan, at twice the size)
  g.globalCompositeOperation = 'lighter'
  let seed = 7919
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const puff = (x: number, y: number, r: number, a: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, `rgba(255,255,255,${a})`)
    grad.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.beginPath()
    g.arc(x, y, r, 0, 7)
    g.fill()
  }
  // a trail of puffs along a smooth line through these points
  const trail = (pts: number[][], closed = false) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, 'centripetal')
    const n = Math.ceil(curve.getLength() / 3.2)
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n)
      const swell = 0.75 + 0.5 * Math.sin(i * 0.21 + pts[0][0]) * Math.sin(i * 0.057) // the stroke breathes in width
      puff(p.x + (rnd() - 0.5) * 7, p.y + (rnd() - 0.5) * 7, (13 + rnd() * 11) * swell, 0.15 + rnd() * 0.12)
    }
  }
  trail([[158, 88], [136, 62], [98, 58], [72, 80], [80, 112], [112, 128], [144, 144], [156, 174], [136, 198], [98, 202], [68, 180]]) // S
  trail([[256, 58], [300, 80], [310, 128], [298, 178], [256, 200], [214, 178], [202, 128], [212, 80]], true) // O
  trail([[352, 96], [366, 66], [402, 56], [432, 78], [430, 108], [404, 128], [394, 148], [394, 164]]) // ? — the hook
  for (let i = 0; i < 16; i++) puff(394 + (rnd() - 0.5) * 12, 200 + (rnd() - 0.5) * 12, 9 + rnd() * 8, 0.14) // and its dot
  wordTex = new THREE.CanvasTexture(c)
  wordTex.colorSpace = THREE.NoColorSpace
  return wordTex
}
