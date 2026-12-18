import type { Sound } from './sound'
import { openingBeats } from '../ui/opening-title'

/**
 * The opening title's score, all made here (no recordings), each sound laid on the picture's own beats (openingBeats —
 * so moving a beat in the panel moves its sound with it). Glass and a music box, but dark: D minor, a low drone breathing
 * under it all, a soft deep pulse on each card, air drawn in before it:
 *  the globe's first shots: a glass tink on each cut, a breath of air under them · from the first word on, a music box
 *  turning, its tune quickening a little and growing as the cards go by, a soft pad of D under it · each card: glass
 *  chimes struck upward, a flourish on the box · each flash of the globe: a sprinkle of tiny bells · the beat before the
 *  name: the box stops — only a high bowed glass hangs in the air · the name: a celesta chord blooming, warm, the pad
 *  opening under it, the box's last phrase left hanging · the ink: a soft swell of air into the scene.
 * level: all of it · drone (the pad, the bowed glass) · fx (the air, the tinks) · notes (the music box, the chimes, the celesta)
 */
/** style: which score — 'dark music box' (glass and a far-off music box over a breathing drone, D minor) · 'trailer'
 *  (deep hits on the cards, rushes of snow on the flashes, a brass blare on the name) · 'suspense' (a clock ticking faster,
 *  a heartbeat on each card, low piano, a reversed swell into the name, a deep drop) */
export const OPENING_SOUND = { on: true, style: 'dark music box', level: 0.9, drone: 1, fx: 1, notes: 1 }

// (the music box's tune, sparse: D minor, B flat, A, back — the leading note left sharp, uneasy)
const TUNE = [587.3, 698.5, 880, 698.5, 466.2, 587.3, 698.5, 587.3, 440, 554.4, 659.3, 554.4]
const GLASS = [1760, 2093, 2349.3, 2637, 2960, 3136, 3520]

export class OpeningSound {
  private out: GainNode | null = null
  private noise: AudioBuffer | null = null
  private verb: ConvolverNode | null = null
  constructor(private sound: Sound) {}

