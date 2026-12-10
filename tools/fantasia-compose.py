# An original piece for the NeverEnding scene, in the manner of mid-80s fantasy-film synth-pop: D major / B minor,
# 116 bpm, a wide detuned-saw pad, a sequencer bass bouncing in octaves, a wordless choir in the chorus, a sixteenth-note arpeggio bouncing through a ping-pong delay, an eighth-note
# synth bass, gated-reverb drums, an electric-piano chime, and a bright saw lead singing a tune of its own (verse,
# then a soaring chorus), sinking back into the pad and arpeggio for the loop. Everything is composed for this
# piece (no borrowed tune or chords). 32 bars, one seamless loop.
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter, sawtooth

SR = 44100
BPM = 116
BEAT = 60 / BPM
BAR = 4 * BEAT
S16 = BEAT / 4
rng = np.random.default_rng(1984)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note(s):
    m = NAMES[s[0]]; i = 1
    while i < len(s) and s[i] in '#b':
        m += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + m
Q = {'M': (0, 4, 7), 'M7': (0, 4, 7, 11), 'm': (0, 3, 7), 'm7': (0, 3, 7, 10), 'sus': (0, 5, 7), 'add9': (0, 4, 7, 14)}
def chord(s):
    root = s[0] + (s[1] if len(s) > 1 and s[1] in '#b' else '')
    r = note(root + '2')
    if r > note('F#2'): r -= 12
    return r, Q[s[len(root):] or 'M']
def bars(spec):
    out = []
    for ch, tune in spec:
        cs = [(c.split(':')[0], float(c.split(':')[1]) if ':' in c else 4.0) for c in ch.split()]
        ts = [(t.split(':')[0], float(t.split(':')[1])) for t in tune.split()]
        out.append((cs, ts))
    return out
def voicing(root, iv, low, high):
    return sorted(root + i + 12 * o for o in range(8) for i in iv if low <= root + i + 12 * o <= high)

INTRO = bars([('Bm7', 'R:4'), ('GM7', 'R:4'), ('Dadd9', 'R:4'), ('Asus:2 A:2', 'R:4')])
VERSE = bars([
    ('Bm', 'F#5:1 A5:0.5 B5:1.5 A5:1'),
    ('G', 'G5:1.5 F#5:0.5 D5:2'),
    ('D', 'F#5:1 E5:0.5 D5:0.5 E5:1 F#5:1'),
    ('A', 'E5:3 R:1'),
    ('Bm', 'D5:1 F#5:1 B5:1 C#6:1'),
    ('G', 'D6:1.5 B5:0.5 G5:2'),
    ('Em7', 'E5:1 G5:1 B5:1 A5:1'),
    ('Asus:2 A:2', 'A5:3 R:1'),
])
CHORUS = bars([
    ('D', 'A5:1.5 D6:0.5 D6:1 C#6:1'),
    ('A', 'E6:2 C#6:1 A5:1'),
    ('Bm', 'B5:1.5 A5:0.5 F#5:1 D5:1'),
    ('G', 'E5:1 F#5:1 G5:2'),
    ('D', 'A5:1.5 F#6:0.5 E6:1 D6:1'),
    ('A', 'C#6:1 E6:1 A5:2'),
    ('G', 'B5:1 D6:1 C#6:1 B5:1'),
    ('Asus:2 A:2', 'A5:3 R:1'),
])
TAG = bars([('Bm7', 'R:4'), ('GM7', 'R:4'), ('Dadd9', 'R:4'), ('Asus:2 A:2', 'R:4')])
SONG = ([(c, t, 'intro') for c, t in INTRO] + [(c, t, 'verse') for c, t in VERSE] + [(c, t, 'chorus') for c, t in CHORUS]
        + [(c, t, 'chorus2') for c, t in CHORUS] + [(c, t, 'tag') for c, t in TAG])
L = len(SONG) * BAR
n = int(round(L * SR))
TAIL = int(5 * SR)
buf = np.zeros((2, n + TAIL))
snare_bus = np.zeros(n + TAIL)
delay_bus = np.zeros((2, n + TAIL))
def put(sig, start, pan, to=None, send=0.0):
    i = max(0, int(round(start * SR)))
    a = (pan + 1) * np.pi / 4
    k = min(len(sig), buf.shape[1] - i)
    tgt = buf if to is None else to
    tgt[0, i:i + k] += sig[:k] * np.cos(a)
    tgt[1, i:i + k] += sig[:k] * np.sin(a)
    if send:
        delay_bus[0, i:i + k] += sig[:k] * send
        delay_bus[1, i:i + k] += sig[:k] * send
def lp(x, fc):
    b, a = butter(2, min(fc, SR / 2 * 0.95) / (SR / 2)); return lfilter(b, a, x)
def hp(x, fc):
    b, a = butter(2, fc / (SR / 2), 'high'); return lfilter(b, a, x)
