# An original piece for the Willy Wonka scene, in the manner of the dreamy 1971 film-musical ballad: slow, in Bb,
# a shimmer of strings trilling A–Bb to open (as in the film's score), a celesta twinkling over a harp, a flute
# singing the tune, then the violins taking it with a horn answering, warm and wide, sinking back into the
# shimmer for the loop. Everything is composed for this piece (no borrowed tune). One seamless loop.
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter, sawtooth

SR = 44100
BPM = 66
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(1971)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12) * 1.008  # (the film's pitch sits a little sharp)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note(s):
    m = NAMES[s[0]]; i = 1
    while i < len(s) and s[i] in '#b':
        m += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + m
Q = {'M': (0, 4, 7), '6': (0, 4, 7, 9), 'M7': (0, 4, 7, 11), '7': (0, 4, 7, 10), 'm': (0, 3, 7), 'm7': (0, 3, 7, 10), 'm6': (0, 3, 7, 9), 'sus': (0, 5, 7, 10), 'M9': (0, 4, 11, 14)}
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

INTRO = bars([('BbM7', 'R:4'), ('Ebm6', 'R:4'), ('BbM7', 'R:4'), ('Fsus:2 F7:2', 'R:4')])
A = bars([
    ('BbM7', 'D5:1.5 F5:0.5 Bb5:2'),
    ('Gm7', 'A5:1 G5:1 D5:2'),
    ('EbM7', 'G5:1.5 Bb5:0.5 D6:1 C6:1'),
    ('Ebm6', 'Bb5:2 Gb5:1 F5:1'),
    ('Dm7', 'F5:1.5 A5:0.5 C6:1 A5:1'),
    ('G7', 'B5:1 D6:1 F5:2'),
    ('Cm7', 'Eb5:1 G5:1 C6:1 Bb5:1'),
    ('Fsus:2 F7:2', 'A5:3 R:1'),
])
A2 = A[:6] + bars([
    ('Cm7:2 F7:2', 'Eb6:1.5 D6:0.5 C6:1 A5:1'),
    ('BbM7', 'Bb5:3 R:1'),
])
TAG = bars([('EbM7', 'R:4'), ('Ebm6', 'R:4'), ('BbM7', 'R:4'), ('Fsus:2 F7:2', 'R:4')])
SONG = [(c, t, 'intro') for c, t in INTRO] + [(c, t, 'a') for c, t in A] + [(c, t, 'b') for c, t in A2] + [(c, t, 'tag') for c, t in TAG]
L = len(SONG) * BAR
n = int(round(L * SR))
TAIL = int(5 * SR)
buf = np.zeros((2, n + TAIL))
def put(sig, start, pan):
    i = max(0, int(round(start * SR)))
    a = (pan + 1) * np.pi / 4
    k = min(len(sig), buf.shape[1] - i)
    buf[0, i:i + k] += sig[:k] * np.cos(a)
    buf[1, i:i + k] += sig[:k] * np.sin(a)
def lp(x, fc):
    b, a = butter(2, min(fc, SR / 2 * 0.95) / (SR / 2)); return lfilter(b, a, x)

# ── the orchestra ──
def strings(m, dur, vel, att=0.16):
    f = hz(m); rel = 0.35; T = int((dur + rel + 0.05) * SR); t = np.arange(T) / SR
    s = np.zeros(T)
    for v in range(5):  # (a section: desks a little out of tune with each other, each its own vibrato)
        det = rng.normal(0, 0.0035)
        vib = 0.005 * np.sin(2 * np.pi * rng.uniform(4.8, 5.8) * t + rng.uniform(0, 6)) * np.minimum(1, t / 0.4)
        s += sawtooth(2 * np.pi * np.cumsum(f * (1 + det) * (1 + vib)) / SR + rng.uniform(0, 6))
    s = lp(s, min(f * 6, 7000))
    env = np.minimum(1, t / att) * np.where(t < dur, 1, np.exp(-(t - dur) / (rel / 3)))
    return s * env * vel * 0.012

def horn(m, dur, vel):
    f = hz(m); rel = 0.12; T = int((dur + rel + 0.05) * SR); t = np.arange(T) / SR
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.003 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t / 0.4))) / SR
    bright = 1.5 + 3 * vel * np.minimum(1, t / 0.06)
    s = sum(np.sin(k * ph) * np.exp(-(k - 1) / bright) / k ** 0.9 for k in range(1, 12) if k * f < 9000)
    env = np.minimum(1, t / 0.05) ** 1.5 * np.where(t < dur, 1, np.exp(-(t - dur) / (rel / 3)))
    return lp(s * env, 3500) * vel * 0.07

