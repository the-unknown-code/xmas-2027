import { clamp } from '../core/util'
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
// Music for Oz: "Wizard of Oz selection", Arthur Pryor's Band (Victor 2772, recorded 28 April 1904) —
// Paul Tietjens' music for the 1902 stage show, not the film. Public domain. Cleaned (rumble and hiss
// taken down, the crackle kept), trimmed, and made into a seamless loop: its last 2.5 s are already
// blended into its opening, so it loops from the first sound to LOOP_LEN later.
// …or an original waltz made for it (music box, harp, soft strings: tools/oz-original-compose.py
// renders it), 32 bars, looping exactly.
const TRACKS = {
  // a slow, yearning ballad in the manner of a 1930s film musical (tools/oz-ballad-compose.py): its own tune
  ballad: { url: new URL('../assets/audio/oz-ballad.m4a', import.meta.url).href, len: (32 * 4 * 60) / 66, gain: 1.2 },
  original: { url: new URL('../assets/audio/oz-original.m4a', import.meta.url).href, len: (32 * 3 * 60) / 84, gain: 1.2 },
  '1904': { url: new URL('../assets/audio/oz-theme.m4a', import.meta.url).href, len: 154.5, gain: 1 },
  // for Méliès' moon: a brass quintet (two trumpets, horn, trombone, tuba), as in a modern score for the
  // silent film — a sly mysterioso in D minor and a galop for the flight (tools/voyage-compose.py), 32 bars, looping exactly
  voyage: { url: new URL('../assets/audio/voyage.m4a', import.meta.url).href, len: (32 * 4 * 60) / 112, gain: 1.2 },
  // for Willy Wonka: a slow, dreamy 1971 film ballad in Bb — the strings' A–Bb shimmer, celesta, harp, flute, then the
  // violins with a horn — with its own tune (tools/golden-compose.py), 24 bars, looping exactly
  golden: { url: new URL('../assets/audio/golden.m4a', import.meta.url).href, len: (24 * 4 * 60) / 66, gain: 1.2 },
  // for the NeverEnding scene: mid-80s fantasy-film synth-pop in D — pad, sixteenth arpeggio through a ping-pong delay,
  // synth bass, gated drums, a saw lead with its own tune (tools/fantasia-compose.py), 32 bars at 116 bpm, looping exactly
  fantasia: { url: new URL('../assets/audio/fantasia.m4a', import.meta.url).href, len: (32 * 4 * 60) / 116, gain: 1 },
}
export type MusicTrack = keyof typeof TRACKS
const HITS_URL = new URL('../assets/audio/bauble-hits.wav', import.meta.url).href
const HITS: [number, number, number][] = [[0, 0.122, 0.566], [0.132, 0.112, 0.672], [0.254, 0.097, 0.837], [0.361, 0.078, 0.402], [0.449, 0.054, 0.111], [0.513, 0.048, 0.143], [0.571, 0.04598, 0.128], [0.62698, 0.04502, 0.147], [0.682, 0.035, 0.124], [0.727, 0.033, 0.107]]
const KEY = 'xmas-sound'

/** one partial of a struck thing: frequency (Hz), level, how long it rings (s) */
type Partial = [number, number, number]

