# An original piece for the Polar Express scene: a night train to the North Pole. D major, a brisk 4/4 at 132 —
# the engine chuffing under it all (brushed eighths, a low steam chuff on the beats), sleigh bells, a pizzicato bass
# walking, warm sustained chords, and a celesta singing a tune of its own, a glockenspiel joining it the second time.
# Everything is composed for this piece (no borrowed tune). One seamless loop: tools/polar-compose.py out.f32
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 132
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(1225)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note(s):
    m = NAMES[s[0]]; i = 1
    while i < len(s) and s[i] in '#b':
        m += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + m
Q = {'M': (0, 4, 7), '6': (0, 4, 7, 9), 'M7': (0, 4, 7, 11), '7': (0, 4, 7, 10), 'm': (0, 3, 7), 'm7': (0, 3, 7, 10), 'm6': (0, 3, 7, 9), 'sus': (0, 5, 7, 10)}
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

INTRO = bars([('D6', 'R:4'), ('Bm7', 'R:4'), ('Em7', 'R:4'), ('A7', 'R:4')])
A = bars([
    ('D', 'F#5:1 A5:1 B5:0.5 A5:0.5 F#5:1'),
    ('Bm', 'D5:1.5 E5:0.5 F#5:1 D5:1'),
    ('G', 'B4:1 D5:1 G5:1.5 F#5:0.5'),
    ('A7', 'E5:3 R:1'),
    ('D', 'F#5:1 A5:1 D6:1.5 C#6:0.5'),
    ('Bm', 'B5:1 A5:1 F#5:1 D5:1'),
    ('Em7', 'G5:1 F#5:0.5 E5:0.5 D5:1 B4:1'),
    ('A7', 'C#5:1 E5:1 A5:2'),
])
B = bars([
    ('G', 'B5:1.5 A5:0.5 G5:1 D5:1'),
    ('Gm', 'Bb5:1.5 A5:0.5 G5:2'),
    ('D', 'A5:1 F#5:1 D5:1 F#5:1'),
    ('B7', 'D#5:1 F#5:1 A5:1 B5:1'),
    ('Em', 'G5:2 F#5:1 E5:1'),
    ('A7', 'C#5:1 E5:1 G5:1 A5:1'),
    ('D', 'F#5:3 E5:1'),
    ('Em7:2 A7:2', 'D5:4'),
])
SONG = [(c, t, 'intro') for c, t in INTRO] + [(c, t, 'a') for c, t in A] + [(c, t, 'b') for c, t in B] + [(c, t, 'a2') for c, t in A] + [(c, t, 'b2') for c, t in B]
L = len(SONG) * BAR
n = int(round(L * SR))
TAIL = int(4 * SR)
buf = np.zeros((2, n + TAIL))
def put(sig, start, pan):
    i = max(0, int(round(start * SR)))
    a = (pan + 1) * np.pi / 4
    k = min(len(sig), buf.shape[1] - i)
    buf[0, i:i + k] += sig[:k] * np.cos(a)
    buf[1, i:i + k] += sig[:k] * np.sin(a)

# ── the band ──
def pad(m, dur, vel):  # warm sustained chords: three slightly detuned voices, soft attack and release
    f = hz(m); T = int((dur + 0.6) * SR); t = np.arange(T) / SR
    s = sum(np.sin(2 * np.pi * f * d * t + d) + 0.3 * np.sin(4 * np.pi * f * d * t) for d in (0.997, 1.0, 1.003))
    env = np.minimum(1, t / 0.25) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.25))
    return s * env * vel * 0.016

def bass(m, dur, vel):  # pizzicato
    f = hz(m); T = int((dur + 0.3) * SR); t = np.arange(T) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9)) * np.exp(-t * 4)
    return s * np.minimum(1, t / 0.005) * vel * 0.2

def celesta(m, vel):
    f = hz(m); T = int(1.6 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4) + 0.4 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 9) + 0.15 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 5)
    return s * np.minimum(1, t / 0.002) * vel * 0.075

def glock(m, vel):  # metal bars: bright, long, inharmonic
    f = hz(m); T = int(2.2 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 1.4) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 4) + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9)
    return s * np.minimum(1, t / 0.001) * vel * 0.04

def chuff(vel):  # the engine: a short low puff of steam
    T = int(0.16 * SR); t = np.arange(T) / SR
    b, a = butter(2, [120 / (SR / 2), 900 / (SR / 2)], 'band')
    return lfilter(b, a, rng.standard_normal(T)) * np.minimum(1, t / 0.01) * np.exp(-t / 0.05) * vel * 0.16

