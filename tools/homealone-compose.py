# An original piece for the Home Alone scene, in the manner of a big family Christmas film score (no borrowed tune):
# a waltz-time 3/4 in G at 150 — a celesta twinkling in running eighths all the way through, sleigh bells, a children's
# choir singing a warm tune of its own over strings and a harp-like pizzicato, then the cheeky side of it (clarinet and
# bassoon creeping chromatically in staccato, a glockenspiel poking in, soft brass stabs), then the choir again, fuller,
# with the glockenspiel and a brass swell. One seamless loop: tools/homealone-compose.py out.f32
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 150
BEAT = 60 / BPM
BAR = 3 * BEAT
rng = np.random.default_rng(1225)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note(s):
    m = NAMES[s[0]]; i = 1
    while i < len(s) and s[i] in '#b':
        m += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + m
Q = {'M': (0, 4, 7), 'M7': (0, 4, 7, 11), '7': (0, 4, 7, 10), 'm': (0, 3, 7), 'm7': (0, 3, 7, 10), 'dim': (0, 3, 6)}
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

INTRO = bars([('G', 'R:3'), ('G', 'R:3'), ('C', 'R:3'), ('D7', 'R:3')])
THEME = bars([  # the choir's tune
    ('G', 'B4:2 D5:1'), ('Em', 'G5:2 F#5:1'), ('C', 'E5:1 D5:1 C5:1'), ('D7', 'A4:3'),
    ('G', 'B4:2 D5:1'), ('Bm', 'F#5:2 E5:1'), ('C', 'E5:1 G5:1 E5:1'), ('D', 'D5:3'),
    ('Em', 'G5:2 E5:1'), ('C', 'E5:2 C5:1'), ('Am', 'A4:1 C5:1 E5:1'), ('D7', 'F#5:2 D5:1'),
    ('G', 'D5:2 B4:1'), ('Cm', 'Eb5:2 C5:1'), ('G', 'B4:1 A4:1 G4:1'), ('D7', 'A4:3'),
])
MISCHIEF = bars([  # clarinet and bassoon, creeping
    ('Em', 'E4:0.5 F#4:0.5 G4:0.5 G#4:0.5 A4:1'), ('Am', 'C5:0.5 B4:0.5 A#4:0.5 A4:0.5 E4:1'),
    ('B7', 'D#4:0.5 E4:0.5 F#4:0.5 A4:0.5 B4:1'), ('Em', 'G4:1 E4:1 R:1'),
    ('C', 'E4:0.5 G4:0.5 C5:0.5 B4:0.5 A4:1'), ('Am', 'C5:0.5 E5:0.5 D#5:0.5 E5:0.5 C5:1'),
    ('B7', 'B4:0.5 A4:0.5 G4:0.5 F#4:0.5 D#4:1'), ('D7', 'F#4:1 A4:1 C5:1'),
])
SONG = [(c, t, 'intro') for c, t in INTRO] + [(c, t, 'w') for c, t in THEME] + [(c, t, 's') for c, t in MISCHIEF] + [(c, t, 'w2') for c, t in THEME]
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
def clarinet(m, dur, vel):  # a woody staccato: mostly odd harmonics
    f = hz(m); d = max(0.07, dur * 0.5); T = int((d + 0.1) * SR); t = np.arange(T) / SR
    s = sum(w * np.sin(2 * np.pi * f * h * t) for h, w in ((1, 1), (3, 0.55), (5, 0.3), (7, 0.15), (2, 0.08)))
    env = np.minimum(1, t / 0.012) * np.where(t < d, 1, np.exp(-(t - d) / 0.035))
    return s * env * vel * 0.05

def brass(m, dur, vel):  # soft horns: a brassy swell
    f = hz(m); T = int((dur + 0.4) * SR); t = np.arange(T) / SR
    bright = 0.4 + 0.6 * np.minimum(1, t / max(0.2, dur * 0.6))
    s = sum((bright ** (h - 1)) / h * np.sin(2 * np.pi * f * h * t) for h in range(1, 9))
    env = np.minimum(1, t / 0.08) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.18))
    return s * env * vel * 0.03

