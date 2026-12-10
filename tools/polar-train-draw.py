# The far train, after the real Pere Marquette 1225 (a 2-8-4 Berkshire), its 12-wheel tender and one
# heavyweight coach (the shader repeats it): a detailed silhouette — piping, handrails, valve gear,
# spoked drivers, lamps, steps, vents — drawn in the 2048×256 layout below and rendered at 4096×512
# (8× supersampled, then reduced). Channels: A = the train; G = window light; R = the headlight;
# B = a rim of light along its upper edges (lit from the glowing mist behind).
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math
OUT = 2          # output scale over the layout
S = 8            # supersampling (in output pixels per layout pixel × 4)
W, H = 2048, 256
SS = OUT * 4
def blank(): return Image.new('L', (W * SS, H * SS), 0)
A, Gl, R, D = blank(), blank(), blank(), blank()
a, g, r, dd = ImageDraw.Draw(A), ImageDraw.Draw(Gl), ImageDraw.Draw(R), ImageDraw.Draw(D)
P = lambda pts: [(x * SS, y * SS) for x, y in pts]
def rect(d, x0, y0, x1, y1, rad=0, v=255): d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], radius=rad * SS, fill=v)
def circ(d, cx, cy, rr, v=255): d.ellipse([(cx - rr) * SS, (cy - rr) * SS, (cx + rr) * SS, (cy + rr) * SS], fill=v)
def ring(d, cx, cy, rr, w, v=255): d.ellipse([(cx - rr) * SS, (cy - rr) * SS, (cx + rr) * SS, (cy + rr) * SS], outline=v, width=max(1, int(w * SS)))
def line(d, pts, w, v=255): d.line(P(pts), fill=v, width=max(1, int(w * SS)), joint='curve')
RAIL = 236
def wheel(cx, rr, spokes, hub=0.28):
    # a spoked wheel: tyre and rim, spokes, a hub with its crank — holes between the spokes
    cy = RAIL - rr
    circ(a, cx, cy, rr)
    circ(a, cx, cy, rr * 0.80, 0)
    for k in range(spokes):
        t = k / spokes * math.tau
        line(a, [(cx, cy), (cx + math.cos(t) * rr * 0.82, cy + math.sin(t) * rr * 0.82)], max(1.2, rr * 0.075))
    circ(a, cx, cy, rr * hub)
    return cy