def brush(vel):  # a brush tap on the snare: the wheels on the rails
    T = int(0.09 * SR); t = np.arange(T) / SR
    b, a = butter(2, [2000 / (SR / 2), 9000 / (SR / 2)], 'band')
    return lfilter(b, a, rng.standard_normal(T)) * np.minimum(1, t / 0.004) * np.exp(-t / 0.025) * vel * 0.07

def sleigh(vel):  # sleigh bells: a cluster of tiny bright jingles
    T = int(0.22 * SR); t = np.arange(T) / SR
    s = np.zeros(T)
    for _ in range(6):
        f = 5200 + rng.random() * 3800; d = int(rng.random() * 0.03 * SR)
        s[d:] += np.sin(2 * np.pi * f * t[:T - d] + rng.random() * 6) * np.exp(-t[:T - d] * (35 + rng.random() * 25))
    b, a = butter(2, 3500 / (SR / 2), 'high')
    return lfilter(b, a, s) * vel * 0.03

def whistle(dur, vel):  # a far steam whistle: a soft three-pipe chord, sliding in
    T = int((dur + 0.4) * SR); t = np.arange(T) / SR
    s = sum(np.sin(2 * np.pi * hz(m) * (1 - 0.04 * np.exp(-t * 6)) * t) for m in (note('A5'), note('C#6'), note('E6')))
    env = np.minimum(1, t / 0.12) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.15))
    return s * env * vel * 0.018

# ── the score ──
for b_i, (chords, tune, sec) in enumerate(SONG):
    t0 = b_i * BAR
    pos = 0.0
    for name, beats in chords:
        root, iv = chord(name)
        # chords: the pad, swelling more the second time round
        for m in voicing(root, iv, note('F#3'), note('E5'))[:4]:
            put(pad(m, beats * BEAT, 1.3 if sec in ('a2', 'b2') else 1.0), t0 + pos * BEAT, (m % 5 - 2) * 0.15)
        # bass: root and fifth on the beats
        for k in range(int(beats)):
            m = root + 12 + (7 if k % 2 else 0)
            if m > note('D3'): m -= 12
            put(bass(m, BEAT * 0.9, 1.0 if k % 2 == 0 else 0.75), t0 + (pos + k) * BEAT, -0.15)
        pos += beats
    # the train: chuffs on the beats (stronger on 1 and 3), brushes on every eighth, sleigh bells on the off-beats
    for e in range(8):
        at = t0 + e * BEAT / 2
        put(brush(1.0 if e % 2 else 0.55), at, 0.25)
        if e % 2 == 0: put(chuff(1.0 if e % 4 == 0 else 0.6), at, -0.05)
        if sec != 'intro' or b_i >= 2:
            if e % 2 == 1: put(sleigh(0.9), at, 0.55)
    # the tune: celesta, the glockenspiel an octave up with it the second time
    pos = 0.0
    for nm, d in tune:
        if nm != 'R':
            m = note(nm)
            put(celesta(m, 1.0), t0 + pos * BEAT, -0.25)
            if sec in ('a2', 'b2'): put(glock(m + 12, 0.8), t0 + pos * BEAT, 0.35)
        pos += d
    # a far whistle at the start of each section, the train calling
    if b_i in (0, 12, 28): put(whistle(BAR * 0.6, 1.0), t0, 0.4)
    # the celesta answers at the ends of phrases: a quick run up the chord
    if sec != 'intro' and b_i % 4 == 3:
        root, iv = chord(chords[-1][0])
        for i, m in enumerate(voicing(root, iv, note('A5'), note('A7'))[:5]): put(celesta(m, 0.5), t0 + (3 + i * 0.18) * BEAT, 0.45)

buf[:, :TAIL] += buf[:, n:n + TAIL]
dry = buf[:, :n]
ir_t = np.arange(int(2.4 * SR)) / SR
def make_ir():  # a warm hall
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.55)
    b, a = butter(2, 6000 / (SR / 2)); ir = lfilter(b, a, ir)
    return ir / np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(np.concatenate([dry[c], dry[c]]), make_ir())[n:2 * n] for c in range(2)])
mix = dry * 0.75 + wet * 0.45
b, a = butter(2, [40 / (SR / 2), 14000 / (SR / 2)], 'band')
mix = np.stack([lfilter(b, a, np.concatenate([c, c]))[n:] for c in mix])
mix = mix / np.sqrt(np.mean(mix ** 2)) * 10 ** (-20 / 20)
mix = np.tanh(mix / 0.85) * 0.85
print('length', n / SR, 'bars', len(SONG), 'peak', np.abs(mix).max())
mix.T.astype(np.float32).tofile(sys.argv[1] if len(sys.argv) > 1 else '/tmp/polar.f32')
