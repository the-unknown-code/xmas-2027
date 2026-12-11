import math, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'cursors'))  # (writes the cursors there; preview.html is a sheet to look at them)
S = 40
def cap(x1,y1,x2,y2,r):
    # a capsule as a path (two circles joined)
    a = math.atan2(y2-y1, x2-x1); nx, ny = -math.sin(a)*r, math.cos(a)*r
    return (f'M{x1+nx:.2f},{y1+ny:.2f} L{x2+nx:.2f},{y2+ny:.2f} A{r},{r} 0 0 0 {x2-nx:.2f},{y2-ny:.2f} '
            f'L{x1-nx:.2f},{y1-ny:.2f} A{r},{r} 0 0 0 {x1+nx:.2f},{y1+ny:.2f} Z')
def svg(body, extra=''):
    # every shape drawn twice: a pale rim behind (so it reads on the dark floor), then the ink; a slight wobble on the
    # edges, as if cut from black paper
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">
<defs><filter id="cut" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="0.7"/></filter></defs>
<g filter="url(#cut)">
<g fill="#e8e8e8" stroke="#e8e8e8" stroke-width="2.6" stroke-linejoin="round" opacity="0.85">{body}</g>{('<g fill="none" stroke="#e8e8e8" stroke-width="3.6" stroke-linecap="round" opacity="0.85">'+extra+'</g>') if extra else ''}
<g fill="#050505">{body}</g>{('<g fill="none" stroke="#050505" stroke-width="1.5" stroke-linecap="round">'+extra+'</g>') if extra else ''}
</g></svg>'''

# 1. idle: a thin, slightly bent arrow — a shard of black paper
arrow = '<path d="M6,4 L7.2,27 L12.6,21.6 L17.4,31.5 L21,29.8 L16.4,20.2 L24,19.4 Z"/>'
# 2. open hand (over something that can be taken)
def hand(fingers, thumb, palm):
    return palm + ''.join(f'<path d="{cap(*f)}"/>' for f in fingers) + f'<path d="{cap(*thumb)}"/>'
palm = '<ellipse cx="20" cy="25" rx="8.2" ry="8.6"/>'
open_hand = hand([(13.6,21,11.2,9.5,2.1),(17.6,19,17.1,6.6,2.2),(21.8,19,22.6,7.4,2.1),(25.6,21,28.2,11.4,1.9)],(13,27,6.8,21.5,2.2),palm)
# 3. closed hand (holding): a palm, four curled fingertips side by side (gaps between, so they read as fingers), a thumb
def closed(cx=20, cy=22):
    return (f'<rect x="{cx-8.5}" y="{cy-3}" width="17" height="13" rx="5.5"/>' +
            ''.join(f'<path d="{cap(cx-6.3+i*4.2, cy-0.5, cx-6.3+i*4.2 + (0.4 if i>1 else -0.2), cy-5.4+abs(i-1.5)*0.7, 1.85)}"/>' for i in range(4)) +
            f'<path d="{cap(cx-8, cy+4.5, cx-3, cy+1.8, 2.1)}"/>' + f'<rect x="{cx-5.5}" y="{cy+8}" width="11" height="6" rx="2"/>')
fist = closed()
# 4. shake: the fist with strokes of motion either side
shake_marks = '<path d="M6.5,13 Q3.5,21 6.5,29"/><path d="M3,16 Q1,21 3,26"/><path d="M33.5,13 Q36.5,21 33.5,29"/><path d="M37,16 Q39,21 37,26"/>'
# 5. pull: the closed hand hanging from the thread it has hold of, a notch below pointing the way it goes
pinch = closed(20, 20) + '<path d="M16,36 L24,36 L20,39.6 Z"/>'
pull_thread = '<path d="M14.5,1.5 Q15.5,9 13.2,19"/>' # (the thread caught between thumb and hand, to one side)
# 6. moon: no hand — a thin crescent in a ring of aim, the point in its middle (the hotspot)
point = '<path d="M16.5,9.2 A11,11 0 1 0 30.8,23.6 A8.4,8.4 0 0 1 16.5,9.2 Z"/><circle cx="20" cy="20" r="1.3"/>'
moon_ring = '<circle cx="20" cy="20" r="16.6"/><path d="M20,1 L20,5.5 M20,34.5 L20,39 M1,20 L5.5,20 M34.5,20 L39,20"/>'
out = {'arrow': svg(arrow), 'grab': svg(open_hand), 'grabbing': svg(fist), 'shake': svg(fist, shake_marks), 'pull': svg(pinch, pull_thread), 'moon': svg(point, moon_ring)}
for k, v in out.items(): open(f'{k}.svg', 'w').write(v)
cells = ''.join(f'<figure><div class="a">{v}</div><div class="b">{v}</div><figcaption>{k}</figcaption></figure>' for k, v in out.items())
open('preview.html','w').write(f'''<!DOCTYPE html><html><body style="margin:0;background:#888;font:12px Georgia;color:#111">
<style>figure{{display:inline-block;margin:10px;text-align:center}} .a,.b{{width:120px;height:120px;display:flex;align-items:center;justify-content:center}}
.a{{background:radial-gradient(#d8d8d8,#9a9a9a)}} .b{{background:#111}} svg{{width:120px;height:120px}} figure:hover{{}}</style>
<div style="padding:10px">{cells}</div>
<div style="padding:10px;background:#bbb">{''.join(f'<span style="display:inline-block;margin:12px">{v}</span>' for v in out.values())} (actual size)</div></body></html>''')
print('ok')
