import { CAN_SHAKE } from './window-shake'
import { PAINT_CANS } from '../scenes/films/paint-cans'
import { FEATHERS } from '../scenes/films/feather-fan'
import { BATTLE_MAP } from '../scenes/films/battle-map'
import { ShakeInput } from '../physics/shake'
import { HOUSE, HOME_SHADOWS } from '../scenes/classic'
import { BACKDROP_SWAP } from '../backdrop/mood'
import { LIVING_FAVICON } from './living-favicon'
import { FESTOON, FOIL, OOMPAS, TIN, WONKA_BAR } from '../scenes/scenes'
import { WONKA_SPIRAL, OOMPA_TWIST } from '../scenes/films/wonka'
import { GOBS } from '../physics/baubles'
import { WONKA_SPRITES, SPRITE_LAYERS } from '../backdrop/sprites'
import { ROPE_FX } from '../backdrop/mood'
import { DEFAULT_SETTINGS } from './default-settings'
import { MOUSE_TRAIL } from './mouse-trail'
import { INFINITY, FOG_SIGN } from './infinity'
import { NEVER_BOOK, NeverBook } from '../scenes/films/never-book'
import { SWORD, FallingSword } from '../scenes/films/falling-sword'
import { SPIRES } from '../scenes/films/stone-spires'
import { CIRCLET } from '../scenes/films/pearl-circlet'
import { NUTCRACKER } from '../scenes/films/nutcracker'
import { GIFTS } from '../scenes/films/gift-drop'
import { SKY_RIDER } from '../scenes/films/sky-rider'
import { OZ_BALLOONS } from '../scenes/films/oz-balloons'
import { TIN_HEART } from '../scenes/films/oz'
import { OZ_GORES } from '../scenes/films/oz-gores'
import { BRICKS } from '../scenes/films/brick-road'
import { EMERALDS } from '../scenes/films/emerald-drop'
import { OUROBOROS, Ouroboros } from '../scenes/films/ouroboros'
import { BOOK_TITLE, EmbossedTitle } from '../scenes/films/embossed-title'
import { WONKA_CUE } from './wonka-cue'
import { WINDOW_SHAKE } from './window-shake'
import { FILM_TITLE } from './film-title'
import { NES_SMOKE } from '../core/experience'
import { OrnamentDebug } from './ornament-debug'
import { ROCKET, TITLE_CARD, TITLE_TEXT, placeRocket } from '../scenes/scenes'
import { SETTINGS_BACKUP } from './settings-backup'
import GUI from 'lil-gui'
import { SCENES } from '../core/config'
import type { Experience } from '../core/experience'
import { SCENE_LABEL } from '../scenes/scenes'

/** Tuning panel: open the page with ?debug */
/** Where the Save button keeps your settings (this browser only). */
export const SAVE_KEY = 'sf-xmas-settings-v1'

/**
 * Puts saved values back, one control at a time: if one of them cannot take its value (it was
 * saved by an older version, or its change handler fails), the rest are still restored.
 */
function restore(gui: GUI, saved: any) {
  // Each value goes back to the control in the same place (its folders and its name): many controls share a short name
  // in different folders ("Size", "Brightness", "Turn (°)"…), so the name alone is not enough. A value saved somewhere
  // else (an older export, before the folders were rearranged) still lands, by its name alone, when that name is not
  // shared — neither by other saved values nor by other controls.
  const byPath = new Map<string, unknown>(), byName = new Map<string, unknown>(), savedCount = new Map<string, number>()
  const collect = (part: any, path: string) => {
    for (const [k, v] of Object.entries(part?.controllers ?? {})) {
      byPath.set(`${path}/${k}`, v)
      byName.set(k, v)
      savedCount.set(k, (savedCount.get(k) ?? 0) + 1)
    }
    for (const [t, f] of Object.entries(part?.folders ?? {})) collect(f, `${path}/${t}`)
  }
  collect(saved, '')
  const all = gui.controllersRecursive()
  const liveCount = new Map<string, number>()
  for (const c of all) { const n = (c as any)._name as string; liveCount.set(n, (liveCount.get(n) ?? 0) + 1) }
  const pathOf = (c: any) => {
    const parts: string[] = []
    for (let f = c.parent; f && f.parent; f = f.parent) parts.unshift(f._title)
    return `/${parts.length ? parts.join('/') + '/' : ''}${c._name}`
  }
  for (const c of all) {
    const name = (c as any)._name as string
    if (typeof c.getValue() === 'function') continue
    if (name === 'backdrop seed') continue // (the backdrop is new on every visit)
    const at = pathOf(c)
    let v: unknown, has = false
    if (byPath.has(at)) { v = byPath.get(at); has = true } else if (savedCount.get(name) === 1 && liveCount.get(name) === 1) { v = byName.get(name); has = true }
    if (!has) continue
    try {
      c.load(v)
    } catch (e) {
      console.warn(`debug: could not restore "${name}"`, e)
    }
  }
}