# ===================== the engine (nose to the right, x ≈ 1300) =====================
rect(a, 1150, 78, 1264, 180, 10)                         # smokebox
rect(a, 1252, 96, 1282, 142, 7)                           # headlight drum, set in the door
rect(a, 1262, 86, 1272, 98)                               # its bracket
rect(a, 822, 86, 1156, 176)                               # boiler
for x in (880, 960, 1040, 1110): rect(a, x, 84, x + 3, 178)        # boiler bands
a.polygon(P([(822, 86), (762, 74), (762, 188), (822, 176)]), fill=255)  # firebox
rect(a, 1182, 52, 1210, 84); rect(a, 1176, 46, 1216, 56, 3)          # stack, lip
rect(a, 1128, 66, 1172, 88, 12)                           # feedwater heater
rect(a, 1042, 62, 1100, 90, 20); rect(a, 928, 64, 986, 90, 20)       # sand dome, steam dome
rect(a, 1112, 72, 1123, 86, 4); line(a, [(1117, 70), (1117, 64)], 2)  # bell and yoke
rect(a, 950, 52, 956, 66); rect(a, 946, 50, 960, 54, 1)              # whistle on the steam dome
rect(a, 1010, 72, 1030, 84, 4)                            # generator
line(a, [(990, 80), (990, 100), (1150, 100)], 2.2)         # dry pipe / piping along the boiler
line(a, [(830, 124), (1150, 124)], 2.4)                    # handrail
for x in (870, 940, 1010, 1080, 1140): line(a, [(x, 124), (x, 130)], 1.6)  # its stanchions
line(a, [(1050, 90), (1040, 178)], 1.6); line(a, [(1095, 90), (1110, 178)], 1.6)  # sand pipes
rect(a, 860, 140, 1150, 158, 4)                             # air reservoirs along the side
rect(a, 680, 36, 832, 194)                                  # cab
rect(a, 672, 28, 840, 40, 4)                                # cab roof
rect(a, 700, 20, 760, 30, 4)                                # roof ventilator
rect(a, 698, 62, 752, 108, 4, 0); rect(g, 700, 64, 750, 106, 3)       # cab window, lit
rect(a, 770, 62, 812, 108, 4, 0); rect(g, 772, 64, 810, 106, 3, 140)  # front cab window, dimmer
line(a, [(686, 120), (686, 196)], 2); line(a, [(826, 120), (826, 196)], 2)  # grab irons
rect(a, 700, 182, 1264, 198)                                # frame / running board
for x in (712, 726): line(a, [(x, 198), (x, 222)], 1.6)    # cab steps
line(a, [(706, 210), (732, 210)], 1.6); line(a, [(706, 222), (732, 222)], 1.6)
rect(a, 1166, 166, 1242, 206, 7)                            # cylinder
rect(a, 1172, 150, 1236, 168, 4)                            # steam chest above it
line(a, [(1236, 168), (1262, 198)], 2)                      # cylinder cock pipe
rect(a, 1238, 176, 1262, 222, 4)                            # air pumps on the pilot deck
for y in (184, 196, 208): line(a, [(1238, y), (1262, y)], 1, 0)
a.polygon(P([(1258, 198), (1282, 198), (1314, RAIL), (1258, RAIL)]), fill=255)  # cowcatcher
for x in (1270, 1284, 1298): line(a, [(x - 6, RAIL - 2), (x - 6 + (x - 1258) * 0.25, 202)], 1, 0)  # its bars
rect(a, 1272, 190, 1298, 202, 3)                             # coupler
rect(a, 1268, 98, 1278, 106, 2, 255); rect(a, 1274, 150, 1282, 160, 2)  # marker lamps
# wheels: leading, four drivers, trailing truck
wheel(1210, 17, 10)
dcys = [wheel(x, 35, 16) for x in (870, 948, 1026, 1104)]
wheel(742, 21, 12); wheel(790, 21, 12)
# valve gear: side rod over the crank pins, main rod back from the crosshead, radius rod, link
pins = [(x + 10, RAIL - 35 + 9) for x in (870, 948, 1026, 1104)]
line(a, pins, 5)
line(a, [(1026 + 10, RAIL - 35 + 9), (1176, 192)], 6)        # main rod
rect(a, 1168, 184, 1196, 198, 3)                             # crosshead and guides
line(a, [(1196, 191), (1244, 191)], 3)
line(a, [(1060, 176), (1112, 160), (1180, 158)], 2.2)        # radius rod / valve stem
rect(a, 1056, 160, 1068, 186, 2)                              # expansion link
line(a, [(1104 + 10, RAIL - 44), (1060, 176)], 2)            # eccentric rod
# ===================== the tender =====================
rect(a, 240, 84, 666, 204, 6)
rect(a, 290, 62, 560, 88, 12)                                 # coal
rect(a, 600, 70, 640, 86, 3)                                  # water hatch
line(a, [(250, 120), (656, 120)], 1.6, 0)                     # a seam along it
for x in (248, 658): line(a, [(x, 90), (x, 200)], 1.6)       # end grab irons
rect(a, 244, 74, 258, 86, 3)                                  # back-up light
rect(a, 240, 200, 666, 214)
for x0 in (288, 534):
    rect(a, x0 - 20, 206, x0 + 104, 220, 3)                   # truck frames
    for dx in (0, 42, 84): wheel(x0 + dx, 16, 10)
rect(a, 662, 186, 686, 198)                                   # drawbar
# ===================== one heavyweight coach (x 1330 … 2030) =====================
X0, X1 = 1330, 2030
rect(a, X0, 74, X1, 208, 6)
a.chord([(X0 + 6) * SS, 40 * SS, (X1 - 6) * SS, 112 * SS], 180, 360, fill=255)  # arched roof
rect(a, X0 + 50, 54, X1 - 50, 74, 6)                           # clerestory
for k in range(9): rect(a, X0 + 80 + k * 68, 46, X0 + 96 + k * 68, 56, 3)      # roof ventilators
rect(a, X0 - 8, 92, X0 + 4, 200, 3); rect(a, X1 - 4, 92, X1 + 8, 200, 3)    # vestibule diaphragms
for x in (X0 + 14, X1 - 26):                                   # steps at the doors
    for y in (212, 222): line(a, [(x, y), (x + 12, y)], 1.6)
