"""The films' backdrops in one atlas: ten pieces per film, cut from each film's sprite sheet (art/textures/*-sprites.png)
and packed into art/textures/film-sprites.png (upright; v measured from the bottom, as sprites.ts reads it).
Writes the new sprite lists to _to_delete/film-sprites.ts.txt for sprites.ts.
Run from the project root: python3 tools/film-atlas.py
Then encode: KTX2, UASTC + zstd, mipmaps, flipped in Y (npm ktx2-encoder: isUASTC, generateMipmap, needSupercompression,
isYFlip) → src/assets/textures/film-sprites.ktx2"""
import re, json
import numpy as np
from PIL import Image

W, GUT = 4096, 32
# film: (sprite list in sprites.ts, its sheet, the sheet stored upside down, how many of each kind)
FILMS = {
    'wonka': ('WONKA', False, {'tree': 4, 'lolli': 1, 'mush': 2, 'stalk': 1, 'bush': 2}),
    'oz': ('OZ', False, {'castle': 1, 'tree': 2, 'house': 2, 'gate': 1, 'lamp': 1, 'fence': 1, 'flower': 2}),
    'polar': ('POLAR', False, {'train': 1, 'building': 2, 'tower': 2, 'house': 1, 'arch': 1, 'xtree': 1, 'toy': 1, 'small': 1}),
    'melies': ('MELIES', False, {'rock': 3, 'tree': 3, 'mush': 2, 'plant': 2}),
    'neverending': ('NEVERENDING', False, {'tower': 2, 'rock': 3, 'tree': 3, 'plant': 2}),
    'western': ('WESTERN', True, {'rock': 2, 'arch': 1, 'building': 4, 'church': 1, 'barn': 1, 'tower': 1}),
    'nightmare': ('NIGHTMARE_HILLS', True, {'spiral': 1, 'curl': 2, 'spire': 1, 'tower': 1, 'grave': 2, 'crypt': 1, 'fence': 1, 'lamp': 1}),
}
src = open('src/backdrop/sprites.ts').read()
pieces = []  # (film, kind, a, foot, pixels)
for film, (arr, flipped, want) in FILMS.items():
    body = re.search(r"const %s: Sprite\[\] = \[(.*?)\n\]" % arr, src, re.S).group(1)
    rows = [(r[0], *map(float, r[1:])) for r in re.findall(r'\["(\w+)", ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)', body)]
    im = Image.open(f'art/textures/{film}-sprites.png').convert('L')
    if flipped: im = im.transpose(Image.FLIP_TOP_BOTTOM)
    sw, sh = im.size
    for kind, k in want.items():
        pool = sorted([r for r in rows if r[0] == kind], key=lambda r: r[5])
        assert len(pool) >= k, (film, kind, len(pool))
        # (as different as they come: spread across the kind's shapes, wide to narrow; the bigger of two neighbours)
        idx = sorted(set(int(round(i)) for i in np.linspace(0, len(pool) - 1, k)))
        while len(idx) < k: idx = sorted(set(idx) | {next(i for i in range(len(pool)) if i not in idx)})
        for i in idx:
            _, u, v, w, h, a, foot = pool[i]
            x0, x1 = round(u * sw), round((u + w) * sw)
            y0, y1 = round((1 - v - h) * sh), round((1 - v) * sh)
            pieces.append((film, kind, a, foot, im.crop((x0, y0, x1, y1))))
# shelves, tallest first
order = sorted(range(len(pieces)), key=lambda i: -pieces[i][4].size[1])
x = y = shelf = 0
place = {}
for i in order:
    pw, ph = pieces[i][4].size
    if x + pw > W: x, y, shelf = 0, y + shelf + GUT, 0
    place[i] = (x, y); x += pw + GUT; shelf = max(shelf, ph)
H = (y + shelf + 3) // 4 * 4
atlas = Image.new('L', (W, H), 0)
for i, (px, py) in place.items(): atlas.paste(pieces[i][4], (px, py))
atlas.convert('RGB').save('art/textures/film-sprites.png')
out = {}
for i, (film, kind, a, foot, p) in enumerate(pieces):
    px, py = place[i]; pw, ph = p.size
    out.setdefault(film, []).append(f'  ["{kind}", {px / W:.5f}, {(H - py - ph) / H:.5f}, {pw / W:.5f}, {ph / H:.5f}, {a}, {foot}],')
with open('_to_delete/film-sprites.ts.txt', 'w') as f: json.dump(out, f)
print(W, H, len(pieces), 'fill', round(sum(p[4].size[0] * p[4].size[1] for p in pieces) / (W * H), 2))
