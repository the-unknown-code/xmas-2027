# An original waltz for the Oz scene: music box / celesta melody, harp bass, soft strings, a room.
# Everything here is composed for this piece (no borrowed tune). Renders a seamless loop.
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 84
BEAT = 60 / BPM
BAR = 3 * BEAT
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

# note names → midi
N = {}
for o in range(1, 8):
    for i, n in enumerate(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']):
        N[f'{n}{o}'] = 12 * (o + 1) + i

# chords (root for the bass, tones for the comping)
CH = {
    'Dm': ('D2', ['D4', 'F4', 'A4']), 'Bb': ('Bb1', ['D4', 'F4', 'Bb4']), 'Gm': ('G2', ['D4', 'G4', 'Bb4']),
    'A7': ('A1', ['C#4', 'G4', 'A4']), 'F': ('F2', ['C4', 'F4', 'A4']), 'C': ('C2', ['C4', 'E4', 'G4']),
    'C7': ('C2', ['E4', 'G4', 'Bb4']), 'Gm6': ('G2', ['E4', 'G4', 'Bb4']),
}
A = [('Dm', [('A4', 1), ('D5', 1), ('F5', 1)]),
     ('Bb', [('E5', 1.5), ('D5', .5), ('D5', 1)]),
     ('Gm', [('D5', 1), ('Bb4', 1), ('G4', 1)]),
     ('A7', [('A4', 2), ('C#5', 1)]),
     ('Dm', [('D5', 1), ('F5', 1), ('A5', 1)]),
     ('F', [('G5', 1.5), ('F5', .5), ('E5', 1)]),
     ('C', [('E5', 1), ('G5', 1), ('C5', 1)]),
     ('A7', [('C#5', 1), ('E5', 1), ('A4', 1)])]
A2 = A[:6] + [('Gm6', [('Bb4', 1), ('D5', 1), ('G5', 1)]),
              ('A7', [('E5', 1), ('C#5', 1), ('A4', 1)])]
B = [('F', [('C5', 1), ('F5', 1), ('A5', 1)]),
     ('Dm', [('A5', 1.5), ('G5', .5), ('F5', 1)]),
     ('Bb', [('F5', 1), ('D5', 1), ('Bb4', 1)]),
     ('C', [('C5', 2), ('E5', 1)]),
     ('F', [('F5', 1), ('A5', 1), ('C6', 1)]),
     ('Gm', [('Bb5', 1.5), ('A5', .5), ('G5', 1)]),
     ('C7', [('E5', 1), ('G5', 1), ('Bb5', 1)]),
     ('A7', [('A5', 2), ('C#5', 1)])]
A3 = A[:6] + [('Gm', [('Bb4', 1), ('G4', 1), ('E4', 1)]),
              ('A7', [('A4', 1.5), ('C#5', .5), ('E5', 1)])]
SONG = A + A2 + B + A3
L = len(SONG) * BAR
n = int(L * SR)

def env(t, a, tau):
    return np.where(t < a, t / a, np.exp(-(t - a) / tau))

def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    k = min(len(sig), len(buf) - i)
    buf[i:i + k] += sig[:k] * gain

def celesta(f, dur, vel):
    t = np.arange(int((dur + 2.5) * SR)) / SR
    s = np.sin(2 * np.pi * f * t) * env(t, 0.003, 1.1)
    s += 0.35 * np.sin(2 * np.pi * f * 2 * t) * env(t, 0.002, 0.45)
    s += 0.18 * np.sin(2 * np.pi * f * 3.93 * t) * env(t, 0.001, 0.12)  # the metal tine
    s += 0.06 * np.sin(2 * np.pi * f * 6.1 * t) * env(t, 0.001, 0.05)
    return s * vel

_hc = {}
def harp(f, vel):
    if f in _hc: return _hc[f] * vel
    # plucked string (Karplus–Strong)
    p = int(SR / f)
    m = int(3.0 * SR)
    out = np.zeros(m)
    buf = rng.uniform(-1, 1, p)
    buf = lfilter([0.5, 0.5], [1], buf)
    for i in range(m):
        j = i % p
        out[i] = buf[j]
        buf[j] = 0.996 * 0.5 * (buf[j] + buf[(j + 1) % p])
    _hc[f] = out
    return out * vel

def pad(freqs, dur):
    t = np.arange(int((dur + 1.2) * SR)) / SR
    s = np.zeros_like(t)
    for f in freqs:
        for d in (-0.06, 0, 0.07):  # detuned, in semitones
            ff = f * 2 ** (d / 12)
            ph = rng.uniform(0, 1)
            s += 2 * ((ff * t + ph) % 1) - 1
    b, a = butter(2, 1500 / (SR / 2))
    s = lfilter(b, a, s)
    e = np.clip(t / 0.5, 0, 1) * np.clip((dur + 1.2 - t) / 1.2, 0, 1)
    return s * e

def ooh(freqs, dur):
    t = np.arange(int((dur + 1.5) * SR)) / SR
    s = np.zeros_like(t)
    for f in freqs:
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t + rng.uniform(0, 6))
        ph = np.cumsum(f * vib) / SR
        s += np.sin(2 * np.pi * ph) + 0.3 * np.sin(4 * np.pi * ph) + 0.12 * np.sin(6 * np.pi * ph)
    e = np.clip(t / 0.7, 0, 1) * np.clip((dur + 1.5 - t) / 1.5, 0, 1)
    return s * e

