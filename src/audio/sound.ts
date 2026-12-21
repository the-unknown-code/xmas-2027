import CLOCK_TICK from '../assets/audio/clock-tick.mp3?url'
import MENU_OPEN from '../assets/audio/menu-open.mp3?url'
import { clamp } from '../core/util'
import { IS_SAFARI } from '../core/util'
import { LITE } from '../core/lite'
import { GlobeMoveSound } from './globe-move'
// Sound, all of it made here as it plays (Web Audio): no recordings. Everything is heard as if
// from a little way off — through a soft low-pass and a small dark room — to sit with the picture.
//
// The bed: wind outside (louder, rougher and with a whistle in it as the blizzard rises, following
// its gusts) over a faint room hush. The globe: its water sloshing and bubbling as it is shaken;
// a thud and a short glass ring when it lands; the glass baubles' tinks as they bounce, knock
// together and hit the glass; a soft stamp as each letter is inked on the base.

// Recordings: a long take of real wind (sfx/wind.m4a: a 32 s loop, with half a second either side of
// it so the loop points land inside the sound whatever the decoder does with the file's start) and a
// glass bauble dropped and bouncing (sfx/bauble-hits.wav: its impacts cut apart — start, length, peak).
const WIND_URL = new URL('../assets/audio/wind.m4a', import.meta.url).href
/** every track is brought to the same loudness (MUSIC_LUFS) from its own, measured (EBU R128 integrated, LUFS) — so the
 *  music layer's volume means the same for every film; `gain` is then a deliberate trim on top (1 = as loud as the rest) */
export const MUSIC_LUFS = -18
const TRACKS = {
  // a slow, yearning ballad in the manner of a 1930s film musical (tools/oz-ballad-compose.py): its own tune
  ballad: { url: new URL('../assets/audio/oz-ballad.m4a', import.meta.url).href, len: (32 * 4 * 60) / 66, lufs: -16.9, gain: 1, bpm: 66, bar: 4 },
  // for Méliès' moon: a brass quintet (two trumpets, horn, trombone, tuba), as in a modern score for the
  // silent film — a sly mysterioso in D minor and a galop for the flight (tools/voyage-compose.py), 32 bars, looping exactly
  voyage: { url: new URL('../assets/audio/voyage.m4a', import.meta.url).href, len: (32 * 4 * 60) / 112, lufs: -16.7, gain: 1, bpm: 112, bar: 4 },
  // for Willy Wonka: a slow, dreamy 1971 film ballad in Bb — the strings' A–Bb shimmer, celesta, harp, flute, then the
  // violins with a horn — with its own tune (tools/golden-compose.py), 24 bars, looping exactly
  golden: { url: new URL('../assets/audio/golden.m4a', import.meta.url).href, len: (24 * 4 * 60) / 66, lufs: -17.9, gain: 1, bpm: 66, bar: 4 },
  // for the NeverEnding scene: mid-80s fantasy-film synth-pop in D — pad, sixteenth arpeggio through a ping-pong delay,
  // synth bass, gated drums, a saw lead with its own tune (tools/fantasia-compose.py), 32 bars at 116 bpm, looping exactly
  fantasia: { url: new URL('../assets/audio/fantasia.m4a', import.meta.url).href, len: (32 * 4 * 60) / 116, lufs: -16.7, gain: 1, bpm: 116, bar: 4 },
  // for the Polar Express: a night train to the North Pole, D major at 132 — the engine chuffing, sleigh bells, a
  // celesta tune of its own (tools/polar-compose.py), 36 bars, looping exactly
  polar: { url: new URL('../assets/audio/polar.m4a', import.meta.url).href, len: (36 * 4 * 60) / 132, lufs: -18.2, gain: 1, bpm: 132, bar: 4 },
  // for the Nightmare scene: a spooky, whimsical waltz in D minor at 150 — oompah tuba, pizzicato, a xylophone of bones,
  // a wordless choir (tools/nightmare-compose.py), 44 bars, looping exactly
  nightmare: { url: new URL('../assets/audio/nightmare-waltz.m4a', import.meta.url).href, len: (44 * 3 * 60) / 150, lufs: -18.4, gain: 1, bpm: 150, bar: 3 },
  // for Home Alone: in the manner of a big family Christmas film score — a 3/4 in G at 150, a celesta twinkling in
  // running eighths, sleigh bells, a children's choir with its own tune, cheeky chromatic clarinet and bassoon, soft
  // brass (tools/homealone-compose.py), 44 bars, looping exactly
  homealone: { url: new URL('../assets/audio/homealone.m4a', import.meta.url).href, len: (44 * 3 * 60) / 150, lufs: -17.6, gain: 1, bpm: 150, bar: 3 },
}
export type MusicTrack = keyof typeof TRACKS
const HITS_URL = new URL('../assets/audio/bauble-hits.wav', import.meta.url).href
const HITS: [number, number, number][] = [[0, 0.122, 0.566], [0.132, 0.112, 0.672], [0.254, 0.097, 0.837], [0.361, 0.078, 0.402], [0.449, 0.054, 0.111], [0.513, 0.048, 0.143], [0.571, 0.04598, 0.128], [0.62698, 0.04502, 0.147], [0.682, 0.035, 0.124], [0.727, 0.033, 0.107]]
const KEY = 'xmas-sound'

/** one partial of a struck thing: frequency (Hz), level, how long it rings (s) */
type Partial = [number, number, number]

export class Sound {
  /** the levels (the ?debug panel edits them) */
  readonly mix = { sceneSwap: 0.3, lessonMusic: 0.1, master: 0.8, music: 0.3, pullDuck: 0.35, menuDuck: 0.5, menuSfx: 0.7, clock: 0.9, glass: 0.8, tickBig: 0, tickSmall: 0, wind: 0.55, blizzard: 0.6, hush: 0.3, slosh: 0.6, bubbles: 0.5, knock: 0.7, clink: 0.6, elastic: 0.6, boing: 1.5, smear: 1, sword: 1, gifts: 1, gems: 1, fan: 0.18, tap: 0.45, muffle: 0.45, room: 0.35, hintVoice: 1, shanty: 1, farCut: 0.55, farRoom: 0.6, duck: 0.45 }
  private on = (() => { try { return localStorage.getItem(KEY) !== 'off' } catch { return true } })()
  private ctx: AudioContext | null = null
  private master!: GainNode
  /** one volume for each kind of sound, all into the master: music · the air (wind, blizzard) · the globe (water, bubbles,
   *  knocks, taps) · the things hit and pulled (clinks, chimes, the elastic, the finger on the glass) · the events
   *  (the train's steam, whistle and bell) · the cues (Wonka's chord and voice) */
  readonly groups = { music: 1, ambience: 1, globe: 1, objects: 1, events: 1, cues: 1 }
  /** LAYERS — far: ambience · world: globe, objects, events · music: music · voice: cues (see build()) */
  private bus!: Record<keyof Sound['groups'], GainNode>
  private muffle!: BiquadFilterNode
  private duck!: GainNode
  /** the notes' way out (past the ducking under Santa), and the dip of everything else as one rings — the notes come first */
  private notesOut!: GainNode
  /** the last gate before the speakers: shut whenever the sound is off (nothing gets past it, whatever way it took) */
  private outGate!: GainNode
  /** the opening title's own way in (ui/opening-title.ts, audio/opening-sound.ts): clear, past the room's muffle */
  openingIn: GainNode | null = null
  private noteDip!: GainNode
  private musicNoteDip!: GainNode
  /** a note ringing: everything else dips to `dip` (× its level) for `hold` s, and comes back over `back` s */
  readonly notePriority = { dip: 0.45, hold: 0.35, back: 0.3 }
  private musicDuck!: GainNode
  private farLP!: BiquadFilterNode
  private farSend!: GainNode
  private voiceOut!: GainNode
  private wet!: GainNode
  private white!: AudioBuffer
  private pink!: AudioBuffer
  private brown!: AudioBuffer
  private windLow!: { f: BiquadFilterNode; g: GainNode }
  private windHigh!: { f: BiquadFilterNode; g: GainNode }
  private hush!: GainNode
  private snowHiss!: { f: BiquadFilterNode; g: GainNode }
  private buffet!: { f: BiquadFilterNode; g: GainNode }
  /** the recorded wind, twice: as it is, and sped up a third (higher, harder) for a squall */
  private windRec: { f: BiquadFilterNode; g: GainNode; src: AudioBufferSourceNode; p: StereoPannerNode }[] = []
  /** the bauble's impacts, each its own buffer, and how loud it peaks */
  private hits: { buf: AudioBuffer; peak: number }[] = []
  private slosh!: { f: BiquadFilterNode; g: GainNode }
  /** the Home Alone desk fan: the air it moves (a filtered rush, chopped by the blades going past), and its motor's hum */
  private fanAir: { f: BiquadFilterNode; g: GainNode } | null = null
  private fanHum: { o: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null
  private fanChop: { o: OscillatorNode; depth: GainNode; amp: GainNode; pan: StereoPannerNode } | null = null
  private bubbleDue = 0
  private voices = 0
  private last = new Map<string, number>()
  private t = 0

  get enabled() { return this.on }
  /** the world's sounds held silent (the air, the globe, the things in the room, the events) until the experience is live: the preloader and the opening title are the score's alone */
  private held = false
  setHeld(on: boolean) { this.held = on; if (this.ctx) this.applyMix() }
  /** the audio context, once built (null before the first click, or with no audio) */
  get context() { return this.ctx }
  private meter: AnalyserNode | null = null
  private meterBuf = new Uint8Array(128)
  /** how loud the output is now (0 … 1), and its five bands (bass … treble): the sound icon's bars */
  levels(out: number[]) {
    if (!this.meter || !this.on) { out.fill(0); return out }
    this.meter.getByteFrequencyData(this.meterBuf)
    const edges = [1, 3, 7, 15, 31, 64]
    for (let b = 0; b < out.length; b++) { let s = 0, n = 0; for (let i = edges[b]; i < edges[b + 1]; i++) { s += this.meterBuf[i]; n++ } out[b] = Math.min(1, (s / Math.max(1, n) / 255) * 1.6) }
    return out
  }
  /** Santa's voice (every recorded line) on or off — remembered in this browser */
  voiceOn = (() => { try { return localStorage.getItem('snowreel-voice') !== 'off' } catch { return true } })()
  setVoice(on: boolean) { this.voiceOn = on; try { localStorage.setItem('snowreel-voice', on ? 'on' : 'off') } catch { /* */ } if (!on) this.stopHintVoice() }
  /** the visitor has said (with sound, or in silence): till then no music is fetched — the click that answers starts the engine a moment before its answer lands */
  private chosen = false
  setEnabled(on: boolean) {
    this.on = on; this.chosen = true
    try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* private mode */ }
    if (on) this.unlock()
    if (this.ctx) this.applyMix() // (every layer: the music and the voice no longer pass the master)
    // (off: once faded, the whole sound engine is paused — nothing at all can be heard, whatever is playing or starts;
    //  turned on again, unlock() wakes it)
    if (!on && this.ctx) { const ctx = this.ctx; setTimeout(() => { if (!this.on && ctx.state === 'running') void ctx.suspend() }, 250) }
  }

  /** browsers allow sound only after the visitor has done something: call this from a click or a key */
  unlock() {
    if (!this.on) return
    if (!this.ctx) {
      try { this.build() } catch { return }
    }
    if (this.ctx!.state === 'suspended' && !document.hidden) void this.ctx!.resume()
    if (this.laterWaiting) this.fetchLater() // (the films' music, held back until the sound started: fetched now)
    if (!LITE) this.elasticBufs() // (the rubber band's recordings load now, ready for the first pull; a phone has no ornaments to pull)
    // Safari only: its audio decoding is slow and partly holds the page up, so every film's music is decoded now,
    // one piece after another while the first scene plays — not at the moment its film comes
    if (IS_SAFARI && !this.safariDecoded) {
      this.safariDecoded = true
      void (async () => { for (const k of new Set([...this.musicBytes.keys(), ...this.laterTracks])) { await this.loadMusic(k); await new Promise((r) => setTimeout(r, 300)) } })()
    }
  }
  private safariDecoded = false

