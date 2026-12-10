# An original waltz for the Oz scene: music box / celesta melody, harp bass, soft strings, a room.
# Everything here is composed for this piece (no borrowed tune). Renders a seamless loop.
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 66
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

# note names → midi
N = {}
for o in range(1, 8):
    for i, n in enumerate(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']):
        N[f'{n}{o}'] = 12 * (o + 1) + i

# chords (root for the bass, tones for the comping)

# An original ballad in the manner of a 1930s Hollywood musical: slow, yearning, in E-flat major —
# a singing violin-and-flute tune with wide leaps, lush strings, a flowing harp, celesta sparkle and
# a harp sweep into each section. (Its own tune and chords: nothing is taken from any song.)
CH = {
    'Eb': ('Eb2', ['G3', 'Bb3', 'Eb4']), 'Cm': ('C2', ['G3', 'C4', 'Eb4']), 'Ab': ('Ab1', ['Ab3', 'C4', 'Eb4']),
    'Bb7': ('Bb1', ['Ab3', 'D4', 'F4']), 'Gm': ('G2', ['G3', 'Bb3', 'D4']), 'Fm': ('F2', ['F3', 'Ab3', 'C4']),
    'Abm': ('Ab1', ['Ab3', 'B3', 'Eb4']), 'C7': ('C2', ['E3', 'G3', 'Bb3']), 'Bb': ('Bb1', ['F3', 'Bb3', 'D4']),
    'G7': ('G1', ['F3', 'B3', 'D4']),
}
A = [('Eb', [('Bb4', 2), ('G5', 1.5), ('F5', .5)]),
     ('Cm', [('Eb5', 1), ('D5', 1), ('C5', 2)]),
     ('Ab', [('C5', 1.5), ('Eb5', .5), ('Ab5', 2)]),
     ('Bb7', [('G5', 1), ('F5', 1), ('D5', 2)]),
     ('Eb', [('Eb5', 2), ('Bb5', 1.5), ('Ab5', .5)]),
     ('Gm', [('G5', 1), ('F5', 1), ('D5', 2)]),
     ('Fm', [('C5', 1), ('F5', 1), ('Ab5', 1), ('G5', 1)]),
     ('Bb7', [('F5', 4)])]
A2 = A[:6] + [('Bb7', [('Ab5', 1), ('G5', 1), ('F5', 1), ('D5', 1)]), ('Eb', [('Eb5', 4)])]
B = [('Ab', [('C6', 2), ('Bb5', 1), ('Ab5', 1)]),
     ('Abm', [('Eb5', 2), ('B4', 1), ('Ab4', 1)]),
     ('Eb', [('G4', 1), ('Bb4', 1), ('Eb5', 2)]),
     ('C7', [('E5', 1.5), ('G5', .5), ('Bb5', 2)]),
     ('Fm', [('Ab5', 2), ('G5', 1), ('F5', 1)]),
     ('Bb', [('D5', 1), ('F5', 1), ('Bb5', 2)]),
     ('G7', [('B4', 1), ('D5', 1), ('F5', 1), ('Ab5', 1)]),
     ('Bb7', [('G5', 2), ('F5', 2)])]
SONG = A + A2 + B + A2
L = len(SONG) * BAR
n = int(L * SR)

def env(t, a, tau):
    return np.where(t < a, t / a, np.exp(-(t - a) / tau))

def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i < 0: sig, i = sig[-i:], 0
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


def lead(f, dur, vel):
    # the singer: a violin with a flute on the same line — swells in, vibrato blooming as the note is held
    t = np.arange(int((dur + 0.9) * SR)) / SR
    vib = 1 + 0.007 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - 0.15) / 0.5, 0, 1)
    ph = np.cumsum(f * vib) / SR
    saw = 2 * (ph % 1) - 1
    b, a = butter(2, 2600 / (SR / 2)); vio = lfilter(b, a, saw)
    flute = np.sin(2 * np.pi * ph) + 0.15 * np.sin(4 * np.pi * ph) + 0.02 * rng.standard_normal(len(t))
    e = np.clip(t / 0.12, 0, 1) * np.clip((dur + 0.9 - t) / 0.9, 0, 1) * (1 - 0.15 * np.clip(t / max(dur, 0.1), 0, 1))
    return (0.55 * vio + 0.6 * flute) * e * vel

out = np.zeros(2 * n + int(5 * SR))
mel, acc, low, strings, choir, harpz, glock = (np.zeros_like(out) for _ in range(7))
for rep in range(2):
    t0 = rep * L
    for bi, (ch, notes) in enumerate(SONG):
        bt = t0 + bi * BAR
        root, tones = CH[ch]
        sv = [hz(N[x]) for x in tones]
        # bass: low strings, bowed — the root held through the first half, the fifth through the second
        add(low, bt, bowed(hz(N[root]), 2 * BEAT), 0.16)
        add(low, bt + 2 * BEAT, bowed(hz(N[root] + 7), 2 * BEAT), 0.12)
        # lush strings, wide
        add(strings, bt, pad(sv + [f * 2 for f in sv] + [hz(N[root]) * 2], BAR), 0.032)
        # the harp only as colour: a soft, slowly rolled chord where a phrase breathes (every fourth bar)
        ms = [N[t] for t in tones]
        if bi % 4 == 3:
            for k, m in enumerate([ms[0], ms[1], ms[2], ms[0] + 12, ms[1] + 12]):
                add(harpz, bt + 2 * BEAT + k * 0.09, harp(hz(m), 0.07))
        # a sweep of harp into each section (from the bar before, rising to the downbeat)
        if bi % 8 == 0:
            run = [ms[i % 3] + 12 * (i // 3) for i in range(12)]
            for k, m in enumerate(run):
                add(harpz, bt - 0.6 + k * 0.05, harp(hz(m), 0.06))
        # celesta sparkle on the downbeat, every other bar
        if bi % 2 == 0:
            add(acc, bt, celesta(hz(ms[2] + 24), BEAT, 0.16))
        # a choir far off in the middle section
        if 16 <= bi < 24:
            add(choir, bt, ooh([f * 2 for f in sv], BAR), 0.045)
        # the tune
        at = 0.0
        for name, d in notes:
            add(mel, bt + at * BEAT, lead(hz(N[name]), d * BEAT, 0.28))
            if bi >= 24: add(glock, bt + at * BEAT, celesta(hz(N[name]) * 2, d * BEAT, 0.07))
            at += d
cello = np.zeros_like(out)

def pan(x, p):  # -1 left … 1 right, equal power
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])
b_, a_ = butter(2, 2200 / (SR / 2)); harpz = lfilter(b_, a_, harpz)  # (a softer, rounder harp)
dry = pan(mel, 0.05) + pan(glock, 0.35) + pan(acc, 0.3) + pan(low, -0.15) + pan(harpz, -0.45)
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
loop.T.astype(np.float32).tofile('/tmp/ozm/rain.f32')
print('length', loop.shape[1] / SR)
