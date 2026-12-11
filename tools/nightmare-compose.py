# An original piece for the Nightmare Before Christmas scene: a spooky, whimsical waltz in D minor at 150 — an oompah
# tuba and soft drum on the one, pizzicato on two and three, a dry xylophone (bones) singing a tune of its own, a
# wordless choir, celesta, sleigh bells shivering now and then. Everything is composed for this piece (no borrowed
# tune). One seamless loop: tools/nightmare-compose.py out.f32
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 150
BEAT = 60 / BPM
BAR = 3 * BEAT
rng = np.random.default_rng(1031)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note(s):
    m = NAMES[s[0]]; i = 1
    while i < len(s) and s[i] in '#b':
        m += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + m
Q = {'7b9': (0, 4, 7, 10, 13), 'M': (0, 4, 7), '6': (0, 4, 7, 9), 'M7': (0, 4, 7, 11), '7': (0, 4, 7, 10), 'm': (0, 3, 7), 'm7': (0, 3, 7, 10), 'm6': (0, 3, 7, 9), 'sus': (0, 5, 7, 10)}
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

INTRO = bars([('Dm', 'R:3'), ('Dm', 'R:3'), ('A7', 'R:3'), ('A7', 'R:3')])
A1 = bars([
    ('Dm', 'A4:1 D5:1 F5:1'), ('Dm', 'E5:1.5 D5:0.5 C#5:1'), ('A7', 'E5:1 G5:1 Bb5:1'), ('A7', 'A5:2 R:1'),
    ('Dm', 'A5:1 F5:1 D5:1'), ('Dm', 'F5:1.5 E5:0.5 D5:1'), ('Gm', 'G5:1 Bb5:1 D6:1'), ('A7', 'C#6:2 R:1'),
])
A2 = bars([
    ('Bb', 'D6:1 C6:1 Bb5:1'), ('Gm', 'A5:1 G5:1 F5:1'), ('Dm', 'E5:1 F5:1 A5:1'), ('A7', 'G5:1.5 F5:0.5 E5:1'),
    ('Dm', 'D5:1 F5:1 A5:1'), ('Gm', 'Bb5:1 A5:1 G5:1'), ('A7', 'E5:1 C#5:1 E5:1'), ('Dm', 'D5:2 R:1'),
])
B = bars([
    ('F', 'C6:1 A5:1 F5:1'), ('C7', 'E5:1 G5:1 Bb5:1'), ('Dm', 'A5:2 F5:1'), ('A7', 'E5:2 C#5:1'),
    ('Bb', 'D5:1 F5:1 Bb5:1'), ('Gm6', 'E5:1 G5:1 Bb5:1'), ('E7', 'G#5:1.5 D5:0.5 B4:1'), ('A7b9', 'A4:2 C#5:1'),
])
SONG = [(c, t, 'intro') for c, t in INTRO] + [(c, t, 'a') for c, t in A1] + [(c, t, 'a') for c, t in A2] + [(c, t, 'b') for c, t in B] + [(c, t, 'a2') for c, t in A1] + [(c, t, 'a2') for c, t in A2]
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
def lp(x, fc):
    b, a = butter(2, min(fc, SR / 2 * 0.95) / (SR / 2)); return lfilter(b, a, x)

# ── the band ──
def tuba(m, dur, vel):  # the oompah: a round, buzzy low brass note
    f = hz(m); T = int((dur + 0.15) * SR); t = np.arange(T) / SR
    s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.4 for k in range(1, 9))
    env = np.minimum(1, t / 0.03) * np.where(t < dur, np.exp(-t * 1.2), np.exp(-dur * 1.2) * np.exp(-(t - dur) / 0.05))
    return lp(s, 900) * env * vel * 0.16

def pizz(m, vel):  # plucked strings, the oom-pah's pah
    f = hz(m); T = int(0.5 * SR); t = np.arange(T) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t * 8) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 12)) * np.exp(-t * 7)
    return s * np.minimum(1, t / 0.003) * vel * 0.05

def xylo(m, vel):  # bones: a dry, hollow wooden bar
    f = hz(m); T = int(0.6 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 9) + 0.45 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 22) + 0.15 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 40)
    return s * np.minimum(1, t / 0.001) * vel * 0.11

def celesta(m, vel):
    f = hz(m); T = int(1.4 * SR); t = np.arange(T) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.6) + 0.4 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 9) + 0.15 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 5)
    return s * np.minimum(1, t / 0.002) * vel * 0.06