/** Tuning panel. `visible: false` builds it hidden, only to apply saved settings. */
export function initDebug(xp: Experience, visible = true) {
  ;(window as any).__xp = xp // (debug aid: the experience, readable from the console)
  const ph = xp.physics
  const snow = xp.snow
  const gui = new GUI({ title: 'Snow globe debug', width: 416 })
  // (hide the page's UI around the globe — the title, labels, buttons and debug readouts — for a clean view)
  const VIEW = { hideUi: true }
  const hideUi = (on: boolean) => document.body.classList.toggle('hide-ui', on)
  hideUi(VIEW.hideUi)
  gui.add(VIEW, 'hideUi').name('Hide UI around the globe').onChange(hideUi)
  { const f = gui.addFolder('🖼 Living favicon'); f.close()
    f.add(LIVING_FAVICON, 'fps', 1, 30, 1).name('Frames a second')
    f.add(LIVING_FAVICON, 'spin', 0, 1, 0.01).name('Snowflake turns (turns a second)') }
  ;(window as any).__gui = gui // (the panel, reachable from the console when debugging)
  if (visible) new OrnamentDebug(xp) // (labels on the ornaments: what each does, and the Wonka sequence)
  gui.domElement.style.zIndex = '10'

  const live = {
    turbulence: 0,
    settle: '',
    resuspend: () => snow.scatter(),
    shake: () => xp.shakeNow(1),
    hardShake: () => xp.shakeNow(1.6),
    newEddies: () => ph.randomizeModes(),
    // Exports every control in this panel automatically (lil-gui collects them), so a newly added
    // slider is always included. The active mood preset is added in full for its colours.
    copy: async () => {
      const v = {
        panel: gui.save(),
        mood: Object.fromEntries(
          Object.entries(xp.sky.target as unknown as Record<string, unknown>).filter(([, x]) => typeof x === 'number' || typeof x === 'string'),
        ),
      }
      const text = JSON.stringify(v, null, 2)
      let copied = true
      try { await navigator.clipboard.writeText(text) } catch { copied = false }
      console.log(text)
      copyCtl?.name(copied ? '✓ copied all values' : '✗ clipboard blocked — see console')
      setTimeout(() => copyCtl?.name('⧉ copy all values'), 1600)
    },
    // Restores an export made with the button above (from the clipboard).
    paste: async () => {
      let ok = true
      try {
        const v = JSON.parse(await navigator.clipboard.readText())
        restore(gui, v.panel ?? v)
      } catch { ok = false }
      pasteCtl?.name(ok ? '✓ values loaded' : '✗ nothing valid in clipboard')
      setTimeout(() => pasteCtl?.name('⤓ load values from clipboard'), 1600)
    },
  }
  let pasteCtl: ReturnType<GUI['add']> | undefined
  let copyCtl: ReturnType<GUI['add']> | undefined

  // ── the panel, top to bottom: settings · how it runs · the globe · the world around it · the events · the picture ──
  const fset = gui.addFolder('💾 Settings (save · copy · load)')

  // performance readout
  const perf = { fps: 0, resolution: '', tier: '' }
  const fp = gui.addFolder('⏱ Performance')
  fp.add(perf, 'fps', 0, 240, 1).name('frames per second').listen().disable()
  fp.add(perf, 'resolution').name('resolution scale').listen().disable()
  fp.add(perf, 'tier').name('quality tier').listen().disable()
  fp.add(xp, 'adaptive').name('adaptive resolution')
  fp.add(xp, 'degrade').name('stepped down past lowest resolution (0 none · 1 backdrop ½ · 2 backdrop ⅓ + fewer flakes)').listen().disable()
  setInterval(() => {
    perf.fps = Math.round(xp.fps)
    perf.resolution = `${Math.round(xp.scale * 100)}% · pixel ratio ${xp.renderer.getPixelRatio().toFixed(2)}`
    perf.tier = `${xp.isWebGPU ? 'WebGPU' : 'WebGL2'} · ${Math.round(xp.snowCount / 1000)}k snow`
  }, 400)

  {
    const fmt = gui.addFolder('🖱 Mouse trail')
    fmt.add(MOUSE_TRAIL, 'on').name('trail on')
    fmt.add(MOUSE_TRAIL, 'points', 4, 80, 1).name('length (points)')
    fmt.add(MOUSE_TRAIL, 'width', 1, 30, 0.5).name('thickness (px)')
    fmt.add(MOUSE_TRAIL, 'follow', 0.05, 0.9, 0.01).name('follow speed')
    fmt.add(MOUSE_TRAIL, 'spring', 0, 1, 0.01).name('curl / whip (0 = none)')
    fmt.add(MOUSE_TRAIL, 'taper', 0.2, 4, 0.05).name('taper to the tail')
    fmt.add(MOUSE_TRAIL, 'opacity', 0, 1, 0.01).name('opacity')
    fmt.add(MOUSE_TRAIL, 'tone', 0, 1, 0.01).name('grey (0 black … 1 white)')
    fmt.add(MOUSE_TRAIL, 'ink').name('draw on globe')
    fmt.add(MOUSE_TRAIL, 'inkHold', 0, 5, 0.05).name('globe line: lasts (s, part 1)')
    fmt.add(MOUSE_TRAIL, 'inkFade', 0.05, 5, 0.05).name('globe line: lasts (s, part 2)')
    fmt.close()
  }
  {
    const fsn = gui.addFolder('🔊 Sound')
    const snd = xp.sound, m = snd.mix, apply = () => snd.applyMix()
    fsn.add({ get on() { return snd.enabled }, set on(v: boolean) { snd.setEnabled(v) } }, 'on').name('sound on')
    fsn.add(m, 'master', 0, 1.5, 0.01).name('volume').onChange(apply)
    // one volume for each kind of sound (over the separate controls further down)
    const fmx = fsn.addFolder('Mix: volume by kind')
    const G = snd.groups
    fmx.add(G, 'music', 0, 2, 0.01).name('mix: music').onChange(apply)
    fmx.add(G, 'ambience', 0, 2, 0.01).name('mix: wind and blizzard').onChange(apply)
    fmx.add(G, 'globe', 0, 2, 0.01).name('mix: globe (water, bubbles, knocks, taps)').onChange(apply)
    fmx.add(G, 'objects', 0, 2, 0.01).name('mix: ornaments and objects (clinks, chimes, elastic, finger on glass)').onChange(apply)
    fmx.add(G, 'events', 0, 2, 0.01).name('mix: events (train steam, whistle, bell)').onChange(apply)
    fmx.add(G, 'cues', 0, 2, 0.01).name('mix: cues (Wonka chord and voice)').onChange(apply)
    fsn.add(m, 'music', 0, 1.5, 0.01).name('Film music: volume (every film scene\'s song)').listen()
    fsn.add(snd, 'ozTrack', { 'ballad (1930s film style)': 'ballad', 'music-box waltz': 'original', '1904 recording': '1904' }).name('Oz music: which piece')
    const room = fsn.addFolder('Room')
    room.add(m, 'muffle', 0, 1, 0.01).name('muffled (far off)').onChange(apply)
    room.add(m, 'room', 0, 1, 0.01).name('room echo').onChange(apply)
    room.add(m, 'hush', 0, 1.5, 0.01).name('room hush')
    const air = fsn.addFolder('Wind and snow')
    air.add(m, 'wind', 0, 1.5, 0.01).name('wind outside')
    air.add(m, 'blizzard', 0, 1.5, 0.01).name('blizzard: snow hiss')
    const glob = fsn.addFolder('Globe and objects')
    glob.add(m, 'slosh', 0, 1.5, 0.01).name('water slosh')
    glob.add(m, 'bubbles', 0, 1.5, 0.01).name('bubbles')
    glob.add(m, 'knock', 0, 1.5, 0.01).name('globe landing (thud + glass)')
    glob.add(m, 'elastic', 0, 1.5, 0.01).name('ornament elastic: stretch + boing')
    glob.add(m, 'boing', 0, 2, 0.01).name('ornament elastic: release boing ×')
    glob.add(m, 'smear', 0, 3, 0.01).name('finger on the glass: smear squeak')
    glob.add(m, 'sword', 0, 3, 0.01).name('NeverEnding sword: fall and strike')
    glob.add(m, 'gifts', 0, 3, 0.01).name('Polar Express gifts: landing')
    glob.add(m, 'gems', 0, 3, 0.01).name('Oz emeralds: clinks')
    glob.add(m, 'fan', 0, 3, 0.01).name('Home Alone fan: whir')
    glob.add(m, 'clink', 0, 1.5, 0.01).name('baubles clinking')
    glob.add(m, 'tap', 0, 1.5, 0.01).name('letters stamped')
  }

  const fc = gui.addFolder('🎥 Camera and 3D')
  const fcv = fc.addFolder('Camera')
  fcv.add(xp, 'lookAround', 0, 3, 0.01).name('look around (phone tilt)')
  fcv.add(xp, 'spinPerPixel', 0, 0.01, 0.0001).name('scroll to turn: amount per pixel')
  fcv.add(xp, 'sideRoom', 0, 3, 0.01).name('room kept each side of the globe (narrow windows)').onChange(() => dispatchEvent(new Event('resize')))
  fcv.add(xp, 'spinEase', 0.3, 8, 0.05).name('scroll to turn: easing (higher = snappier)')
  const f3d = fc.addFolder('3D glasses (anaglyph)')
  f3d.add(WINDOW_SHAKE, 'turns', 2, 8, 1).name('window shake toggles it: turns it takes')
  f3d.add(WINDOW_SHAKE, 'swing', 10, 200, 1).name('window shake: each swing at least (px)')
  f3d.add(WINDOW_SHAKE, 'within', 0.4, 3, 0.05).name('window shake: within (s)')
  f3d.add(xp, 'depth3d', 0, 4, 0.01).name('3D glasses: depth strength')
  f3d.add(xp.post.lift3d, 'value', 0, 1, 0.01).name('3D: lift the darks (dark picture)')
  const eyes = { get swap() { return xp.post.swapEyes.value > 0.5 }, set swap(v: boolean) { xp.post.swapEyes.value = v ? 1 : 0 } }
  f3d.add(eyes, 'swap').name('3D: invert shift (swap red and cyan)')
  f3d.add(xp, 'meet3d', -2, 6, 0.05).name('3D glasses: what sits on the screen (− nearer, + further)')
  f3d.add(xp, 'far3d', 0, 1.5, 0.01).name('3D glasses: backdrop distance')

  // ── the globe ──
  const fg = gui.addFolder('🔮 Globe')
  const f0 = fg.addFolder('Shake')
  f0.add(live, 'shake').name('▶ shake')
  f0.add(live, 'hardShake').name('▶ hard shake')
  f0.add(live, 'resuspend').name('▶ re-suspend all snow')
  f0.add(xp, 'swapOnShake').name('swap scene on shake')
  f0.add(xp, 'swapThreshold', 0.3, 2, 0.05).name('swap threshold')
  f0.add(live, 'turbulence', 0, 2).name('turbulence (live)').listen().disable()
  f0.add(live, 'settle').name('typical sink speed').listen().disable()

  const f3 = fg.addFolder('Hand (picking it up)')
  f3.add(ph, 'springK', 60, 600, 5).name('stiffness')
  f3.add(ph, 'springZeta', 0.1, 1.2, 0.01).name('damping')
  f3.add(ph, 'tiltK', 20, 200, 1).name('tilt stiffness')
  f3.add(ph, 'tiltC', 1, 20, 0.5).name('tilt damping')
  f3.add(ph, 'wristTwist', 0, 0.3, 0.005).name('wrist twist')
  f3.add(ph, 'lift', 0, 0.5, 0.005).name('lift when picked up')

  const f1 = fg.addFolder('Liquid')
  const liquid = () => ph.setLiquid()
  f1.add(ph, 'glycerin', 0, 50, 1).name('glycerin %').onChange(liquid)
  const f1t = f1.addFolder('Turbulence and swirl')
  f1t.add(ph, 'kFromAccel', 0, 2e-4, 1e-6).name('shake → turbulence')
  f1t.add(ph, 'kCap', 0.2, 9, 0.1).name('turbulence cap')
  f1t.add(ph, 'eddyLength', 0.2, 4, 0.05).name('calm-down length')
  f1t.add(ph, 'viscousTime', 1, 20, 0.5).name('final die-out (s)')
  f1t.add(ph, 'eddyAmp', 0, 2, 0.01).name('swirl strength')
  f1t.add(ph, 'eddyWave', 0.8, 8, 0.1).name('swirl detail').onFinishChange(() => ph.randomizeModes())
  f1t.add(live, 'newEddies').name('▶ new swirl pattern')
  const f1s = f1.addFolder('Spin and slosh')
  f1s.add(ph, 'spinUpCore', 0.3, 8, 0.1).name('core spin-up (s)')
  f1s.add(ph, 'spinUpShell', 0.1, 3, 0.05).name('wall spin-up (s)')
  f1s.add(ph, 'kFromShear', 0, 1, 0.01).name('spin → turbulence')
  f1s.add(ph, 'kSlosh', 0, 1, 0.005).name('shake → slosh (follows shake direction)')
  f1s.add(ph, 'sloshTime', 0.05, 3, 0.01).name('slosh duration (s)')
  f1s.add(ph, 'kSwirl', 0, 0.08, 0.001).name('shake → rotation')

  const f2 = fg.addFolder('Flakes inside')
  const f2w = f2.addFolder('Weight')
  f2w.add(snow.rMin, 'value', 30, 200, 1).name('weight: radius min (µm)')
  f2w.add(snow.rMax, 'value', 60, 400, 1).name('weight: radius max (µm)')
  f2w.add(ph, 'flakeDensity', 1050, 1400, 5).name('density (kg/m³)').onChange(liquid)
  const f2s = f2.addFolder('Amount and size')
  f2s.add(snow.density, 'value', 0.02, 1, 0.01).name('amount')
  f2s.add(snow.size, 'value', 0.003, 0.05, 0.0005).name('size (largest)')
  f2s.add(snow.sizeMin, 'value', 0.05, 1, 0.01).name('smallest ÷ largest')
  f2s.add(snow.sizeExp, 'value', 0.2, 5, 0.05).name('size spread exponent')
  const f2m = f2.addFolder('Motion')
  f2m.add(snow.flutterAmt, 'value', 0, 1.5, 0.01).name('flutter')
  f2m.add(snow.spinMax, 'value', 0, 6, 0.01).name('piece spin: max speed (rad/s)')
  f2m.add(snow.flipMax, 'value', 0, 6, 0.01).name('piece flip: max speed (rad/s)')
  f2m.add(snow.jitterAmt, 'value', 0, 2, 0.01).name('scatter (random walk)')
  f2m.add(snow.jitterTime, 'value', 0.03, 1, 0.01).name('scatter smoothness (s)')
  f2m.add(snow.liftAmt, 'value', 0, 4, 0.05).name('lift off the bed')
  f2m.add(snow.bulk, 'value', 0, 1, 0.01).name('shake moves all pieces together')
  f2m.add(snow.stickyAmt, 'value', 0, 0.3, 0.005).name('stick to glass')

  const fwb = fg.addFolder('Water and bubbles')
  fwb.add(xp.globe.fill, 'value', 0.2, 1, 0.005).name('fill level (1 = full)')
  fwb.add(ph, 'sloshHz', 0.5, 6, 0.05).name('water rocking speed (Hz)')
  fwb.add(ph, 'sloshDamping', 0.01, 1, 0.005).name('water rocking damping')
  fwb.add(xp.globe.rippleSize, 'value', 0, 0.15, 0.001).name('wave height on the surface')
  fwb.add(xp.globe.shimmerAmt, 'value', 0, 4, 0.01).name('ripple when stirred')
  fwb.add(xp.bubbles, 'amount', 0, 4, 0.05).name('bubbles when shaken')
  fwb.add(xp.bubbles, 'sizeMin', 0.002, 0.1, 0.001).name('bubble size: smallest')
  fwb.add(xp.bubbles, 'sizeMax', 0.005, 0.25, 0.001).name('bubble size: largest')
  fwb.add(xp.bubbles, 'sizeExp', 0.2, 8, 0.05).name('bubble size: spread exponent')
  fwb.add(xp.globe.bubbleSize, 'value', 0, 0.5, 0.005).name('air bubble size (full globe only)')

  const fgl = fg.addFolder('Glass')
  const fglr = fgl.addFolder('Refraction')
  fglr.add(xp.globe.refract, 'value', 0, 0.8, 0.005).name('glass refraction (n−1)')
  fglr.add(xp.globe.edgeRefract, 'value', 0, 2, 0.01).name('glass refraction: extra at the rim')
  fglr.add(xp.globe.backdropRefract, 'value', 0, 1, 0.01).name('backdrop refraction')
  fglr.add(xp.globe.backdropDist, 'value', 0.5, 30, 0.1).name('backdrop distance')
  fglr.add(xp.globe.backdropLens, 'value', 0, 0.8, 0.005).name('backdrop: lens strength (n−1)')
  const fgll = fgl.addFolder('Light and darkness')
  fgll.add(xp.globe.inkDark, 'value', 0, 1, 0.01).name('darkness inside globe')
  fgll.add(xp.globe.spill, 'value', 0, 3, 0.01).name('light spill at glass bottom')
  fgll.add(xp.globe.lamp, 'value', 0, 2, 0.01).name('travelling light on the glass rim: strength')
  fgll.add(xp.globe.lampSpeed, 'value', -1, 1, 0.01).name('travelling light: speed (turns ↺ / ↻)')
  const fgls = fgl.addFolder('Strokes and dirt')
  fgls.add(xp.globe.strokeGain, 'value', 0, 3, 0.01).name('drawn glass strokes')
  fgls.add(xp.globe.backStrokes, 'value', 0, 1, 0.01).name('backlight strokes: strength')
  fgls.add(xp.globe.backStrokeCount, 'value', 0.5, 20, 0.1).name('backlight strokes: count')
  fgls.add(xp.globe.wipe, 'value', 0, 0.5, 0.005).name('wipe marks on glass')
  fgls.add(xp.globe.grime, 'value', 0, 1, 0.01).name('reflections: roughness and dirt')

  const fba = fg.addFolder('Base')
  fba.add(xp.globe, 'letterTime', 0.1, 10, 0.05).name('base letters: ink reveal time (s)')
  fba.add(xp.globe.facetTone, 'value', 0, 0.6, 0.005).name('base: flat shading (face contrast)')
  fba.add(xp.globe.facetEdge, 'value', 0, 1, 0.01).name('base: edge lines')

  const fbl = fg.addFolder('Christmas balls on the floor')
  fbl.add(xp.baubles.facet, 'value', 0, 0.4, 0.001).name('floor balls: tone of the faces')
  fbl.add(xp.baubles.edge, 'value', 0, 0.5, 0.001).name('floor balls: line on the edges')
  fbl.add(xp.baubles, 'nudge', 0, 3, 0.01).name('floor balls: follow the pointer')
  fbl.add(xp.baubles, 'gravity', 2, 40, 0.1).name('floor balls: how hard they fall')
  fbl.add(xp.baubles, 'drag', 0.1, 5, 0.01).name('floor balls: how soon they stop')

  // ── the world around the globe ──
  const fwo = gui.addFolder('🌲 Backdrop')
  const fbk = fwo.addFolder('Layout and mist')
  fbk.add({ go: () => (xp.sky.seed.value = Math.random() * 100) }, 'go').name('▶ new random backdrop')
  fbk.add(xp.sky.seed, 'value', 0, 100, 0.01).name('backdrop seed').listen()
  fbk.add({ go: () => xp.sky.swapBackdrop(xp.renderer as any) }, 'go').name('▶ new backdrop, soaking in like ink')
  fbk.add(BACKDROP_SWAP, 'time', 0.2, 8, 0.05).name('backdrop swap: takes (s)')
  fbk.add(xp.sky.depthHaze, 'value', 0, 3, 0.01).name('backdrop: mist between layers')
  fbk.add(xp.sky.spotY, 'value', 0.2, 0.8, 0.005).name('light pool height')
  const fsq = fwo.addFolder('Sequoias')
  fsq.add(xp.sky.landTone, 'value', 0.05, 1, 0.01).name('sequoias: how dark (lower = darker)')
  fsq.add(xp.sky.landGlow, 'value', 0, 1.5, 0.01).name('sequoias: light in the mist behind them')
  fsq.add(xp.sky.landSize, 'value', 0.4, 1.8, 0.01).name('sequoias: thickness')
  const fmo = fwo.addFolder('Moon')
  fmo.add({ go: () => { xp.moonAlways = true } }, 'go').name('▶ drop the moon in now')
  fmo.add(xp.sky, 'moonFallTime', 0.2, 2, 0.05).name('moon drop: fall time (s)')
  fmo.add(xp.sky, 'moonStretch', 0, 0.8, 0.01).name('moon drop: squash and stretch')
  fmo.add(xp.sky, 'moonPull', 0.1, 0.5, 0.01).name('moon ornament: how far to pull (screen heights)')
  fmo.add(xp.sky.moonAt.value, 'x', -1.2, 1.2, 0.005).name('moon: left … right')
  fmo.add(xp.sky.moonAt.value, 'y', 0.3, 1, 0.005).name('moon: height')
  fmo.add(xp.sky.moonAt.value, 'z', 0.03, 0.3, 0.002).name('moon: size')
  fmo.add(xp.sky.moonFar, 'value', 0, 1, 0.01).name('moon: distance (near … very far)')
  fmo.add(xp.sky.moonTone, 'value', 0.4, 1.3, 0.01).name('moon: grey … white')
  fmo.add(xp.sky.moonWreath, 'value', 0, 1.2, 0.01).name('moon: mist round its rim')
  fmo.add(xp.sky.moonCraters, 'value', 0, 1.2, 0.01).name('moon: craters before the strike')
  fmo.add(xp.sky.moonHoverGlow, 'value', 0, 1, 0.01).name('moon: glow on hover')
  fmo.add(xp.post.moon, 'value', 0, 1.5, 0.01).name('moonlight: strength')
  fmo.add(xp.post.moonBright, 'value', 0, 0.5, 0.01).name('moon up: whole picture brighter by')
  fmo.add(xp.post.moonFlicker, 'value', 0, 2, 0.01).name('moonlight: flicker')
  const fan = fwo.addFolder('Animals')
  for (const who of ['deer', 'fox', 'hare', 'peek', 'wolf', 'stag']) fan.add({ go: () => xp.sky.beasts.send(who) }, 'go').name(`▶ send the ${who === 'peek' ? 'fox / hare to look out' : who} now`)
  fan.add(xp.sky.beasts, 'rate', 0, 3, 0.05).name('animals: how often (0 = never)')
  fan.add(xp.sky.beastSize, 'value', 0.4, 1.3, 0.01).name('animals: size (smaller = further off)')
  fan.add(xp.sky.beastSoft, 'value', 0.001, 0.015, 0.0005).name('animals: out of focus')
  const forn = fwo.addFolder('Hanging ornaments')
  forn.add(xp.sky, 'ballVariety', 0, 1, 0.01).name('hanging ornaments: how many carry a point, spike or beads')
  forn.add(xp.sky, 'ropeSwing', 0, 4, 0.01).name('ornament ropes: swing strength')
  forn.add(ROPE_FX, 'travel', 0.05, 0.5, 0.01).name('elastic rope: stretch on pull')
  forn.add(ROPE_FX, 'stiff', 20, 600, 1).name('elastic rope: springiness')
  forn.add(ROPE_FX, 'noteTravel', 0.01, 0.3, 0.005).name('note ornaments: stretch on pull')
  forn.add(ROPE_FX, 'noteStiff', 20, 1500, 1).name('note ornaments: springiness')
  forn.add(ROPE_FX, 'damp', 0, 20, 0.1).name('elastic rope: damping (low = bouncier)')
  forn.add(ROPE_FX, 'buckle', 0, 4, 0.05).name('elastic rope: slack curl')
  forn.add(ROPE_FX, 'thin', 0, 3, 0.05).name('elastic rope: thins when stretched')
  forn.add(ROPE_FX, 'fling', 10, 400, 1).name('elastic rope: fling-away snap')
  forn.add(ROPE_FX, 'flyAccel', 0, 20, 0.1).name('elastic rope: fly-away acceleration')
  forn.add(ROPE_FX, 'flySize', 0.5, 2.5, 0.05).name('elastic rope: fly-away size')
  const fsl = fwo.addFolder('Sleigh')
  fsl.add(xp.sky.sleighDark, 'value', 0, 1, 0.01).name('sleigh: tone at its closest (0 = black)')
  fsl.add(xp.sky.sleighSmoke, 'value', 0, 2, 0.01).name('sleigh: smoke trail')
  fsl.add(xp.sky, 'smokeLife', 0.5, 8, 0.1).name('sleigh: seconds the smoke lasts')
  fsl.add(xp.sky, 'sleighTime', 4, 40, 0.5).name('sleigh: seconds to cross')
  fsl.add(xp.sky, 'sleighGallop', 0.3, 5, 0.05).name('sleigh: strides per second')

  const w = xp.world
  const fw = gui.addFolder('❄ Snow outside')
  const fwn = fw.addFolder('Everyday snowfall')
  fwn.add(w.wind, 'value', 0, 8, 0.05).name('wind speed')
  fwn.add(w.gust, 'value', 0, 0.9, 0.01).name('gusts')
  fwn.add(w.fall, 'value', 0, 2, 0.01).name('fall speed')
  fwn.add(w.swirl, 'value', 0, 3, 0.01).name('weave')
  fwn.add(w.streak, 'value', 0, 1.5, 0.01).name('streaks (drawn out along the wind)')
  fwn.add(w.toneMid, 'value', 0, 1, 0.01).name('middle layer brightness')
  fwn.add(w.toneFar, 'value', 0, 1, 0.01).name('far layer brightness')
  fwn.add(w.toneFloor, 'value', 0, 1, 0.01).name('snow outside: never darker than')
  fwn.add(w.blur, 'value', 0, 1, 0.01).name('snow outside: motion blur at speed')
  fwn.add(w.veils, 'value', 0, 1.5, 0.01).name('snow veils')
  fwn.add(w.veilSize, 'value', 0.5, 6, 0.05).name('snow veils: size')
  fwn.add(w.veilGaps, 'value', -0.3, 0.7, 0.01).name('snow veils: clear air between (higher = fewer)')
  const fwq = fw.addFolder('Blizzards (small · medium · heavy, at random)')
  fwq.add(w, 'squalls').name('blizzards now and then')
  fwq.add(w.squallEvery, '0', 3, 120, 1).name('blizzard: every (s) — from')
  fwq.add(w.squallEvery, '1', 3, 120, 1).name('blizzard: every (s) — to')
  fwq.add(xp.sky, 'windSway', 0, 3, 0.05).name('blizzard: ornaments blown ×')
  fwq.add(xp.baubles, 'windRoll', 0, 3, 0.05).name('blizzard: balls on the floor rolled ×')
  for (const kind of ['small', 'medium', 'heavy'] as const) {
    const k = w.squallTypes[kind], f = fwq.addFolder(kind[0].toUpperCase() + kind.slice(1))
    f.add({ go: () => w.squallNow(kind) }, 'go').name(`▶ ${kind} blizzard now`)
    f.add(k, 'wind', 0, 15, 0.1).name(`${kind}: wind added (u/s)`)
    f.add(k, 'fall', 0, 4, 0.05).name(`${kind}: fall ×(1+…)`)
    f.add(k, 'streak', 0, 5, 0.05).name(`${kind}: streaks ×(1+…)`)
    f.add(k, 'swirl', -1, 3, 0.05).name(`${kind}: weave ×(1+…) (−1 = none)`)
    f.add(k, 'veils', 0, 6, 0.05).name(`${kind}: veils ×(1+…)`)
    f.add(k, 'density', 0, 1, 0.01).name(`${kind}: extra snow`)
    f.add(k, 'len', 0.5, 10, 0.1).name(`${kind}: seconds at its height`)
    f.add(k, 'sound', 0, 1.5, 0.01).name(`${kind}: loudness`)
  }

  // ── the events: each with its own trigger first, then its settings ──
  const fev = gui.addFolder('✨ Scenes and events')
  fev.add({ go: () => xp.filmExitNow() }, 'go').name('▶ shake out of the film now')
  fev.add(ShakeInput.SHAKE, 'swing', 5, 150, 1).name('Shake out of a film: each swing at least (px)')
  fev.add(ShakeInput.SHAKE, 'turns', 1, 8, 1).name('Shake out of a film: swings back and forth')
  fev.add(ShakeInput.SHAKE, 'within', 0.3, 3, 0.05).name('Shake out of a film: within (s)')
  fev.add(xp, 'filmExitIn', 0.01, 1, 0.01).name('Shake out of a film: white comes up in (s)')
  fev.add(xp, 'filmExitOut', 0.05, 3, 0.05).name('Shake out of a film: white clears in (s)')
  const fgo = fev.addFolder('Go to a scene')
  for (const id of SCENES) fgo.add({ go: () => xp.set({ scene: id }) }, 'go').name(SCENE_LABEL[id])
  fgo.add({ go: () => xp.showLogo() }, 'go').name('Studio Freight mark')

  // one volume for every film scene's song (the same as in 🔊 Sound)
  fev.add(xp.sound.mix, 'music', 0, 1.5, 0.01).name('🎵 Film music: volume (all films)').listen()
  // each film's scene, everything for it in one place (its trigger, what is in it, what happens round it)
  const fTitle = fev.addFolder('🎬 Film titles (first time a film scene is found)')
  const fPol = fev.addFolder('🚂 The Polar Express')
  const fPolNut = fPol.addFolder('Nutcracker')
  const fPolGifts = fPol.addFolder('Falling gifts')
  const fPolTrain = fPol.addFolder('Far train, steam and ticket')
  const fWonka = fev.addFolder('🍫 Willy Wonka')
  const fWonkaCue = fWonka.addFolder('Trigger caption')
  const fWonkaSpiral = fWonka.addFolder('Globe spiral')
  const fWonkaTw = fWonka.addFolder('Oompa tornado')
  const fWonkaOompa = fWonka.addFolder('Oompa Loompas, hat, bar, gobstoppers')
  const fNes = fev.addFolder('📖 The NeverEnding Story')
  const fNesSign = fNes.addFolder('∞ sign on the glass')
  const fNesDetect = fNes.addFolder('∞ recognition')
  const fNesBook = fNes.addFolder('Book')
  const fNesOuro = fNes.addFolder('Ouroboros on the book')
  const fNesTitle = fNes.addFolder('Title on the book')
  const fNesDragon = fNes.addFolder('Dragon in the sky')
  const fNesCirclet = fNes.addFolder('Pearl circlet')
  const fNesSword = fNes.addFolder('Falling sword')
  const fNesSpires = fNes.addFolder('Stone spires + light')
  fNesSpires.add(SPIRES, 'side', 0.8, 3, 0.01).name('Spires: distance to the side')
  fNesSpires.add(SPIRES, 'z', -1.5, 1.5, 0.01).name('Spires: forward / back')
  fNesSpires.add(SPIRES, 'height', 0.5, 6, 0.01).name('Spires: height')
  fNesSpires.add(SPIRES, 'width', 0.1, 1.5, 0.01).name('Spires: width')
  fNesSpires.add(SPIRES, 'lean', -30, 30, 0.5).name('Spires: lean in (°)')
  fNesSpires.add(SPIRES, 'tone', -0.3, 0.6, 0.01).name('Spires: stone tone')
  fNesSpires.add(SPIRES, 'beam', 0, 3, 0.01).name('Light: strength')
  fNesSpires.add(SPIRES, 'beamWidth', 0.05, 1.5, 0.01).name('Light: width')
  fNesSpires.add(SPIRES, 'beamTop', 2, 15, 0.1).name('Light: starts at height')
  fNesSpires.add(SPIRES, 'beamFrom', -1, 1.5, 0.01).name('Light: fades out above globe centre')
  const fOz = fev.addFolder('🎩 Tin Man (Oz)')
  const fMel = fev.addFolder('🌙 Méliès (Le Voyage)')
  const fOther = fev.addFolder('🏠 Home Alone · Scrooge')
  const fSprites = fev.addFolder('🖼 Film backdrop sprites')
  for (const f of [fTitle, fPol, fWonka, fNes, fOz, fMel, fOther, fSprites]) f.close()
  fPol.add(xp, 'polarHits', 1, 8, 1).name('Knocks on the floor')
  fPol.add(xp, 'polarWindow', 1, 15, 0.5).name('…within (s)')
  fPol.add(xp, 'polarStraight', 0.1, 2, 0.05).name('Sideways ≤ × down')
  fPol.add(xp, 'polarLift', 0, 0.4, 0.01).name('Lift before knock')
  fPol.add({ go: () => xp.polarNow() }, 'go').name('▶ Polar Express arrives now')
  fWonka.add(xp, 'wonkaRounds', 1, 6, 1).name('Times the three chimes are played in order')
  fWonka.add({ go: () => xp.wonkaNow() }, 'go').name('▶ Willy Wonka now')
  fWonkaTw.add(OOMPA_TWIST, 'speed', 0, 20, 0.1).name('Speed round')
  fWonkaTw.add(OOMPA_TWIST, 'width', 0.3, 2, 0.01).name('Funnel width')
  fWonkaTw.add(OOMPA_TWIST, 'height', 0.3, 1.5, 0.01).name('Funnel height')
  fWonkaTw.add(OOMPA_TWIST, 'rise', 0, 5, 0.05).name('Carried up')
  fWonkaTw.add(OOMPA_TWIST, 'tumble', 0, 6, 0.05).name('Tumbling')
  fOz.add({ go: () => xp.ozNow() }, 'go').name('▶ Tin Man (Oz) now — no tornado')
  fMel.add({ go: () => xp.meliesNow() }, 'go').name('▶ Méliès (Rocket) now')
  fTitle.add({ go: () => xp.filmTitleNow() }, 'go').name('▶ film title of this scene: show')
  fTitle.add({ go: () => xp.filmTitle.forget() }, 'go').name('↺ film titles: forget which were found')
  fTitle.add(FILM_TITLE, 'always').name('Every time a scene comes (not only the first)')
  fTitle.add(FILM_TITLE, 'drift', 0, 0.8, 0.01).name('Shrinks from start to end (of its size)')
  fTitle.add(FILM_TITLE, 'rough', 0, 3, 0.05).name('Letters imperfect (0 clean … 3 rough)').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'spacing', 0, 0.6, 0.01).name('Letter spacing (of the letter size)').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'lineHeight', 0.8, 2, 0.01).name('Line height (of the letter size)').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'strike', 0.4, 5, 0.05).name('Strikes in over (s)')
  fTitle.add(FILM_TITLE, 'hold', 0.5, 6, 0.1).name('Held once lit (s)')
  fTitle.add(FILM_TITLE, 'out', 0.2, 4, 0.05).name('Goes over (s)')
  fTitle.add(FILM_TITLE, 'size', 0.03, 0.25, 0.005).name('Size (of the screen)')
  fTitle.add(FILM_TITLE, 'up', 0, 0.5, 0.005).name('Up from the bottom')
  fTitle.add(FILM_TITLE, 'sparks', 0, 600, 5).name('Sparks a second')
  fTitle.add(FILM_TITLE, 'corners').name('Corners round it').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'cornerLen', 0.2, 2.5, 0.01).name('Corners: arm length (of the letter size)').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'cornerPad', 0, 1.5, 0.01).name('Corners: gap from the lettering').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'cornerWeight', 0.008, 0.1, 0.001).name('Corners: line weight').onFinishChange(() => xp.filmTitleNow())
  fTitle.add(FILM_TITLE, 'cornerWhen', 0, 1, 0.01).name('Corners: come (0 first … 1 after the letters)').onFinishChange(() => xp.filmTitleNow())
  fNes.add({ go: () => xp.neverendingNow() }, 'go').name('▶ NeverEnding Story now (fog sign + flash)')
  fNesSign.add({ go: () => xp.fogReplay() }, 'go').name('↺ NeverEnding sign on the glass: replay (no flash)')
  fNesBook.add(NEVER_BOOK, 'size', 0.3, 2.5, 0.01).name('Size').onChange(() => NeverBook.placeAll())
  fNesBook.add(NEVER_BOOK, 'lift', 0, 1.2, 0.01).name('Height above the snow').onChange(() => NeverBook.placeAll())
  fNesBook.add(NEVER_BOOK, 'turn', -180, 180, 1).name('Turn (°)').onChange(() => NeverBook.placeAll())
  fNesBook.add(NEVER_BOOK, 'lean', -45, 45, 1).name('Lean back (°)').onChange(() => NeverBook.placeAll())
  fNesOuro.add(OUROBOROS, 'radius', 0.03, 0.15, 0.001).name('Ring size').onChange(() => Ouroboros.rebuild())
  fNesOuro.add(OUROBOROS, 'girth', 0.003, 0.02, 0.0005).name('Body thickness').onChange(() => Ouroboros.rebuild())
  fNesOuro.add(OUROBOROS, 'rise', 0, 0.03, 0.0005).name('Head over tail').onChange(() => Ouroboros.rebuild())
  fNesOuro.add(OUROBOROS, 'facets', 3, 12, 1).name('Facets round the body').onChange(() => Ouroboros.rebuild())
  fNesTitle.add(BOOK_TITLE, 'text').name('Title text (| = new line)').onFinishChange(() => EmbossedTitle.refresh())
  fNesTitle.add(BOOK_TITLE, 'size', 0.4, 1.6, 0.01).name('Letter size').onChange(() => EmbossedTitle.refresh())
  fNesTitle.add(BOOK_TITLE, 'down', 0, 0.22, 0.002).name('Down the board').onChange(() => EmbossedTitle.refresh())
  fNesTitle.add(BOOK_TITLE, 'depth', 1, 10, 0.5).name('Pressed depth (px)').onChange(() => EmbossedTitle.refresh())
  fNesTitle.add(BOOK_TITLE, 'relief', 0, 1, 0.01).name('Relief (shading of the press)').onChange(() => EmbossedTitle.refresh())
  fNesTitle.add(BOOK_TITLE, 'shine', 0, 3, 0.01).name('Gold glint').onChange(() => EmbossedTitle.refresh())
  fNesTitle.add(BOOK_TITLE, 'sharp', 2, 80, 1).name('Glint sharpness').onChange(() => EmbossedTitle.refresh())
  fNesOuro.add(OUROBOROS, 'up', -0.1, 0.15, 0.001).name('Up the board').onChange(() => Ouroboros.rebuild())
  fOz.add(OZ_BALLOONS, 'count', 0, 3, 1).name('How many')
  fOz.add(OZ_BALLOONS, 'size', 0.02, 0.3, 0.005).name('Size (the nearest)')
  fOz.add(OZ_BALLOONS, 'high', 0.3, 0.95, 0.01).name('Height in the sky')
  fOz.add(OZ_BALLOONS, 'speed', 0, 0.08, 0.001).name('Drift (widths a second)')
  fOz.add(OZ_BALLOONS, 'bob', 0, 0.05, 0.001).name('Bob')
  fOz.add(OZ_BALLOONS, 'tone', 0, 1.2, 0.01).name('Tone (of the mist)')
  fNesDragon.add(SKY_RIDER, 'size', 0.02, 0.25, 0.005).name('Size (far end)')
  fNesDragon.add(SKY_RIDER, 'near', 1, 3, 0.05).name('Bigger at the near end ×')
  fNesDragon.add(SKY_RIDER, 'speed', 0.005, 0.15, 0.005).name('Laps a second')
  fNesDragon.add(SKY_RIDER, 'high', 0.3, 0.95, 0.01).name('Height in the sky')
  fNesDragon.add(SKY_RIDER, 'dip', 0, 0.3, 0.005).name('Lower at the near end')
  fNesDragon.add(SKY_RIDER, 'span', 0, 1.2, 0.01).name('Side to side')
  fNesDragon.add(SKY_RIDER, 'blur', 0, 4, 0.05).name('Blur')
  fNesDragon.add(SKY_RIDER, 'tone', 0, 1.2, 0.01).name('Tone (of the mist)')
  fNesDragon.add(SKY_RIDER, 'wave', 0, 0.12, 0.002).name('Body ripple')
  fNesCirclet.add(CIRCLET, 'pearl', 0.004, 0.03, 0.0005).name('Pearl size').onChange(() => xp.circlet.rebuild())
  fNesCirclet.add(CIRCLET, 'band', 20, 85, 0.5).name('Band (° down from the top)').onChange(() => xp.circlet.rebuild())
  fNesCirclet.add(CIRCLET, 'tip', -30, 45, 0.5).name('Tipped down at the front (°)').onChange(() => xp.circlet.rebuild())
  fNesCirclet.add(CIRCLET, 'strands', 60, 180, 1).name('Strands end at the back (°)').onChange(() => xp.circlet.rebuild())
  fNesCirclet.add(CIRCLET, 'drop', 0.02, 0.2, 0.002).name('Drop pearl length').onChange(() => xp.circlet.rebuild())
  fNesSword.add({ go: () => FallingSword.replay() }, 'go').name('↺ NeverEnding sword: drop again')
  fNesSword.add(SWORD, 'x', -3, 3, 0.01).name('Left/right of the globe')
  fNesSword.add(SWORD, 'z', -3, 3, 0.01).name('Back/front of the globe')
  fNesSword.add(SWORD, 'size', 0.5, 4, 0.05).name('Size')
  fNesSword.add(SWORD, 'height', 0.5, 8, 0.1).name('Falls from (height)')
  fNesSword.add(SWORD, 'gravity', 1, 30, 0.1).name('Gravity')
  fNesSword.add(SWORD, 'tumble', 0, 2, 0.01).name('Tumble as it falls')
  fNesSword.add(SWORD, 'sink', 0, 0.2, 0.005).name('Point into the floor')
  fNesSword.add(SWORD, 'turn', -180, 180, 1).name('Turn (°)')
  fNesSword.add(SWORD, 'delay', 0, 6, 0.1).name('Wait before it falls (s)')
  fNesSword.add(SWORD, 'quiver', 0, 3, 0.05).name('Quiver when it strikes')
  fNesBook.add(NEVER_BOOK, 'bob', 0, 0.15, 0.005).name('Bob (height)')
  fNesBook.add(NEVER_BOOK, 'sway', 0, 30, 0.5).name('Sway (°)')
  fNesSign.add(NES_SMOKE, 'fill', 0, 1, 0.01).name('White smoke in the globe while it is written')
  fNesSign.add(FOG_SIGN, 'size', 0.4, 1.8, 0.01).name('Width')
  fNesSign.add(FOG_SIGN, 'thick', 0.01, 0.2, 0.005).name('Finger line width')
  fNesSign.add(FOG_SIGN, 'hand', 0, 2, 0.01).name('Unsteady hand')
  fNesSign.add(FOG_SIGN, 'ink', 0, 1, 0.01).name('Brightness')
  fNesSign.add(FOG_SIGN, 'glow', 0, 30, 0.5).name('Glow (px)')
  fNesSign.add(FOG_SIGN, 'draw', 0.3, 30, 0.1).name('Drawing time (s)')
  fNesSign.add(FOG_SIGN, 'hold', 0, 4, 0.05).name('Held drawn before the flash (s)')
  fNesSign.add(FOG_SIGN, 'lat', -0.6, 0.6, 0.01).name('Up/down on the glass')
  fNesSign.add(FOG_SIGN, 'dots', 100, 3000, 10).name('Points it is drawn with (on next show)')
  fNesSign.add(FOG_SIGN, 'dotSize', 0.1, 1.5, 0.01).name('Point size (of the line width)')
  fNesSign.add(FOG_SIGN, 'fill', 0, 1, 0.01).name('Solid fill under the points')
  fNesSign.add(FOG_SIGN, 'dust', 0, 300, 1).name('Dust motes a second')
  { // (a readout of the NeverEnding sequence, to see what happens when it is drawn)
    const hud = document.createElement('div')
    hud.className = 'nes-hud'
    Object.assign(hud.style, { position: 'fixed', left: '8px', bottom: '90px', zIndex: '99', font: '11px monospace', color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '4px 6px', pointerEvents: 'none', whiteSpace: 'pre' })
    document.body.appendChild(hud)
    setInterval(() => {
      const x = xp as any
      hud.textContent = `∞ ${x.infinity.info}\n∞ nes ${x.nesT.toFixed(2)}  phase ${x.phase} storm ${x.storm.toFixed(2)}  drawing ${x.signDrawing}  scene ${x.cfg.scene}  blind ${x.post.blind.value.toFixed(2)}`
    }, 100)
  }
  fNesDetect.add(INFINITY, 'window', 1, 8, 0.1).name('Seconds of drawing looked at')
  fNesDetect.add(INFINITY, 'minLoop', 0.03, 0.4, 0.01).name('Smallest loop (radii)')
  fNesDetect.add(INFINITY, 'sizeRatio', 1.2, 6, 0.1).name('Loops may differ ×')
  fNesDetect.add(INFINITY, 'flat', 0.5, 4, 0.05).name('Lying flat ×')
  fNesDetect.add(INFINITY, 'close', 0.05, 0.4, 0.01).name('Closing distance (radii)')
  fNesDetect.add(INFINITY, 'corner', 45, 120, 1).name('Corner limit (°, higher = more forgiving)')
  fNesDetect.add(INFINITY, 'shape', 0.1, 0.5, 0.005).name('Shape tolerance (higher = more forgiving)')
  {
    const re = () => xp.sky.spriteShuffle(xp.sky.spriteSet)
    fSprites.add(WONKA_SPRITES, 'scale', 0.3, 2, 0.01).name('Size').onFinishChange(re)
    fSprites.add(WONKA_SPRITES, 'sink', -0.05, 0.08, 0.001).name('Feet sunk into the snow').onFinishChange(re)
    fSprites.add(WONKA_SPRITES, 'gap', 0, 0.6, 0.01).name('Clear middle').onFinishChange(re)
    fSprites.add(xp.sky.spriteBlur, 'value', 0, 4, 0.05).name('Blur')
    for (const [k, label] of [['front', 'front (darkest)'], ['mid', 'middle'], ['bg', 'back (palest)']] as const) {
      fSprites.add(SPRITE_LAYERS[k], 'from', 0.1, 4, 0.05).name(`${label}: size from (×)`).onFinishChange(re)
      fSprites.add(SPRITE_LAYERS[k], 'to', 0.1, 4, 0.05).name(`${label}: size to (×)`).onFinishChange(re)
      fSprites.add(SPRITE_LAYERS[k], 'tone', 0, 1, 0.01).name(`${label}: tone`).onFinishChange(re)
    }
    fSprites.add({ shuffle: re }, 'shuffle').name('New backdrop')
  }
  fWonkaSpiral.add(WONKA_SPIRAL, 'speed', -2, 2, 0.01).name('Spin speed (turns a second)')
  fPolNut.add(NUTCRACKER, 'x', -5, 5, 0.01).name('Left/right of the globe')
  fPolNut.add(NUTCRACKER, 'z', -5, 5, 0.01).name('Back/front of the globe')
  fPolNut.add(NUTCRACKER, 'size', 0.3, 6, 0.01).name('Height')
  fPolNut.add(NUTCRACKER, 'turn', -180, 180, 1).name('Turn (°)')
  fPolNut.add(NUTCRACKER, 'bright', 0.1, 1.5, 0.01).name('Brightness')
  fPolNut.add(NUTCRACKER, 'snaps', 0, 30, 0.5).name('Jaw snaps a minute')
  fPolGifts.add({ go: () => xp.gifts.replay() }, 'go').name('↺ Polar Express gifts: drop again')
  fPolGifts.add(GIFTS, 'min', 1, 10, 1).name('Fewest')
  fPolGifts.add(GIFTS, 'max', 1, 12, 1).name('Most')
  fPolGifts.add(GIFTS, 'size', 0.5, 6, 0.05).name('Size (on next drop)')
  fPolGifts.add(GIFTS, 'bright', 0.1, 1.5, 0.01).name('Brightness')
  fPolGifts.add(GIFTS, 'near', 0.9, 5, 0.01).name('Nearest to the globe')
  fPolGifts.add(GIFTS, 'far', 1, 7, 0.01).name('Farthest from the globe')
  fPolGifts.add(GIFTS, 'delay', 0, 6, 0.1).name('Wait before the first (s)')
  fPolGifts.add(GIFTS, 'gap', 0, 2, 0.05).name('Between them (s)')
  fPolGifts.add(GIFTS, 'height', 1, 8, 0.1).name('Fall from (height)')
  fPolGifts.add(GIFTS, 'gravity', 1, 30, 0.1).name('Gravity')
  fPolGifts.add(GIFTS, 'bounce', 0, 0.8, 0.01).name('Bounce')
  fPolGifts.add(GIFTS, 'grip', 0, 1.2, 0.01).name('Grip on the floor')
  fPolGifts.add(GIFTS, 'nudge', 0, 3, 0.05).name('Pushed by the pointer')
  fPolGifts.add(GIFTS, 'ballMass', 0.05, 5, 0.05).name('Weight of a Christmas ball to them')
  fWonkaSpiral.add(WONKA_SPIRAL, 'storm', 1, 30, 0.5).name('Faster in the tornado ×')
  fWonkaSpiral.add(WONKA_SPIRAL, 'turns', 1, 8, 0.1).name('Turns')
  fWonkaSpiral.add(WONKA_SPIRAL, 'light', 0, 1, 0.01).name('Light band')
  fWonkaSpiral.add(WONKA_SPIRAL, 'dark', 0, 1, 0.01).name('Dark band')
  fWonkaCue.add(WONKA_CUE, 'hold', 0.5, 6, 0.1).name('Caption held (s)')
  fWonkaCue.add(WONKA_CUE, 'dust', 0, 400, 10).name('Caption dust')
  fWonkaCue.add(WONKA_CUE, 'size', 0.5, 2, 0.05).name('Caption size')
  fWonkaCue.add({ cue: () => xp.wonkaCuePreview(0) }, 'cue').name('Preview line 1')
  fWonkaCue.add({ cue: () => xp.wonkaCuePreview(1) }, 'cue').name('Preview line 2')
  fWonkaOompa.add(xp, 'wonkaHatSize', 0.5, 2, 0.01).name('Top hat size')
  fWonkaOompa.add(xp, 'wonkaHatSide', -60, 60, 0.5).name('Top hat: round to the side (°, + right)')
  fWonkaOompa.add(xp, 'wonkaHatTilt', -40, 40, 0.5).name('Top hat: tipped over more (°)')
  fWonkaOompa.add(xp, 'wonkaHatTurn', -180, 180, 1).name('Top hat: turned (°)')
  fWonkaOompa.add(xp, 'wonkaHatBack', -30, 30, 0.5).name('Top hat: tipped back (°)')
  fWonkaOompa.add(WONKA_BAR, 'size', 0.3, 1.6, 0.01).name('Chocolate bar size')
  fWonkaOompa.add(OOMPAS, 'count', 0, 7, 1).name('Oompa Loompas').onFinishChange(() => xp.rebuildScene())
  fWonkaOompa.add(OOMPAS, 'size', 0.06, 0.5, 0.005).name('Oompa Loompa size')
  fWonkaOompa.add(OOMPAS, 'tempo', 40, 200, 1).name('Oompa Loompa sway tempo (beats a minute)')
  fWonkaOompa.add(OOMPAS, 'inset', -0.1, 0.3, 0.005).name('Oompa Loompa inset from rim')
  fWonkaOompa.add(OOMPAS, 'depth', -0.5, 0.6, 0.01).name('Oompa Loompa depth (toward us)')
  fWonkaOompa.add(GOBS, 'count', 5, 40, 1).name('Gobstoppers on the floor (next time)')
  fWonkaOompa.add(GOBS, 'fall', 0.3, 2, 0.05).name('Gobstoppers fall (× gravity)')
  fWonkaOompa.add(GOBS, 'size', 0.5, 2, 0.01).name('Gobstopper size (next time)')
  fPol.add(xp, 'hatSize', 0.5, 2, 0.01).name('Conductor\'s cap: size')
  const fGem = fOz.addFolder('Falling emeralds')
  fGem.add({ go: () => xp.emeralds.replay() }, 'go').name('↺ Emeralds: drop again')
  fGem.add(EMERALDS, 'min', 1, 48, 1).name('Fewest')
  fGem.add(EMERALDS, 'max', 1, 48, 1).name('Most')
  fGem.add(EMERALDS, 'size', 0.3, 4, 0.05).name('Size (on next drop)')
  fGem.add(EMERALDS, 'bright', 0.1, 2, 0.01).name('Brightness')
  fGem.add(EMERALDS, 'near', 0.9, 5, 0.01).name('Nearest to the globe')
  fGem.add(EMERALDS, 'far', 1, 7, 0.01).name('Farthest from the globe')
  fGem.add(EMERALDS, 'delay', 0, 6, 0.1).name('Wait before the first (s)')
  fGem.add(EMERALDS, 'gap', 0, 0.5, 0.005).name('Between them (s)')
  fGem.add(EMERALDS, 'height', 1, 8, 0.1).name('Fall from (height)')
  fGem.add(EMERALDS, 'gravity', 1, 30, 0.1).name('Gravity')
  fGem.add(EMERALDS, 'bounce', 0, 0.9, 0.01).name('Bounce')
  fGem.add(EMERALDS, 'grip', 0, 1.2, 0.01).name('Grip on the floor')
  fGem.add(EMERALDS, 'nudge', 0, 3, 0.05).name('Pushed by the pointer')
  fGem.add(EMERALDS, 'ballMass', 0.05, 5, 0.05).name('Weight of a Christmas ball to them')
  const fBrick = fOz.addFolder('Brick road on the floor')
  const relay = () => xp.bricks.rebuild(xp.globe.group.position)
  fBrick.add(BRICKS, 'long', 0.08, 1.2, 0.005).name('Brick length (across)').onFinishChange(relay)
  fBrick.add(BRICKS, 'deep', 0.04, 0.6, 0.005).name('Brick depth (along)').onFinishChange(relay)
  fBrick.add(BRICKS, 'height', 0.005, 0.2, 0.001).name('Brick height').onFinishChange(relay)
  fBrick.add(BRICKS, 'gap', 0, 0.06, 0.001).name('Mortar gap').onFinishChange(relay)
  fBrick.add(BRICKS, 'uneven', 0, 0.05, 0.001).name('Laid unevenly (up and down)').onFinishChange(relay)
  fBrick.add(BRICKS, 'tip', 0, 0.2, 0.002).name('Tipped').onFinishChange(relay)
  fBrick.add(BRICKS, 'clear', 0, 2, 0.01).name('Left clear round the base').onFinishChange(relay)
  fBrick.add(BRICKS, 'warm', 0, 1, 0.01).name('Yellow (0 grey … 1)')
  fBrick.add(BRICKS, 'vary', 0, 1, 0.01).name('Each brick its own tone')
  fBrick.add(BRICKS, 'bright', 0, 3, 0.01).name('Brightness')
  const fGore = fOz.addFolder('Balloon stripes on the glass')
  fGore.add(OZ_GORES, 'count', 2, 40, 1).name('Stripes (lit ones; a dark one after each)')
  fGore.add(OZ_GORES, 'duty', 0.05, 0.95, 0.01).name('Lit stripe width (of each pair)')
  fGore.add(OZ_GORES, 'light', 0, 1, 0.01).name('Lit tone')
  fGore.add(OZ_GORES, 'dark', 0, 1, 0.01).name('Dark tone')
  fGore.add(OZ_GORES, 'soft', 0, 0.2, 0.001).name('Edge softness')
  fGore.add(OZ_GORES, 'spin', -0.2, 0.2, 0.001).name('Turning (turns a second)')
  fGore.add(OZ_GORES, 'lean', -1, 1, 0.01).name('Lean as they run up')
  fOz.add(TIN_HEART, 'up', 0.04, 0.34, 0.005).name('Tin Man heart: height up the chest').onFinishChange(() => xp.rebuildScene())
  fOz.add(TIN_HEART, 'round', -60, 60, 0.5).name('Tin Man heart: round from the middle (°)').onFinishChange(() => xp.rebuildScene())
  fOz.add(TIN_HEART, 'size', 0.4, 2.5, 0.01).name('Tin Man heart: size').onFinishChange(() => xp.rebuildScene())
  fOz.add(xp, 'witchSize', 0.5, 2, 0.01).name('Witch\'s hat: size')
  fOz.add(xp, 'witchHatSide', -60, 60, 0.5).name('Witch\'s hat: round to the side (°, + right)')
  fOz.add(xp, 'witchHatTilt', -40, 40, 0.5).name('Witch\'s hat: tipped over more (°)')
  fOz.add(xp, 'witchHatTurn', -180, 180, 1).name('Witch\'s hat: turned (°)')
  fOz.add(xp, 'witchHatBack', -30, 30, 0.5).name('Witch\'s hat: tipped back (°)')
  {
    const ff = fPol.addFolder('Festoons of lights in the globe')
    const re = () => xp.rebuildScene()
    ff.add(FESTOON, 'swags', 3, 12, 1).name('loops').onFinishChange(re)
    ff.add(FESTOON, 'bulbs', 3, 24, 1).name('lamps per loop').onFinishChange(re)
    ff.add(FESTOON, 'ring', 0.3, 0.85, 0.01).name('ring radius').onFinishChange(re)
    ff.add(FESTOON, 'height', 0.2, 0.8, 0.01).name('height').onFinishChange(re)
    ff.add(FESTOON, 'sag', 0, 0.4, 0.01).name('sag').onFinishChange(re)
    ff.add(FESTOON, 'star', 0.02, 0.15, 0.005).name('star size').onFinishChange(re)
  }
  fPol.add(xp, 'polarSwap', 0.5, 8, 0.05).name('Trigger to scene change (s)')
  fPolTrain.add(xp, 'trainSpeed', 0.1, 2, 0.01).name('Far train speed')
  fPolTrain.add(xp, 'trainShake', 0, 3, 0.05).name('Ground shake as it passes')
  fPolTrain.add(xp.sky.trainY, 'value', 0.05, 0.8, 0.005).name('Far train height')
  fPolTrain.add(xp.sky.trainSize, 'value', 0.05, 0.8, 0.005).name('Far train size')
  fPolTrain.add(xp.sky.trainTone, 'value', 0, 1, 0.01).name('Far train darkness (lower = darker)')
  fPolTrain.add(FOIL.reflect, 'value', 0, 1.5, 0.01).name('Ticket foil, reflection')
  fPolTrain.add(FOIL.holo, 'value', 0, 2, 0.01).name('Ticket foil, holographic sheen')
  fPolTrain.add(FOIL.shine, 'value', 0, 3, 0.01).name('Ticket foil, highlights')
  fPolTrain.add(FOIL.relief, 'value', 0, 2, 0.01).name('Ticket foil, emboss (tiny normal map)')
  fPolTrain.add(xp.world.dryIceThick, 'value', 0, 1.5, 0.01).name('Steam thickness')
  fPolTrain.add(xp.world.dryIceHeight, 'value', 0.2, 3, 0.01).name('Steam puff size')
  fOther.add({ go: () => xp.homeAloneNow() }, 'go').name('▶ Home Alone now')
  fOther.add(xp, 'homeAway', 0.5, 60, 0.5).name('Home Alone: seconds away from the tab (from the House only)')
  fOther.add(BATTLE_MAP, 'left', 0, 0.5, 0.005).name('Home Alone battle plan: left edge')
  fOther.add(BATTLE_MAP, 'right', 0.5, 1, 0.005).name('Home Alone battle plan: right edge')
  fOther.add(BATTLE_MAP, 'bottom', -1, 0.6, 0.01).name('Home Alone battle plan: bottom')
  fOther.add(BATTLE_MAP, 'top', 0.2, 1, 0.01).name('Home Alone battle plan: top')
  fOther.add(BATTLE_MAP, 'paper', 0, 10, 0.05).name('Home Alone battle plan: paint lightness (0 black)')
  fOther.add(BATTLE_MAP, 'cut', 0.3, 1, 0.01).name('Home Alone battle plan: paper cut away above (lightness)')
  fOther.add(FEATHERS, 'count', 0, 120, 1).name('Home Alone feathers: how many (next time)')
  fOther.add(FEATHERS, 'delay', 0, 15, 0.1).name('Home Alone feathers: start falling after (s, next time)')
  fOther.add(FEATHERS, 'sizeMin', 0.3, 6, 0.05).name('Home Alone feathers: smallest size')
  fOther.add(FEATHERS, 'sizeMax', 0.3, 6, 0.05).name('Home Alone feathers: biggest size')
  fOther.add(FEATHERS, 'fall', 0.05, 1.5, 0.01).name('Home Alone feathers: falling speed')
  fOther.add(FEATHERS, 'flutter', 0, 3, 0.05).name('Home Alone feathers: sway as they fall')
  fOther.add(FEATHERS, 'fanX', -3, 3, 0.01).name('Home Alone fan: side')
  fOther.add(FEATHERS, 'fanZ', -1.5, 1.5, 0.01).name('Home Alone fan: forward / back')
  fOther.add(FEATHERS, 'fanSize', 0.3, 5, 0.01).name('Home Alone fan: size')
  fOther.add(FEATHERS, 'sweep', 0, 80, 1).name('Home Alone fan: head swings each way (°)')
  fOther.add(FEATHERS, 'blow', 0, 8, 0.05).name('Home Alone fan: how hard it blows')
  fOther.add(FEATHERS, 'reach', 0.5, 5, 0.05).name('Home Alone fan: how far its wind reaches')
  fOther.add({ go: () => { xp.feathers.on = !xp.feathers.on } }, 'go').name('▶ Home Alone fan: on / off')
  fOther.add({ go: () => xp.dropCans() }, 'go').name('▶ Home Alone paint cans: let go (as a window shake)')
  fOther.add(PAINT_CANS, 'drop', 1, 5, 0.01).name('Paint cans: hung from how high')
  fOther.add(PAINT_CANS, 'spread', 0, 1.5, 0.01).name('Paint cans: how far out from the middle (each side)')
  fOther.add(PAINT_CANS, 'behind', -1, 1.5, 0.01).name('Paint cans: how far behind the globe they swing')
  fOther.add(CAN_SHAKE, 'swing', 5, 80, 1).name('Paint cans: window shake, each swing at least (px)')
  fOther.add(CAN_SHAKE, 'turns', 1, 6, 1).name('Paint cans: window shake, turns it takes')
  fOther.add(PAINT_CANS, 'swing', 0, 120, 1).name('Paint cans: start of the swing, out to the side (°)')
  fOther.add(PAINT_CANS, 'rope', 1, 5, 0.01).name('Paint cans: rope length')
  fOther.add(PAINT_CANS, 'size', 0.3, 3, 0.01).name('Paint cans: size')
  fOther.add(PAINT_CANS, 'bounce', 0, 1, 0.01).name('Paint cans: bounce off the glass')
  fOther.add(PAINT_CANS, 'damping', 0, 2, 0.01).name('Paint cans: swing dies away')
  fOther.add(PAINT_CANS, 'hit', 0, 3, 0.05).name('Paint cans: how hard they knock the globe')
  fOther.add(HOME_SHADOWS.often, 'value', 0.02, 0.5, 0.005).name('Home Alone: how often someone passes (each floor)')
  fOther.add(HOME_SHADOWS.dark, 'value', 0, 1, 0.01).name('Home Alone: shadow darkness')
  fOther.add(HOME_SHADOWS.wild, 'value', 0, 3, 0.05).name('Home Alone: how brisk they are')
  fOther.add(HOUSE, 'size', 0.6, 2, 0.01).name('The House: size (next time it is built)')
  fOther.add(HOUSE, 'back', -0.4, 0.3, 0.01).name('The House: forward / back (next time)')
  fOther.add(HOUSE, 'lights', 0, 1, 0.01).name('The House: share of lights lit (next time)')
  fOther.add(xp, 'scroogeVisits', 1, 6, 1).name('Scrooge: idle smoke visit no.')
  const ftw = fOz.addFolder('Tornado → Oz (scroll sideways)')
  ftw.add({ go: () => xp.tornadoNow() }, 'go').name('▶ snow tornado → Oz')
  ftw.add(xp, 'twistAfter', 0.5, 6, 0.1).name('tornado: spin for (s)')
  ftw.add(xp, 'twistSpeed', 0.1, 3, 0.05).name('tornado: at least this fast (turns a second)')
  { const read = { now: '' }; const c = ftw.add(read, 'now').name('globe turning now').disable()
    setInterval(() => { read.now = `${Math.abs(xp.spinTurns).toFixed(2)} turns/s · fast for ${xp.spinFastSecs.toFixed(1)} s`; c.updateDisplay() }, 150) }
  ftw.add(xp, 'twistSettle', 0.3, 4, 0.1).name('tornado: settle after (s)')
  ftw.add(xp, 'twistGravity', 2, 20, 0.1).name('tornado: how hard things fall')
  ftw.add(xp, 'twistBounce', 0, 0.7, 0.01).name('tornado: globe bounce')
  const ftin = ftw.addFolder('Tin Man (material)')
  ftin.add(TIN.reflect, 'value', 0, 1.5, 0.01).name('Tin Man: reflection')
  ftin.add(TIN.base, 'value', 0, 0.6, 0.005).name('Tin Man: dull grey under it')
  ftin.add(TIN.brightness, 'value', 0, 2, 0.01).name('Tin Man: brightness')
  ftin.add(TIN.shine, 'value', 0, 3, 0.01).name('Tin Man: highlights')
  ftin.add(TIN.dents, 'value', 0, 3, 0.01).name('Tin Man: dents')
  ftin.add(TIN.brushed, 'value', 0, 2, 0.01).name('Tin Man: brushed streaks')
  ftin.add(TIN.tarnish, 'value', 0, 1, 0.01).name('Tin Man: tarnish')

  const fro = fMel.addFolder('Moon rocket (hold the moon)')
  fro.add({ go: () => { xp.moonAlways = true; xp.sky.shootMoon() } }, 'go').name('▶ fire the capsule at the moon now')
  const frk = fro.addFolder('Rocket and launch')
  frk.add(ROCKET, 'slide', -0.05, 0.45, 0.005).name('rocket: position along its ramp').onChange(() => placeRocket(xp.globe.contents))
  frk.add(xp, 'aimTime', 0.5, 8, 0.05).name('launch: seconds to hold on the moon')
  frk.add(xp, 'enginePower', 0, 30, 0.1).name('blast: strength')
  frk.add(xp.snow.jetArea, 'value', 0.3, 3, 0.01).name('blast: area (width and height)')
  frk.add(xp.snow.jetReach, 'value', 0.2, 3, 0.01).name('blast: reach along the ground')
  frk.add(xp.snow.jetSwirl, 'value', 0, 1, 0.01).name('blast: carries the snow round the globe')
  const fmh = fro.addFolder('While the moon is held')
  fmh.add(xp, 'holdGlow', 0, 1, 0.01).name('moon held: light behind it')
  fmh.add(xp, 'holdSurge', 0, 2, 0.01).name('moon held: flicker over the whole picture')
  fmh.add(xp, 'stormCurve', 0.5, 8, 0.1).name('moon held: how late the storm comes on')
  fmh.add(xp.moonStorm, 'wind', 0, 8, 0.05).name('moon held: wind speed')
  fmh.add(xp.moonStorm, 'gust', 0, 0.9, 0.01).name('moon held: gusts')
  fmh.add(xp.moonStorm, 'fall', 0, 2, 0.01).name('moon held: fall speed')
  fmh.add(xp.moonStorm, 'swirl', 0, 3, 0.01).name('moon held: weave')
  fmh.add(xp.moonStorm, 'streak', 0, 1.5, 0.01).name('moon held: streaks')
  fmh.add(xp.moonStorm, 'veils', 0, 1.5, 0.01).name('moon held: snow veils')
  {
    const fcr = fro.addFolder('Moon floor (craters on the ground)')
    fcr.add(xp.craters.big, 'value', 1, 15, 0.1).name('big craters: how many across')
    fcr.add(xp.craters.small, 'value', 4, 40, 0.5).name('small craters: how many across')
    fcr.add(xp.craters.depth, 'value', 0, 1.5, 0.01).name('bowls: how deep')
    fcr.add(xp.craters.empty, 'value', 0, 0.95, 0.01).name('places with no crater')
    fcr.add(xp.craters.rim, 'value', 0, 0.5, 0.005).name('rims: how high')
    fcr.add(xp.craters.glow, 'value', 0, 1.5, 0.01).name('lit walls: light of their own (dark foreground)')
    fcr.add(xp.craters.lift, 'value', 0, 0.3, 0.005).name('moon floor: paler than snow by')
  }
  const fcap = fro.addFolder('Capsule and struck moon')
  fcap.add(xp.sky.shotTone, 'value', 0, 0.3, 0.002).name('capsule in flight: black … grey')
  fcap.add(xp.sky, 'shotTime', 0.2, 4, 0.05).name('capsule: seconds to reach the moon')
  fcap.add(xp, 'impactShake', 0, 3, 0.05).name('capsule strikes: shake of the picture')
  fcap.add(xp.sky, 'struckTime', 0.2, 6, 0.05).name('struck moon: seconds to reveal')
  fcap.add(xp.sky.struckFlat, 'value', 0, 1, 0.01).name('struck moon: flat (as painted … two tones)')
  fcap.add(xp.sky.struckSoft, 'value', 0, 4, 0.05).name('struck moon: out of focus')
  fcap.add(xp.sky.struckDark, 'value', 0, 0.6, 0.005).name('struck moon: grey of the darks')
  fcap.add(xp.sky.struckLight, 'value', 0.2, 1.3, 0.01).name('struck moon: grey of the lights')
  const ffi = fro.addFolder('Film frame and title')
  ffi.add(xp, 'frameTime', 0.1, 6, 0.05).name('film frames: seconds to grow in')
  ffi.add(xp.post.cardSize, 'value', 0.5, 3, 0.01).name('film frame: size')
  const relayCard = () => xp.globe.contents.traverse((o) => o.userData.layout?.())
  ffi.add(TITLE_CARD, 'layers', 1, 15, 1).name('film frame: layers').onChange(relayCard)
  ffi.add(TITLE_CARD, 'gap', 0, 0.25, 0.002).name('film frame: distance between layers').onChange(relayCard)
  ffi.add(xp.post.cardTone, 'value', 0, 1.6, 0.01).name('film frame: card brightness (0 = black)')
  ffi.add(xp.post.cardStroke, 'value', 0, 10, 0.1).name('film frame: drawn line, width')
  ffi.add(xp.post.cardStrokeTone, 'value', 0, 1.5, 0.01).name('film frame: drawn line, black … white')
  ffi.add(xp.post.cardWeave, 'value', 0, 1.5, 0.01).name('film frame: weave and flicker')
  ffi.add(xp, 'titleTime', 0.1, 8, 0.05).name('film title: seconds to arrive')
  ffi.add(TITLE_TEXT.y, 'value', 0.25, 0.9, 0.005).name('film title: height')
  ffi.add(TITLE_TEXT, 'layers', 1, 15, 1).name('film title: layers').onChange(relayCard)
  ffi.add(TITLE_TEXT, 'gap', 0, 0.25, 0.002).name('film title: distance between layers').onChange(relayCard)

  const fey = fev.addFolder('Eyes in the fog')
  fey.add({ go: () => xp.showEyes() }, 'go').name('▶ one pair of eyes now')
  fey.add({ go: () => xp.catchEyes() }, 'go').name('▶ eyes caught')
  fey.add(xp.post.eyeFar, 'value', 0, 0.6, 0.005).name('eyes on far trees: lift above the tree')
  fey.add(xp.post.duskLeft, 'value', 0.05, 1, 0.01).name('eyes caught: scene brightness')
  fey.add(xp.post.duskBack, 'value', 0.1, 1, 0.01).name('eyes caught: backdrop darker than the rest')

  const fs = fev.addFolder('Idle smoke (after stillness)')
  fs.add({ play: () => xp.playSeance() }, 'play').name('▶ play it now')
  fs.add(xp, 'seanceLock').name('lock: keep it on screen')
  fs.add(xp, 'idleWait', 3, 120, 1).name('seconds of stillness before it comes')
  const fss = fs.addFolder('Smoke')
  fss.add(xp.spectre.amount, 'value', 0, 1, 0.01).name('smoke: how much of the glass it covers')
  fss.add(xp.spectre.rim, 'value', 0.4, 1, 0.01).name('smoke: how far out to the rim')
  fss.add(xp.spectre.turn, 'value', 0, 4, 0.01).name('smoke: turns per minute')
  fss.add(xp.spectre.glow, 'value', 0.2, 3, 0.01).name('smoke: light inside it')
  const fsw = fs.addFolder('3D word')
  fsw.add(xp.spectre.ink, 'value', 0, 1, 0.01).name('3D word: how much darker than the smoke')
  fsw.add(xp.spectre.wordSize, 'value', 1, 6, 0.01).name('3D word: size (smaller number = bigger)')
  fsw.add(xp.spectre.wordBulge, 'value', 0, 0.99, 0.01).name('3D word: how much the ball bends it')
  fsw.add(xp.spectre.wordDepth, 'value', -2, 3, 0.01).name('3D word: depth (0 middle, 1 glass front, more = pops out)')

  // ── the picture as a whole ──
  const f4 = gui.addFolder('🎞 Picture (post)')
  const f4t = f4.addFolder('Tone')
  // mood values: the sliders edit the active mood preset, which the renderer eases toward
  const moodKeys = [['contrast', 0, 1.5, 0], ['grain', 0, 0.6, 0.015], ['vig', 0, 1, 0.4],
    ['haze', 0, 2, 0.32], ['shafts', 0, 1, 0], ['fog', 0, 1.5, 0], ['bank', 0, 1.5, 0], ['spot', 0, 3, 0], ['glowI', 0, 2, 0.5], ['bloom', 0, 1.5, 0.4]] as const
  const mood: Record<string, number> = {}
  const f4l = f4.addFolder('Light and fog')
  for (const [k, lo, hi, def] of moodKeys) {
    Object.defineProperty(mood, k, {
      get: () => (xp.sky.target[k] as number | undefined) ?? def,
      set: (v: number) => ((xp.sky.target as unknown as Record<string, number>)[k] = v),
      enumerable: true,
    })
    const into = ['contrast', 'grain', 'vig', 'bloom'].includes(k) ? f4t : f4l
    into.add(mood, k, lo, hi, 0.005).name({ sat: 'saturation', vig: 'vignette', haze: 'backlight in globe', shafts: 'light rays', fog: 'backdrop fog', bank: 'lit snow banks', spot: 'light pool behind globe', glowI: 'backlight behind globe' }[k as string] ?? k).listen()
  }
  f4t.add(xp.post.grainFps, 'value', 0, 30, 1).name('grain animation (changes per second)')
  const f4p = f4.addFolder('Painted look')
  f4p.add(xp.post.brush, 'value', 0, 2.5, 0.01).name('brush strokes (painted look)')
  f4p.add(xp.post.brushDarks, 'value', 0, 1, 0.01).name('brush strokes: whole scene … only darks')
  const f4d = f4.addFolder('Film dirt')
  f4d.add(xp.dirtBase, 'dirt', 0, 2, 0.01).name('dirt: specks and hairs')
  f4d.add(xp.dirtBase, 'smudge', 0, 1.5, 0.01).name('dirt: smudged tone')
  f4d.add(xp.dirtBase, 'size', 0.3, 3, 0.01).name('dirt: size')
  const f4m = f4d.addFolder('Méliès: the dirt of a running film')
  f4m.add(xp.dirtMelies, 'dirt', 0, 2, 0.01).name('Méliès dirt: specks and hairs')
  f4m.add(xp.dirtMelies, 'smudge', 0, 1.5, 0.01).name('Méliès dirt: smudged tone')
  f4m.add(xp.dirtMelies, 'size', 0.3, 3, 0.01).name('Méliès dirt: size')

  copyCtl = fset.add(live, 'copy').name('⧉ copy all values')
  pasteCtl = fset.add(live, 'paste').name('⤓ load values from clipboard')
  // Puts back the values exported on 7 December (and saves them, so they are still there after a reload).
  const backup = {
    go: () => {
      restore(gui, SETTINGS_BACKUP)
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(gui.save()))
      } catch { /* private mode: they hold until the page is reloaded */ }
      backupCtl.name('✓ 7 Dec values restored and saved')
      setTimeout(() => backupCtl.name('⟲ restore backup of 7 Dec'), 1800)
    },
  }
  const backupCtl = fset.add(backup, 'go').name('⟲ restore backup of 7 Dec')

  // ---- Save: keep the current settings in this browser and apply them on every visit ----
  const flash = (c: ReturnType<GUI['add']>, msg: string, back: string) => {
    c.name(msg)
    setTimeout(() => c.name(back), 1600)
  }
  const store = {
    save: () => {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(gui.save()))
        flash(saveCtl, '✓ saved in this browser', '💾 save')
      } catch {
        flash(saveCtl, '✗ could not save (storage blocked)', '💾 save')
      }
    },
    forget: () => {
      try {
        localStorage.removeItem(SAVE_KEY)
      } catch { /* nothing to remove */ }
      flash(forgetCtl, '✓ cleared — reload for the defaults (10 Dec, 23:20)', '✕ clear saved settings')
    },
  }
  const saveCtl = fset.add(store, 'save').name('💾 save')
  const forgetCtl = fset.add(store, 'forget').name('✕ clear saved settings')

  // the built-in defaults first (the values exported on 10 Dec), then whatever was saved in this browser over them
  restore(gui, DEFAULT_SETTINGS)
  // apply what was saved last time
  try {
    const saved = localStorage.getItem(SAVE_KEY)
    if (saved) restore(gui, JSON.parse(saved))
  } catch {
    /* unreadable or blocked: keep the built-in defaults */
  }
  // everything starts folded away: the panel itself and each folder inside it
  gui.foldersRecursive().forEach((f) => f.close())
  gui.close()
  if (!visible) gui.hide()

  const tick = () => {
    live.turbulence = ph.turbulence
    const r = (snow.rMin.value + snow.rMax.value) / 2
    live.settle = `${((ph.stokesC * r * r) / 20 * 1000).toFixed(2)} mm/s`
    requestAnimationFrame(tick)
  }
  tick()
}