def env(T, att, rel, dur):
    t = np.arange(T) / SR
    e = np.minimum(1, t / max(att, 1e-4))
    return e * np.where(t < dur, 1, np.exp(-(t - dur) / max(rel, 1e-4)))
def saws(f, T, det=(-0.12, 0, 0.12), vib=0.0):
    t = np.arange(T) / SR
    v = 1 + vib * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.35)
    out = np.zeros(T)
    for c in det:
        ph = np.cumsum(f * 2 ** (c / 12) * v) / SR + rng.uniform()
        out += sawtooth(2 * np.pi * ph)
    return out / len(det)

def pad(m, dur, vel):
    T = int((dur + 1.2) * SR)
    x = saws(hz(m), T, (-0.14, -0.05, 0.06, 0.15))
    return lp(x, 1800) * env(T, 0.5, 0.9, dur) * vel * 0.16
def arp(m, vel):
    T = int(0.35 * SR); t = np.arange(T) / SR
    x = np.sign(np.sin(2 * np.pi * hz(m) * t)) * 0.6 + saws(hz(m), T, (0,)) * 0.4
    e = np.exp(-t / 0.05); x = lp(x, 3500) * e + lp(x, 900) * (1 - e)  # (the filter closing as it plucks)
    return x * np.exp(-t / 0.09) * vel * 0.16
def bass(m, dur, vel):
    T = int((dur + 0.1) * SR); t = np.arange(T) / SR
    x = saws(hz(m), T, (0,)) * 0.7 + np.sin(2 * np.pi * hz(m) * t) * 0.8
    e = np.exp(-t / 0.06); x = lp(x, 1500) * e + lp(x, 300) * (1 - e)
    return x * env(T, 0.004, 0.05, dur) * vel * 0.4
def lead(m, dur, vel):
    T = int((dur + 0.5) * SR)
    x = saws(hz(m), T, (-0.07, 0.07), vib=0.004) + 0.35 * saws(hz(m + 12), T, (0,))
    return lp(x, 3800) * env(T, 0.02, 0.25, dur) * vel * 0.2
def ep(m, vel):  # an FM electric-piano chime
    T = int(1.6 * SR); t = np.arange(T) / SR; f = hz(m)
    mod = np.sin(2 * np.pi * f * 14 * t) * 2.2 * np.exp(-t / 0.08)
    x = np.sin(2 * np.pi * f * t + mod) + 0.3 * np.sin(2 * np.pi * f * 2 * t)
    return x * np.exp(-t / 0.7) * vel * 0.12
def choir(m, dur, vel):
    T = int((dur + 0.8) * SR)
    x = saws(hz(m), T, (-0.1, 0, 0.1), vib=0.003)
    def bp(y, f, q):
        b, a2 = butter(2, [f / (1 + 0.5 / q) / (SR / 2), f * (1 + 0.5 / q) / (SR / 2)], 'band'); return lfilter(b, a2, y)
    x = bp(x, 800, 4) + 0.6 * bp(x, 1150, 5)  # (the vowel 'ah')
    return x * env(T, 0.35, 0.6, dur) * vel * 0.5
def kick(vel):
    T = int(0.4 * SR); t = np.arange(T) / SR
    f = 48 + 110 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18) * vel * 0.9
def snare(vel):
    T = int(0.3 * SR); t = np.arange(T) / SR
    x = lp(hp(rng.standard_normal(T), 1500), 6000) * np.exp(-t / 0.045) * 0.45 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.06) * 0.8
    return x * vel * 0.5
def hat(vel, open_=False):
    T = int((0.3 if open_ else 0.06) * SR); t = np.arange(T) / SR
    return hp(rng.standard_normal(T), 7000) * np.exp(-t / (0.12 if open_ else 0.02)) * vel * 0.18
def tom(m, vel):
    T = int(0.5 * SR); t = np.arange(T) / SR
    f = hz(m) * (1 + 0.5 * np.exp(-t / 0.04))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22) * vel * 0.5