def choir(m, dur, vel):  # a wordless "ooh": buzzing voices through two soft vowel resonances, a slow vibrato
    f = hz(m); T = int((dur + 0.5) * SR); t = np.arange(T) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t + m)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    s = sum(np.sin(k * ph) / k for k in range(1, 14) if f * k < 5000)
    b1, a1 = butter(2, [300 / (SR / 2), 520 / (SR / 2)], 'band'); b2, a2 = butter(2, [700 / (SR / 2), 1000 / (SR / 2)], 'band')
    s = lfilter(b1, a1, s) + 0.5 * lfilter(b2, a2, s)
    env = np.minimum(1, t / 0.3) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.3))
    return s * env * vel * 0.05

def sleigh(vel):  # sleigh bells, a little out of place here
    T = int(0.22 * SR); t = np.arange(T) / SR
    s = np.zeros(T)
    for _ in range(6):
        f = 5200 + rng.random() * 3800; d = int(rng.random() * 0.03 * SR)
        s[d:] += np.sin(2 * np.pi * f * t[:T - d] + rng.random() * 6) * np.exp(-t[:T - d] * (35 + rng.random() * 25))
    b, a = butter(2, 3500 / (SR / 2), 'high')
    return lfilter(b, a, s) * vel * 0.022

def thump(vel):  # a soft bass drum on the one
    T = int(0.3 * SR); t = np.arange(T) / SR
    return np.sin(2 * np.pi * (48 + 50 * np.exp(-t * 30)) * t) * np.exp(-t * 10) * vel * 0.14

# ── the score ──
for b_i, (chords, tune, sec) in enumerate(SONG):
    t0 = b_i * BAR
    name = chords[0][0]
    root, iv = chord(name)
    # the waltz: oom on the one (tuba, a soft drum), pah-pah on two and three (pizzicato chords)
    bm = root + 12 if root + 12 <= note('D3') else root
    put(tuba(bm if b_i % 2 == 0 else bm + 7 - (12 if bm + 7 > note('A2') else 0), BEAT * 0.9, 1.0), t0, -0.1)
    put(thump(0.8), t0, 0)
    for k in (1, 2):
        for m in voicing(root, iv, note('D4'), note('A4'))[:3]: put(pizz(m, 0.8), t0 + k * BEAT, 0.3 - k * 0.1)
    # sleigh bells shiver on the off-beats now and then
    if sec != 'intro' and b_i % 4 == 2:
        for k in range(3): put(sleigh(0.8), t0 + (k + 0.5) * BEAT, 0.55)
    # the choir holds the chord through the intro, the middle and the return
    if sec in ('intro', 'b', 'a2'):
        for m in voicing(root, iv, note('A3'), note('A4'))[:3]: put(choir(m, BAR, 0.9 if sec != 'a2' else 0.6), t0, (m % 3 - 1) * 0.3)
    # the tune: the xylophone the first time, the celesta and the choir together the second, the celesta alone in the middle
    pos = 0.0
    for nm, d in tune:
        if nm != 'R':
            m = note(nm)
            if sec == 'a': put(xylo(m, 1.0), t0 + pos * BEAT, -0.25)
            elif sec == 'b': put(celesta(m, 1.1), t0 + pos * BEAT, 0.2)
            else:
                put(celesta(m, 0.9), t0 + pos * BEAT, -0.2)
                put(choir(m, d * BEAT * 0.95, 0.9), t0 + pos * BEAT, 0.15)
                put(xylo(m + 12, 0.45), t0 + pos * BEAT, 0.4)
        pos += d
    # a ghostly glissando up the chord on the xylophone at the end of each eight
    if sec != 'intro' and b_i % 8 == 3:
        for i, m in enumerate(voicing(root, iv, note('D5'), note('D7'))[:6]): put(xylo(m, 0.5), t0 + (2 + i * 0.15) * BEAT, 0.45)

buf[:, :TAIL] += buf[:, n:n + TAIL]
dry = buf[:, :n]
ir_t = np.arange(int(2.8 * SR)) / SR
def make_ir():  # a big, dark hall
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.7)
    b, a = butter(2, 4500 / (SR / 2)); ir = lfilter(b, a, ir)
    return ir / np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(np.concatenate([dry[c], dry[c]]), make_ir())[n:2 * n] for c in range(2)])
mix = dry * 0.72 + wet * 0.5
b, a = butter(2, [40 / (SR / 2), 13000 / (SR / 2)], 'band')
mix = np.stack([lfilter(b, a, np.concatenate([c, c]))[n:] for c in mix])
mix = mix / np.sqrt(np.mean(mix ** 2)) * 10 ** (-20 / 20)
mix = np.tanh(mix / 0.85) * 0.85
print('length', n / SR, 'bars', len(SONG), 'peak', np.abs(mix).max())
mix.T.astype(np.float32).tofile(sys.argv[1] if len(sys.argv) > 1 else '/tmp/nightmare.f32')
