/** The globe's own moves, heard very softly: lifted → a breath of air rising with it (brighter the faster it goes up);
 *  spun → the liquid swishing round inside, pulsing as it turns, a little higher and quicker the faster it spins.
 *  on · lift / spin: how loud each is at its fullest · liftFrom / liftFull (up speed, globe units/s) · spinFrom /
 *  spinFull (turns a second). Nothing runs at rest: the sounds start when a move does and stop a moment after. */
export const GLOBE_MOVE_SFX = { on: true, lift: 0.22, liftFrom: 0.12, liftFull: 1.2, spin: 0.18, spinFrom: 0.15, spinFull: 1.5 }

type Nodes = { src: AudioBufferSourceNode; liftHp: BiquadFilterNode; liftF: BiquadFilterNode; liftG: GainNode; spinF: BiquadFilterNode; spinG: GainNode; spinAm: GainNode; lfo: OscillatorNode; lfoG: GainNode }

export class GlobeMoveSound {
  private n: Nodes | null = null
  private quiet = 0
  constructor(private ctx: AudioContext, private out: AudioNode, private noise: AudioBuffer) {}

  /** each frame: how fast the globe goes up (globe units/s) and how fast it turns (turns a second, either way) */
  update(dt: number, up: number, turns: number) {
    const P = GLOBE_MOVE_SFX, sm = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / Math.max(1e-4, b - a))); return u * u * (3 - 2 * u) }
    const kl = P.on ? sm(P.liftFrom, P.liftFull, up) : 0, ks = P.on ? sm(P.spinFrom, P.spinFull, Math.abs(turns)) : 0
    if (kl + ks > 0.002) this.quiet = 0; else this.quiet += dt
    if (!this.n) { if (kl + ks > 0.002) this.start(); else return }
    const n = this.n!, now = this.ctx.currentTime
    // lift: air rising, its band climbing with the speed
    n.liftG.gain.setTargetAtTime(kl * kl * P.lift, now, 0.08)
    n.liftF.frequency.setTargetAtTime(500 + 1700 * kl, now, 0.1)
    // spin: the liquid's swish, low and soft, pulsing twice a turn
    n.spinG.gain.setTargetAtTime(ks * ks * P.spin, now, 0.15)
    n.spinF.frequency.setTargetAtTime(260 + 700 * ks, now, 0.15)
    n.lfo.frequency.setTargetAtTime(Math.max(0.3, Math.abs(turns) * 2), now, 0.2)
    if (this.quiet > 1.5) this.stop()
  }

  private start() {
    const c = this.ctx
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true
    const liftF = c.createBiquadFilter(); liftF.type = 'bandpass'; liftF.Q.value = 1.1
    const liftHp = c.createBiquadFilter(); liftHp.type = 'highpass'; liftHp.frequency.value = 300
    const liftG = c.createGain(); liftG.gain.value = 0
    const spinF = c.createBiquadFilter(); spinF.type = 'bandpass'; spinF.Q.value = 0.8
    const spinAm = c.createGain(); spinAm.gain.value = 0.65
    const lfo = c.createOscillator(); lfo.frequency.value = 1; const lfoG = c.createGain(); lfoG.gain.value = 0.35
    lfo.connect(lfoG).connect(spinAm.gain) // (0.3 … 1: the swish swells and ebbs as the glass turns)
    const spinG = c.createGain(); spinG.gain.value = 0
    src.connect(liftHp).connect(liftF).connect(liftG).connect(this.out)
    src.connect(spinF).connect(spinAm).connect(spinG).connect(this.out)
    src.start(); lfo.start()
    this.n = { src, liftHp, liftF, liftG, spinF, spinG, spinAm, lfo, lfoG }
  }

  private stop() {
    const n = this.n; if (!n) return
    this.n = null
    const t = this.ctx.currentTime + 0.1
    try { n.src.stop(t); n.lfo.stop(t) } catch { /* (already stopped) */ }
    setTimeout(() => { for (const x of [n.src, n.liftHp, n.liftF, n.liftG, n.spinF, n.spinG, n.spinAm, n.lfo, n.lfoG]) x.disconnect() }, 300)
  }
}