def strings(m, dur, vel):  # warm sustained strings: detuned voices, a slow bow
    f = hz(m); T = int((dur + 0.7) * SR); t = np.arange(T) / SR
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.6)
    s = sum(np.sin(2 * np.pi * f * d * vib * t + d) + 0.35 * np.sin(4 * np.pi * f * d * vib * t) + 0.12 * np.sin(6 * np.pi * f * d * t) for d in (0.996, 1.0, 1.004))
    env = np.minimum(1, t / 0.35) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.3))
    return s * env * vel * 0.014

def choir(m, dur, vel):  # a wordless 'ooh': soft low harmonics, a little vibrato, breath
    f = hz(m); T = int((dur + 0.8) * SR); t = np.arange(T) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 4.8 * t + m)
    s = sum(w * np.sin(2 * np.pi * f * h * vib * t) for h, w in ((1, 1), (2, 0.45), (3, 0.12), (4, 0.05)))
    env = np.minimum(1, t / 0.5) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.4))
    return s * env * vel * 0.012

def pizz(m, dur, vel):
    f = hz(m); T = int((dur + 0.3) * SR); t = np.arange(T) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 7) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 10)) * np.exp(-t * 5)
    return s * np.minimum(1, t / 0.004) * vel * 0.2

def bassoon(m, dur, vel):  # a reedy staccato: odd and even harmonics, nasal, a quick tongue
    f = hz(m); d = max(0.08, dur * 0.55); T = int((d + 0.12) * SR); t = np.arange(T) / SR
    s = sum(w * np.sin(2 * np.pi * f * h * t) for h, w in ((1, 1), (2, 0.8), (3, 0.6), (4, 0.45), (5, 0.3), (6, 0.18), (7, 0.1)))
    env = np.minimum(1, t / 0.015) * np.where(t < d, 1, np.exp(-(t - d) / 0.04))
    b, a = butter(2, [300 / (SR / 2), 2400 / (SR / 2)], 'band')
    return lfilter(b, a, s * env) * vel * 0.11

def celesta(m, vel):
    f = hz(m); T = int(1.6 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4) + 0.4 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 9) + 0.15 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 5)
    return s * np.minimum(1, t / 0.002) * vel * 0.075

def glock(m, vel):
    f = hz(m); T = int(2.2 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 1.4) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 4) + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9)
    return s * np.minimum(1, t / 0.001) * vel * 0.04

def woodblock(vel):  # a soft hollow tick: tiptoes
    T = int(0.12 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * 900 * t) * np.exp(-t * 45) + 0.4 * np.sin(2 * np.pi * 1530 * t) * np.exp(-t * 60)
    return s * vel * 0.05

def sleigh(vel):
    T = int(0.22 * SR); t = np.arange(T) / SR
    s = np.zeros(T)
    for _ in range(6):
        f = 5200 + rng.random() * 3800; d = int(rng.random() * 0.03 * SR)
        s[d:] += np.sin(2 * np.pi * f * t[:T - d] + rng.random() * 6) * np.exp(-t[:T - d] * (35 + rng.random() * 25))
    b, a = butter(2, 3500 / (SR / 2), 'high')
    return lfilter(b, a, s) * vel * 0.026