for b_i, (chords, tune, sec) in enumerate(SONG):
    t0 = b_i * BAR
    full = sec in ('chorus', 'chorus2')
    beat = 0.0
    for name, beats in chords:
        root, iv = chord(name)
        dur = beats * BEAT
        at = t0 + beat * BEAT
        # the pad: the chord wide and slow
        for m in voicing(root, iv, note('D4'), note('D5'))[:4]:
            put(pad(m, dur * 0.98, 1.0 if full else 0.8), at, rng.uniform(-0.6, 0.6))
        put(pad(root + 12, dur * 0.98, 0.5), at, 0)
        # the bass: the Munich-disco sequencer — sixteenths bouncing root and octave (eighths in the verse)
        if sec != 'intro':
            step = 4 if full else 2
            for k in range(int(beats * step)):
                m = root + 12 + (12 if k % 2 else 0)
                put(bass(m, BEAT / step * 0.75, 0.9 if k % 2 == 0 else 0.65), at + k * BEAT / step, 0)
        # a wordless choir 'aah' over the chorus: saws through two vowel formants
        if full:
            for m in voicing(root, iv, note('A4'), note('A5'))[:3]:
                put(choir(m, dur * 0.98, 0.9), at, rng.uniform(-0.5, 0.5))
        # the arpeggio: sixteenths up and down the chord, through the delay
        tones = voicing(root, iv, note('A4'), note('E6'))[:4]
        seq = tones + tones[-2:0:-1]
        for k in range(int(beats * 4)):
            m = seq[k % len(seq)]
            acc = 1.0 if k % 4 == 0 else 0.7
            put(arp(m, acc * (0.8 if full else 1.0)), at + k * S16 + rng.normal(0, 0.002), 0.35 if k % 2 else -0.35, send=0.35)
        # the chime: the chord struck at each change in the verse and tag
        if sec in ('verse', 'tag'):
            for m in voicing(root, iv, note('F#4'), note('F#5'))[:3]:
                put(ep(m, 0.8), at + rng.normal(0, 0.004), 0.25)
        beat += beats
    # drums: from the verse on (the intro and tag only the hats)
    for q in range(8):
        put(hat(0.8 if q % 2 else 0.5, open_=(full and q == 7)), t0 + q * BEAT / 2, 0.3)
    if sec not in ('intro', 'tag'):
        for q in (0, 2):
            put(kick(1.0), t0 + q * BEAT, 0)
        if full: put(kick(0.7), t0 + 2.5 * BEAT, 0)
        for q in (1, 3):
            s = snare(1.0)
            put(s, t0 + q * BEAT, 0.05)
            i = int(round((t0 + q * BEAT) * SR)); k = min(len(s), len(snare_bus) - i)
            snare_bus[i:i + k] += s[:k]
        # a tom fill into each chorus
        if b_i % 8 == 3 and (b_i + 1) < len(SONG) and SONG[b_i + 1][2] in ('chorus', 'chorus2'):
            for j, m in enumerate([note('A3'), note('F#3'), note('D3'), note('A2')]):
                put(tom(m, 0.9), t0 + (3 + j * 0.25) * BEAT, -0.4 + j * 0.25)
    # the lead: the tune (the verse softer; the chorus doubled an octave down, wider)
    pos = 0.0
    for nn, bb in tune:
        if nn != 'R':
            m = note(nn); d = bb * BEAT * 0.94
            at = t0 + pos * BEAT + rng.normal(0, 0.004)
            put(lead(m, d, 0.8 if sec == 'verse' else 1.0), at, 0.05, send=0.25)
            if full: put(lead(m - 12, d, 0.5), at, -0.2)
        pos += bb

# the tail of the loop folded back over its start (so it loops seamlessly)
for arr in (buf, delay_bus):
    arr[:, :TAIL] += arr[:, n:n + TAIL]
snare_bus[:TAIL] += snare_bus[n:n + TAIL]
dry = buf[:, :n]
# the ping-pong delay: a dotted eighth, bouncing left and right
D = int(round(0.75 * BEAT * SR)); dl = np.zeros((2, n))
src = delay_bus[:, :n].sum(0) * 0.5
fb = 0.42
x = src.copy()
for r in range(1, 7):
    sh = np.roll(x, D * r) * fb ** r
    dl[r % 2] += lp(sh, 3000)
# the gated reverb on the snare: a big room cut off sharply
ir_t = np.arange(int(0.42 * SR)) / SR
gir = rng.standard_normal(len(ir_t)) * np.where(ir_t < 0.33, 1, np.exp(-(ir_t - 0.33) / 0.01))
gir = lp(gir, 6000); gir /= np.sqrt(np.sum(gir ** 2))
sn = snare_bus[:n]
gated = fftconvolve(np.concatenate([sn, sn]), gir)[n:2 * n] * 0.9
# a hall over everything
hir_t = np.arange(int(2.6 * SR)) / SR
hir = lp(rng.standard_normal(len(hir_t)) * np.exp(-hir_t / 0.6), 6000); hir /= np.sqrt(np.sum(hir ** 2))
wet = np.stack([fftconvolve(np.concatenate([dry[c] + dl[c], dry[c] + dl[c]]), hir)[n:2 * n] for c in range(2)])
mix = dry * 0.8 + dl * 0.6 + wet * 0.35 + gated[None, :] * 0.12  # (just a touch: a full gated room hissed on every backbeat)
b, a = butter(2, [35 / (SR / 2), 14000 / (SR / 2)], 'band')
mix = np.stack([lfilter(b, a, np.concatenate([c, c]))[n:] for c in mix])
mix = mix / np.sqrt(np.mean(mix ** 2)) * 10 ** (-18 / 20)
mix = np.tanh(mix / 0.85) * 0.85
print('length', n / SR, 'bars', len(SONG), 'peak', np.abs(mix).max())
mix.T.astype(np.float32).tofile(sys.argv[1] if len(sys.argv) > 1 else '/tmp/fantasia.f32')
