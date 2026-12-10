# An original piece for "Le Voyage dans la Lune" (Méliès, 1902), for brass quintet — two trumpets, horn,
# trombone, tuba — in the manner of a modern silent-film score: a sly mysterioso in D minor that turns
# into a bright galop in F for the flight, and back. Everything here is composed for this piece (no
# borrowed tune). Tuba on the beat, horn, trombone and second trumpet on the off-beat, first trumpet
# singing the tune. A hall. Renders one seamless loop: notes that ring past the end are folded onto the start.
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, lfilter

SR = 44100
BPM = 112
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(1902)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
N = {}
for o in range(0, 8):
    for i, nm in enumerate(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']):
        N[f'{nm}{o}'] = 12 * (o + 1) + i
N.update({k.replace('Eb', 'D#'): v for k, v in list(N.items()) if 'Eb' in k})
N.update({k.replace('G#', 'Ab'): v for k, v in list(N.items()) if 'G#' in k})
N.update({k.replace('C#', 'Db'): v for k, v in list(N.items()) if 'C#' in k})

# chords: bass root, bass fifth (beat 3), the off-beat chord in the middle of the keyboard
CH = {
    'Dm': ('D2', 'A1', ['F3', 'A3', 'D4']), 'Gm': ('G1', 'D2', ['G3', 'Bb3', 'D4']),
    'A7': ('A1', 'E2', ['G3', 'C#4', 'E4']), 'Bb': ('Bb1', 'F2', ['F3', 'Bb3', 'D4']),
    'E7': ('E2', 'B1', ['G#3', 'B3', 'D4']), 'Gm6': ('G1', 'D2', ['G3', 'Bb3', 'E4']),
    'F': ('F1', 'C2', ['F3', 'A3', 'C4']), 'C7': ('C2', 'G1', ['E3', 'G3', 'Bb3']),
    'D7': ('D2', 'A1', ['F#3', 'A3', 'C4']),
}
# each bar: its chords (name, beats) and its tune (note, beats); R = a rest
A = [([('Dm', 4)], [('A4', .5), ('D5', .5), ('F5', .5), ('E5', .5), ('D5', 1), ('A4', 1)]),
     ([('Dm', 4)], [('Bb4', .5), ('A4', .5), ('G#4', .5), ('A4', .5), ('F5', 1.5), ('E5', .5)]),
     ([('Gm', 4)], [('D5', .5), ('G5', .5), ('Bb5', .5), ('A5', .5), ('G5', 1), ('D5', 1)]),
     ([('A7', 4)], [('E5', .5), ('F5', .5), ('E5', .5), ('D5', .5), ('C#5', 1), ('A4', 1)]),
     ([('Dm', 4)], [('A4', .5), ('D5', .5), ('F5', .5), ('A5', .5), ('D6', 1), ('A5', 1)]),
     ([('Bb', 4)], [('Bb5', .5), ('A5', .5), ('G5', .5), ('F5', .5), ('D5', 1.5), ('F5', .5)]),
     ([('E7', 4)], [('E5', .5), ('G#5', .5), ('B5', .5), ('D6', .5), ('C6', .5), ('B5', .5), ('G#5', 1)]),
     ([('A7', 4)], [('A5', 1), ('E5', .5), ('C#5', .5), ('A4', 2)])]
A2 = A[:4] + [
     ([('Bb', 4)], [('D5', .5), ('F5', .5), ('Bb5', .5), ('A5', .5), ('G5', 1), ('F5', 1)]),
     ([('Gm6', 4)], [('E5', .5), ('G5', .5), ('Bb5', .5), ('D6', .5), ('C#6', 1), ('Bb5', 1)]),
     ([('A7', 4)], [('A5', .5), ('G5', .5), ('F5', .5), ('E5', .5), ('C#5', 1), ('E5', 1)]),
     ([('Dm', 4)], [('D5', 1.5), ('A4', .5), ('D5', 1), ('R', 1)])]
B = [([('F', 4)], [('C6', .5), ('A5', .5), ('F5', .5), ('A5', .5), ('C6', 1), ('A5', 1)]),
     ([('C7', 4)], [('Bb5', .5), ('G5', .5), ('E5', .5), ('G5', .5), ('Bb5', 1), ('G5', 1)]),
     ([('F', 4)], [('A5', .5), ('C6', .5), ('F6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', 1)]),
     ([('D7', 4)], [('F#5', .5), ('A5', .5), ('C6', .5), ('D6', .5), ('C6', 1), ('A5', 1)]),
     ([('Gm', 4)], [('Bb5', .5), ('A5', .5), ('G5', .5), ('D5', .5), ('G5', 1), ('Bb5', 1)]),
     ([('C7', 4)], [('A5', .5), ('G5', .5), ('E5', .5), ('C5', .5), ('E5', 1), ('G5', 1)]),
     ([('F', 4)], [('F5', .5), ('A5', .5), ('C6', .5), ('A5', .5), ('F5', 1), ('C5', 1)]),
     ([('A7', 4)], [('E5', .5), ('G5', .5), ('C#6', .5), ('E6', .5), ('A6', 1), ('E6', .5), ('C#6', .5)])]
A3 = A[:6] + [
     ([('Gm', 2), ('A7', 2)], [('Bb5', .5), ('A5', .5), ('G5', 1), ('E5', .5), ('C#5', .5), ('A4', 1)]),
     ([('Dm', 2), ('A7', 2)], [('D5', 1), ('F5', .5), ('E5', .5), ('C#5', 1), ('E5', 1)])]
SONG = A + A2 + B + A3
L = len(SONG) * BAR
n = int(round(L * SR))
TAIL = int(4 * SR)

# the brass: a buzzing column, as bright as it is blown — the higher harmonics come in with the breath
# (fast at the attack, a little fall to the held tone), a slow vibrato on the long notes, a breath at the start
KINDS = {  # harmonic roll-off (higher = darker), how far the brightness reaches, attack (s), level
    'tpt': (0.9, 9.0, 0.025, 1.0), 'hrn': (1.7, 3.2, 0.045, 0.9), 'tbn': (1.2, 5.0, 0.04, 0.85), 'tba': (1.6, 3.5, 0.06, 1.25),
}
def brass(m, dur, vel, kind):
    roll, reach, att, lev = KINDS[kind]
    f = hz(m)
    rel = 0.09
    T = int((dur + rel + 0.05) * SR)
    t = np.arange(T) / SR
    long = dur > 0.4
    vib = np.where(t > 0.22, np.minimum(1, (t - 0.22) / 0.3), 0) * (0.0045 if long else 0) * np.sin(2 * np.pi * 5.3 * t)
    ph = 2 * np.pi * f * np.cumsum(1 + vib) / SR
    # the brightness: where the harmonics fade out (as a multiple of the note), opening with the breath
    fc = 1 + (reach * (0.5 + 0.5 * vel)) * (np.minimum(1, t / (att * 1.6)) * (1 - 0.25 * np.minimum(1, np.maximum(0, t - att * 2) / 0.25)))
    s = np.zeros(T)
    for k in range(1, 24):
        if k * f > 11000: break
        s += np.sin(k * ph + k * 0.7) * (1 / k ** roll) * np.exp(-(k - 1) / np.maximum(fc, 0.3))
    env = np.minimum(1, t / att) ** 1.5 * np.where(t < dur, 1, np.exp(-(t - dur) / (rel / 3)))
    env *= 1 + 0.25 * np.exp(-t / 0.05) * vel  # (the tongued attack: a little bite)
    s *= env
    # a breath of air at the start
    bn = int(0.05 * SR)
    b, a = butter(2, [min(f * 1.5, 5000) / (SR / 2), min(f * 5, 12000) / (SR / 2)], 'band')
    s[:bn] += lfilter(b, a, rng.standard_normal(bn)) * np.exp(-np.arange(bn) / (0.012 * SR)) * 0.15
    return s * vel * lev * 0.1

PAN = {'tpt': 0.45, 'tpt2': 0.2, 'hrn': -0.15, 'tbn': -0.4, 'tba': -0.1}
buf = np.zeros((2, n + TAIL))
def place(m, start, dur, vel, who):
    sig = brass(m, dur, vel, 'tpt' if who == 'tpt2' else who)
    p = PAN[who]
    i = max(0, int(round(start * SR)))
    a = (p + 1) * np.pi / 4  # (pan: low notes a little left, high a little right, as at the keyboard)
    k = min(len(sig), buf.shape[1] - i)
    buf[0, i:i + k] += sig[:k] * np.cos(a)
    buf[1, i:i + k] += sig[:k] * np.sin(a)

def human(x): return x + rng.normal(0, 0.006)  # (a living hand: never quite on the grid)
for b_i, (chords, tune) in enumerate(SONG):
    t0 = b_i * BAR
    # the left hand: stride — a bass note on 1 and 3, the chord on 2 and 4
    beat = 0.0
    for name, beats in chords:
        root, fifth, tones = CH[name]
        for j in range(int(beats)):
            b = beat + j
            at = human(t0 + b * BEAT)
            if b % 2 == 0:
                lo = N[root] if b % 4 == 0 else N[fifth]
                place(lo, at, BEAT * 0.55, 0.7 + rng.uniform(0, 0.08), 'tba')
            else:
                for q, who in zip(tones, ['tbn', 'hrn', 'tpt2']):
                    place(N[q] + (12 if who == 'tpt2' else 0), at + rng.uniform(0, 0.012), BEAT * 0.38, 0.5 + rng.uniform(0, 0.06), who)
        beat += beats
    # the right hand: the tune, a little louder on the beat, doubled an octave down in the galop
    pos = 0.0
    galop = 32 <= b_i < 48
    for note, beats in tune:
        if note != 'R':
            on_beat = abs(pos - round(pos)) < 1e-6
            vel = (0.78 if on_beat else 0.68) + rng.uniform(-0.04, 0.04)
            at = human(t0 + pos * BEAT)
            place(N[note], at, beats * BEAT * 0.88, vel, 'tpt')
            if galop:
                place(N[note] - 12, at + 0.006, beats * BEAT * 0.86, vel * 0.6, 'hrn')
        pos += beats

# fold what rings past the end onto the start: the loop joins without a seam
buf[:, :TAIL] += buf[:, n:n + TAIL]
dry = buf[:, :n]
# a hall
ir_t = np.arange(int(2.4 * SR)) / SR
def make_ir():
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.6)
    b, a = butter(2, 4200 / (SR / 2)); ir = lfilter(b, a, ir)
    return ir / np.sqrt(np.sum(ir ** 2))
wet = np.stack([fftconvolve(np.concatenate([dry[c], dry[c]]), make_ir())[n:2 * n] for c in range(2)])  # (circular: the room joins too)
mix = dry * 0.8 + wet * 0.42
# nothing below the tuba's lowest, the very top softened
b, a = butter(2, [40 / (SR / 2), 10000 / (SR / 2)], 'band')
mix = np.stack([lfilter(b, a, np.concatenate([c, c]))[n:] for c in mix])
mix = mix / np.sqrt(np.mean(mix ** 2)) * 10 ** (-19 / 20)
mix = np.tanh(mix / 0.9) * 0.9
print('length', n / SR, 'peak', np.abs(mix).max())
mix.T.astype(np.float32).tofile(sys.argv[1] if len(sys.argv) > 1 else '/tmp/voyage.f32')