export class Sound {
  /** the levels (the ?debug panel edits them) */
  readonly mix = { master: 0.8, music: 0.35, wind: 0.55, blizzard: 0.6, hush: 0.3, slosh: 0.6, bubbles: 0.5, knock: 0.7, clink: 0.6, elastic: 0.6, boing: 1.5, smear: 1, sword: 1, gifts: 1, gems: 1, fan: 0.18, tap: 0.45, muffle: 0.45, room: 0.35 }
  private on = (() => { try { return localStorage.getItem(KEY) !== 'off' } catch { return true } })()
  private ctx: AudioContext | null = null
  private master!: GainNode
  /** one volume for each kind of sound, all into the master: music · the air (wind, blizzard) · the globe (water, bubbles,
   *  knocks, taps) · the things hit and pulled (clinks, chimes, the elastic, the finger on the glass) · the events
   *  (the train's steam, whistle and bell) · the cues (Wonka's chord and voice) */
  readonly groups = { music: 1, ambience: 1, globe: 1, objects: 1, events: 1, cues: 1 }
  private bus!: Record<keyof Sound['groups'], GainNode>
  private muffle!: BiquadFilterNode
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
  setEnabled(on: boolean) {
    this.on = on
    try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* private mode */ }
    if (on) this.unlock()
    if (this.ctx) this.master.gain.setTargetAtTime(on ? this.mix.master : 0, this.ctx.currentTime, 0.15)
  }

  /** browsers allow sound only after the visitor has done something: call this from a click or a key */
  unlock() {
    if (!this.on) return
    if (!this.ctx) {
      try { this.build() } catch { return }
    }
    if (this.ctx!.state === 'suspended' && !document.hidden) void this.ctx!.resume()
    this.elasticBufs() // (the rubber band's recordings load now, ready for the first pull)
  }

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
    this.bus = Object.fromEntries(Object.entries(this.groups).map(([k, v]) => { const g = ctx.createGain(); g.gain.value = v; g.connect(this.master); return [k, g] })) as Record<keyof Sound['groups'], GainNode>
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
    this.master.connect(this.muffle)
    this.muffle.connect(limit)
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
    limit.connect(makeup).connect(ceiling).connect(ctx.destination)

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
    void this.loadMusic(this.musicTrack)
  }

  /** only the piece in use is downloaded (the others only if chosen in the debug panel) */
  private loading = new Set<MusicTrack>()
  private async loadMusic(k: MusicTrack) {
    if (this.musicBufs[k] || this.loading.has(k) || !this.ctx) return
    this.loading.add(k)
    try {
      const buf = await this.ctx.decodeAudioData(await (await fetch(TRACKS[k].url)).arrayBuffer())
      // (the first real sample: an MP3 may carry a few silent ones ahead of it, which must not be in the loop)
      const d = buf.getChannelData(0)
      let i = 0
      while (i < d.length && d[i] === 0) i++
      this.musicBufs[k] = { buf, from: i / buf.sampleRate }
    } catch { /* (no music, then) */ }
  }

  // ── music: only in Oz ──
  private musicBufs: { [k in MusicTrack]?: { buf: AudioBuffer; from: number } } = {}
  private music: { src: AudioBufferSourceNode; g: GainNode; track: MusicTrack } | null = null
  /** which music is playing (set every frame from the scene: Oz's piece in Oz, the piano for the moon) */
  musicTrack: MusicTrack = 'ballad'
  /** which piece plays in Oz */
  ozTrack: MusicTrack = 'ballad'
  /** whether the music should be playing (1) or not (0): it fades in and out on its own */
  musicWant = 0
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
      this.music = { src, g, track: this.musicTrack }
    }
    const mu = this.music
    if (!mu) return
    // soft, under the wind; held down while a tornado blows or a squall passes, rising as it dies
    const level = this.mix.music * 0.6 * tr.gain * this.musicWant * (1 - 0.85 * clamp(twister)) * (1 - 0.4 * clamp(squall))
    this.follow(mu.g.gain, level, this.musicWant > 0 ? 0.7 : 0.6)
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

  applyMix() {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.on ? this.mix.master : 0, now, 0.1)
    this.muffle.frequency.setTargetAtTime(18000 * Math.pow(1200 / 18000, this.mix.muffle), now, 0.1)
    this.wet.gain.setTargetAtTime(this.mix.room, now, 0.1)
    for (const [k, v] of Object.entries(this.groups)) this.bus[k as keyof Sound['groups']].gain.setTargetAtTime(v, now, 0.05)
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
    src.onended = () => { this.voices--; src.disconnect() }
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
  knock(strength: number) {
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
    this.strike([[1160, 0.05, 0.9], [2710, 0.03, 0.55], [4890, 0.018, 0.3], [7300, 0.008, 0.18]], k * (0.4 + 0.6 * strength), 0, 0.12, 900)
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
  /** a steam whistle far off: a chord of three soft pipes, sliding up into it and down out of it */
  farWhistle(level = 1, len = 2.2) {
    if (!this.room(40)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = level * this.mix.wind
    const out = ctx.createGain(), lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'; lp.frequency.value = 1500 // (far off: the mist takes its edge)
    out.gain.value = 0
    out.gain.setValueAtTime(0, now)
    out.gain.linearRampToValueAtTime(0.16 * k, now + 0.25)
    out.gain.setValueAtTime(0.16 * k, now + len - 0.35)
    out.gain.linearRampToValueAtTime(0, now + len)
    out.connect(lp).connect(this.bus.events)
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

  boing(strength: number, pan: number, big = false) {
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

  chime(note: number, pan: number) {
    if (!this.room(40) || !this.spaced('chime' + note, 0.05)) return
    const ctx = this.ctx!, now = ctx.currentTime, k = this.mix.clink
    const f0 = [1881, 879, 938][note] ?? 938
    const out = ctx.createGain(), p = ctx.createStereoPanner()
    out.gain.value = 0.55 * k
    p.pan.value = clamp(pan * 0.8, -1, 1)
    out.connect(p).connect(this.bus.objects)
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
  async voice(url: string | undefined, delay = 0) {
    if (!url || !this.ctx) return
    const ctx = this.ctx
    let b = this.voiceBufs.get(url)
    if (!b) { try { b = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); this.voiceBufs.set(url, b) } catch { return } }
    const src = ctx.createBufferSource(), g = ctx.createGain()
    src.buffer = b; g.gain.value = 1.1
    src.connect(g).connect(this.bus.cues)
    src.start(ctx.currentTime + delay)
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