# ── the score ──
for b_i, (chords, tune, sec) in enumerate(SONG):
    t0 = b_i * BAR
    warm = sec in ('w', 'w2')
    full = sec == 'w2'
    pos = 0.0
    for name, beats in chords:
        root, iv = chord(name)
        # strings under it all (softer while the mischief creeps), the choir's ooh under the tune
        for m in voicing(root, iv, note('G3'), note('E5'))[:4]:
            put(strings(m, beats * BEAT, 1.25 if full else (0.6 if sec in ('intro', 's') else 1.0)), t0 + pos * BEAT, (m % 5 - 2) * 0.15)
        # the waltz: a low pizzicato root on one, a chord on two and three
        r = root + 12
        if r > note('D3'): r -= 12
        put(pizz(r, BEAT, 1.0), t0 + pos * BEAT, -0.15)
        for k in (1, 2):
            for m in voicing(root, iv, note('D4'), note('B4'))[:3]: put(pizz(m, BEAT * 0.5, 0.3 if warm else 0.38), t0 + (pos + k) * BEAT, 0.3)
        # the celesta, twinkling in running eighths up and down the chord, all the way through
        tones = voicing(root, iv, note('G5'), note('G6'))[:4]
        run = [tones[0], tones[1], tones[2], tones[-1], tones[2], tones[1]]
        for e in range(int(beats * 2)): put(celesta(run[e % 6], 0.55 if e % 2 else 0.75), t0 + (pos + e / 2) * BEAT, 0.4)
        # brass: a warm swell on the last bars of the tune's phrases, stabs in the mischief
        if full and b_i % 4 == 3:
            for m in voicing(root, iv, note('G3'), note('D4'))[:3]: put(brass(m, beats * BEAT, 1.0), t0 + pos * BEAT, -0.3)
        if sec == 's' and b_i % 2 == 1:
            for m in voicing(root, iv, note('E3'), note('B3'))[:3]: put(brass(m, BEAT * 0.35, 0.8), t0 + (pos + 2) * BEAT, -0.3)
        pos += beats
    # sleigh bells: shimmering on every beat (on the eighths in the fuller part)
    if sec != 's' or b_i % 2 == 0:
        for e in range(6):
            if e % 2 == 0 or full: put(sleigh(0.8 if e == 0 else 0.55), t0 + e * BEAT / 2, 0.55)
    # the tune: the children's choir (two parts, an octave apart, the glockenspiel with it the second time);
    # the mischief in clarinet and bassoon, the glockenspiel poking in at the ends
    pos = 0.0
    for nm, d in tune:
        if nm != 'R':
            m = note(nm)
            if warm:
                put(choir(m, d * BEAT * 0.95, 2.4), t0 + pos * BEAT, -0.1)
                put(choir(m - 12, d * BEAT * 0.95, 1.2), t0 + pos * BEAT, 0.1)
                if full: put(glock(m + 12, 0.7), t0 + pos * BEAT, 0.35)
            else:
                put(clarinet(m, d * BEAT, 1.0), t0 + pos * BEAT, -0.2)
                put(bassoon(m - 12, d * BEAT, 0.7), t0 + pos * BEAT, 0.1)
        pos += d
    if sec == 's' and b_i % 2 == 1:
        for i, m in enumerate((note('B6'), note('E7'))): put(glock(m, 0.6), t0 + (2 + i * 0.5) * BEAT, 0.45)

buf[:, :TAIL] += buf[:, n:n + TAIL]
dry = buf[:, :n]
ir_t = np.arange(int(2.2 * SR)) / SR
def make_ir():  # a warm living room that is really a small hall
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.5)
    b, a = butter(2, 6000 / (SR / 2)); ir = lfilter(b, a, ir)
    return ir / np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(np.concatenate([dry[c], dry[c]]), make_ir())[n:2 * n] for c in range(2)])
mix = dry * 0.75 + wet * 0.42
b, a = butter(2, [40 / (SR / 2), 14000 / (SR / 2)], 'band')
mix = np.stack([lfilter(b, a, np.concatenate([c, c]))[n:] for c in mix])
mix = mix / np.sqrt(np.mean(mix ** 2)) * 10 ** (-20 / 20)
mix = np.tanh(mix / 0.85) * 0.85
print('length', n / SR, 'bars', len(SONG), 'peak', np.abs(mix).max())
mix.T.astype(np.float32).tofile(sys.argv[1] if len(sys.argv) > 1 else '/tmp/homealone.f32')