  private build() {
    const ctx = (this.ctx = new AudioContext())
    const n = ctx.sampleRate * 4
    const make = (fill: (d: Float32Array) => void) => { const b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) fill(b.getChannelData(c)); return b }
    this.white = make((d) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1 })
    this.pink = make((d) => {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926
      }
    })
    this.brown = make((d) => { let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5 } })

    // master → muffle → (dry + a small dark room) → a gentle limiter → out
    this.master = ctx.createGain()
    this.master.gain.value = this.on ? this.mix.master : 0
    this.bus = Object.fromEntries(Object.entries(this.groups).map(([k, v]) => { const g = ctx.createGain(); g.gain.value = v; return [k, g] })) as Record<keyof Sound['groups'], GainNode>
    this.muffle = ctx.createBiquadFilter()
    this.muffle.type = 'lowpass'
    this.muffle.Q.value = 0.5
    const room = ctx.createConvolver()
    {
      const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c)
        let lp = 0
        for (let i = 0; i < len; i++) { lp += 0.25 * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.pow(1 - i / len, 3.2) }
      }
      room.buffer = ir
    }
    this.wet = ctx.createGain()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10
    limit.ratio.value = 6
    // Four layers, from far to near (see LAYERS above):
    //  1 far — the air outside (wind, blizzard, the far whistle): darker still and deeper in the room's echo
    //  2 world — the globe and the things in the room (water, knocks, ornaments, the train's events): muffled, in the room
    //  3 music — the films' pieces: clear, only a touch of the room
    //  4 voice — Santa (and the Wonka cue): dry and on top; while he speaks the other three duck under him
    this.duck = ctx.createGain()
    this.musicDuck = ctx.createGain()
    this.farLP = ctx.createBiquadFilter(); this.farLP.type = 'lowpass'; this.farLP.Q.value = 0.4
    this.farSend = ctx.createGain()
    this.bus.ambience.connect(this.farLP).connect(this.master) // far → (its own darkening) → the world's path
    this.farLP.connect(this.farSend).connect(room) //  …and more of it into the room's echo
    for (const k of ['globe', 'objects', 'events'] as const) this.bus[k].connect(this.master)
    this.noteDip = ctx.createGain(); this.musicNoteDip = ctx.createGain()
    this.master.connect(this.noteDip).connect(this.duck).connect(this.muffle)
    this.notesOut = ctx.createGain(); this.notesOut.connect(this.muffle) // (the notes: the room's tone, but never ducked)
    this.muffle.connect(limit)
    const musicRoom = ctx.createGain(); musicRoom.gain.value = 0.25
    this.bus.music.connect(this.musicNoteDip).connect(this.musicDuck).connect(limit) // music: past the muffle
    this.musicDuck.connect(musicRoom).connect(room)
    this.voiceOut = ctx.createGain()
    this.bus.cues.connect(this.voiceOut).connect(limit) // the voice: dry, past everything
    this.dry = ctx.createGain(); this.dry.connect(limit) // (a dry way out, no room echo: the wolf)
    this.muffle.connect(room)
    room.connect(this.wet)
    this.wet.connect(limit)
    const makeup = ctx.createGain() // (it is all quiet and far off by design: this brings it up to a level a laptop can be heard at)
    makeup.gain.value = 2.2
    // (and a soft ceiling after it, so even a squall never clips: untouched below about −6 dB, rounded off above)
    const ceiling = ctx.createWaveShaper()
    {
      const n = 2048, c = new Float32Array(n)
      for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.5 ? a : 0.5 + 0.42 * Math.tanh((a - 0.5) / 0.42)) }
      ceiling.curve = c
      ceiling.oversample = '2x'
    }
    this.outGate = ctx.createGain(); this.outGate.gain.value = this.on ? 1 : 0
    this.openingIn = ctx.createGain(); this.openingIn.connect(limit)
    limit.connect(makeup).connect(ceiling).connect(this.outGate).connect(ctx.destination)
    // (what goes out, read for the sound icon's level bars: a small analyser, off the path)
    this.meter = ctx.createAnalyser(); this.meter.fftSize = 256; this.meter.smoothingTimeConstant = 0.6; ceiling.connect(this.meter)

    const loop = (buf: AudioBuffer, type: BiquadFilterType, f: number, q: number) => {
      const s = ctx.createBufferSource()
      s.buffer = buf
      s.loop = true
      s.loopStart = Math.random()
      const fl = ctx.createBiquadFilter()
      fl.type = type
      fl.frequency.value = f
      fl.Q.value = q
      const g = ctx.createGain()
      g.gain.value = 0
      s.connect(fl).connect(g).connect(this.bus.ambience)
      s.start(0, Math.random() * 3)
      return { f: fl, g }
    }
    this.windLow = loop(this.pink, 'lowpass', 300, 0.7)
    this.windHigh = loop(this.pink, 'bandpass', 900, 7)
    this.hush = loop(this.brown, 'lowpass', 260, 0.5).g
    this.snowHiss = loop(this.white, 'bandpass', 4200, 0.6)
    this.buffet = loop(this.brown, 'lowpass', 90, 0.8)
    this.slosh = loop(this.white, 'bandpass', 650, 0.8)
    { // the fan: rush → chopped by the blades → panned to where it stands; and the motor's hum beside it
      const pan = ctx.createStereoPanner(), amp = ctx.createGain()
      amp.gain.value = 0.75
      const o = ctx.createOscillator(), depth = ctx.createGain()
      o.frequency.value = 0; depth.gain.value = 0.25
      o.connect(depth).connect(amp.gain)
      o.start()
      const s = ctx.createBufferSource(); s.buffer = this.pink; s.loop = true
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8
      const g = ctx.createGain(); g.gain.value = 0
      s.connect(f).connect(g).connect(amp).connect(pan).connect(this.bus.objects)
      s.start(0, Math.random() * 3)
      this.fanAir = { f, g }
      const ho = ctx.createOscillator(); ho.type = 'sawtooth'; ho.frequency.value = 50
      const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 260; hf.Q.value = 0.7
      const hg = ctx.createGain(); hg.gain.value = 0
      ho.connect(hf).connect(hg).connect(pan)
      ho.start()
      this.fanHum = { o: ho, f: hf, g: hg }
      this.fanChop = { o, depth, amp, pan }
    }
    this.applyMix()
    void this.loadRecordings()

    // quiet while the page is hidden
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.hidden) void this.ctx.suspend()
      else if (this.on) void this.ctx.resume()
    })
  }

  private async loadRecordings() {
    const ctx = this.ctx!
    const get = async (url: string) => ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())
    try {
      const wind = await get(WIND_URL)
      for (const [rate, offset] of [[1, 0], [1.32, 13]]) {
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
        src.buffer = wind
        src.loop = true
        src.loopStart = 0.5
        src.loopEnd = wind.duration - 0.5 - (wind.duration - 33) // (32 s after the start of the loop)
        src.playbackRate.value = rate
        f.type = 'lowpass'
        f.Q.value = 0.4
        f.frequency.value = 1200
        g.gain.value = 0
        src.connect(f).connect(g).connect(p).connect(this.bus.ambience)
        src.start(0, 0.5 + offset)
        this.windRec.push({ f, g, src, p })
      }
    } catch { /* (then the made wind plays on) */ }
    try {
      const all = await get(HITS_URL)
      this.hits = HITS.map(([at, len, peak]) => {
        const n = Math.floor(len * all.sampleRate), b = ctx.createBuffer(1, n, all.sampleRate)
        b.copyToChannel(all.getChannelData(0).subarray(Math.floor(at * all.sampleRate), Math.floor(at * all.sampleRate) + n), 0)
        return { buf: b, peak }
      })
    } catch { /* (then the made glass plays on) */ }
    if (!LITE && this.on) void this.loadMusic(this.musicTrack) // (a phone: the wind and the glass only; in silence — the click that chose it started the sound engine — not fetched)
  }

  /** only the piece in use is downloaded (the others only if chosen in the debug panel) */
  private loading = new Set<MusicTrack>()
  /** the films' music, fetched (low priority, after the pictures) while the page loads: decoded once sound can start */
  private musicBytes = new Map<MusicTrack, Promise<ArrayBuffer | null>>()
  /** the films' music isn't fetched with the page: only `after` s on, in the background, one piece after another
   *  (a film opened sooner fetches its own as it comes) */
  static MUSIC_LATER = { after: 20 }
  private laterTracks: MusicTrack[] = []
  laterMusic(ks: MusicTrack[]) {
    if (LITE) return
    this.laterTracks = ks
    setTimeout(() => this.fetchLater(), Sound.MUSIC_LATER.after * 1000)
  }
  /** the films' music fetched in the background — only once the sound has started (with it on, after a click): before that nothing is heard, and a film's
   *  piece is fetched when its film comes, if the sound is turned on by then (a page in silence downloads ~4 MB less) */
  private laterWaiting = false
  private fetchLater() {
    if (!this.on || !this.ctx || !this.chosen) { this.laterWaiting = true; return } // (no sound yet: not chosen, or not started by a click)
    this.laterWaiting = false
    const ks = this.laterTracks
    void (async () => { for (const k of ks) { this.prefetchMusic([k]); await this.musicBytes.get(k) } })()
  }
  prefetchMusic(ks: MusicTrack[]) {
    if (LITE) return // (a phone: no music)
    for (const k of ks) if (!this.musicBytes.has(k)) this.musicBytes.set(k, fetch(TRACKS[k].url, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()).catch(() => null))
  }
  private async loadMusic(k: MusicTrack) {
    if (LITE) return
    if (this.musicBufs[k] || this.loading.has(k) || !this.ctx || !this.on || !this.chosen) return // (in silence: not fetched — when it is wanted with the sound on, it is asked for again)
    this.loading.add(k)
    try {
      // (not fetched yet — a film opened before the background fetch got to it: fetched now, at once, and its bytes kept)
      if (!this.musicBytes.has(k)) this.musicBytes.set(k, fetch(TRACKS[k].url).then((r) => r.arrayBuffer()).catch(() => null))
      const pre = await this.musicBytes.get(k)
      const buf = await this.ctx.decodeAudioData(pre ? pre.slice(0) : await (await fetch(TRACKS[k].url)).arrayBuffer())
      // (the first real sample: an MP3 may carry a few silent ones ahead of it, which must not be in the loop)
      const d = buf.getChannelData(0)
      let i = 0
      while (i < d.length && d[i] === 0) i++
      this.musicBufs[k] = { buf, from: i / buf.sampleRate }
      this.keepMusic(k)
    } catch { /* (no music, then) */ }
  }

  // ── music: only in Oz ──
  private musicBufs: { [k in MusicTrack]?: { buf: AudioBuffer; from: number } } = {}
  /** a piece, opened up to be played, takes ~25 MB (its download ~1 MB, which is kept): only the last few used stay
   *  open, the rest are let go and opened again from their download if they come back (Safari: all kept — its
   *  opening is slow enough to hold the page up) */
  static MUSIC_MEM = { keep: 2, safariAll: true }
  private musicUsed: MusicTrack[] = []
  private keepMusic(k: MusicTrack) {
    this.musicUsed = [...this.musicUsed.filter((m) => m !== k), k]
    const M = Sound.MUSIC_MEM
    if (IS_SAFARI && M.safariAll) return
    for (const m of [...this.musicUsed]) {
      if (this.musicUsed.length <= Math.max(1, M.keep)) break
      if (m === this.musicTrack || m === this.music?.track) continue
      delete this.musicBufs[m]; this.musicUsed = this.musicUsed.filter((x) => x !== m)
    }
  }
  private music: { src: AudioBufferSourceNode; g: GainNode; track: MusicTrack; at: number } | null = null
  /** which music is playing (set every frame from the scene: Oz's piece in Oz, the piano for the moon) */
  musicTrack: MusicTrack = 'ballad'
  /** which piece plays in Oz */
  ozTrack: MusicTrack = 'ballad'
  /** whether the music should be playing (1) or not (0): it fades in and out on its own */
  musicWant = 0
  /** how long the scenes' music takes to fade in or out (s) */
  musicFade = 1
  /** start loading a piece now (a scene that has it is on its way), so it is ready the moment the scene shows */
  preloadMusic(k: MusicTrack) { void this.loadMusic(k) }
  /** seconds until the music's next strong beat (the next half-bar), or the next beat if that is near; −1 = no music */
  untilBeat() {
    const mu = this.music, ctx = this.ctx
    if (!mu || !ctx || mu.g.gain.value < 0.02) return -1
    const tr = TRACKS[mu.track]
    if (!tr.bpm) return -1
    const beat = 60 / tr.bpm, pos = (ctx.currentTime - mu.at) / beat
    const strong = Math.max(1, Math.floor(tr.bar / 2))
    const toStrong = (Math.ceil(pos / strong) * strong - pos) * beat, toBeat = (Math.ceil(pos) - pos) * beat
    return toStrong < 0.75 ? toStrong : toBeat
  }
  /** how long to wait so that something `lead` s away lands on the music's beat (s); −1 = no music with a beat */
  delayToBeat(lead: number) {
    const mu = this.music, ctx = this.ctx
    if (!mu || !ctx || mu.g.gain.value < 0.02) return -1
    const tr = TRACKS[mu.track]
    if (!tr.bpm) return -1
    const beat = 60 / tr.bpm, pos = (ctx.currentTime + lead - mu.at) / beat
    return (Math.ceil(pos) - pos) * beat
  }
  /** the films' music lifted for a while (× its level): under a film's title, the first time it is found */
  musicBoost = 1
  private updateMusic(twister: number, squall: number) {
    const ctx = this.ctx!, mb = this.musicBufs[this.musicTrack], tr = TRACKS[this.musicTrack]
    // (the other piece was chosen: the one playing makes way)
    if (this.music && this.music.track !== this.musicTrack) { this.music.src.stop(); this.music.src.disconnect(); this.music = null }
    if (!mb) { void this.loadMusic(this.musicTrack); return }
    if (this.musicWant > 0 && !this.music) {
      // from the top, each time Oz appears
      const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain()
      src.buffer = mb.buf
      src.loop = true
      src.loopStart = mb.from
      src.loopEnd = Math.min(mb.buf.duration, mb.from + tr.len)
      lp.type = 'lowpass'
      lp.frequency.value = 6500 // (a gramophone in the next room: no brighter than it was)
      lp.Q.value = 0.5
      g.gain.value = 0
      src.connect(lp).connect(g).connect(this.bus.music)
      src.start(0, mb.from)
      this.music = { src, g, track: this.musicTrack, at: ctx.currentTime }
      this.keepMusic(this.musicTrack)
    }
    const mu = this.music
    if (!mu) return
    // soft, under the wind; held down while a tornado blows or a squall passes, rising as it dies
    const level = this.mix.music * this.musicBoost * 0.6 * tr.gain * 10 ** ((MUSIC_LUFS - tr.lufs) / 20) * this.musicWant * (1 - 0.85 * clamp(twister)) * (1 - 0.4 * clamp(squall))
    this.follow(mu.g.gain, level, Math.max(0.02, this.musicFade / 3)) // (there, near enough, in musicFade s)
    if (this.musicWant === 0 && mu.g.gain.value < 0.002) {
      mu.src.stop()
      mu.src.disconnect()
      this.music = null
    }
  }

  /** after the levels change */
  /** the Home Alone fan, each frame: how fast it runs (0 still … 1 full) and where it stands across the screen (−1 … 1) */
  fan(level: number, pan: number) {
    if (!this.ctx || !this.fanAir || !this.fanHum || !this.fanChop) return
    const now = this.ctx.currentTime, k = Math.max(0, Math.min(1, level)), v = this.mix.fan
    this.fanAir.g.gain.setTargetAtTime(k * k * 0.5 * v, now, 0.1)
    this.fanAir.f.frequency.setTargetAtTime(500 + 1100 * k, now, 0.1)
    this.fanHum.g.gain.setTargetAtTime(k * 0.05 * v, now, 0.1)
    this.fanHum.o.frequency.setTargetAtTime(40 + 70 * k, now, 0.1)
    this.fanChop.o.frequency.setTargetAtTime(4 * 4.5 * k, now, 0.1) // (four blades going past, about four and a half turns a second at full)
    this.fanChop.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.1)
  }

  /**
   * The wind starting to whirl (a tornado gathering while the globe is spun fast): every frame, how far it has got
   * (0 = nothing … 1 = about to break). Air through a narrow band that climbs in pitch and swells, with a slow
   * rising whine and a wobble in it that quickens — so it is heard that something is coming. 0 lets it die away.
   */
  /** the globe lifted and spun, heard very softly (see globe-move.ts): up speed (globe units/s), turns a second */
  private moveSnd: GlobeMoveSound | null = null
  globeMove(dt: number, up: number, turns: number) {
    if (!this.ctx || !this.white) return
    ;(this.moveSnd ??= new GlobeMoveSound(this.ctx, this.bus.globe, this.white)).update(dt, up, turns)
  }
  whirl(level: number) {
    const ctx = this.ctx
    if (!ctx) return
    const k = Math.max(0, Math.min(1, level)), now = ctx.currentTime
    if (k > 0.001 && !this.whirlNodes) {
      const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
      const whine = ctx.createOscillator(), wg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain()
      src.buffer = this.white; src.loop = true
      bp.type = 'bandpass'; bp.Q.value = 3
      g.gain.value = 0
      whine.type = 'sine'; wg.gain.value = 0
      lfo.frequency.value = 2; lg.gain.value = 0
      lfo.connect(lg).connect(g.gain) // (the wobble: the air swells and dips, faster as it builds)
      src.connect(bp).connect(g).connect(this.bus.ambience)
      whine.connect(wg).connect(this.bus.ambience)
      src.start(); whine.start(); lfo.start()
      this.whirlNodes = { src, bp, g, whine, wg, lfo, lg }
    }
    const n = this.whirlNodes
    if (!n) return
    const v = this.mix.wind * 1.4
    n.g.gain.setTargetAtTime(k * k * 0.45 * v, now, 0.15)
    n.lg.gain.setTargetAtTime(k * k * 0.18 * v, now, 0.15)
    n.bp.frequency.setTargetAtTime(220 + 1500 * k * k, now, 0.15)
    n.lfo.frequency.setTargetAtTime(1.5 + 7 * k, now, 0.2)
    n.whine.frequency.setTargetAtTime(180 + 520 * k * k, now, 0.15)
    n.wg.gain.setTargetAtTime(k * k * 0.025 * v, now, 0.15)
    if (k <= 0.001) {
      this.whirlQuiet += 1
      if (this.whirlQuiet > 120) { for (const x of [n.src, n.whine, n.lfo]) { x.stop(); x.disconnect() } ; this.whirlNodes = null; this.whirlQuiet = 0 } // (gone quiet a while: let it go)
    } else this.whirlQuiet = 0
  }
  private whirlNodes: { src: AudioBufferSourceNode; bp: BiquadFilterNode; g: GainNode; whine: OscillatorNode; wg: GainNode; lfo: OscillatorNode; lg: GainNode } | null = null
  private whirlQuiet = 0

  applyMix() {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.on ? this.mix.master : 0, now, 0.1)
    this.outGate.gain.setTargetAtTime(this.on ? 1 : 0, now, 0.05)
    this.openingIn?.gain.setTargetAtTime(this.mix.master, now, 0.1)
    this.muffle.frequency.setTargetAtTime(18000 * Math.pow(1200 / 18000, this.mix.muffle), now, 0.1)
    this.wet.gain.setTargetAtTime(this.mix.room, now, 0.1)
    this.farLP.frequency.setTargetAtTime(9000 * Math.pow(500 / 9000, this.mix.farCut), now, 0.1)
    this.farSend.gain.setTargetAtTime(this.mix.farRoom, now, 0.1)
    this.voiceOut.gain.setTargetAtTime(this.on ? this.mix.master : 0, now, 0.1)
    this.musicDuck.gain.setTargetAtTime(this.musicLevel(), now, 0.1)
    for (const [k, v] of Object.entries(this.groups)) this.bus[k as keyof Sound['groups']].gain.setTargetAtTime(this.held && k !== 'music' && k !== 'cues' ? 0 : v, now, this.held ? 0.05 : 0.8) // (let go of: the world fades in under the ink)
  }

  private follow(p: AudioParam, v: number, tc = 0.12) {
    p.setTargetAtTime(v, this.ctx!.currentTime, tc)
  }

  /**
   * Every frame. wind: the blizzard's wind speed; gust: how much it is gusting right now (1 = steady);
   * squall: how much of a passing small blizzard is blowing (0 … 1).
   * moving: how fast the globe itself is moving; turning: how fast it is turning. (Only while it is
   * being moved does the water make a sound: once it is still, the snow settling inside is silent.)
   */
  update(dt: number, s: { wind: number; gust: number; moving: number; turning: number; squall: number; twister?: number; hush?: number }) {
    if (!this.ctx || this.ctx.state !== 'running') return
    this.t += dt
    const m = this.mix
    // wind: a low roar that rises with its speed (with the square of it: next to nothing in still air or light
    // snow, full in a blizzard), and a whistle that comes in only when it blows hard
    const q = clamp(s.squall)
    const w = (1 - Math.exp(-s.wind * 0.45)) * clamp(s.gust, 0.3, 1.8)
    // (a squall hits fast: the wind follows it within a tenth of a second)
    const tc = q > 0.05 ? 0.08 : 0.25
    this.follow(this.windLow.g.gain, m.wind * (0.01 + 0.37 * w * w) * (1 + 1.3 * q), tc)
    this.follow(this.windLow.f.frequency, 180 + 520 * w + 500 * q, tc)
    this.follow(this.windHigh.g.gain, m.wind * (0.22 * Math.max(0, w - 0.35) ** 1.5 + 0.16 * q), tc)
    this.follow(this.windHigh.f.frequency, 600 + 900 * w + 800 * q + 260 * Math.sin(this.t * 0.37) + 140 * Math.sin(this.t * 1.13) + 180 * q * Math.sin(this.t * 3.1), 0.12)
    // the recorded wind, when it has loaded, takes over from the made one: louder and opener the
    // harder it blows; in a squall a second take of it, sped up, comes in on top — higher and harder
    const rec = this.windRec.length === 2
    if (rec) {
      const [bed, storm] = this.windRec
      // (the held breath before a tornado: the wind all but stops)
      this.follow(bed.g.gain, m.wind * (0.02 + 0.34 * w * w) * (1 + 2 * q) * (1 - 0.85 * (s.hush ?? 0)), (s.hush ?? 0) > 0.05 ? 0.15 : tc)
      this.follow(bed.f.frequency, 500 + 4500 * w * w + 9000 * q, tc)
      // a tornado in the globe: the hard wind rises and whirls round you, higher and higher as it gathers
      const tw = clamp(s.twister ?? 0)
      this.follow(storm.g.gain, m.wind * (0.9 * q * clamp(s.gust, 0.6, 1.5) + 1.1 * tw), tc)
      this.follow(storm.f.frequency, 2500 + 12000 * Math.max(q, tw), tc)
      this.follow(storm.src.playbackRate, 1.32 + 0.45 * tw, 0.3)
      this.follow(storm.p.pan, 0.75 * tw * Math.sin(this.t * (3 + 3 * tw)), 0.05)
      this.follow(bed.p.pan, -0.35 * tw * Math.sin(this.t * (3 + 3 * tw)), 0.05)
      this.follow(this.windLow.g.gain, 0, 0.3)
      this.follow(this.windHigh.g.gain, 0, 0.3)
    }
    this.updateMusic(s.twister ?? 0, q)
    // …and it buffets: a deep, uneven pressure in the low end
    this.follow(this.buffet.g.gain, m.wind * 0.35 * q * (0.6 + 0.4 * Math.abs(Math.sin(this.t * 2.7) * Math.sin(this.t * 1.1))), 0.06)
    this.follow(this.hush.gain, m.hush * 0.12, 0.5)
    // a squall: the wind's roar and whistle rise with it (above), and the snow itself is heard —
    // a fine hiss of flakes driven against everything, rising and falling with the gusts
    this.follow(this.snowHiss.g.gain, m.blizzard * (rec ? 0.05 : 0.13) * q * clamp(s.gust, 0.4, 1.6), 0.08)
    this.follow(this.snowHiss.f.frequency, 3200 + 2400 * q + 500 * Math.sin(this.t * 0.8), 0.3)
    // water: a wash while the globe is shaken, brighter the harder — and gone the moment it is still
    const sl = clamp(s.moving / 8 + s.turning / 3, 0, 1.4)
    this.follow(this.slosh.g.gain, m.slosh * 0.16 * sl * sl, sl > 0.05 ? 0.05 : 0.12)
    this.follow(this.slosh.f.frequency, 380 + 700 * sl, 0.08)
    // bubbles: a few little rising blips, only while it is being shaken hard
    if (sl > 0.25 && m.bubbles > 0) {
      this.bubbleDue -= dt * (sl - 0.25) * 22
      while (this.bubbleDue < 0) {
        this.bubbleDue += Math.random() * 1.6
        this.bubble(clamp(sl) * m.bubbles)
      }
    }
  }

  private bubble(level: number) {
    if (!this.room(8)) return
    const ctx = this.ctx!, now = ctx.currentTime + Math.random() * 0.03
    const o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createStereoPanner()
    const f = 420 + Math.random() * 1100, len = 0.04 + Math.random() * 0.06
    o.frequency.setValueAtTime(f, now)
    o.frequency.exponentialRampToValueAtTime(f * (1.4 + Math.random() * 0.6), now + len)
    g.gain.value = 0
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(0.05 * level, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + len)
    pan.pan.value = (Math.random() - 0.5) * 0.5
    o.connect(g).connect(pan).connect(this.bus.globe)
    this.release(o, now + len + 0.02, now)
  }

  /** how many sounds may ring at once; false = skip this one */
  private room(max: number) {
    return !!this.ctx && this.ctx.state === 'running' && this.voices < max
  }
  private release(src: AudioScheduledSourceNode, end: number, start = 0) {
    this.voices++
    src.start(start)
    src.stop(end)
    this.live.add(src)
    src.onended = () => { this.voices--; this.live.delete(src); src.disconnect() }
  }
  /** every one-off sound still playing (so a scene change can cut them) */
  private live = new Set<AudioScheduledSourceNode>()
  /** a scene changing by a shake: whatever is still sounding from the old one stops — Santa mid-line, the one-off sounds
   *  (a hiss, a crackle, a ring), the music — faded out in a breath, not clicked off. Returns when the air is clear (s from now). */
  cutForScene() {
    this.stopHintVoice()
    if (!this.ctx) return 0
    const now = this.ctx.currentTime, F = 0.09
    for (const k of ['objects', 'events', 'globe'] as const) {
      const g = this.bus[k].gain
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + F)
      g.setValueAtTime(0, now + F + 0.01); g.linearRampToValueAtTime(this.groups[k], now + F + 0.03)
    }
    for (const s of this.live) { try { s.stop(now + F) } catch { /* not started or done */ } }
    this.hushMusic(0.6) // (the old scene's music let go; the new one's comes in with it)
    return F + 0.03
  }
  /** no more than one from `key` every `gap` seconds */
  private spaced(key: string, gap: number) {
    const now = this.ctx?.currentTime ?? 0, was = this.last.get(key) ?? -9
    if (now - was < gap) return false
    this.last.set(key, now)
    return true
  }

  /** a struck thing: its partials, ringing out; a click of noise for the strike itself */
  private strike(partials: Partial[], level: number, pan: number, click: number, clickF: number, extraMuffle = 0) {
    if (!this.room(20)) return
    const ctx = this.ctx!, now = ctx.currentTime
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = level
    p.pan.value = clamp(pan, -1, 1)
    let tail: AudioNode = out
    if (extraMuffle > 0) {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 5000 * Math.pow(0.12, extraMuffle)
      out.connect(lp)
      tail = lp
    }
    tail.connect(p).connect(this.bus.objects)
    let end = 0
    for (const [f, a, d] of partials) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.01)
      g.gain.value = 0 // (silent until its envelope starts: a gain is 1 until told otherwise)
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(a, now + 0.002)
      g.gain.exponentialRampToValueAtTime(0.0001, now + d)
      o.connect(g).connect(out)
      this.release(o, now + d + 0.02)
      end = Math.max(end, d)
    }
    if (click > 0) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white
      f.type = 'bandpass'
      f.frequency.value = clickF
      f.Q.value = 1.2
      g.gain.setValueAtTime(click, now)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03)
      s.connect(f).connect(g).connect(out)
      this.voices++
      s.start(now, Math.random() * 3)
      s.stop(now + 0.04)
      s.onended = () => { this.voices--; s.disconnect() }
    }
    setTimeout(() => out.disconnect(), (end + 0.2) * 1000)
  }

  /** the globe lands on its base: a soft heavy thud, and the glass rings a moment. strength 0 … 1 */
  /** a walnut cracked in the nutcracker's jaws: a sharp crack, then the shell crunching as it breaks up */
  crunch() {
    const ctx = this.ctx
    if (!ctx || !this.room(12)) return
    const now = ctx.currentTime, k = this.mix.gifts
    for (let i = 0; i < 7; i++) {
      const at = now + (i === 0 ? 0 : 0.012 + Math.random() * 0.09), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white
      f.type = 'bandpass'; f.frequency.value = i === 0 ? 2600 : 1400 + Math.random() * 2600; f.Q.value = i === 0 ? 0.8 : 2.5
      const a = (i === 0 ? 0.9 : 0.25 + Math.random() * 0.3) * k
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(a, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + (i === 0 ? 0.05 : 0.025))
      s.connect(f).connect(g).connect(this.bus.objects)
      this.voices++
      s.start(at, Math.random() * 3); s.stop(at + 0.07)
      s.onended = () => { this.voices--; s.disconnect(); f.disconnect(); g.disconnect() }
    }
  }
  /** a wooden stick dropping onto a hard floor: a hollow clack (a ringing band of noise) and a dull knock under it */
  /** the glass giving: a sharp crack — a snap of noise with a glassy ring over it (k: how big) */
  glassCrack(k = 1) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const now = ctx.currentTime, v = this.mix.glass * k
    const done = (...n: AudioNode[]) => () => { this.voices--; for (const x of n) x.disconnect() }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = this.white; f.type = 'highpass'; f.frequency.value = 1800 + Math.random() * 1500
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.9 * v, now + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06 + 0.08 * k)
    s.connect(f).connect(g).connect(this.voiceOut); this.voices++; s.start(now, Math.random() * 2); s.stop(now + 0.2); s.onended = done(s, f, g)
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator(), og = ctx.createGain()
      o.type = 'sine'; o.frequency.value = 2400 + Math.random() * 3600
      og.gain.setValueAtTime(0, now); og.gain.linearRampToValueAtTime(0.05 * v, now + 0.002); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.3 + Math.random() * 0.4)
      o.connect(og).connect(this.voiceOut); this.voices++; o.start(now); o.stop(now + 0.8); o.onended = done(o, og)
    }
  }
  /** the witch's hat melting: a long hiss of steam, swelling and dying away, with the water bubbling and spitting under it */
  meltHiss(seconds = 4) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const now = ctx.currentTime, v = this.mix.glass
    const done = (...n: AudioNode[]) => () => { this.voices--; for (const x of n) x.disconnect() }
    { // the hiss
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white; s.loop = true; f.type = 'highpass'; f.frequency.value = 3200
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.32 * v, now + 0.25); g.gain.setTargetAtTime(0.14 * v, now + 0.6, seconds * 0.35); g.gain.setTargetAtTime(0, now + seconds * 0.85, 0.5)
      s.connect(f).connect(g).connect(this.voiceOut); this.voices++; s.start(now); s.stop(now + seconds + 2); s.onended = done(s, f, g)
    }
    for (let i = 0; i < Math.round(seconds * 9); i++) { // the bubbling
      const at = now + Math.random() * seconds * 0.9, o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; const f0 = 500 + Math.random() * 900
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 2.2, at + 0.05)
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.06 * v, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07)
      o.connect(g).connect(this.voiceOut); this.voices++; o.start(at); o.stop(at + 0.1); o.onended = done(o, g)
    }
  }
  /** the glass bursting: a heavy low thump, a crash of noise, then a long scatter of glassy tinkles as the pieces fall */
  glassShatter() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const now = ctx.currentTime, v = this.mix.glass
    const done = (...n: AudioNode[]) => () => { this.voices--; for (const x of n) x.disconnect() }
    { // the thump
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.setValueAtTime(120, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.35)
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.9 * v, now + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
      o.connect(g).connect(this.voiceOut); this.voices++; o.start(now); o.stop(now + 0.55); o.onended = done(o, g)
    }
    { // the crash
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white; f.type = 'highpass'; f.frequency.value = 900
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.8 * v, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9)
      s.connect(f).connect(g).connect(this.voiceOut); this.voices++; s.start(now, Math.random() * 2); s.stop(now + 1); s.onended = done(s, f, g)
    }
    for (let i = 0; i < 46; i++) { // the pieces: tinkles, thick at first, thinning out over a couple of seconds
      const at = now + 0.05 + Math.pow(Math.random(), 1.8) * 2.4
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = 2200 + Math.random() * 5200
      const peak = (0.03 + Math.random() * 0.06) * v * (1 - (at - now) / 3)
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08 + Math.random() * 0.35)
      o.connect(g).connect(this.voiceOut); this.voices++; o.start(at); o.stop(at + 0.5); o.onended = done(o, g)
    }
  }
  /** the menu: a low breath of air that rises while the globe is held, and one deep distant clock bell as the dial
   *  appears (assets/audio/menu-open: the bell 1.4 s in). Begun with the hold, so the bell lands as the menu opens;
   *  opened without a hold, it starts just before the bell. Let go too soon, and the breath fades away */
  menuSound(from: 'hold' | 'open') {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    if (!(this.openBuf instanceof AudioBuffer)) { this.warmOpen(); return }
    if (from === 'open' && this.openSrc) return // (already under way from the hold)
    this.menuSoundStop(0.05)
    const s = ctx.createBufferSource(), g = ctx.createGain()
    s.buffer = this.openBuf; g.gain.value = this.mix.menuSfx
    s.connect(g).connect(this.voiceOut); this.voices++
    s.start(0, from === 'hold' ? Math.max(0, 1.4 - this.menuHold) : 1.3)
    s.onended = () => { this.voices--; s.disconnect(); g.disconnect(); if (this.openSrc?.s === s) this.openSrc = null }
    this.openSrc = { s, g }
  }
  /** the hold let go before the menu opened: the breath fades out */
  menuSoundStop(fade = 0.4) {
    const o = this.openSrc, ctx = this.ctx
    if (!o || !ctx) return
    this.openSrc = null
    o.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); try { o.s.stop(ctx.currentTime + fade) } catch { /* gone */ }
  }
  warmOpen() { if (!LITE && this.ctx && !this.openBuf) { this.openBuf = 'loading'; const ctx = this.ctx; void fetch(MENU_OPEN).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { this.openBuf = b }).catch(() => { this.openBuf = null }) } }
  private openBuf: AudioBuffer | 'loading' | null = null
  private openSrc: { s: AudioBufferSourceNode; g: GainNode } | null = null
  /** how long the hold is (s), so the bell can be timed to the opening */
  menuHold = 1.2
  /** a marker drawing itself: one tick of a real clock (assets/audio/clock-tick), from its side of the picture — each a
   *  hair different in pitch, a big marker a little lower and fuller */
  menuTick(big: boolean, step: number, pan: number) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return // (not held back by how many other sounds are playing)
    void step
    if (!this.tickBuf) { this.tickBuf = 'loading'; void fetch(CLOCK_TICK).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { this.tickBuf = b }).catch(() => { this.tickBuf = null }) }
    if (!(this.tickBuf instanceof AudioBuffer)) return
    // (the file just as it is: no panning, no pitch, nothing added — straight out, past the room)
    const s = ctx.createBufferSource(), g = ctx.createGain()
    s.buffer = this.tickBuf
    g.gain.value = big ? this.mix.tickBig : this.mix.tickSmall // (each marker its own volume: the films' louder)
    void pan
    s.connect(g).connect(this.voiceOut); this.voices++; s.start(); s.onended = () => { this.voices--; s.disconnect(); g.disconnect() }
  }
  /** the crooked clock: one step of a hand — the clock's own tick (the hour hand's a little heavier) */
  clockStep(hour: boolean) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    if (!(this.tickBuf instanceof AudioBuffer)) { this.warmTick(); return }
    const s = ctx.createBufferSource(), g = ctx.createGain()
    s.buffer = this.tickBuf; s.playbackRate.value = hour ? 0.82 : 1.05; g.gain.value = this.mix.clock * (hour ? 1.3 : 0.9)
    s.connect(g).connect(this.voiceOut); this.voices++; s.start(); s.onended = () => { this.voices--; s.disconnect(); g.disconnect() }
  }
  /** midnight's bell: how loud (× the clock's sounds), and how much of the deep shudder under it */
  readonly tollMix = { level: 1.6, body: 1 }
  /** midnight: a great old bell, struck — deep, its overtones beating, ringing a long time */
  toll() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const now = ctx.currentTime, v = this.mix.clock * this.tollMix.level
    // (under it all, felt more than heard: the tower itself shuddering with the stroke)
    { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(62, now); o.frequency.exponentialRampToValueAtTime(44, now + 1.2)
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.9 * v * this.tollMix.body, now + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
      o.connect(g).connect(this.voiceOut); this.voices++; o.start(now); o.stop(now + 2.5); o.onended = () => { this.voices--; o.disconnect(); g.disconnect() } }
    for (const [f, a, len] of [[49, 0.35, 7], [98, 0.5, 7], [196, 0.28, 5], [233, 0.18, 4], [294, 0.14, 3.4], [392, 0.08, 2.4], [523, 0.05, 1.8], [98.6, 0.3, 7]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(a * v, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + len)
      o.connect(g).connect(this.voiceOut); this.voices++; o.start(now); o.stop(now + len + 0.1); o.onended = () => { this.voices--; o.disconnect(); g.disconnect() }
    }
    const s = ctx.createBufferSource(), f2 = ctx.createBiquadFilter(), g2 = ctx.createGain() // (the clapper's strike)
    s.buffer = this.white; f2.type = 'bandpass'; f2.frequency.value = 1400; f2.Q.value = 2
    g2.gain.setValueAtTime(0, now); g2.gain.linearRampToValueAtTime(0.8 * v, now + 0.002); g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    s.connect(f2).connect(g2).connect(this.voiceOut); this.voices++; s.start(now); s.stop(now + 0.15); s.onended = () => { this.voices--; s.disconnect(); f2.disconnect(); g2.disconnect() }
  }
  /** fetched ahead (the first tick must not be late): called as the menu starts to gather */
  warmTick() { if (this.ctx && !this.tickBuf) { this.tickBuf = 'loading'; const ctx = this.ctx; void fetch(CLOCK_TICK).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { this.tickBuf = b }).catch(() => { this.tickBuf = null }) } }
  private tickBuf: AudioBuffer | 'loading' | null = null
  woodClack(hard = 1) {
    const ctx = this.ctx
    if (!ctx || !this.spaced('woodClack', 0.06) || !this.room(6)) return
    const now = ctx.currentTime, k = this.mix.gifts * (0.3 + 0.7 * hard)
    for (let i = 0; i < 2; i++) {
      const at = now + i * 0.012, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white; f.type = 'bandpass'; f.frequency.value = i ? 1900 + Math.random() * 400 : 700 + Math.random() * 200; f.Q.value = i ? 6 : 10
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime((i ? 0.45 : 0.9) * k, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + (i ? 0.05 : 0.12))
      s.connect(f).connect(g).connect(this.bus.objects); this.voices++; s.start(at, Math.random() * 3); s.stop(at + 0.14)
      s.onended = () => { this.voices--; s.disconnect(); f.disconnect(); g.disconnect() }
    }
  }
  /** a wooden figure bursting apart: a soft thump, a sharp crack of splitting wood, then a scatter of hollow wooden
   *  clacks as the pieces fly (all made here, no recording) */
  woodBurst() {
    const ctx = this.ctx
    if (!ctx || !this.room(16)) return
    const now = ctx.currentTime, k = this.mix.gifts
    const done = (...n: AudioNode[]) => () => { this.voices--; for (const x of n) x.disconnect() }
    // the thump: a short low drop in pitch
    {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.setValueAtTime(150, now); o.frequency.exponentialRampToValueAtTime(45, now + 0.22)
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.9 * k, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
      o.connect(g).connect(this.bus.objects); this.voices++; o.start(now); o.stop(now + 0.3); o.onended = done(o, g)
    }
    // the crack: a bright split, two quick layers
    for (let i = 0; i < 2; i++) {
      const at = now + i * 0.008, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white; f.type = 'bandpass'; f.frequency.value = i ? 3200 : 1700; f.Q.value = 1.2
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime((i ? 0.5 : 0.85) * k, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09)
      s.connect(f).connect(g).connect(this.bus.objects); this.voices++; s.start(at, Math.random() * 3); s.stop(at + 0.1); s.onended = done(s, f, g)
    }
    // the clacks: hollow, woody (a ringing band), scattered over the next half second
    for (let i = 0; i < 9; i++) {
      const at = now + 0.03 + Math.random() * 0.5, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white; f.type = 'bandpass'; f.frequency.value = 550 + Math.random() * 900; f.Q.value = 9
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime((0.35 + Math.random() * 0.45) * k, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06 + Math.random() * 0.05)
      s.connect(f).connect(g).connect(this.bus.objects); this.voices++; s.start(at, Math.random() * 3); s.stop(at + 0.13); s.onended = done(s, f, g)
    }
  }
  /** a spider dropping onto the floor and scuttling off: a dry little patter of feet */
  skitter() {
    const ctx = this.ctx
    if (!ctx || !this.spaced('skitter', 0.035) || !this.room(10)) return
    const now = ctx.currentTime, k = this.mix.gifts * 0.35
    for (let i = 0; i < 4; i++) {
      const at = now + i * (0.018 + Math.random() * 0.02), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.white
      f.type = 'bandpass'; f.frequency.value = 3500 + Math.random() * 3000; f.Q.value = 3
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(k * (0.4 + Math.random() * 0.6), at + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.012)
      s.connect(f).connect(g).connect(this.bus.objects)
      this.voices++
      s.start(at, Math.random() * 3); s.stop(at + 0.02)
      s.onended = () => { this.voices--; s.disconnect(); f.disconnect(); g.disconnect() }
    }
  }
  /** a riddle written in gold at the foot of the picture: a soft breath of sparkle — a few tiny, faint pings rising with
   *  the sparks off the words, over a whisper of air; no strike, no click (level 0 … 1) */
  goldSparkle(level: number) {
    if (!this.ctx || level < 0.005 || !this.spaced('goldSparkle', 0.4)) return
    const ctx = this.ctx, now = ctx.currentTime, dur = 1.1
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(level, now + 0.25); out.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    out.connect(this.bus.objects)
    const n = this.noise(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.5
    bp.frequency.setValueAtTime(5200, now); bp.frequency.exponentialRampToValueAtTime(8600, now + dur)
    const ng = ctx.createGain(); ng.gain.value = 0.18; n.connect(bp).connect(ng).connect(out); this.release(n, now + dur + 0.05, now)
    for (let i = 0; i < 9; i++) {
      const at = now + 0.05 + (i / 9) * dur * 0.7 + Math.random() * 0.04, f = 3600 + i * 260 + Math.random() * 900 // (rising, as the sparks do)
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.05, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12 + Math.random() * 0.1)
      o.connect(g).connect(out); this.release(o, at + 0.3, at)
    }
  }
  /** a tiny gold bell striking the floor and ringing (level 0 … 1) */
  tinyBell(level: number) {
    if (level < 0.03 || !this.spaced('tinyBell', 0.06)) return
    this.strike([[2380, 1.4, 0.8], [3960, 0.9, 0.45], [6140, 0.55, 0.3], [8750, 0.3, 0.16]], level * this.mix.gifts * 0.8, 0, 0.08, 5200)
  }

  /** the globe set down on the floor: a thud — and the glass rings only when `ring` (lifted up and let go, not
   *  coming back down from a shake) */
  knock(strength: number, ring = true) {
    if (strength < 0.03 || !this.spaced('knock', 0.12)) return
    const k = clamp(strength) * this.mix.knock
    const ctx = this.ctx
    if (!ctx) return
    // the thud: a low body falling in pitch
    if (this.room(20)) {
      const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain()
      g.gain.value = 0
      o.frequency.setValueAtTime(115, now)
      o.frequency.exponentialRampToValueAtTime(52, now + 0.16)
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(0.5 * k, now + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
      o.connect(g).connect(this.bus.globe)
      this.release(o, now + 0.26)
    }
    if (ring) this.strike([[1160, 0.05, 0.9], [2710, 0.03, 0.55], [4890, 0.018, 0.3], [7300, 0.008, 0.18]], k * (0.4 + 0.6 * strength), 0, 0.12, 900)
  }

  /**
   * A glass bauble strikes something. It is a thin glass shell (a few tenths of a millimetre of
   * glass round a ball of air, a metal cap on top), so:
   * · it rings in many modes, not in tune with one another (a shell's are crowded and inharmonic),
   *   all high — bending modes go as thickness ÷ radius², so a small ball rings far higher;
   * · each ball has its own voice (no two are blown quite the same thickness), and each strike
   *   wakes its modes a little differently, depending on where on the sphere it is hit;
   * · how bright the strike is depends on how long the contact lasts: glass on glass is over in a
   *   tenth of a millisecond and wakes every mode; glass dropping into snow takes milliseconds,
   *   which wakes only the lowest, and the snow then holds the shell and damps it at once;
   * · a harder hit is louder and a little brighter still (the contact is shorter: Hertz);
   * · the air inside gives a faint low note (it resonates through the hole under the cap);
   * · on a hard hit the loose cap rattles, just after.
   * strength 0 … 1 (the speed of the impact); size: its radius (1 = an ordinary ball); pan −1 … 1;
   * on: snow (the floor), another ball (size2 = its size), or the globe's glass. key: which ball.
   */
  clink(strength: number, size: number, pan: number, on: 'floor' | 'ball' | 'glass', key = '', size2 = 0) {
    if (strength < 0.03 || !this.spaced('clink' + key + on, 0.035)) return
    const v = clamp(strength)
    if (this.hits.length) { this.recordedClink(v, size, pan, on, key, size2); return }
    if (on === 'ball') {
      this.shell(v, size, key, pan, 0.00012, 0.85)
      if (size2) this.shell(v, size2, key + 'b', pan, 0.00012, 0.85)
      this.grain(v * 0.5, 9000, 0.002, pan) // the contact itself: a tiny glassy tick
    } else if (on === 'glass') {
      this.shell(v, size, key, pan, 0.00015, 0.85)
      // the globe is thick and heavy: it hardly moves, and gives back only a short lower ring
      this.strike([[1160, 0.035, 0.5], [2710, 0.02, 0.3], [4890, 0.01, 0.18]], v * this.mix.clink, pan, 0, 0)
      this.grain(v * 0.5, 8000, 0.002, pan)
    } else {
      this.shell(v * 0.8, size, key, pan, 0.0035, 0.18)
      this.grain(v * 0.9, 1100, 0.03, pan) // the snow taking it: a soft crunch
    }
    // the loose cap rattles, a moment after
    if (v > 0.35 && on !== 'floor') {
      for (let k = 0; k < 2; k++) setTimeout(() => this.grain((v - 0.3) * 0.5 * (k ? 0.5 : 1), 6800, 0.006, pan), 8 + k * 22 + Math.random() * 10)
    }
  }

  /**
   * The recorded bauble: one of its real impacts — a hard one for a hard knock, one of its little
   * bounces for a soft one — played faster for a smaller ball (higher) and slower for a big one,
   * each ball at its own pitch. Into the snow it is muffled and stopped short; against another ball
   * both ring; against the globe the heavy glass answers it.
   */
  private recordedClink(v: number, size: number, pan: number, on: 'floor' | 'ball' | 'glass', key: string, size2: number) {
    const one = (sz: number, k: string, delay: number, level: number) => {
      if (!this.room(64)) return
      const ctx = this.ctx!, now = ctx.currentTime + delay
      let h = 2166136261
      for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
      const voice = ((h >>> 0) % 1000) / 1000
      const pool = v > 0.55 ? [0, 1, 2] : v > 0.25 ? [3, 5, 7] : [4, 6, 8, 9]
      const hit = this.hits[pool[Math.floor(Math.random() * pool.length)]]
      const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner()
      src.buffer = hit.buf
      src.playbackRate.value = clamp(Math.pow(1 / Math.max(0.4, sz), 1.3) * (0.93 + 0.14 * voice) * (0.98 + 0.04 * Math.random()), 0.5, 2.2)
      const target = (0.2 + 0.8 * v) * this.mix.clink * level
      g.gain.value = (target / hit.peak) * 0.55
      p.pan.value = clamp(pan, -1, 1)
      let tail: AudioNode = src
      if (on === 'floor') {
        // into the snow: dull, and held still almost at once
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 1400 + 1600 * v
        src.connect(lp)
        tail = lp
        g.gain.setValueAtTime(g.gain.value, now + 0.012)
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07)
      }
      tail.connect(g).connect(p).connect(this.bus.objects)
      this.voices++
      src.start(now)
      src.onended = () => { this.voices--; src.disconnect(); p.disconnect() }
    }
    if (on === 'ball') {
      one(size, key, 0, 0.8)
      if (size2) one(size2, key + 'b', 0.002 + Math.random() * 0.004, 0.7)
    } else if (on === 'glass') {
      one(size, key, 0, 0.9)
      this.strike([[1160, 0.035, 0.5], [2710, 0.02, 0.3], [4890, 0.01, 0.18]], v * this.mix.clink, pan, 0, 0)
    } else {
      one(size, key, 0, 0.7)
      this.grain(v * 0.9, 1100, 0.03, pan) // the snow taking it
    }
  }

  /** the shell ringing: v = impact speed (0 … 1), contact: how long the strike lasts (s), hold: how long it is let ring (1 = free in the air) */
  private shell(v: number, size: number, key: string, pan: number, contact: number, hold: number) {
    const busy = this.voices > 40
    if (!this.room(64)) return
    const ctx = this.ctx!, now = ctx.currentTime
    // this ball's own voice: its glass a little thicker or thinner, each mode a little off (fixed per ball)
    let h = 2166136261
    for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
    const r = (n: number) => { const x = Math.sin((h >>> 0) * 0.0001 + n * 12.9898) * 43758.5453; return x - Math.floor(x) }
    const R = Math.max(0.4, size)
    const f1 = clamp(2150 * (0.85 + 0.3 * r(1)) / (R * R), 700, 9000)
    const tau = contact * Math.pow(Math.max(0.05, v), -0.2) // harder: shorter contact, brighter
    const reach = (f: number) => 1 / Math.sqrt(1 + Math.pow(f * tau * 1.6, 4)) // how much a strike that long wakes a mode at f
    const RATIOS = [1, 1.47, 1.98, 2.56, 3.17, 3.83, 4.52, 5.27]
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = v * this.mix.clink * 0.8
    p.pan.value = clamp(pan, -1, 1)
    out.connect(p).connect(this.bus.objects)
    let end = 0
    RATIOS.slice(0, busy ? 4 : 8).forEach((ratio, n) => {
      const f = f1 * ratio * (1 + (r(10 + n) - 0.5) * 0.06)
      if (f > 15000) return
      // thin glass: the higher the mode, the sooner it dies; held in snow, all die at once
      const t60 = (0.62 * Math.sqrt(2150 / f1)) / (1 + 0.38 * n) * hold
      const a = reach(f) * (0.6 + 0.8 * Math.random()) / Math.sqrt(n + 1) * 0.09
      if (a < 0.002) return
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f
      g.gain.value = 0
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(a, now + 0.0006)
      g.gain.setTargetAtTime(0, now + 0.0006, t60 / 6.9)
      o.connect(g).connect(out)
      this.release(o, now + t60 + 0.05)
      end = Math.max(end, t60)
    })
    // the air inside: a faint low note through the hole under the cap (lower for a bigger ball)
    {
      const f = 300 / Math.pow(R, 1.5), o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f
      g.gain.value = 0
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(0.05 * reach(f), now + 0.002)
      g.gain.setTargetAtTime(0, now + 0.002, 0.012)
      o.connect(g).connect(out)
      this.release(o, now + 0.12)
    }
    setTimeout(() => out.disconnect(), (end + 0.3) * 1000)
  }

  // ── the Polar Express (all made here: noise and tones, nothing recorded) ──
  /** steam let out at the floor: a roaring hiss that swells and dies away over a few seconds */
  steamHiss(level = 1) {
    if (!this.room(40)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = level * this.mix.blizzard
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = this.white
    s.loop = true
    hp.type = 'highpass'; hp.frequency.value = 1800
    bp.type = 'peaking'; bp.frequency.value = 5200; bp.gain.value = 6; bp.Q.value = 0.8
    g.gain.value = 0
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(0.5 * k, now + 0.08)
    g.gain.setTargetAtTime(0.22 * k, now + 0.4, 0.6)
    g.gain.setTargetAtTime(0, now + 2.2, 1.1)
    hp.frequency.setTargetAtTime(900, now + 0.6, 1.5) // (it softens and darkens as it spreads)
    s.connect(hp).connect(bp).connect(g).connect(this.bus.events)
    this.release(s, now + 7)
    s.onended = () => { this.voices--; s.disconnect(); g.disconnect() }
  }
  /** a candle snuffed: a short soft breath of air, 'pouff' — a burst of low-passed noise falling away, and a faint low thump */
  static PUFF = { loud: 0.9, length: 0.45, tone: 900 }
  puff(pan = 0) {
    if (!this.room(30)) return
    const P = Sound.PUFF, ctx = this.ctx!, now = ctx.currentTime, k = P.loud * this.mix.blizzard
    const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
    s.buffer = this.white
    lp.type = 'lowpass'; lp.Q.value = 0.7
    lp.frequency.setValueAtTime(P.tone * 2.4, now); lp.frequency.exponentialRampToValueAtTime(P.tone * 0.35, now + P.length) // ('pou-ff': bright at the lips, darkening as it goes)
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.9 * k, now + 0.015); g.gain.setTargetAtTime(0, now + 0.05, P.length / 3.5)
    p.pan.value = Math.max(-1, Math.min(1, pan))
    s.connect(lp).connect(g).connect(p).connect(this.bus.events)
    this.release(s, now + P.length + 0.4, now)
  }
  /** a whistle has blown (the train's or the conductor's): how loud */
  onWhistle: ((level: number) => void) | null = null
  /** a steam whistle far off: a chord of three soft pipes, sliding up into it and down out of it */
  farWhistle(level = 1, len = 2.2) {
    this.onWhistle?.(level)
    if (!this.room(40)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = level * this.mix.wind
    const out = ctx.createGain(), lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'; lp.frequency.value = 1500 // (far off: the mist takes its edge)
    out.gain.value = 0
    out.gain.setValueAtTime(0, now)
    out.gain.linearRampToValueAtTime(0.16 * k, now + 0.25)
    out.gain.setValueAtTime(0.16 * k, now + len - 0.35)
    out.gain.linearRampToValueAtTime(0, now + len)
    out.connect(lp).connect(this.bus.ambience)
    for (const [f, a] of [[311, 1], [370, 0.8], [466, 0.6]] as [number, number][]) {
      const o = ctx.createOscillator(), og = ctx.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(f * 0.94, now)
      o.frequency.exponentialRampToValueAtTime(f, now + 0.3)
      o.frequency.setValueAtTime(f, now + len - 0.3)
      o.frequency.exponentialRampToValueAtTime(f * 0.96, now + len)
      og.gain.value = a / 3
      o.connect(og).connect(out)
      this.release(o, now + len + 0.05)
      o.onended = () => { this.voices--; o.disconnect() }
    }
    // the breath through it
    const b = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), bg = ctx.createGain()
    b.buffer = this.white
    bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = 2
    bg.gain.value = 0.25
    b.connect(bf).connect(bg).connect(out)
    this.release(b, now + len + 0.05)
    b.onended = () => { this.voices--; b.disconnect() }
    setTimeout(() => out.disconnect(), (len + 0.5) * 1000)
  }
  /** the conductor's pea whistle, close by: a short blast and a long one — a shrill two-pipe tone, trilling as the pea
   *  rattles in it, with breath through it */
  /** the music box: Christmas carols (old ones, free to play), high and tinkling, played as a hand-cranked one is — by
   *  the turning, note by note: `beats` is how far the crank has moved the tune on this frame, and each note sounds the
   *  moment the turning reaches it, so it goes exactly as fast as it is turned, and stops when it stops. Turned again
   *  after a rest (`fresh`), the next carol. The background music steps back while it plays. */
  private mb = { pos: 0, i: 0, song: -1, ducked: false, lastAt: -9, offs: [] as number[], len: 1 }
  /** `beats` may be negative: turned the other way the tune plays backwards, note by note */
  musicBox(beats: number, fresh = false) {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime, B = this.mb
    if (fresh || B.song < 0) {
      B.song = (B.song + 1) % CAROLS.length; B.i = 0; B.pos = -1e-6
      // where each note falls in the tune (beats), and the whole round with a breath after it
      const tune = CAROLS[B.song]; let at = 0
      B.offs = tune.map(([, len]) => { const o = at; at += len; return o }); B.len = at + 1
    }
    const tune = CAROLS[B.song], n = tune.length
    const at = (k: number) => Math.floor(k / n) * B.len + B.offs[((k % n) + n) % n] // (note k's place, rounds and all)
    const play = (k: number) => { this.tine(1046.5 * Math.pow(2, tune[((k % n) + n) % n][0] / 12), now + 0.005, 0.16); B.lastAt = now }
    if (beats && this.on) {
      B.pos += beats
      for (let c = 0; c < 8 && at(B.i) <= B.pos; c++) play(B.i++) // (forwards: each note as the turning reaches it)
      for (let c = 0; c < 8 && at(B.i - 1) > B.pos; c++) play(--B.i) // (backwards: each note as the turning goes back over it)
    }
    const playing = this.on && now - B.lastAt < 1.6
    if (playing !== B.ducked) { B.ducked = playing; this.bus.music.gain.setTargetAtTime(playing ? this.groups.music * 0.15 : this.groups.music, now, playing ? 0.3 : 1.2) }
  }
  /** the pirates' song: an original, slow, low dirge in D minor (no one's tune but ours) — a hummed men's chorus over a
   *  deep drone, and a heavy drum on the first beat of each bar; `on` 0 … 1 (its loudness follows it). The background
   *  music steps back while it plays. Every frame. */
  private sh = { at: 0, i: 0, k: 0, ducked: false, bar: 0 }
  shanty(on: number, dt: number) {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime, S = this.sh
    S.k += ((on ? 1 : 0) - S.k) * (1 - Math.exp(-dt * (on ? 0.7 : 0.6)))
    const playing = this.on && S.k > 0.02
    if (playing !== S.ducked) { S.ducked = playing; this.bus.music.gain.setTargetAtTime(playing ? this.groups.music * 0.08 : this.groups.music, now, playing ? 0.5 : 1.8) }
    if (!playing) { S.at = 0; if (S.k < 0.005) { S.i = 0; S.bar = 0 } return }
    const beat = 60 / 56, k = 0.07 * S.k * this.mix.shanty
    if (S.at < now) S.at = now + 0.05
    while (S.at < now + 0.2) {
      const [semi, len] = DIRGE[S.i % DIRGE.length]
      if (semi !== null) this.hum(146.83 * Math.pow(2, semi / 12), S.at, len * beat, k)
      // the drone and the drum, by the bar (4 beats): D and A under it, the drum on the one
      const barAt = Math.floor(S.bar)
      S.bar += len / 4
      if (Math.floor(S.bar) > barAt || S.i === 0) {
        const root = [0, 0, -2, -4][Math.floor(S.bar) % 4] // (D, D, C, Bb under the tune)
        this.hum(73.42 * Math.pow(2, root / 12), S.at, beat * 4.1, k * 0.9)
        this.hum(73.42 * Math.pow(2, (root + 7) / 12), S.at, beat * 4.1, k * 0.5)
        this.boom(S.at, k * 4)
      }
      S.at += len * beat
      S.i++
    }
  }
  /** a hummed men's voice: reedy saws, a little apart, through two vowel formants ("oh"), swelling in and out, a slow vibrato */
  private hum(f: number, at: number, len: number, k: number) {
    const ctx = this.ctx!, out = ctx.createGain()
    out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(k, at + Math.min(0.35, len * 0.3)); out.gain.setValueAtTime(k, at + len * 0.75); out.gain.linearRampToValueAtTime(0, at + len + 0.25)
    out.connect(this.bus.objects)
    const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.6; vg.gain.value = 5
    vib.connect(vg); vib.start(at); vib.stop(at + len + 0.3)
    for (const [fc, q, a] of [[420, 5, 1], [780, 6, 0.5]] as const) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fc; bp.Q.value = q
      const g = ctx.createGain(); g.gain.value = a
      bp.connect(g).connect(out)
      for (const det of [-9, 0, 8]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det
        vg.connect(o.detune)
        o.connect(bp); o.start(at); o.stop(at + len + 0.3); o.onended = () => o.disconnect()
      }
    }
    setTimeout(() => { out.disconnect(); vib.disconnect(); vg.disconnect() }, (at - ctx.currentTime + len + 0.6) * 1000)
  }
  /** a deep drum: a low thud falling in pitch, and a soft skin */
  private boom(at: number, k: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(70, at); o.frequency.exponentialRampToValueAtTime(38, at + 0.5)
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(k, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4)
    o.connect(g).connect(this.bus.objects); o.start(at); o.stop(at + 1.5); o.onended = () => { o.disconnect(); g.disconnect() }
    const n = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), ng = ctx.createGain()
    n.buffer = this.white; lp.type = 'lowpass'; lp.frequency.value = 300
    ng.gain.setValueAtTime(k * 0.4, at); ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.25)
    n.connect(lp).connect(ng).connect(this.bus.objects); n.start(at); n.stop(at + 0.3); n.onended = () => { n.disconnect(); lp.disconnect(); ng.disconnect() }
  }
  /** electricity crackling (the 88): a buzzing hum under spitting, sparking crackles, for `seconds` */
  electricCrackle(seconds: number, level = 1) {
    if (!this.ctx || !this.on) return
    const ctx = this.ctx, t0 = ctx.currentTime + 0.01, k = 0.25 * level
    const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain()
    n.buffer = this.white; n.loop = true; hp.type = 'highpass'; hp.frequency.value = 1800
    g.gain.value = 0; n.connect(hp).connect(g).connect(this.bus.events)
    for (let t = 0; t < seconds; t += 0.02 + Math.random() * 0.05) {
      const a = k * (0.3 + Math.random() * 0.7) * Math.min(1, t / 0.2 + 0.2)
      g.gain.setValueAtTime(a, t0 + t); g.gain.exponentialRampToValueAtTime(0.0005, t0 + t + 0.015 + Math.random() * 0.02)
    }
    n.start(t0); n.stop(t0 + seconds + 0.1); n.onended = () => { n.disconnect(); hp.disconnect(); g.disconnect() }
    const hum = ctx.createOscillator(), hg = ctx.createGain(), lp = ctx.createBiquadFilter()
    hum.type = 'sawtooth'; hum.frequency.setValueAtTime(55, t0); hum.frequency.linearRampToValueAtTime(110, t0 + seconds)
    lp.type = 'lowpass'; lp.frequency.value = 900
    hg.gain.setValueAtTime(0, t0); hg.gain.linearRampToValueAtTime(k * 0.5, t0 + seconds * 0.8); hg.gain.linearRampToValueAtTime(0, t0 + seconds)
    hum.connect(lp).connect(hg).connect(this.bus.events); hum.start(t0); hum.stop(t0 + seconds + 0.05); hum.onended = () => { hum.disconnect(); lp.disconnect(); hg.disconnect() }
  }
  /** the plasma globe's sound, set each frame: `on` 0 … 1 (the lamp lit), `touch` 0 … 1 (a fingertip on the glass).
   *  A low mains buzz and its high whine, always there while it is lit; over them a fine, restless sizzle, and — the
   *  harder it is touched — sharp crackles, snapping at random (a new handful every frame). */
  readonly plasmaMix = { hum: 0.12, sizzle: 0.05, crackle: 0.35, touch: 1 }
  private plasma: { hum: GainNode; whine: OscillatorNode; sizzle: GainNode; crack: GainNode; bp: BiquadFilterNode; nodes: AudioNode[] } | null = null
  private crackNext = 0
  private plasmaQuietAt = -1
  plasmaSound(on: number, touch: number) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return
    const ctx = this.ctx, now = ctx.currentTime, M = this.plasmaMix
    if (!this.plasma) {
      if (on < 0.01) return
      const out = this.bus.objects
      // the buzz: mains hum (a saw at 120 Hz, softened) and its thin high whine
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), hum = ctx.createGain()
      o.type = 'sawtooth'; o.frequency.value = 120; lp.type = 'lowpass'; lp.frequency.value = 520; hum.gain.value = 0
      const w = ctx.createOscillator(), wg = ctx.createGain(); w.type = 'sine'; w.frequency.value = 7800; wg.gain.value = 0.05
      o.connect(lp).connect(hum).connect(out); w.connect(wg).connect(hum)
      // the sizzle: white noise high up, always there, a little restless
      const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), sizzle = ctx.createGain()
      n.buffer = this.white; n.loop = true; hp.type = 'highpass'; hp.frequency.value = 4200; sizzle.gain.value = 0
      n.connect(hp).connect(sizzle).connect(out)
      // the crackles: noise through a band that jumps about, gated in short snaps
      const n2 = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), crack = ctx.createGain()
      n2.buffer = this.white; n2.loop = true; bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.8; crack.gain.value = 0
      n2.connect(bp).connect(crack).connect(out)
      o.start(); w.start(); n.start(); n2.start()
      this.plasma = { hum, whine: w, sizzle, crack, bp, nodes: [o, lp, w, wg, n, hp, n2] }
      this.crackNext = now
    }
    const P = this.plasma
    // (the lamp off — another scene, or broken — for a couple of seconds: its sources stopped and let go, not left running silent)
    if (on < 0.01) {
      if (this.plasmaQuietAt < 0) this.plasmaQuietAt = now
      else if (now - this.plasmaQuietAt > 2) {
        for (const n of P.nodes) { try { (n as AudioScheduledSourceNode).stop?.() } catch { /* (already stopped) */ } n.disconnect() }
        for (const n of [P.hum, P.sizzle, P.crack, P.bp]) n.disconnect()
        this.plasma = null; this.plasmaQuietAt = -1
        return
      }
    } else this.plasmaQuietAt = -1
    P.hum.gain.setTargetAtTime(M.hum * on * (1 + 0.4 * touch * M.touch), now, 0.05)
    P.sizzle.gain.setTargetAtTime(M.sizzle * on * (0.7 + 0.3 * Math.random()) * (1 + 1.5 * touch * M.touch), now, 0.03)
    P.whine.frequency.setTargetAtTime(7800 + touch * 900, now, 0.1)
    // crackles: a few snaps scheduled ahead, more and louder when touched
    if (on > 0.01 && now >= this.crackNext - 0.05) {
      const rate = 6 + 40 * touch * M.touch
      let t = Math.max(now, this.crackNext)
      for (let i = 0; i < 6; i++) {
        const a = M.crackle * on * (0.15 + 0.85 * touch * M.touch) * (0.3 + Math.random() * 0.7)
        P.bp.frequency.setValueAtTime(1500 + Math.random() * 4000, t)
        P.crack.gain.setValueAtTime(a, t); P.crack.gain.exponentialRampToValueAtTime(0.0005, t + 0.008 + Math.random() * 0.025)
        t += (0.3 + Math.random() * 1.4) / rate
      }
      this.crackNext = t
    }
    if (on < 0.01) { P.crack.gain.cancelScheduledValues(now); P.crack.gain.setTargetAtTime(0, now, 0.02) }
  }
  /** the crack of the time jump: a sharp bang and a deep boom rolling away, with a whoosh */
  timeBoom(level = 1) {
    if (!this.ctx || !this.on) return
    const ctx = this.ctx, t0 = ctx.currentTime + 0.01, k = 0.6 * level
    const n = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain()
    n.buffer = this.white; lp.type = 'lowpass'; lp.frequency.setValueAtTime(6000, t0); lp.frequency.exponentialRampToValueAtTime(200, t0 + 1.2)
    g.gain.setValueAtTime(k, t0); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.6)
    n.connect(lp).connect(g).connect(this.bus.events); n.start(t0); n.stop(t0 + 1.7); n.onended = () => { n.disconnect(); lp.disconnect(); g.disconnect() }
    const o = ctx.createOscillator(), og = ctx.createGain()
    o.frequency.setValueAtTime(90, t0); o.frequency.exponentialRampToValueAtTime(30, t0 + 1.2)
    og.gain.setValueAtTime(k * 1.2, t0); og.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.8)
    o.connect(og).connect(this.bus.events); o.start(t0); o.stop(t0 + 1.9); o.onended = () => { o.disconnect(); og.disconnect() }
  }
  /** one tine of the comb plucked: a pure ringing tone with a bright, quick overtone and a tiny click */
  private tine(f: number, at: number, k: number) {
    const ctx = this.ctx!
    const out = ctx.createGain(); out.gain.value = 0
    out.connect(this.bus.objects)
    for (const [mul, amp, dec] of [[1, 1, 1.4], [3.98, 0.25, 0.18], [8.2, 0.08, 0.05]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f * mul
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(amp * k, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + dec)
      o.connect(g).connect(out)
      o.start(at); o.stop(at + dec + 0.05)
      o.onended = () => { o.disconnect(); g.disconnect() }
    }
    out.gain.setValueAtTime(1, at)
    setTimeout(() => out.disconnect(), (at - ctx.currentTime + 1.6) * 1000)
  }
  /** the music silenced for a beat (the cinematic title): down quickly, held, back over a moment */
  hushMusic(seconds: number) {
    if (!this.ctx) return
    const g = this.bus.music.gain, now = this.ctx.currentTime
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now)
    g.linearRampToValueAtTime(0, now + 0.18)
    g.setValueAtTime(0, now + seconds)
    g.linearRampToValueAtTime(this.groups.music, now + seconds + 0.6)
  }
  conductorWhistle(level = 1) {
    this.onWhistle?.(level)
    if (!this.room(30)) return
    const ctx = this.ctx!, t0 = ctx.currentTime + 0.02, k = level * this.mix.knock
    const out = ctx.createGain(), hp = ctx.createBiquadFilter()
    hp.type = 'highpass'; hp.frequency.value = 900
    out.gain.value = 0
    out.connect(hp).connect(this.bus.events)
    const blasts: [number, number][] = [[0, 0.16], [0.26, 0.85]] // (start, length): "tweet — tweeeeet"
    for (const [at, len] of blasts) {
      const s = t0 + at, e = s + len
      out.gain.setValueAtTime(0, s)
      out.gain.linearRampToValueAtTime(0.13 * k, s + 0.02)
      out.gain.setValueAtTime(0.13 * k, e - 0.05)
      out.gain.linearRampToValueAtTime(0, e)
    }
    const end = t0 + 1.15
    // the trill: the pea rattling, about 28 times a second, a little uneven
    const trill = ctx.createOscillator(), tg = ctx.createGain()
    trill.frequency.setValueAtTime(26, t0); trill.frequency.linearRampToValueAtTime(31, end)
    tg.gain.value = 0.45
    for (const [f, a] of [[2850, 1], [3240, 0.55]] as [number, number][]) {
      const o = ctx.createOscillator(), am = ctx.createGain(), og = ctx.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(f * 0.97, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.05)
      o.frequency.setValueAtTime(f, t0 + 0.24); o.frequency.setValueAtTime(f * 0.97, t0 + 0.26); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.32)
      am.gain.value = 0.55 // (the trill swings it between about a tenth and all of it)
      trill.connect(tg).connect(am.gain)
      og.gain.value = a / 2
      o.connect(am).connect(og).connect(out)
      this.release(o, end + 0.05)
      o.onended = () => { this.voices--; o.disconnect() }
    }
    this.release(trill, end + 0.05)
    trill.onended = () => { this.voices--; trill.disconnect() }
    // the breath through it
    const b = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), bg = ctx.createGain()
    b.buffer = this.white
    bf.type = 'bandpass'; bf.frequency.value = 3000; bf.Q.value = 1.2
    bg.gain.value = 0.18
    b.connect(bf).connect(bg).connect(out)
    this.release(b, end + 0.05)
    b.onended = () => { this.voices--; b.disconnect() }
    setTimeout(() => out.disconnect(), 1600)
  }
  /** the engine's bell: a few slow strokes of a brass bell */
  bell(strokes = 3, level = 1) {
    const ctx = this.ctx
    if (!ctx || !this.room(40)) return
    const k = level * this.mix.clink
    for (let n = 0; n < strokes; n++) {
      const at = ctx.currentTime + n * 0.62
      for (const [ratio, a, tau] of [[1, 1, 1.6], [2.4, 0.5, 0.9], [3.9, 0.3, 0.5], [5.6, 0.15, 0.3]] as [number, number, number][]) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.frequency.value = 880 * ratio
        g.gain.value = 0
        g.gain.setValueAtTime(0, at)
        g.gain.linearRampToValueAtTime(0.06 * a * k, at + 0.004)
        g.gain.setTargetAtTime(0, at + 0.004, tau / 3)
        o.connect(g).connect(this.bus.events)
        this.release(o, at + tau * 2, at)
        o.onended = () => { this.voices--; o.disconnect(); g.disconnect() }
      }
    }
  }

  /** the bell's song: one note of the tune (semitones from C), a celesta-like tine with a shake of sleigh bells; the
   *  background music steps aside while it plays */
  carolNote(semi: number, level = 1) {
    if (!this.ctx || !this.on || !this.room(30)) return
    const now = this.ctx.currentTime
    this.tine(523.25 * Math.pow(2, semi / 12), now + 0.005, 0.34 * level * this.mix.clink * 1.4)
    this.tine(1046.5 * Math.pow(2, semi / 12), now + 0.005, 0.1 * level * this.mix.clink * 1.4)
    this.hushMusic(0.8)
  }

  /** the bell in the globe struck by its clapper: one ring, `level` 0 … 1, its pitch a hair different each time */
  handBell(level: number, pitch = 1318.5) {
    const ctx = this.ctx
    if (!ctx || !this.room(40) || !this.spaced('handBell', 0.08)) return
    const k = Math.min(1, level) * this.mix.clink * 1.6, at = ctx.currentTime, f0 = pitch * (1 + (Math.random() - 0.5) * 0.006)
    for (const [ratio, a, tau] of [[1, 1, 2.4], [2.32, 0.55, 1.2], [3.98, 0.3, 0.6], [5.4, 0.18, 0.35], [0.5, 0.25, 2.8]] as [number, number, number][]) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f0 * ratio
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.07 * a * k, at + 0.003); g.gain.setTargetAtTime(0, at + 0.003, tau / 3)
      o.connect(g).connect(this.bus.events)
      this.release(o, at + tau * 2, at)
      o.onended = () => { this.voices--; o.disconnect(); g.disconnect() }
    }
  }

  /** a short burst of noise around `f` Hz, `len` seconds long: a contact, a crunch, a rattle */
  private grain(level: number, f: number, len: number, pan: number) {
    if (level <= 0.005 || !this.room(64)) return
    const ctx = this.ctx!, now = ctx.currentTime
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
    s.buffer = this.white
    fl.type = 'bandpass'
    fl.frequency.value = f
    fl.Q.value = 1.4
    g.gain.value = 0
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(level * this.mix.clink * 0.6, now + 0.0008)
    g.gain.exponentialRampToValueAtTime(0.0001, now + len)
    p.pan.value = clamp(pan, -1, 1)
    s.connect(fl).connect(g).connect(p).connect(this.bus.globe)
    this.voices++
    s.start(now, Math.random() * 3)
    s.stop(now + len + 0.01)
    s.onended = () => { this.voices--; s.disconnect(); p.disconnect() }
  }

  /** a hanging ornament far off in the backdrop knocks as it swings: faint, and further away */
  farClink(strength: number, pan: number, which = 0) {
    if (strength < 0.05 || !this.spaced('far', 0.08)) return
    if (this.hits.length && this.room(64)) {
      const ctx = this.ctx!, hit = this.hits[[3, 5, 7][which % 3]]
      const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
      src.buffer = hit.buf
      src.playbackRate.value = 0.85 + (which % 3) * 0.12
      lp.type = 'lowpass'
      lp.frequency.value = 3200 // (far off: its brightness lost on the way)
      g.gain.value = (clamp(strength) * 0.35 * this.mix.clink / hit.peak) * 0.4
      p.pan.value = clamp(pan * 0.8, -1, 1)
      src.connect(lp).connect(g).connect(p).connect(this.bus.objects)
      this.voices++
      src.start()
      src.onended = () => { this.voices--; src.disconnect(); p.disconnect() }
      return
    }
    this.shell(clamp(strength) * 0.3, 0.9 + (which % 3) * 0.15, 'far' + which, pan * 0.8, 0.00015, 0.9)
  }

  /**
   * One of the chiming ornaments: the three notes of "Pure Imagination"'s opening figure (measured from a
   * clear piano recording of it, and matching the film): 1881 Hz (Bb6), 879 Hz (A5), 938 Hz (Bb5) — high,
   * then down a major seventh, then up a semitone — in the order they are pulled; a celesta-like bell, struck soft.
   * `note` 0 … 2.
   */
  /** sounds of the elastic, made once: a rubber creak (stick-slip — the rubber catching and slipping, a jittery
   *  train of clicks ringing two small resonances) and plucked bands (a string model whose pitch falls as the
   *  tension goes out of it), a normal one and a big wobbly one */
  private elastic: { creak: AudioBuffer; band: AudioBuffer; big: AudioBuffer } | null = null
  /** the recorded rubber band (stretched, and let go): used once loaded, the made ones until then */
  private rubber: { stretch: AudioBuffer; snap: AudioBuffer } | null = null
  private elasticBufs() {
    if (this.elastic) return this.elastic
    const ctx = this.ctx!, sr = ctx.sampleRate
    const get = async (u: string) => ctx.decodeAudioData(await (await fetch(u)).arrayBuffer())
    Promise.all([get(new URL('../assets/audio/elastic-stretch.mp3', import.meta.url).href), get(new URL('../assets/audio/elastic-release.mp3', import.meta.url).href)])
      .then(([stretch, snap]) => { this.rubber = { stretch, snap } }).catch(() => {})
    const resonate = (x: Float32Array, f: number, q: number) => { // (a two-pole resonance)
      const r = Math.exp((-Math.PI * f) / (q * sr)), c = 2 * r * Math.cos((2 * Math.PI * f) / sr), y = new Float32Array(x.length)
      for (let n = 0; n < x.length; n++) y[n] = x[n] + c * (y[n - 1] || 0) - r * r * (y[n - 2] || 0)
      return y
    }
    const norm = (y: Float32Array, to = 0.9) => { let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); for (let n = 0; n < y.length; n++) y[n] *= to / (m || 1); return y }
    const buf = (y: Float32Array) => { const b = ctx.createBuffer(1, y.length, sr); b.getChannelData(0).set(y); return b }
    // the creak: 1 s to loop
    const N = sr, imp = new Float32Array(N)
    for (let t = 0; t < N; ) { imp[Math.floor(t)] = (0.5 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1); t += (sr / 150) * (1 + (Math.random() - 0.5) * 0.35) }
    const r1 = resonate(imp, 1300, 9), r2 = resonate(imp, 2900, 7)
    const creak = new Float32Array(N); for (let n = 0; n < N; n++) creak[n] = r1[n] + 0.6 * r2[n]
    // the band: Karplus–Strong, the delay following a falling pitch (fractional, read between samples)
    const pluck = (len: number, f0: number, f1: number, glide: number, decay: number, wob: number) => {
      const M = Math.floor(len * sr), y = new Float32Array(M), D0 = sr / f0
      let lp = 0
      for (let n = 0; n < M; n++) {
        const t = n / sr
        const f = (f1 + (f0 - f1) * Math.exp(-t / glide)) * (1 + wob * Math.sin(2 * Math.PI * 6 * t) * Math.exp(-t / 0.35))
        const D = sr / f, i = n - D, i0 = Math.floor(i), fr = i - i0
        const a = i0 >= 1 ? y[i0] * (1 - fr) + y[i0 + 1 < n ? i0 + 1 : i0] * fr : 0, b = i0 >= 1 ? y[i0 - 1] : 0
        const ex = n < D0 ? ((lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4)) : 0 // (the pluck: a soft burst)
        y[n] = ex + decay * 0.5 * (a + b)
      }
      for (let n = 0; n < M; n++) y[n] *= Math.min(1, (M - n) / (0.05 * sr)) // (no click at the end)
      return norm(y)
    }
    this.elastic = {
      creak: buf(norm(creak, 0.7)),
      band: buf(pluck(0.45, 260, 120, 0.05, 0.993, 0.02)),
      big: buf(pluck(1.0, 200, 75, 0.09, 0.997, 0.12)),
    }
    return this.elastic
  }
  private stretchV: { src: AudioBufferSourceNode; g: GainNode; p: StereoPannerNode; at: number; t: number } | null = null
  /** an elastic being stretched: the rubber creaking, higher and louder the further it is pulled, loud while it moves */
  stretch(amount: number, pan: number) {
    if (amount > 0.02) this.interruptVoice()
    if (amount > 0.02 && !this.pulling && this.ctx) { this.pulling = true; this.musicDuck.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.12) } // (the music steps back while it is pulled)
    if (!this.ctx || this.ctx.state !== 'running') return
    const ctx = this.ctx, now = ctx.currentTime
    let v = this.stretchV
    if (!v) {
      const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner()
      const B = this.elasticBufs()
      if (this.rubber) { src.buffer = this.rubber.stretch; src.loop = true; src.loopStart = 1.4; src.loopEnd = 2.75 } // (the recording: its rising creak, then its loudest stretch, looped)
      else { src.buffer = B.creak; src.loop = true }
      g.gain.value = 0
      src.connect(g).connect(p).connect(this.bus.objects)
      src.start(now, this.rubber ? 0 : Math.random())
      v = this.stretchV = { src, g, p, at: amount, t: now }
    }
    const a = Math.min(1, amount), speed = Math.abs(amount - v.at) / Math.max(0.008, now - v.t)
    v.at = amount; v.t = now
    v.src.playbackRate.setTargetAtTime(this.rubber ? 0.85 + 0.4 * a : 0.55 + 1.3 * a, now, 0.03)
    v.p.pan.value = clamp(pan * 0.8, -1, 1)
    const lvl = (0.08 + 0.92 * a ** 1.3) * Math.min(1, 0.3 + speed * 0.7) * (this.rubber ? 1.2 : 0.5) * this.mix.elastic // (louder the further it is stretched)
    v.g.gain.cancelScheduledValues(now)
    v.g.gain.setTargetAtTime(lvl, now, 0.02)
    v.g.gain.setTargetAtTime(lvl * 0.12, now + 0.07, 0.09) // (all but quiet when the pull stops moving)
  }
  private smearV: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode; p: StereoPannerNode; tone: GainNode } | null = null
  private smearNext = 0
  /** a fingertip drawn over fine glass: a crystal note sung by the rim (two tones a breath apart, beating, as a
   *  wet finger round a wine glass) swelling with the speed, a scatter of tiny bright glass tings from the touch —
   *  more the faster it goes — and under them only a breath of skin; silent when it stops. `speed`: glass radii a second. */
  smear(speed: number, pan: number) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.white) return
    const ctx = this.ctx, now = ctx.currentTime
    let v = this.smearV
    if (!v) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), tone = ctx.createGain()
      src.buffer = this.white; src.loop = true
      f.type = 'highpass'; f.frequency.value = 6000 // (the skin: only a fine, high breath)
      const air = ctx.createGain(); air.gain.value = 0.12
      src.connect(f).connect(air).connect(g)
      // the singing rim: its note and a partial, each two sines a few hertz apart (the slow beating of glass)
      tone.gain.value = 0
      for (const [hz, lv] of [[1318.5, 0.5], [1321.4, 0.5], [3640, 0.18], [3646, 0.12]] as const) {
        const o = ctx.createOscillator(), og = ctx.createGain()
        o.frequency.value = hz; og.gain.value = lv
        o.connect(og).connect(tone); o.start(now)
      }
      tone.connect(g)
      g.gain.value = 0
      g.connect(p).connect(this.bus.objects)
      src.start(now, Math.random() * 3)
      v = this.smearV = { src, f, g, p, tone }
    }
    const k = Math.min(1, speed / 3)
    v.p.pan.value = Math.max(-1, Math.min(1, pan * 0.8))
    const lvl = k * 0.2 * this.mix.smear
    v.g.gain.cancelScheduledValues(now)
    v.g.gain.setTargetAtTime(lvl, now, 0.04)
    v.g.gain.setTargetAtTime(0, now + 0.08, 0.12) // (dies away as soon as it stops)
    v.tone.gain.cancelScheduledValues(now)
    v.tone.gain.setTargetAtTime(0.35 + 0.65 * k, now, 0.05)
    // the tings: tiny struck-glass grains, each a crystal's few inharmonic partials ringing out fast
    if (k > 0.05 && now >= this.smearNext) {
      this.smearNext = now + 0.025 + (1 - k) * 0.14 * (0.5 + Math.random())
      const notes = [2093, 2349, 2637, 3136, 3520, 4186, 4699, 5274] // (high, from a pentatonic: never sour together)
      const f0 = notes[Math.floor(Math.random() * notes.length)] * (1 + (Math.random() - 0.5) * 0.004)
      const out = ctx.createGain(), pp = ctx.createStereoPanner()
      out.gain.value = (0.05 + 0.1 * k) * this.mix.smear * (0.6 + 0.4 * Math.random())
      pp.pan.value = Math.max(-1, Math.min(1, pan * 0.8 + (Math.random() - 0.5) * 0.3))
      out.connect(pp).connect(this.bus.objects)
      for (const [r, lv, dec] of [[1, 1, 0.35], [2.32, 0.45, 0.18], [4.25, 0.25, 0.09], [6.63, 0.12, 0.05]] as const) {
        const o = ctx.createOscillator(), og = ctx.createGain()
        o.frequency.value = Math.min(18000, f0 * r)
        og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(lv, now + 0.002); og.gain.exponentialRampToValueAtTime(0.0001, now + dec)
        o.connect(og).connect(out); o.start(now); o.stop(now + dec + 0.02)
      }
    }
  }

  stretchEnd() {
    if (this.pulling && this.ctx) { this.pulling = false; this.musicDuck.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.6) } // (and comes back, slowly)
    const v = this.stretchV
    if (!v || !this.ctx) return
    const now = this.ctx.currentTime
    v.g.gain.cancelScheduledValues(now); v.g.gain.setTargetAtTime(0, now, 0.015)
    v.src.stop(now + 0.1); v.src.onended = () => v.p.disconnect()
    this.stretchV = null
  }
  /** the elastic let go: a little snap, then the band twanging as the tension goes out of it — and when the
   *  ornament flies off, a big, low, wobbling twang and the rush of air after it. `strength` 0…1: how far it was stretched */
  /** an emerald striking the floor or another stone (hard: 0 … 1): a small bright crystal tick, a short ring */
  gemClink(hard: number, pan: number) {
    if (!this.room(40) || !this.spaced('gem', 0.025)) return
    const ctx = this.ctx!, now = ctx.currentTime
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = this.mix.gems * (0.06 + 0.22 * hard); p.pan.value = clamp(pan, -1, 1)
    out.connect(p).connect(this.bus.objects)
    const f0 = 2400 + Math.random() * 2200
    for (const [r, lv, dec] of [[1, 1, 0.12], [2.41, 0.5, 0.07], [3.9, 0.3, 0.04]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = Math.min(17000, f0 * r)
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(lv, now + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, now + dec)
      o.connect(g).connect(out); o.start(now); o.stop(now + dec + 0.02)
    }
  }

  /** a gift box landing on the floor (hard: 0 … 1): the hollow thump of a cardboard box, a rattle of what is in it */
  giftThud(hard: number, pan: number) {
    if (!this.room(30) || !this.spaced('gift', 0.05)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = this.mix.gifts * (0.25 + 0.75 * hard)
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = k; p.pan.value = clamp(pan, -1, 1)
    out.connect(p).connect(this.bus.objects)
    const o = ctx.createOscillator(), og = ctx.createGain(), f0 = 95 + Math.random() * 40
    o.frequency.setValueAtTime(f0 * 1.6, now); o.frequency.exponentialRampToValueAtTime(f0, now + 0.05)
    og.gain.setValueAtTime(0.9, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    o.connect(og).connect(out); o.start(now); o.stop(now + 0.18)
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    n.buffer = this.white; f.type = 'bandpass'; f.frequency.value = 650 + Math.random() * 300; f.Q.value = 1.2
    g.gain.setValueAtTime(0.7, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
    n.connect(f).connect(g).connect(out); n.start(now); n.stop(now + 0.1)
    for (let i = 0; i < 3; i++) { // (the rattle inside)
      const s0 = now + 0.03 + i * (0.025 + Math.random() * 0.03), c = ctx.createBufferSource(), cf = ctx.createBiquadFilter(), cg = ctx.createGain()
      c.buffer = this.white; cf.type = 'bandpass'; cf.frequency.value = 2500 + Math.random() * 2000; cf.Q.value = 4
      cg.gain.setValueAtTime(0.18 * hard, s0); cg.gain.exponentialRampToValueAtTime(0.0001, s0 + 0.02)
      c.connect(cf).connect(cg).connect(out); c.start(s0); c.stop(s0 + 0.03)
    }
  }

  /** the NeverEnding sword's fall: a rising rush of air through the blade, for `secs` */
  swordFall(secs: number, pan: number) {
    if (!this.room(20)) return
    const ctx = this.ctx!, now = ctx.currentTime, len = Math.max(0.3, secs)
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner()
    n.buffer = this.white; n.loop = true
    f.type = 'bandpass'; f.Q.value = 2.2
    f.frequency.setValueAtTime(400, now); f.frequency.exponentialRampToValueAtTime(2600, now + len)
    const k = 0.28 * this.mix.sword
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(k, now + len * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, now + len + 0.04)
    p.pan.value = clamp(pan, -1, 1)
    n.connect(f).connect(g).connect(p).connect(this.bus.objects)
    n.start(now); n.stop(now + len + 0.08)
  }

  /** the NeverEnding sword striking point-first into the floor (hard: 0 … 1): a dull thud, a bright shing of steel,
   *  and the blade ringing — a free bar's inharmonic partials — wavering as it quivers (about 6 times a second) */
  swordStrike(hard: number, pan: number) {
    if (!this.room(30)) return
    const ctx = this.ctx!, now = ctx.currentTime, h = 0.5 + 0.5 * Math.min(1, hard)
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = this.mix.sword * h; p.pan.value = clamp(pan, -1, 1)
    out.connect(p).connect(this.bus.objects)
    // the thud of the point going in
    {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      n.buffer = this.white; f.type = 'lowpass'; f.frequency.value = 380
      g.gain.setValueAtTime(1.4, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
      n.connect(f).connect(g).connect(out); n.start(now); n.stop(now + 0.2)
      const o = ctx.createOscillator(), og = ctx.createGain()
      o.frequency.setValueAtTime(140, now); o.frequency.exponentialRampToValueAtTime(55, now + 0.12)
      og.gain.setValueAtTime(0.8, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
      o.connect(og).connect(out); o.start(now); o.stop(now + 0.18)
    }
    // the shing
    {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
      n.buffer = this.white; f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 3
      g.gain.setValueAtTime(0.5, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
      n.connect(f).connect(g).connect(out); n.start(now); n.stop(now + 0.1)
    }
    // the ring, wavering with the quiver
    const ring = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain()
    ring.gain.value = 1
    lfo.frequency.value = 6; depth.gain.setValueAtTime(0.55, now); depth.gain.exponentialRampToValueAtTime(0.0001, now + 1.6)
    lfo.connect(depth).connect(ring.gain)
    ring.connect(out)
    const f0 = 330 * (1 + (Math.random() - 0.5) * 0.06)
    const parts: [number, number, number][] = [[1, 0.32, 1.6], [2.756, 0.22, 1.1], [5.404, 0.14, 0.7], [8.933, 0.08, 0.45], [13.34, 0.05, 0.3]]
    for (const [r, lv, dec] of parts) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f0 * r
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(lv, now + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + dec)
      o.connect(g).connect(ring); o.start(now); o.stop(now + dec + 0.05)
    }
    lfo.start(now); lfo.stop(now + 1.7)
  }

  /** a paper frog clicked: rib-bit — two short buzzing croaks, the second lower and longer (made here: a buzzing tone
   *  pulsed fast, through a throat's formants) */
  croak(pan = 0) {
    this.interruptVoice()
    if (!this.room(30) || !this.spaced('croak', 0.25)) return
    const ctx = this.ctx!, now = ctx.currentTime
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = 0.55; p.pan.value = clamp(pan * 0.8, -1, 1)
    out.connect(p).connect(this.bus.objects)
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 720; f1.Q.value = 3.5
    const f2 = ctx.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 1700; f2.Q.value = 2; f2.gain.value = 8
    f1.connect(f2).connect(out)
    const syl = (at: number, len: number, hi: number, lo: number, rate: number) => {
      const o = ctx.createOscillator(), am = ctx.createOscillator(), amG = ctx.createGain(), g = ctx.createGain(), env = ctx.createGain()
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hi, now + at); o.frequency.exponentialRampToValueAtTime(lo, now + at + len)
      am.type = 'square'; am.frequency.value = rate // (the buzz: the throat's pulses)
      g.gain.value = 0.5; amG.gain.value = 0.5; am.connect(amG).connect(g.gain)
      env.gain.setValueAtTime(0.0001, now + at); env.gain.exponentialRampToValueAtTime(1, now + at + 0.012)
      env.gain.setValueAtTime(1, now + at + len * 0.7); env.gain.exponentialRampToValueAtTime(0.0001, now + at + len)
      o.connect(g).connect(env).connect(f1)
      this.release(o, now + at + len + 0.02, now + at); this.release(am, now + at + len + 0.02, now + at)
    }
    const v = 1 + (Math.random() - 0.5) * 0.12
    syl(0, 0.085, 165 * v, 140 * v, 42)
    syl(0.13, 0.13, 150 * v, 105 * v, 34)
  }
  /** the hint ribbon's sound: a faint glittering sweep, a line of sparks drawn through the air — level · how high its sparkle sits */
  readonly ribbonMix = { level: 0.18, high: 1 }
  ribbonSweep(duration = 1.7, pan = 0) {
    if (!this.ctx || !this.spaced('ribbon', 0.5)) return
    const ctx = this.ctx, now = ctx.currentTime, M = this.ribbonMix, end = now + duration
    const out = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.setValueAtTime(clamp(pan * 0.7 - 0.2, -1, 1), now); p.pan.linearRampToValueAtTime(clamp(pan * 0.7 + 0.2, -1, 1), end)
    out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(M.level, now + duration * 0.25); out.gain.exponentialRampToValueAtTime(0.0001, end)
    out.connect(p).connect(this.bus.objects)
    // the air it draws through: a breath of hiss, high and thin, its brightness swept up and back down
    const n = this.noise(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3
    bp.frequency.setValueAtTime(3200 * M.high, now); bp.frequency.exponentialRampToValueAtTime(7800 * M.high, now + duration * 0.55); bp.frequency.exponentialRampToValueAtTime(4200 * M.high, end)
    const ng = ctx.createGain(); ng.gain.value = 0.35; n.connect(bp).connect(ng).connect(out); this.release(n, end + 0.05, now)
    // the sparks along it: tiny bell pings, each its own high note, scattered down the line
    const count = Math.round(7 + duration * 4)
    for (let i = 0; i < count; i++) {
      const at = now + (i / count) * duration * 0.85 + Math.random() * 0.05, f = (2400 + Math.random() * 3200) * M.high
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.12 + Math.random() * 0.1, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09 + Math.random() * 0.12)
      o.connect(g).connect(out); this.release(o, at + 0.25, at)
    }
  }
  // ── the Model House's snakes: a dry rattle and a low drone while they are out, a scrape as each breaks the table,
  //    and a hard silence as the last goes ──
  /** rattle · drone · scrape (levels) · hush (s the room stays silent after) */
  /** the moon rocket: the launch (a roar that tears away upward) and the hit (a thump, a crunch of plaster, dust trickling) */
  readonly rocketMix = { launch: 0.8, hit: 0.9 }
  rocketLaunch() {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime, k = this.rocketMix.launch
    const out = ctx.createGain(); out.gain.value = k; out.connect(this.bus.events)
    // the roar: noise through a band that tears upward as it leaves, swelling then thinning away
    const n = this.noise(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9
    bp.frequency.setValueAtTime(260, now); bp.frequency.exponentialRampToValueAtTime(3400, now + 1.6)
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.9, now + 0.06); g.gain.setValueAtTime(0.9, now + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1)
    n.connect(bp).connect(g).connect(out); this.release(n, now + 2.2, now)
    // the kick of ignition: a deep thud under it
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(72, now); o.frequency.exponentialRampToValueAtTime(30, now + 0.6)
    og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(0.8, now + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.7); o.connect(og).connect(out); this.release(o, now + 0.75, now)
    // a thin whistle climbing away with it
    const w = ctx.createOscillator(), wg = ctx.createGain(); w.type = 'triangle'; w.frequency.setValueAtTime(380, now + 0.15); w.frequency.exponentialRampToValueAtTime(1900, now + 1.9)
    wg.gain.setValueAtTime(0.0001, now); wg.gain.exponentialRampToValueAtTime(0.07, now + 0.5); wg.gain.exponentialRampToValueAtTime(0.0001, now + 2); w.connect(wg).connect(out); this.release(w, now + 2.05, now)
  }
  rocketHit() {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime, k = this.rocketMix.hit
    const out = ctx.createGain(), p = ctx.createStereoPanner(); out.gain.value = k; p.pan.value = 0.35; out.connect(p).connect(this.bus.events)
    // the thump: a heavy body sinking a fall in pitch
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(110, now); o.frequency.exponentialRampToValueAtTime(34, now + 0.45)
    og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(1, now + 0.008); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.6); o.connect(og).connect(out); this.release(o, now + 0.65, now)
    // the crunch: a short dull burst, plaster giving way
    const n = this.noise(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, now); lp.frequency.exponentialRampToValueAtTime(300, now + 0.3)
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.0001, now); ng.gain.exponentialRampToValueAtTime(0.8, now + 0.005); ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.35)
    n.connect(lp).connect(ng).connect(out); this.release(n, now + 0.4, now)
    // then dust trickling off: little dry ticks, thinning out
    for (let i = 0; i < 14; i++) {
      const t = now + 0.12 + Math.pow(Math.random(), 1.6) * 1.4, d = this.noise(), b = ctx.createBiquadFilter(), dg = ctx.createGain()
      b.type = 'bandpass'; b.frequency.value = 1800 + Math.random() * 3500; b.Q.value = 3
      dg.gain.setValueAtTime(0.0001, t); dg.gain.exponentialRampToValueAtTime(0.12 * (1 - (t - now) / 1.8), t + 0.004); dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
      d.connect(b).connect(dg).connect(out); this.release(d, t + 0.06, now)
    }
  }
  /** a film found: a short sting of our own — a quick harp-like sweep of glassy bells up into a held chord, a breath
   *  of air rising with it, a warm chord swelling under it, and a cloud of fairy dust: dozens of tiny glints scattered
   *  across left and right, thickening then drifting away. level: how loud; bells / pad / shimmer / dust / whoosh:
   *  each part's share; grains: how many glints of dust */
  readonly jingleMix = { level: 0.7, bells: 1, pad: 0.6, shimmer: 0.5, dust: 0.7, grains: 70, whoosh: 0.35 }
  filmJingle() {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime + 0.05, M = this.jingleMix
    const out = ctx.createGain(); out.gain.value = M.level; out.connect(this.bus.events)
    const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
    // a glassy bell (celesta-like: the fundamental, its octave and a faint bright partial), struck, ringing away, placed
    const bell = (m: number, at: number, k: number, ring = 1.8, pan = 0) => {
      const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(out)
      for (const [mul, g] of [[1, 1], [2, 0.35], [4.07, 0.12], [6.3, 0.04]] as const) {
        const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = hz(m) * mul
        og.gain.setValueAtTime(0.0001, at); og.gain.exponentialRampToValueAtTime(k * g * 0.2 * M.bells, at + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, at + ring / mul ** 0.5)
        o.connect(og).connect(p); this.release(o, at + ring + 0.1, at)
      }
    }
    // the sweep: up two octaves of a bright chord, quick as a hand across harp strings, moving left to right
    const sweep = [62, 66, 69, 73, 74, 78, 81, 85, 86, 90]
    sweep.forEach((m, i) => bell(m, now + i * 0.045, 0.6 + i * 0.03, 1.4, -0.6 + i * 0.13))
    // …and the chord it lands on, held
    const land = now + sweep.length * 0.045 + 0.05
    for (const [m, k] of [[74, 0.7], [78, 0.5], [81, 0.55], [86, 0.35]] as const) bell(m, land, k, 3.4, (Math.random() - 0.5) * 0.4)
    // the air: soft hiss through a band that rises with the sweep, then settles
    if (M.whoosh > 0) {
      const n = this.noise(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2
      bp.frequency.setValueAtTime(900, now); bp.frequency.exponentialRampToValueAtTime(7000, land); bp.frequency.exponentialRampToValueAtTime(3500, land + 1.6)
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.12 * M.whoosh, land); g.gain.exponentialRampToValueAtTime(0.0001, land + 1.8)
      n.connect(bp).connect(g).connect(out); this.release(n, land + 1.9, now)
    }
    // the chord under it: soft detuned triangles through a slowly opening filter, swelling and dying away
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.6
    lp.frequency.setValueAtTime(400, now); lp.frequency.exponentialRampToValueAtTime(2600, land + 0.4); lp.frequency.exponentialRampToValueAtTime(700, now + 3.8)
    const pg = ctx.createGain(); pg.gain.setValueAtTime(0.0001, now); pg.gain.exponentialRampToValueAtTime(0.14 * M.pad, land + 0.2); pg.gain.exponentialRampToValueAtTime(0.0001, now + 4)
    lp.connect(pg).connect(out)
    for (const m of [50, 57, 62, 66, 69]) for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = det; o.connect(lp); this.release(o, now + 4.1, now)
    }
    // the shimmer: small high bells from the chord, scattered wide, thinning away
    for (let i = 0; i < 14; i++) {
      const at = land + Math.pow(Math.random(), 1.4) * 2.2
      bell(sweep[Math.floor(Math.random() * sweep.length)] + 12, at, 0.2 * M.shimmer * (1 - (at - land) / 2.6), 0.7, Math.random() * 1.6 - 0.8)
    }
    // the dust: tiny bright glints, one short sine each, high and everywhere — gathering with the sweep, then drifting off
    const grains = Math.round(M.grains)
    for (let i = 0; i < grains && M.dust > 0; i++) {
      const at = now + 0.15 + Math.pow(Math.random(), 1.8) * 2.8, fade = 1 - Math.min(1, (at - now) / 3.2)
      const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner()
      o.frequency.value = 3000 + Math.random() * 6500; p.pan.value = Math.random() * 2 - 1
      const len = 0.03 + Math.random() * 0.09
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.035 * M.dust * (0.4 + Math.random() * 0.6) * fade + 0.0002, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + len)
      o.connect(g).connect(p).connect(out); this.release(o, at + len + 0.02, at)
    }
  }
  readonly snakeMix = { rattle: 0.35, drone: 0.5, scrape: 0.7, hush: 1.4 }
  private snakeOut: GainNode | null = null
  /** out with no room echo on it (past the muffle and the room) */
  private dry!: GainNode
  private noiseBuf: AudioBuffer | null = null
  private noise() {
    const ctx = this.ctx!
    if (!this.noiseBuf) { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b }
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; return s
  }
  snakeStart() {
    if (!this.ctx || this.snakeOut) return
    const ctx = this.ctx, now = ctx.currentTime, M = this.snakeMix, end = now + 30
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(1, now + 0.8); out.connect(this.bus.events)
    this.snakeOut = out
    // the drone: two low saws a little apart, beating, through a dark filter that breathes
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.Q.value = 4
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.23; lfoG.gain.value = 70; lfo.connect(lfoG).connect(lp.frequency)
    const dg = ctx.createGain(); dg.gain.value = M.drone * 0.5; lp.connect(dg).connect(out)
    for (const f of [41.2, 43.1, 61.7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); this.release(o, end, now) }
    this.release(lfo, end, now)
    // the rattle: hiss through a high band, chopped fast, in shivering bursts
    const n = this.noise(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 1.4
    const chop = ctx.createGain(); chop.gain.value = 0
    const am = ctx.createOscillator(), amG = ctx.createGain(); am.type = 'square'; am.frequency.value = 27; amG.gain.value = 0.5; am.connect(amG).connect(chop.gain)
    const bursts = ctx.createOscillator(), bG = ctx.createGain(); bursts.type = 'sine'; bursts.frequency.value = 0.7; bG.gain.value = 0.5; bursts.connect(bG).connect(chop.gain)
    const rg = ctx.createGain(); rg.gain.value = M.rattle
    n.connect(bp).connect(chop).connect(rg).connect(out)
    this.release(n, end, now); this.release(am, end, now); this.release(bursts, end, now)
  }
  /** one breaks through the table: a splintering scrape and a low thud. up: coming out (going in is duller) */
  snakeBreak(up: boolean, pan = 0) {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime, k = this.snakeMix.scrape
    const out = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = clamp(pan * 0.8, -1, 1); out.connect(p).connect(this.bus.events)
    const n = this.noise(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2
    bp.frequency.setValueAtTime(up ? 700 : 1900, now); bp.frequency.exponentialRampToValueAtTime(up ? 2600 : 500, now + 0.35)
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(k * 0.9, now + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)
    n.connect(bp).connect(g).connect(out); this.release(n, now + 0.45, now)
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.setValueAtTime(up ? 95 : 70, now); o.frequency.exponentialRampToValueAtTime(38, now + 0.3)
    og.gain.setValueAtTime(k * 0.8, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.35); o.connect(og).connect(out); this.release(o, now + 0.36, now)
  }
  /** the last has gone: the rattle and drone cut dead, and the whole room holds its breath before it comes back */
  snakeEnd() {
    if (!this.ctx) return
    const ctx = this.ctx, now = ctx.currentTime, H = this.snakeMix.hush
    if (this.snakeOut) { const o = this.snakeOut; o.gain.cancelScheduledValues(now); o.gain.setValueAtTime(o.gain.value, now); o.gain.linearRampToValueAtTime(0, now + 0.06); setTimeout(() => o.disconnect(), 300); this.snakeOut = null }
    for (const g of [this.bus.ambience, this.musicDuck]) {
      const v = g.gain.value
      g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(v, now); g.gain.linearRampToValueAtTime(0.0001, now + 0.06)
      g.gain.setValueAtTime(0.0001, now + H); g.gain.linearRampToValueAtTime(v, now + H + 2.2)
    }
  }
  boing(strength: number, pan: number, big = false) {
    this.interruptVoice()
    if (!this.room(40) || !this.spaced('boing', 0.08)) return
    const ctx = this.ctx!, now = ctx.currentTime, st = Math.min(1, strength), B = this.elasticBufs()
    const k = this.mix.elastic * this.mix.boing * (0.4 + 0.6 * st) * (big ? 1.3 : 1) * 2
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = k; p.pan.value = clamp(pan * 0.8, -1, 1)
    out.connect(p).connect(this.bus.objects)
    // the band
    const src = ctx.createBufferSource(), g = ctx.createGain()
    if (this.rubber) { // the recorded snap: lower, slower and louder when it flies away
      src.buffer = this.rubber.snap
      src.playbackRate.value = (big ? 0.72 : 0.9 + 0.2 * st) * (1 + (Math.random() - 0.5) * 0.06)
      g.gain.value = big ? 1.6 : 1.2
    } else {
      src.buffer = big ? B.big : B.band
      src.playbackRate.value = (big ? 1 : 0.85 + 0.35 * st) * (1 + (Math.random() - 0.5) * 0.08) // (tighter = higher)
      g.gain.value = 0.9
    }
    src.connect(g).connect(out)
    this.release(src, now + src.buffer.duration / src.playbackRate.value + 0.02, now)
    // the snap (the recording has its own)
    if (!this.rubber) {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gg = ctx.createGain(), len = 0.02
      n.buffer = this.white; f.type = 'highpass'; f.frequency.value = 2000
      gg.gain.setValueAtTime(0.35, now); gg.gain.exponentialRampToValueAtTime(0.0001, now + len)
      n.connect(f).connect(gg).connect(out)
      this.release(n, now + len + 0.01, now)
    }
    if (!big) return
    // and away: the rush of air
    {
      const s0 = now + 0.05, len = 0.7, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gg = ctx.createGain()
      n.buffer = this.white; f.type = 'bandpass'; f.Q.value = 1.4
      f.frequency.setValueAtTime(300, s0); f.frequency.exponentialRampToValueAtTime(2500, s0 + len)
      gg.gain.setValueAtTime(0.0001, s0); gg.gain.exponentialRampToValueAtTime(0.3, s0 + 0.2); gg.gain.exponentialRampToValueAtTime(0.0001, s0 + len)
      n.connect(f).connect(gg).connect(out)
      this.release(n, s0 + len + 0.02, s0)
    }
  }

  /** a note ornament's chime; `loud` × its usual volume */
  /** a scene changing by a shake. As the storm gathers: a soft breath of air sweeping up, a high shimmer under it.
   *  As the new world appears: three glass-bell notes rising (a chord, each time its own shape), ringing long and soft,
   *  drifting the way the storm blew. Made here, quiet: an accent, not a fanfare. */
  sceneSwish(dir = 1, after = 0, loud = 1) {
    if (!this.room(30) || !this.spaced('sceneSwish', 0.4) || this.mix.sceneSwap <= 0) return
    const ctx = this.ctx!, now = ctx.currentTime + after, L = Math.min(1.5, this.mix.sceneSwap * loud)
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = L; p.pan.setValueAtTime(-0.4 * dir, now); p.pan.linearRampToValueAtTime(0.4 * dir, now + 0.6)
    out.connect(p).connect(this.bus.events)
    // the air: noise through a band that sweeps up, swelling, gone as the world turns over
    const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
    n.buffer = this.white; bp.type = 'bandpass'; bp.Q.value = 1.4
    bp.frequency.setValueAtTime(380, now); bp.frequency.exponentialRampToValueAtTime(3200, now + 0.5)
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.22, now + 0.38); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.75)
    n.connect(bp).connect(g).connect(out); this.release(n, now + 0.8, now)
    // the shimmer: two high, faintly beating tones coming up under it
    for (const f of [2637, 2649]) {
      const o = ctx.createOscillator(), og = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f
      og.gain.setValueAtTime(0.0001, now); og.gain.exponentialRampToValueAtTime(0.025, now + 0.42); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.8)
      o.connect(og).connect(out); this.release(o, now + 0.85, now)
    }
  }
  sceneArrive(dir = 1) {
    if (!this.room(30) || !this.spaced('sceneArrive', 0.4) || this.mix.sceneSwap <= 0) return
    const ctx = this.ctx!, now = ctx.currentTime, L = this.mix.sceneSwap
    // (D major, its voicings taken in turn, so no two changes ring quite alike)
    const CHORDS = [[587.3, 740, 880], [740, 880, 1174.7], [880, 1174.7, 1480], [587.3, 880, 1174.7]]
    const chord = CHORDS[(this.arriveN++) % CHORDS.length]
    chord.forEach((f0, i) => {
      const at = now + i * 0.07, out = ctx.createGain(), p = ctx.createStereoPanner()
      out.gain.value = L * (0.32 - i * 0.04); p.pan.value = clamp((i - 1) * 0.35 * dir, -1, 1)
      out.connect(p).connect(this.bus.events)
      // a glass bell: its fundamental and two inharmonic partials, the high ones dying first; a soft strike
      for (const [r, a, dec] of [[1, 0.7, 2.6], [2.76, 0.18, 1.1], [5.4, 0.06, 0.5]] as const) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.frequency.value = f0 * r
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(a, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dec)
        o.connect(g).connect(out); this.release(o, at + dec + 0.05, at)
      }
    })
  }
  private arriveN = 0
  /** (`keep`: played over everything else as it is — no voice cut short, nothing dipped under it: a secret's name) */
  chime(note: number, pan: number, loud = 1, keep = false) {
    if (!keep) this.interruptVoice()
    // (a note is never dropped for want of room, nor lost under anything else: it has its own way out, and the rest dips)
    if (!this.ctx || this.ctx.state !== 'running' || !this.spaced('chime' + note, 0.05)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = this.mix.clink * this.bus.objects.gain.value
    if (!keep) { const P = this.notePriority
      for (const d of [this.noteDip, this.musicNoteDip]) { d.gain.cancelScheduledValues(now); d.gain.setValueAtTime(d.gain.value, now); d.gain.linearRampToValueAtTime(P.dip, now + 0.03); d.gain.setTargetAtTime(1, now + P.hold, P.back / 3) } }
    const f0 = [1881, 879, 938][note] ?? 938
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = 0.55 * k * loud
    p.pan.value = clamp(pan * 0.8, -1, 1)
    out.connect(p).connect(this.notesOut)
    // the bell: the fundamental, a partial just over the octave and one at about two octaves, as measured, the high ones dying first
    const parts: [number, number, number][] = [[1, 0.6, 1.5], [2.03, 0.3, 0.7], [4.1, 0.12, 0.3]]
    for (const [ratio, amp, dec] of parts) {
      const f = f0 * ratio
      if (f > 16000) continue
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f
      g.gain.setValueAtTime(0, now)
      g.gain.linearRampToValueAtTime(amp, now + 0.003)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dec)
      o.connect(g).connect(out)
      o.start(now)
      o.stop(now + dec + 0.05)
    }
    // the strike: a tick of bright noise
    const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), ng = ctx.createGain()
    const len = Math.floor(ctx.sampleRate * 0.03), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.004))
    n.buffer = buf
    hp.type = 'highpass'
    hp.frequency.value = 3000
    ng.gain.value = 0.08
    n.connect(hp).connect(ng).connect(out)
    n.start(now)
    this.voices++
    setTimeout(() => { this.voices--; out.disconnect(); p.disconnect() }, 1800)
  }

  /**
   * Under the Wonka trigger's caption: a soft piano chord from "Pure Imagination"'s harmony, gently rolled from
   * the bass up — a different one each time. (Ab maj7 voiced as measured from the piano recording, and the
   * song's other colours in its key of Bb; tuned a little sharp, as the recordings are.)
   */
  private lastChord = -1
  wonkaChord() {
    if (!this.room(60)) return
    const CHORDS = [
      [44, 56, 55, 63, 60, 72], // Ab maj7 (as measured: Ab2 Ab3 G3 Eb4 C4 C5)
      [46, 58, 62, 65, 69, 74], // Bb maj7
      [39, 55, 58, 62, 67, 70], // Eb maj7
      [43, 58, 62, 65, 70, 74], // G m7
      [36, 55, 58, 63, 67, 72], // C m7
      [41, 58, 63, 65, 69, 72], // F7 sus
      [39, 54, 58, 60, 66, 70], // Eb m6
      [38, 57, 60, 65, 69, 72], // D m7
    ]
    let k = Math.floor(Math.random() * CHORDS.length)
    if (k === this.lastChord) k = (k + 1 + Math.floor(Math.random() * (CHORDS.length - 1))) % CHORDS.length
    this.lastChord = k
    const ctx = this.ctx!, now = ctx.currentTime
    const out = ctx.createGain()
    out.gain.value = 0.32 * this.mix.music / 0.35
    out.connect(this.bus.cues)
    CHORDS[k].forEach((m, i) => {
      const f = 440 * 2 ** ((m - 69) / 12) * 1.0087, t = now + i * 0.03
      // a piano: a few partials, the higher ones dying sooner; the low notes ring longest
      const ring = 2.6 - i * 0.2
      for (const [h, amp] of [[1, 1], [2, 0.42], [3, 0.18], [4, 0.08]] as const) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.frequency.value = f * h * (1 + 0.0004 * h * h)
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime((amp * 0.09) / (1 + i * 0.08), t + 0.006)
        g.gain.exponentialRampToValueAtTime(0.0001, t + ring / h ** 0.6)
        o.connect(g).connect(out); o.start(t); o.stop(t + ring + 0.1)
      }
    })
    this.voices++
    setTimeout(() => { this.voices--; out.disconnect() }, 3000)
  }

  /** a spoken line (a short clip), decoded once and played through the mix */
  private voiceBufs = new Map<string, AudioBuffer>()
  /** Santa's recorded lines, fetched while the loader is up (bytes only: decoded when first said), so none waits on the network */
  private voiceBytes = new Map<string, Promise<ArrayBuffer | null>>()
  prefetchVoices(urls: string[]) {
    if (LITE) return // (a phone: no voices)
    for (const u of urls) if (!this.voiceBytes.has(u)) this.voiceBytes.set(u, fetch(u, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()).catch(() => null))
    return Promise.all(this.voiceBytes.values())
  }
  /** the hint being spoken now (so it can be stopped when its caption is taken away) */
  private hintVoice: AudioBufferSourceNode | null = null
  private hintVoiceUrl = ''
  /** a sound the person made by playing (an ornament struck, pulled or let go): it cuts Santa off mid-line — but not
   *  in the line's first half second (a line can start from the very same act: the rope let go, say) */
  private interruptVoice() {
    if (this.hintVoice && performance.now() / 1000 - this.hintVoiceAt > 0.5) this.stopHintVoice()
  }
  private hintVoiceAt = 0
  stopHintVoice() { try { this.hintVoice?.stop() } catch { /* already done */ } if (this.hintVoice) this.duckFor(false); this.hintVoice = null }
  /** the far, world and music layers dip under Santa's voice (quickly), and come back (slowly) when he is done */
  private duckFor(on: boolean) {
    if (!this.ctx) return
    const now = this.ctx.currentTime, k = on ? this.mix.duck : 1
    this.duck.gain.setTargetAtTime(k, now, on ? 0.06 : 0.35)
    this.musicDuck.gain.setTargetAtTime(this.musicLevel(on), now, on ? 0.06 : 0.35)
  }
  /** the music's level now: under Santa's voice it dips; while an ornament is being pulled on its elastic, too */
  private pulling = false
  private menuing = false
  /** the menu is up: the music steps back (to mix.menuDuck) */
  menuDuckOn(on: boolean) { if (on === this.menuing || !this.ctx) return; this.menuing = on; this.musicDuck.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, on ? 0.4 : 0.8) }
  /** the lesson up: the music held low (mix.lessonMusic) */
  private lessoning = false
  lessonMusic(on: boolean) { if (on === this.lessoning) return; this.lessoning = on; if (this.ctx) this.musicDuck.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, on ? 0.3 : 1.2) }
  private musicLevel(voice = !!this.hintVoice) {
    return (this.on ? this.mix.master : 0) * (voice ? this.mix.duck : 1) * (this.pulling ? this.mix.pullDuck : 1) * (this.menuing ? this.mix.menuDuck : 1) * (this.lessoning ? this.mix.lessonMusic : 1)
  }
  /** a hint spoken (its recorded clip): the one before stops, so two never talk over each other */
  /** say a hint's line; resolves with how long it lasts (s) once it has started, or undefined if it did not play */
  /** (set by the experience: true while only the lesson's own lines may be said) */
  voiceBlocked: () => boolean = () => false
  /** Santa's lines said in this scene (each once a visit: not again until another scene has come) — the lesson's
   *  (`force`) and the ones asked for (`again`: a riddle picked in the clock) excepted */
  private sceneSaid = new Set<string>()
  newScene() { this.sceneSaid.clear() }
  /** Santa is talking now */
  get talking() { return !!this.hintVoice }
  async hintSay(url: string, force = false, again = false): Promise<number | undefined> {
    if (LITE) return undefined // (a phone: Santa says nothing)
    if (!this.ctx || !this.on) return
    if (!force && this.voiceBlocked()) return
    if (!this.voiceOn) return // (Santa's voice switched off: the caption still shows)
    if (this.hintVoice && this.hintVoiceUrl === url) return // already saying it: let it finish, never restart it
    if (!force && !again && this.sceneSaid.has(url)) return // (said already in this scene)
    this.sceneSaid.add(url)
    const ctx = this.ctx
    let b = this.voiceBufs.get(url)
    if (!b) { try { const pre = await this.voiceBytes.get(url); b = await ctx.decodeAudioData(pre ? pre.slice(0) : await (await fetch(url)).arrayBuffer()); this.voiceBufs.set(url, b) } catch { return } }
    this.stopHintVoice()
    const src = ctx.createBufferSource(), g = ctx.createGain()
    src.buffer = b; g.gain.value = this.mix.hintVoice
    src.connect(g).connect(this.bus.cues)
    src.start()
    this.hintVoice = src; this.hintVoiceUrl = url; this.hintVoiceAt = performance.now() / 1000
    this.duckFor(true)
    src.onended = () => { if (this.hintVoice === src) { this.hintVoice = null; this.duckFor(false) } src.disconnect() }
    return b.duration
  }
  async voice(url: string | undefined, delay = 0) {
    if (LITE) return
    if (!url || !this.ctx) return
    const ctx = this.ctx
    let b = this.voiceBufs.get(url)
    if (!b) { try { const pre = await this.voiceBytes.get(url); b = await ctx.decodeAudioData(pre ? pre.slice(0) : await (await fetch(url)).arrayBuffer()); this.voiceBufs.set(url, b) } catch { return } }
    const src = ctx.createBufferSource(), g = ctx.createGain()
    src.buffer = b; g.gain.value = 1.1
    src.connect(g).connect(this.bus.cues)
    src.start(ctx.currentTime + delay)
  }

  /** a letter typed on the base: note `i` of the Jingle Bells chorus (traditional), a bright tine with a shake of
   *  sleigh bells over it */
  typeNote(i: number) {
    if (!this.room(20) || !this.spaced('typeNote', 0.04)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = this.mix.tap, tune = CAROLS[0]
    this.tine(1046.5 * Math.pow(2, tune[Math.max(0, i) % tune.length][0] / 12), now + 0.005, 0.32 * k)
    for (let b = 0; b < 5; b++) { // (the bells: little high rings, a touch apart)
      const at = now + b * 0.018 + Math.random() * 0.012, o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = 3800 + Math.random() * 2600
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.035 * k, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09 + Math.random() * 0.08)
      o.connect(g).connect(this.bus.globe); o.start(at); o.stop(at + 0.2)
    }
  }
  tap() {
    if (!this.room(20) || !this.spaced('tap', 0.04)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = this.mix.tap
    const o = ctx.createOscillator(), g = ctx.createGain()
    g.gain.value = 0
    o.frequency.setValueAtTime(260, now)
    o.frequency.exponentialRampToValueAtTime(150, now + 0.07)
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(0.22 * k, now + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
    o.connect(g).connect(this.bus.globe)
    this.release(o, now + 0.13)
    this.strike([], k, 0, 0.35, 1700)
  }
}

/** the music box's carols, all traditional (long free to play): [semitones from C, beats] */
const CAROLS: [number, number][][] = [
  // Jingle Bells (the chorus)
  [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, .5], [5, 1], [4, 1], [4, 1], [4, .5], [4, .5], [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2],
    [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, .5], [5, 1], [4, 1], [4, 1], [4, .5], [4, .5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4]],
  // We Wish You a Merry Christmas
  [[-5, 1], [0, 1], [0, .5], [2, .5], [0, .5], [-1, .5], [-3, 1], [-3, 1], [-3, 1], [2, 1], [2, .5], [4, .5], [2, .5], [0, .5], [-1, 1], [-5, 1], [-5, 1], [4, 1], [4, .5], [5, .5], [4, .5], [2, .5], [0, 1], [-3, 1], [-5, .5], [-5, .5], [-3, 1], [2, 1], [-1, 1], [0, 3]],
  // Deck the Halls
  [[7, 1.5], [5, .5], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [0, 1], [2, .5], [4, .5], [5, .5], [2, .5], [4, 1.5], [2, .5], [0, 1], [-1, 1], [0, 2],
    [7, 1.5], [5, .5], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [0, 1], [2, .5], [4, .5], [5, .5], [2, .5], [4, 1.5], [2, .5], [0, 1], [-1, 1], [0, 2]],
  // Silent Night
  [[7, 1.5], [9, .5], [7, 1], [4, 3], [7, 1.5], [9, .5], [7, 1], [4, 3], [14, 2], [14, 1], [11, 3], [12, 2], [12, 1], [7, 3], [9, 2], [9, 1], [12, 1.5], [11, .5], [9, 1], [7, 1.5], [9, .5], [7, 1], [4, 3],
    [9, 2], [9, 1], [12, 1.5], [11, .5], [9, 1], [7, 1.5], [9, .5], [7, 1], [4, 3], [14, 2], [14, 1], [17, 1.5], [14, .5], [11, 1], [12, 3], [16, 3], [12, 1], [7, 1], [4, 1], [7, 1.5], [5, .5], [2, 1], [0, 6]],
]

/** the pirates' dirge (our own): from D, low; [semitones, beats] (null: a rest) — slow, rising and falling back */
const DIRGE: [number | null, number][] = [
  [0, 2], [3, 1], [5, 1], [7, 3], [5, 1], [3, 2], [2, 1], [0, 1], [-2, 2], [0, 2], [null, 2],
  [7, 2], [8, 1], [7, 1], [5, 3], [3, 1], [2, 2], [3, 1], [2, 1], [-2, 2], [0, 2], [null, 2],
  [0, 1], [0, 1], [3, 2], [5, 1], [7, 1], [10, 3], [8, 1], [7, 2], [5, 2], [3, 3], [2, 1], [0, 4], [null, 2],
]