line(a, [(X0 + 120, 208), (X0 + 260, 222), (X1 - 260, 222), (X1 - 120, 208)], 1.8)  # truss rods
rect(a, X0 + 300, 208, X0 + 360, 222, 2); rect(a, X1 - 380, 208, X1 - 330, 220, 2)  # battery box, tank
line(a, [(X0 + 10, 150), (X1 - 10, 150)], 1.4, 0)            # the belt rail under the windows
for x0 in (X0 + 46, X1 - 134):                                 # trucks
    rect(a, x0 - 12, 206, x0 + 100, 220, 3)
    for dx in (14, 72): wheel(x0 + dx, 16, 10)
for k in range(14):                                            # windows, each with its sash
    x = X0 + 42 + k * 46
    rect(g, x, 102, x + 28, 140, 3)
    line(a, [(x, 120), (x + 28, 120)], 1.6)
    rect(g, x, 102, x + 28, 140, 3, 0) if False else None
for k in range(12):                                            # clerestory lights
    x = X0 + 66 + k * 48
    rect(g, x, 59, x + 30, 69, 2, 190)
rect(g, X0 + 20, 96, X0 + 34, 140, 2, 120); rect(g, X1 - 34, 96, X1 - 20, 140, 2, 120)  # door windows
# ===================== lit edges inside the shape =====================
for x in (880, 960, 1040, 1110): line(dd, [(x + 1, 88), (x + 1, 174)], 1.2, 150)        # boiler bands
line(dd, [(830, 123), (1150, 123)], 1.2, 200)                                               # handrail
line(dd, [(990, 99), (1150, 99)], 1.0, 150)                                                 # piping
line(dd, [(862, 141), (1148, 141)], 1.0, 170); line(dd, [(862, 157), (1148, 157)], 1.0, 110)  # reservoirs
line(dd, [(1050, 92), (1040, 176)], 1.0, 140); line(dd, [(1095, 92), (1110, 176)], 1.0, 140)  # sand pipes
line(dd, [(1152, 82), (1152, 178)], 1.4, 170)                                               # smokebox seam
line(dd, [(1168, 168), (1240, 168)], 1.2, 170); line(dd, [(1174, 152), (1234, 152)], 1.0, 150)  # cylinder, steam chest
line(dd, [(764, 78), (820, 88)], 1.0, 150)                                                  # firebox top
line(dd, [(686, 116), (826, 116)], 1.0, 120); line(dd, [(690, 186), (826, 186)], 1.0, 140)  # cab panels
line(dd, [(702, 184), (1262, 184)], 1.2, 190)                                               # running board edge
line(dd, [(250, 120), (656, 120)], 1.0, 140); line(dd, [(244, 202), (662, 202)], 1.0, 150)  # tender seams
for x in range(260, 660, 40): line(dd, [(x, 90), (x, 118)], 0.8, 60)                         # its rivet rows
line(dd, [(X0 + 10, 150), (X1 - 10, 150)], 1.0, 170); line(dd, [(X0 + 8, 96), (X1 - 8, 96)], 1.0, 120)  # coach belt rails
line(dd, [(X0 + 8, 202), (X1 - 8, 202)], 1.0, 150)
for k in range(14):
    x = X0 + 42 + k * 46
    dd.rectangle([(x - 2) * SS, 100 * SS, (x + 30) * SS, 142 * SS], outline=90, width=int(0.8 * SS))           # window frames
# ===================== lamps =====================
circ(r, 1282, 119, 10)
# the window light only where there is no frame drawn over it
Gl = ImageChops.multiply(Gl, ImageChops.invert(ImageChops.subtract(A, Gl)).point(lambda v: 255 if v > 250 else v))
def down(im): return im.resize((W * OUT, H * OUT), Image.LANCZOS)
Ad, Gd, Rd, Dd = down(A), down(Gl), down(R), down(ImageChops.multiply(D, A))
# rim light: where the train's edge faces up (alpha above it less than at it)
shift = Ad.transform(Ad.size, Image.AFFINE, (1, 0, 0, 0, 1, -3))
rim = ImageChops.lighter(ImageChops.subtract(Ad, shift).filter(ImageFilter.GaussianBlur(1.2)), Dd)
out = Image.merge('RGBA', [Rd, Gd, rim, Ad])
out.save('polar-train.png')
prev = Image.new('L', Ad.size, 165); prev.paste(15, mask=Ad); prev.paste(235, mask=Gd); prev.paste(255, mask=Rd)
prev = Image.composite(Image.new('L', Ad.size, 120), prev, rim.point(lambda v: v // 2))
prev.crop((440, 0, 4096, 512)).resize((1828, 256)).save('preview.png')
prev.crop((1300, 0, 2700, 512)).save('preview-engine.png')
print('ok')
