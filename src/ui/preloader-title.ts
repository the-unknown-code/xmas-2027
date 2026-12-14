/**
 * The opening title: on black, small and quiet in the middle, SNOWREEL in spaced serif capitals, and a line beneath
 * in italic. Each is revealed by a soft, uneven edge passing from left to right — the letters coming out of a blur
 * into focus as it passes, like frost clearing from glass — then the whole goes softly down to black.
 * WebGL2, drawn in the preloader's worker on a canvas of its own: smooth however busy the page is.
 */
export const TITLE = { on: false, // (the opening title after the preloader: off for now, to get in quicker)
  name: 'SNOWREEL', line: 'Every winter, a film under glass', long: 4.6 }

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0., 1.); }`

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tx; uniform vec2 res; uniform float t, frame, appear, sub, fade;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
// the words, blurred sideways by b pixels (r: the name, g: the line)
vec2 tap(vec2 q, float b) { vec2 s = vec2(0.); for (int i = -3; i <= 3; i++) s += texture(tx, q + vec2(float(i) * b / 3. / res.x, 0.)).rg; return s / 7.; }
// how far the soft edge has passed this point (0 … 1), its line wavering
float pass(vec2 q, float k) { float e = q.x * .75 + (n(q * vec2(6., 18.) + k) - .5) * .18; return smoothstep(e, e + .16, k * 1.1 - .05); }
void main() {
  float asp = res.x / res.y;
  float a = pass(uv, appear), b = pass(uv, sub);
  vec2 sa = tap(uv, (1. - a) * 14.), sb = tap(uv, (1. - b) * 10.);
  float v = sa.r * a + sb.g * b * .8;
  vec3 col = vec3(.94, .91, .86) * v;
  col += (h(uv * res + frame) - .5) * .025; // (a breath of grain)
  o = vec4(max(col, 0.) * fade, 1.);
}`

export class TitleCard {
  private gl: WebGL2RenderingContext
  private u: Record<string, WebGLUniformLocation | null> = {}
  private tex: WebGLTexture
  private t = -1
  private W = 0
  private H = 0
  onDone: (() => void) | null = null

  constructor(private cv: OffscreenCanvas) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false })!
    this.gl = gl
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
    const p = gl.createProgram()!
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p)
    gl.useProgram(p)
    for (const k of ['tx', 'res', 't', 'frame', 'appear', 'sub', 'fade']) this.u[k] = gl.getUniformLocation(p, k)
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    this.tex = gl.createTexture()!
  }

  /** the words, drawn once at this size: the name in red, the line beneath in green */
  private letter(W: number, H: number) {
    this.W = W; this.H = H; this.cv.width = W; this.cv.height = H
    const c = new OffscreenCanvas(W, H), x = c.getContext('2d')!
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H)
    x.globalCompositeOperation = 'lighter'
    const size = Math.min(W * 0.034, H * 0.055)
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.font = `400 ${size}px Didot, "Bodoni 72", "Bodoni Moda", "Playfair Display", Georgia, serif`
    ;(x as any).letterSpacing = `${size * 0.42}px`
    x.fillStyle = '#f00'; x.fillText(TITLE.name, W / 2 + size * 0.21, H * 0.48)
    // (the subtitle in the corner label's mono face, capitals, spaced, as it reads top left in the game — named here:
    // this draws in a worker, which has no page styles to read --sf-font-mono from)
    x.font = `400 ${Math.max(11, size * 0.3)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`
    ;(x as any).letterSpacing = `${size * 0.12}px`
    x.fillStyle = '#0f0'; x.fillText(TITLE.line.toUpperCase(), W / 2 + size * 0.06, H * 0.48 + size * 1.35)
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  start(W: number, H: number) { this.letter(W, H); this.t = 0 }
  /** cut it short (a click, a key): straight to its going down to black */
  skip() { if (this.t >= 0) this.t = Math.max(this.t, TITLE.long - 0.6) }

  frame(dt: number) {
    if (this.t < 0) return
    this.t += dt
    const t = this.t, L = TITLE.long, gl = this.gl
    const ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
    gl.viewport(0, 0, this.W, this.H)
    gl.uniform1i(this.u.tx, 0)
    gl.uniform2f(this.u.res, this.W, this.H)
    gl.uniform1f(this.u.t, t)
    gl.uniform1f(this.u.frame, Math.floor(t * 24)) // (24 frames a second, like film)
    gl.uniform1f(this.u.appear, ease((t - 0.3) / 1.6))
    gl.uniform1f(this.u.sub, ease((t - 1.3) / 1.6))
    gl.uniform1f(this.u.fade, 1 - ease((t - (L - 0.9)) / 0.9))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (t >= L) { this.t = -1; this.onDone?.() }
  }
}