def trumpet(m, dur, vel):
    f = hz(m); rel = 0.08; T = int((dur + rel + 0.05) * SR); t = np.arange(T) / SR
    ph = 2 * np.pi * f * t
    bright = 2 + 7 * vel * np.minimum(1, t / 0.03)
    s = sum(np.sin(k * ph) * np.exp(-(k - 1) / bright) / k ** 0.7 for k in range(1, 18) if k * f < 11000)
    env = np.minimum(1, t / 0.02) * np.where(t < dur, 1, np.exp(-(t - dur) / (rel / 3))) * (1 + 0.3 * np.exp(-t / 0.04))
    return s * env * vel * 0.045

def flute(m, dur, vel):
    f = hz(m); rel = 0.08; T = int((dur + rel + 0.05) * SR); t = np.arange(T) / SR
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.3))) / SR
    s = np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph) + lp(rng.standard_normal(T), f * 2) * 0.08
    env = np.minimum(1, t / 0.04) * np.where(t < dur, 1, np.exp(-(t - dur) / (rel / 3)))
    return s * env * vel * 0.07

def piano(m, dur, vel):
    f = hz(m); T = int((dur + 0.5) * SR); t = np.arange(T) / SR
    s = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * t + k) * np.exp(-t * (1.5 + k * 1.1 + f / 800)) / k ** 1.2 for k in range(1, 12) if f * k < 10000)
    env = np.minimum(1, t / 0.004) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.1))
    return s * env * vel * 0.09

def bass(m, dur, vel):  # pizzicato double bass
    f = hz(m); T = int((dur + 0.35) * SR); t = np.arange(T) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9)) * np.exp(-t * 3.5)
    return s * np.minimum(1, t / 0.005) * vel * 0.22

def harp(m, vel):
    f = hz(m); T = int(1.6 * SR); t = np.arange(T) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 4) + 0.1 * np.sin(6 * np.pi * f * t) * np.exp(-t * 8)) * np.exp(-t * 1.8)
    return s * np.minimum(1, t / 0.003) * vel * 0.06

def celesta(m, vel):
    f = hz(m); T = int(1.5 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.4 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 9) + 0.15 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 5)
    return s * np.minimum(1, t / 0.002) * vel * 0.05

def hat(vel):
    T = int(0.06 * SR); t = np.arange(T) / SR
    b, a = butter(2, 7000 / (SR / 2), 'high')
    return lfilter(b, a, rng.standard_normal(T)) * np.exp(-t / 0.018) * vel * 0.05

def brush(dur, vel):  # a brush swept round the snare
    T = int(dur * SR); t = np.arange(T) / SR
    b, a = butter(2, [1800 / (SR / 2), 9000 / (SR / 2)], 'band')
    return lfilter(b, a, rng.standard_normal(T)) * np.sin(np.pi * t / dur) ** 2 * vel * 0.03

def kick(vel):
    T = int(0.3 * SR); t = np.arange(T) / SR
    return np.sin(2 * np.pi * (55 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 9) * vel * 0.15

def timpani(m, dur, vel, roll=False):
    f = hz(m); T = int((dur + 1.2) * SR); t = np.arange(T) / SR
    env = (np.minimum(1, t / dur) ** 2 * np.where(t < dur, 1, np.exp(-(t - dur) * 3)) * (0.8 + 0.2 * np.sin(2 * np.pi * 14 * t))) if roll else np.exp(-t * 3)
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) + 0.3 * np.sin(2 * np.pi * f * 1.98 * t)) * env
    return s * np.minimum(1, t / 0.004) * vel * 0.12


def bell(m, vel):  # the film's celesta: the fundamental, a partial at x2.03 and one at x4.1 (as measured)
    f = hz(m); T = int(1.8 * SR); t = np.arange(T) / SR
    s = 0.6 * np.sin(2 * np.pi * f * t) * np.exp(-t * 2.0) + 0.3 * np.sin(2 * np.pi * f * 2.03 * t) * np.exp(-t * 4.5) + 0.12 * np.sin(2 * np.pi * f * 4.1 * t) * np.exp(-t * 10)
    return s * np.minimum(1, t / 0.003) * vel * 0.07

def trill(lo, hi, dur, vel):  # strings trilling between two notes, softly, the shimmer of the film's opening
    T = int((dur + 0.4) * SR); t = np.arange(T) / SR
    rate = 7.5
    sel = (np.sin(2 * np.pi * rate * t) > 0).astype(float)
    sel = lp(sel, 40)
    a = strings(lo, dur, 1, att=0.6)[:T]; b = strings(hi, dur, 1, att=0.6)[:T]
    k = min(len(a), len(b), T)
    return (a[:k] * (1 - sel[:k]) + b[:k] * sel[:k]) * vel