def bowed(f, dur):
    t = np.arange(int((dur + 0.8) * SR)) / SR
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.0 * t) * np.clip(t / 0.5, 0, 1)
    ph = np.cumsum(f * vib) / SR
    s = 2 * (ph % 1) - 1
    b, a = butter(2, 1100 / (SR / 2)); s = lfilter(b, a, s)
    e = np.clip(t / 0.35, 0, 1) * np.clip((dur + 0.8 - t) / 0.8, 0, 1)
    return s * e

# render twice round, so reverb tails and long notes carry over the loop point
out = np.zeros(2 * n + int(4 * SR))
mel = np.zeros_like(out); acc = np.zeros_like(out); low = np.zeros_like(out); strings = np.zeros_like(out)
choir = np.zeros_like(out); harpz = np.zeros_like(out); cello = np.zeros_like(out); glock = np.zeros_like(out)
for rep in range(2):
    t0 = rep * L
    for bi, (ch, notes) in enumerate(SONG):
        bt = t0 + bi * BAR
        root, tones = CH[ch]
        swing = lambda k: k * BEAT + (0.035 if k == 1 else 0.0)  # (a lilting waltz: beat 2 a touch late)
        # bass on 1, chord on 2 and 3
        add(low, bt, harp(hz(N[root]), 0.55))
        for k in (1, 2):
            for i, tn in enumerate(tones):
                add(acc, bt + swing(k) + i * 0.006, celesta(hz(N[tn]), BEAT, 0.12 if k == 1 else 0.10))
        sv = [hz(N[x]) for x in tones]
        add(strings, bt, pad(sv + [f / 2 for f in sv[:2]] + [hz(N[root]) * 2], BAR), 0.03)
        # a choir far off: soft 'ooh' on the chord, an octave up
        add(choir, bt, ooh([f * 2 for f in sv], BAR), 0.05)
        # the harp keeps moving: up and down the chord in quavers, two octaves, all bar long
        arp = [N[root] + 12, N[tones[0]] - 12, N[tones[1]] - 12, N[tones[2]] - 12, N[tones[1]], N[tones[2]]]
        for k, m in enumerate(arp):
            add(harpz, bt + k * BEAT / 2, harp(hz(m), 0.22 if k else 0.3))
        # a cello under the tune: long notes on the chord's third, bar by bar
        add(cello, bt, bowed(hz(N[tones[1]] - 12), BAR), 0.09)
        # melody
        at = 0.0
        for name, d in notes:
            vel = 0.42 if at == 0 else 0.34
            add(mel, bt + at * BEAT + rng.uniform(-0.006, 0.006), celesta(hz(N[name]), d * BEAT, vel))
            add(mel, bt + at * BEAT, celesta(hz(N[name]) * 2, d * BEAT, vel * 0.18))  # an octave up, faint: the music box
            if bi >= 16: add(glock, bt + at * BEAT, celesta(hz(N[name]) * 4, d * BEAT, vel * 0.12))
            at += d

def pan(x, p):  # -1 left … 1 right, equal power
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])
dry = pan(mel, 0.15) + pan(glock, 0.35) + pan(acc, -0.1) + pan(low, -0.2) + pan(harpz, -0.45) + pan(cello, 0.3)
# the strings and the choir wide: a slightly different take of them on each side
dry += np.stack([strings, np.roll(strings, int(0.011 * SR))]) * 1.0 + np.stack([np.roll(choir, int(0.017 * SR)), choir])
# a gentle wow: the pitch sways a few cents, slowly (an old mechanism)
t = np.arange(dry.shape[1]) / SR
fw = 21 / L  # (a whole number of sways per loop, so it joins)
warp = t + 0.0009 * np.sin(2 * np.pi * fw * t) / (2 * np.pi * fw)
dry = np.stack([np.interp(warp, t, ch) for ch in dry])
# room: a soft, dark hall
ir_t = np.arange(int(2.6 * SR)) / SR
def make_ir():
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.85)
    b, a = butter(2, 3800 / (SR / 2)); ir = lfilter(b, a, ir)
    return ir / np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(dry[c], make_ir())[:dry.shape[1]] for c in range(2)])
mix = dry * 0.75 + wet * 0.55
loop = mix[:, n:2 * n]
# level: the same loudness as the other music, the bell attacks held under the ceiling by a soft limiter
loop = loop / np.sqrt(np.mean(loop ** 2)) * 10 ** (-19 / 20)
a = np.abs(np.concatenate([loop[:, -4410:], loop], axis=1)).max(axis=0)
envl = np.zeros_like(a); g = 0.0
att, rel = 1 - np.exp(-1 / (0.001 * SR)), 1 - np.exp(-1 / (0.25 * SR))
for i in range(len(a)):
    g += (att if a[i] > g else rel) * (a[i] - g)
    envl[i] = g
envl = envl[4410:]
gain = np.minimum(1, 0.8 / np.maximum(envl, 1e-6))
loop = np.tanh(loop * gain / 0.95) * 0.95
print('rms', 20*np.log10(np.sqrt(np.mean(loop**2))), 'peak', np.abs(loop).max())
loop.T.astype(np.float32).tofile('/tmp/ozm/loop.f32')
print('length', loop.shape[1] / SR)