  private setup(ctx: AudioContext) {
    if (this.noise) return
    const n = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate)
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    // a bright hall: the glass and the box ring on in it
    const len = Math.floor(ctx.sampleRate * 3.6), ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += 0.55 * (Math.random() * 2 - 1 - lp); q[i] = lp * Math.pow(1 - i / len, 2.4) } }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir
  }

  /** the score, from now; `ink`: when the scene's ink opens (s after the title's start) */
  /** the score, from now, in the style chosen (OPENING_SOUND.style); `ink`: when the scene's ink opens (s after the title's start) */
  play(ink: number) { const s = OPENING_SOUND.style; if (s === 'trailer') this.playTrailer(ink); else if (s === 'suspense') this.playSuspense(ink); else this.playMusicBox(ink) }

  private playMusicBox(ink: number) {
    const ctx = this.sound.context, inlet = this.sound.openingIn
    if (!OPENING_SOUND.on || !this.sound.enabled || !ctx || !inlet || ctx.state === 'closed') return
    this.stop(0)
    this.setup(ctx)
    const B = openingBeats(), t0 = ctx.currentTime + 0.05, at = (s: number) => t0 + s, L = OPENING_SOUND
    const out = (this.out = ctx.createGain()); out.gain.value = L.level; out.connect(inlet)
    const wet = ctx.createGain(); wet.gain.value = 0.6; this.verb!.connect(wet).connect(out)
    const send = (g: AudioNode, amt: number) => { const s = ctx.createGain(); s.gain.value = amt; g.connect(s).connect(this.verb!) }
    const end = at(ink) + 4
    const voice = (t: number, peak: number, a: number, r: number, pan = 0, verb = 0.3) => {
      const g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, r / 4)
      g.connect(p).connect(out); if (verb) send(g, verb); return g
    }
    const osc = (type: OscillatorType, f: number, t: number, dur: number, into: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(into); o.start(t); o.stop(t + dur); return o }
    const hiss = (t: number, dur: number, into: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(into); s.start(t, Math.random()); s.stop(t + dur); return s }
    // a struck note: the music box's comb (a bright partial set, short), or a celesta / glass (purer, longer)
    const box = (f: number, t: number, amp: number, pan = 0) => {
      amp *= L.notes; if (amp <= 0) return
      for (const [r, a, k] of [[1, 1, 0.9], [3.01, 0.25, 0.25], [5.2, 0.1, 0.12]] as const) { if (f * r < 15000) osc('sine', f * r, t, 1.3 * k + 0.1, voice(t, amp * a, 0.002, 1.3 * k, pan, 0.45)) }
    }
    const glass = (f: number, t: number, amp: number, dec = 2.6, pan = 0) => {
      amp *= L.notes; if (amp <= 0) return
      for (const [r, a, k] of [[1, 1, 1], [2.32, 0.3, 0.5], [4.25, 0.12, 0.3]] as const) { if (f * r < 16000) osc('sine', f * r, t, dec * k + 0.1, voice(t, amp * a, 0.003, dec * k, pan, 0.7)) }
    }
    const tink = (t: number, i: number) => { if (L.fx > 0) glass(GLASS[(i * 3) % GLASS.length], t, 0.035 * L.fx, 1.2, (i % 2 ? 0.4 : -0.4)) }
    const words = B.cuts[0], beat = B.slam - (B.slam - B.flashes[2] - B.flashLen[2]) // (the beat of black before the name)
    // the globe's first shots: a tink on each cut, a breath of air under them
    B.shots.forEach((s, i) => tink(at(s), i))
    if (L.fx > 0 && B.shots.length) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.6; bp.frequency.value = 2200
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(B.shots[0])); g.gain.linearRampToValueAtTime(0.025 * L.fx, at(B.shots[0] + 0.4)); g.gain.linearRampToValueAtTime(0, at(words))
      bp.connect(g).connect(out); send(g, 0.5); hiss(at(B.shots[0]), words - B.shots[0] + 0.1, bp)
    }
    // the music box, sparse and far off, from the first word to the beat
    if (L.notes > 0) {
      let t = words, i = 0
      while (t < beat - 0.05) {
        const k = (t - words) / Math.max(0.1, beat - words)
        box(TUNE[i % TUNE.length], at(t), 0.012 + 0.01 * k, ((i % 4) - 1.5) * 0.2)
        t += 0.36 - 0.08 * k; i++
      }
    }
    // the dark under it: a low drone breathing from the first shot to the beat, and a soft pad of D minor under the words
    if (L.drone > 0) {
      const s0 = B.shots.length ? B.shots[0] : words
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4; lp.frequency.value = 220
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.35; lg.gain.value = 110; lfo.connect(lg).connect(lp.frequency); lfo.start(at(s0)); lfo.stop(at(beat) + 0.5)
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(s0)); g.gain.linearRampToValueAtTime(0.07 * L.drone, at(words)); g.gain.setTargetAtTime(0, at(beat), 0.04)
      lp.connect(g).connect(out); send(g, 0.3)
      for (const [f, d] of [[36.71, 0], [73.42, -7], [73.42, 7], [110, 0]]) { const o = osc('sawtooth', f, at(s0), beat - s0 + 0.5, lp); o.detune.value = d }
      const pg = ctx.createGain(); pg.gain.setValueAtTime(0, at(words)); pg.gain.linearRampToValueAtTime(0.022 * L.drone, at(words + 1)); pg.gain.setTargetAtTime(0, at(beat), 0.04)
      const plp = ctx.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.value = 800; plp.connect(pg).connect(out); send(pg, 0.6)
      for (const [f, d] of [[146.83, -5], [220, 4], [293.7, 0], [349.2, 3]]) { const o = osc('triangle', f, at(words), beat - words + 0.5, plp); o.detune.value = d }
    }
    // before each card, air drawn in; on it, a soft deep pulse
    B.cuts.forEach((c) => {
      if (L.fx > 0) {
        const s0 = at(Math.max(0, c - 0.35)), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2
        bp.frequency.setValueAtTime(500, s0); bp.frequency.exponentialRampToValueAtTime(3500, at(c))
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(0.05 * L.fx, at(c) - 0.01); g.gain.linearRampToValueAtTime(0, at(c) + 0.02)
        bp.connect(g).connect(out); hiss(s0, 0.4, bp)
        const o = osc('sine', 70, at(c), 1.1, voice(at(c), 0.16 * L.fx, 0.006, 0.9, 0, 0.25)); o.frequency.exponentialRampToValueAtTime(38, at(c) + 0.5)
      }
    })
    // each card: glass chimes struck upward, and a flourish on the box
    B.cuts.forEach((c, i) => {
      const chord = [[587.3, 698.5, 880], [554.4, 659.3, 880], [466.2, 587.3, 698.5]][i] // (D minor, A, B flat: darker each time)
      chord.forEach((f, j) => glass(f * 2, at(c) + j * 0.06, 0.035, 2.8, (j - 1) * 0.35))
    })
    // each flash of the globe: a sprinkle of tiny bells
    B.flashes.forEach((f, i) => { for (let j = 0; j < 6; j++) glass(GLASS[(j * 2 + i) % GLASS.length] * 1.5, at(f) + j * 0.022 + Math.random() * 0.01, 0.012, 0.8, Math.random() - 0.5) })
    // the beat: the box stops; a high bowed glass hangs in the air
    if (L.drone > 0) {
      const g = voice(at(beat), 0.03 * L.drone, 0.08, Math.max(0.3, B.slam - beat + 0.6), 0, 0.8)
      const o = osc('sine', 2349.3, at(beat), B.slam - beat + 1.2, g)
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5; vg.gain.value = 6; vib.connect(vg).connect(o.frequency); vib.start(at(beat)); vib.stop(at(B.slam) + 1.2)
    }
    // the name: a celesta chord blooming, the pad opening under it, the box's last phrase left hanging
    { const t = at(B.slam)
      ;[587.3, 698.5, 880, 1174.7, 1318.5, 1760].forEach((f, j) => glass(f, t + j * 0.035, 0.045, 3.8, (j - 2.5) * 0.25)) // (D minor, the ninth on top: open, unsettled)
      if (L.fx > 0) { const o = osc('sine', 62, t, 2, voice(t, 0.2 * L.fx, 0.01, 1.8, 0, 0.3)); o.frequency.exponentialRampToValueAtTime(34, t + 1) }
      if (L.drone > 0) {
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045 * L.drone, t + 0.6); g.gain.linearRampToValueAtTime(0.03 * L.drone, at(ink)); g.gain.linearRampToValueAtTime(0, at(ink) + 2.6)
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(1800, t + 1.2)
        lp.connect(g).connect(out); send(g, 0.6)
        for (const [f, d] of [[73.42, 0], [146.83, -4], [220, 4], [293.7, 0], [349.2, -3]]) { const o = osc('triangle', f, t, end - t, lp); o.detune.value = d }
      }
      ;[1174.7, 1108.7, 932.3, 880].forEach((f, j) => box(f, t + 0.8 + j * 0.3, 0.018, (j - 1.5) * 0.2)) }
    // the ink: a soft swell of air carrying into the scene
    if (L.fx > 0) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8
      bp.frequency.setValueAtTime(600, at(ink) - 0.3); bp.frequency.exponentialRampToValueAtTime(4000, at(ink) + 1.4)
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(ink) - 0.3); g.gain.linearRampToValueAtTime(0.04 * L.fx, at(ink) + 0.8); g.gain.linearRampToValueAtTime(0, at(ink) + 2.4)
      bp.connect(g).connect(out); hiss(at(ink) - 0.3, 2.8, bp)
    }
    const mine = out; setTimeout(() => { if (this.out === mine) this.stop(0) }, (end - ctx.currentTime + 1) * 1000)
  }

  private playTrailer(ink: number) {
    const ctx = this.sound.context, inlet = this.sound.openingIn
    if (!OPENING_SOUND.on || !this.sound.enabled || !ctx || !inlet || ctx.state === 'closed') return
    this.stop(0)
    this.setup(ctx)
    const B = openingBeats(), t0 = ctx.currentTime + 0.05, at = (s: number) => t0 + s, L = OPENING_SOUND
    const out = (this.out = ctx.createGain()); out.gain.value = L.level; out.connect(inlet)
    const wet = ctx.createGain(); wet.gain.value = 0.55; this.verb!.connect(wet).connect(out)
    const send = (g: AudioNode, amt: number) => { const s = ctx.createGain(); s.gain.value = amt; g.connect(s).connect(this.verb!) }
    const end = at(ink) + 4
    const voice = (t: number, peak: number, a: number, r: number, pan = 0, verb = 0.3) => {
      const g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, r / 4)
      g.connect(p).connect(out); if (verb) send(g, verb); return g
    }
    const osc = (type: OscillatorType, f: number, t: number, dur: number, into: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(into); o.start(t); o.stop(t + dur); return o }
    const hiss = (t: number, dur: number, into: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(into); s.start(t, Math.random()); s.stop(t + dur); return s }
    const bell = (f: number, t: number, amp: number, dec = 2.4, pan = 0, verb = 0.5) => {
      amp *= L.notes; if (amp <= 0) return
      for (const [r, a, k] of [[1, 1, 1], [2.756, 0.35, 0.45], [5.404, 0.12, 0.22]] as const) {
        if (f * r > 15000) continue
        osc('sine', f * r, t, dec * k + 0.1, voice(t, amp * a, 0.004, dec * k, pan, verb))
      }
    }
    const boom = (t: number, f0: number, f1: number, amp: number, dec: number) => {
      amp *= L.fx; if (amp <= 0) return
      const o = osc('sine', f0, t, dec + 0.2, voice(t, amp, 0.005, dec, 0, 0.25)); o.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.5)
    }
    // a struck chord, dark, through a closing filter (each card's hit)
    const hit = (t: number, root: number, amp: number) => {
      boom(t, 70, 32, 0.45 * amp, 1.6)
      if (L.fx > 0) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; hiss(t, 0.08, lp); lp.connect(voice(t, 0.18 * L.fx * amp, 0.001, 0.07, 0, 0.6)) } // (the thump's skin)
      if (L.drone > 0) {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3
        lp.frequency.setValueAtTime(2200, t); lp.frequency.exponentialRampToValueAtTime(220, t + 1.4)
        lp.connect(voice(t, 0.07 * L.drone * amp, 0.008, 2.2, 0, 0.7))
        for (const r of [1, 1.5, 2, 2.4]) { const o = osc('sawtooth', root * r, t, 2.4, lp); o.detune.value = (Math.random() - 0.5) * 10 }
      }
    }
    // a rush of snow and air (each flash)
    const rush = (t: number, dur: number) => {
      if (L.fx <= 0) return
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7
      bp.frequency.setValueAtTime(700, t - 0.08); bp.frequency.exponentialRampToValueAtTime(6000, t + dur)
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t - 0.08); g.gain.linearRampToValueAtTime(0.16 * L.fx, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25)
      bp.connect(g).connect(out); send(g, 0.4); hiss(t - 0.08, dur + 0.4, bp)
      bell(3520, t + 0.02, 0.012, 1.2, Math.random() - 0.5, 0.9)
    }
    // silence first; a low room tone under the cards, cut dead before the slam
    if (L.drone > 0) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.06 * L.drone, at(B.cuts[0])); g.gain.setTargetAtTime(0, at(B.slam - 0.6), 0.02)
      lp.connect(g).connect(out); hiss(t0, B.slam, lp)
    }
    const roots = [73.42, 65.41, 58.27] // (D, C, B flat: each card lower, the floor going)
    B.cuts.forEach((c, i) => hit(at(c), roots[i], 1 + i * 0.15))
    B.flashes.forEach((f, i) => rush(at(f), B.flashLen[i]))
    // the beat before the slam: dead silence — then a breath drawn in, sharp, just before it
    if (L.fx > 0) {
      const s0 = at(B.slam - 0.32), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(800, s0); hp.frequency.exponentialRampToValueAtTime(5000, at(B.slam))
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(0.12 * L.fx, at(B.slam) - 0.005); g.gain.linearRampToValueAtTime(0, at(B.slam))
      hp.connect(g).connect(out); hiss(s0, 0.34, hp)
    }
    // the slam: the blare, the boom, the bell chord on top
    { const t = at(B.slam)
      boom(t, 58, 26, 0.6, 2.6)
      if (L.drone > 0) {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2
        lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 0.08); lp.frequency.exponentialRampToValueAtTime(400, t + 2.5)
        lp.connect(voice(t, 0.13 * L.drone, 0.03, 3.2, 0, 0.6))
        for (const [f, d] of [[36.71, 0], [73.42, -8], [73.42, 8], [110, -4], [146.83, 5], [220, 0]]) { const o = osc('sawtooth', f, t, 3.6, lp); o.detune.value = d }
      }
      ;[587.3, 740, 880, 1174.7, 1480, 1760].forEach((f, i) => bell(f, t + 0.01 + i * 0.008, 0.05, 3.6, (i - 2.5) * 0.25, 0.8)) }
    // the question (the third card): three lonely notes over its hit, left hanging; after the slam, a low pad rising toward the ink
    ;[[880, 0.05], [1174.7, 0.27], [1108.7, 0.49]].forEach(([f, d]) => bell(f, at(B.cuts[2] + d), 0.06, 2.8, 0, 0.7))
    if (L.drone > 0) {
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(B.slam + 0.3)); g.gain.linearRampToValueAtTime(0.045 * L.drone, at(ink)); g.gain.linearRampToValueAtTime(0, at(ink) + 2.6)
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, at(B.slam + 0.3)); lp.frequency.exponentialRampToValueAtTime(1600, at(ink) + 0.5)
      lp.connect(g).connect(out); send(g, 0.5)
      for (const [f, det] of [[146.83, -4], [220, 4], [293.7, 0]]) { const o = osc('sawtooth', f, at(B.slam + 0.3), end - at(B.slam + 0.3), lp); o.detune.value = det }
    }
    // the ink: a swell of air carrying into the scene
    if (L.fx > 0) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8
      bp.frequency.setValueAtTime(300, at(ink) - 0.3); bp.frequency.exponentialRampToValueAtTime(2500, at(ink) + 1.4)
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(ink) - 0.3); g.gain.linearRampToValueAtTime(0.07 * L.fx, at(ink) + 0.8); g.gain.linearRampToValueAtTime(0, at(ink) + 2.4)
      bp.connect(g).connect(out); hiss(at(ink) - 0.3, 2.8, bp)
    }
    const mine = out; setTimeout(() => { if (this.out === mine) this.stop(0) }, (end - ctx.currentTime + 1) * 1000)
  }

  /** the third: suspense — a clock ticking faster, a heartbeat on each card, an uneasy drone, low piano, a reversed swell into the name, a deep drop */
  private playSuspense(ink: number) {
    const ctx = this.sound.context, inlet = this.sound.openingIn
    if (!OPENING_SOUND.on || !this.sound.enabled || !ctx || !inlet || ctx.state === 'closed') return
    this.stop(0)
    this.setup(ctx)
    const B = openingBeats(), t0 = ctx.currentTime + 0.05, at = (s: number) => t0 + s, L = OPENING_SOUND
    const out = (this.out = ctx.createGain()); out.gain.value = L.level; out.connect(inlet)
    const wet = ctx.createGain(); wet.gain.value = 0.5; this.verb!.connect(wet).connect(out)
    const send = (g: AudioNode, amt: number) => { const s = ctx.createGain(); s.gain.value = amt; g.connect(s).connect(this.verb!) }
    const end = at(ink) + 4
    const voice = (t: number, peak: number, a: number, r: number, pan = 0, verb = 0.3) => {
      const g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, r / 4)
      g.connect(p).connect(out); if (verb) send(g, verb); return g
    }
    const osc = (type: OscillatorType, f: number, t: number, dur: number, into: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(into); o.start(t); o.stop(t + dur); return o }
    const hiss = (t: number, dur: number, into: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(into); s.start(t, Math.random()); s.stop(t + dur); return s }
    const piano = (f: number, t: number, amp: number, pan = 0) => { amp *= L.notes; if (amp <= 0) return; for (const [r, a, k] of [[1, 1, 1], [2, 0.4, 0.6], [3, 0.15, 0.4], [4.02, 0.08, 0.25]] as const) osc('sine', f * r, t, 3 * k + 0.1, voice(t, amp * a, 0.004, 3 * k, pan, 0.5)) }
    const thump = (t: number, amp: number) => { amp *= L.fx; if (amp <= 0) return; const o = osc('sine', 62, t, 0.6, voice(t, amp, 0.005, 0.35, 0, 0.1)); o.frequency.exponentialRampToValueAtTime(38, t + 0.2) }
    const tick = (t: number, amp: number, pan: number) => { amp *= L.fx; if (amp <= 0) return; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 6; hiss(t, 0.02, bp); bp.connect(voice(t, amp, 0.001, 0.015, pan, 0.2)) }
    const beat = B.flashes[2] + B.flashLen[2], s0 = B.shots.length ? B.shots[0] : 0
    // the clock: ticking from the first shot, quickening to the beat, then stopped
    { let t = s0, i = 0; while (t < beat) { const k = (t - s0) / Math.max(0.1, beat - s0); tick(at(t), 0.05 + 0.04 * k, i % 2 ? 0.25 : -0.25); t += 0.42 - 0.22 * k; i++ } }
    // the drone: uneasy (D against A flat), slowly opening, cut dead at the beat
    if (L.drone > 0) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(160, at(s0)); lp.frequency.exponentialRampToValueAtTime(700, at(beat))
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(s0)); g.gain.linearRampToValueAtTime(0.08 * L.drone, at(beat) - 0.05); g.gain.setTargetAtTime(0, at(beat), 0.02)
      lp.connect(g).connect(out); send(g, 0.4)
      for (const [f, d] of [[36.71, 0], [73.42, -6], [103.83, 5], [146.83, 0]]) { const o = osc('sawtooth', f, at(s0), beat - s0 + 0.4, lp); o.detune.value = d }
    }
    // each card: a heartbeat, and a low piano note, each lower (D, C, B flat)
    const notes = [146.83, 130.81, 116.54]
    B.cuts.forEach((c, i) => { thump(at(c), 0.22); thump(at(c) + 0.2, 0.13); piano(notes[i], at(c), 0.08, 0); piano(notes[i] * 2, at(c) + 0.01, 0.03, 0) })
    // the beat: a reversed swell, rising into the name — then cut
    if (L.fx > 0) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(300, at(beat)); bp.frequency.exponentialRampToValueAtTime(6000, at(B.slam))
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at(beat)); g.gain.exponentialRampToValueAtTime(0.1 * L.fx, at(B.slam) - 0.01); g.gain.linearRampToValueAtTime(0, at(B.slam) + 0.01)
      bp.connect(g).connect(out); hiss(at(beat), B.slam - beat + 0.05, bp)
      const sw = osc('sine', 220, at(beat), B.slam - beat, voice(at(beat), 0.03 * L.fx, Math.max(0.05, B.slam - beat - 0.05), 0.02, 0, 0.3)); sw.frequency.exponentialRampToValueAtTime(880, at(B.slam))
    }
    // the name: a deep drop, a low piano chord, a high glass tone left hanging
    { const t = at(B.slam)
      if (L.fx > 0) { const o = osc('sine', 60, t, 2.4, voice(t, 0.32 * L.fx, 0.006, 2.2, 0, 0.3)); o.frequency.exponentialRampToValueAtTime(28, t + 1.4) }
      ;[73.42, 146.83, 220, 293.7, 349.2].forEach((f, j) => piano(f, t + j * 0.02, 0.07, (j - 2) * 0.2))
      if (L.drone > 0) { const g = voice(t + 0.3, 0.022 * L.drone, 0.6, Math.max(1, ink - B.slam + 1.5), 0, 0.8); const o = osc('sine', 2349.3, t + 0.3, ink - B.slam + 2.5, g); const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 4.5; vg.gain.value = 7; v.connect(vg).connect(o.frequency); v.start(t + 0.3); v.stop(t + ink - B.slam + 2.5) } }
    // the ink: air carrying into the scene
    if (L.fx > 0) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8
      bp.frequency.setValueAtTime(400, at(ink) - 0.3); bp.frequency.exponentialRampToValueAtTime(3000, at(ink) + 1.4)
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at(ink) - 0.3); g.gain.linearRampToValueAtTime(0.05 * L.fx, at(ink) + 0.8); g.gain.linearRampToValueAtTime(0, at(ink) + 2.4)
      bp.connect(g).connect(out); hiss(at(ink) - 0.3, 2.8, bp)
    }
    const mine = out; setTimeout(() => { if (this.out === mine) this.stop(0) }, (end - ctx.currentTime + 1) * 1000)
  }

  /** the score let go: faded out over `fade` seconds (0: at once) */
  stop(fade = 1.2) {
    const o = this.out, ctx = this.sound.context; this.out = null
    if (!o || !ctx) return
    if (fade > 0) { o.gain.setTargetAtTime(0, ctx.currentTime, fade / 4); setTimeout(() => o.disconnect(), fade * 1000 + 200) } else o.disconnect()
  }

  /** "Enter with sound" pressed: the globe answers with a bright little chime (once the sound has woken) */
  welcome() {
    const ctx = this.sound.context, inlet = this.sound.openingIn
    if (!ctx || !inlet) return
    const go = () => {
      this.setup(ctx)
      const t = ctx.currentTime + 0.02, g = ctx.createGain(); g.gain.value = OPENING_SOUND.level; g.connect(inlet)
      const w = ctx.createGain(); w.gain.value = 0.5; this.verb!.connect(w).connect(g)
      ;[1174.7, 1480, 1760, 2349.3].forEach((f, i) => {
        const e = ctx.createGain(); e.gain.setValueAtTime(0, t + i * 0.06); e.gain.linearRampToValueAtTime(0.05 * OPENING_SOUND.notes, t + i * 0.06 + 0.004); e.gain.setTargetAtTime(0, t + i * 0.06 + 0.004, 0.5)
        e.connect(g); e.connect(this.verb!)
        const o = ctx.createOscillator(); o.frequency.value = f; o.connect(e); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 2.5)
      })
      setTimeout(() => { g.disconnect(); w.disconnect() }, 3500)
    }
    if (ctx.state === 'running') go(); else void ctx.resume().then(go)
  }
}