for b_i, (chords, tune, sec) in enumerate(SONG):
    t0 = b_i * BAR
    beat = 0.0
    for name, beats in chords:
        root, iv = chord(name)
        dur = beats * BEAT
        # the bass: a soft bowed root, the cellos a fifth above
        put(strings(root, dur * 0.98, 1.2, att=0.4), t0 + beat * BEAT, -0.2)
        put(strings(root + 7 + 12, dur * 0.98, 0.6, att=0.5), t0 + beat * BEAT, -0.3)
        # the string bed: the chord, close and warm, higher once the violins have the tune
        lo, hi = (note('D4'), note('D5')) if sec != 'b' else (note('F4'), note('F5'))
        for m in voicing(root, iv, lo, hi)[:4]:
            put(strings(m, dur * 0.98, 0.5 if sec in ('intro', 'tag') else 0.65, att=0.5), t0 + beat * BEAT, rng.uniform(-0.3, 0.4))
        # the harp: the chord rolled up slowly at the start of each chord
        roll = voicing(root, iv, note('Bb2'), note('F5'))
        for i, m in enumerate(roll):
            put(harp(m, 0.55), t0 + beat * BEAT + i * 0.07, -0.45 + i / len(roll) * 0.6)
        # the horns: a soft held third and seventh under the second chorus
        if sec == 'b':
            for m in voicing(root, iv, note('F3'), note('Eb4'))[:2]:
                put(horn(m, dur * 0.95, 0.35), t0 + beat * BEAT, -0.4)
        beat += beats
    # the shimmer: in the intro and tag the strings trill A–Bb high over everything (the film's opening sound),
    # and the celesta twinkles its little figure over it
    if sec in ('intro', 'tag'):
        put(trill(note('A5'), note('Bb5'), BAR, 0.5), t0, 0.2)
        fig = [(0.0, 1881.0), (0.67, 879.0), (1.33, 938.0), (2.0, 'F6'), (2.5, 'D6'), (3.0, 'Bb5')]  # (the opening figure's three notes, Bb6 A5 Bb5, as measured) if b_i % 2 == 0 else [(0.0, 'C6'), (0.5, 'Eb6'), (1.0, 'G6'), (2.0, 'F6'), (3.0, 'A5')]
        for p, nn in fig:
            m = 69 + 12 * np.log2(nn / 440 / 1.008) if isinstance(nn, float) else note(nn)
            put(bell(m, 0.8), t0 + p * BEAT + rng.normal(0, 0.004), 0.4)
    # the tune: the flute first time, the violins (and the flute an octave up) the second
    pos = 0.0
    for nn, bb in tune:
        if nn != 'R':
            m = note(nn); d = bb * BEAT * 0.96
            at = t0 + pos * BEAT + rng.normal(0, 0.006)
            if sec == 'a':
                put(flute(m, d, 0.85), at, 0.3)
            else:
                put(strings(m, d, 1.6, att=0.12), at, 0.1)
                put(strings(m - 12, d, 1.0, att=0.12), at, -0.05)
                put(flute(m + 12, d, 0.4), at, 0.35)
            if bb >= 2: put(bell(m + 12, 0.5), at, 0.45)
        pos += bb
    # the celesta answers at each phrase end in the tune
    if sec in ('a', 'b') and b_i % 2 == 1:
        root, iv = chord(chords[-1][0])
        run = voicing(root, iv, note('F5'), note('F7'))[:5]
        for i, m in enumerate(run): put(bell(m, 0.55), t0 + (3 + i * 0.2) * BEAT, 0.5)

buf[:, :TAIL] += buf[:, n:n + TAIL]
dry = buf[:, :n]
ir_t = np.arange(int(3.2 * SR)) / SR
def make_ir():  # a big scoring stage
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.8)
    b, a = butter(2, 5000 / (SR / 2)); ir = lfilter(b, a, ir)
    return ir / np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(np.concatenate([dry[c], dry[c]]), make_ir())[n:2 * n] for c in range(2)])
mix = dry * 0.7 + wet * 0.6
b, a = butter(2, [40 / (SR / 2), 10500 / (SR / 2)], 'band')  # (the top rolled off: 1971 tape)
mix = np.stack([lfilter(b, a, np.concatenate([c, c]))[n:] for c in mix])
mix = mix / np.sqrt(np.mean(mix ** 2)) * 10 ** (-20 / 20)
mix = np.tanh(mix / 0.85) * 0.85
print('length', n / SR, 'bars', len(SONG), 'peak', np.abs(mix).max())
mix.T.astype(np.float32).tofile(sys.argv[1] if len(sys.argv) > 1 else '/tmp/golden.f32')
