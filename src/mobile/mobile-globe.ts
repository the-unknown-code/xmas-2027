import '@fontsource/fragment-mono/latin-400.css'

/**
 * The phone page: Snowreel is made for a computer, so a phone gets only this — one 2D canvas, no 3D engine, no textures,
 * no sound: a snow globe in black and white whose snow settles, and is stirred up by shaking the phone (or a tap or a
 * drag on the glass), and a few words that say to open it on a computer. A few kilobytes, a few hundred dots a frame.
 */
export const MOBILE = {
  /** how many flakes in the globe */
  flakes: 420,
  /** how fast they sink (× globe radius a second) */
  fall: 0.11,
  /** how hard a shake of the phone stirs them; a tap */
  shake: 1, tap: 0.6,
  /** how fast the water calms (per second) */
  calm: 1.6,
  /** the globe's size (× the shorter side of the screen) */
  size: 0.36,
  /** most pixels per CSS pixel (2 keeps the dots and the glass crisp on a phone; it is a small 2D canvas) */
  maxDpr: 2,
  gold: '#e3b04b',
  title: 'SNOWREEL',
  line: 'An unknown Christmas experience,|made for a computer.',
  more: 'Open it on your desktop for the full film.|Meanwhile — shake your phone.',
}

type Flake = { x: number; y: number; vx: number; vy: number; r: number; a: number; rest: boolean }

export function startMobile() {
  document.getElementById('webgl')?.remove()
  const css = document.createElement('style')
  css.textContent = `
    html,body{margin:0;height:100%;background:#050507;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}
    .mg-cv{position:fixed;inset:0;width:100%;height:100%;display:block}
    .mg-txt{position:fixed;left:0;right:0;bottom:max(7vh,calc(env(safe-area-inset-bottom) + 28px));text-align:center;color:#d8d8d8;
      font:400 12px/1.7 'Fragment Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;pointer-events:none;padding:0 24px}
    .mg-title{color:${MOBILE.gold};letter-spacing:.42em;font-size:13px;margin-bottom:14px}
    .mg-more{color:#8a8a8a;margin-top:14px;font-size:11px}
    .mg-ask{position:fixed;left:50%;top:max(6vh,calc(env(safe-area-inset-top) + 20px));transform:translateX(-50%);background:none;border:1px solid #444;
      color:${MOBILE.gold};font:400 11px 'Fragment Mono',monospace;letter-spacing:.2em;text-transform:uppercase;padding:10px 16px;border-radius:999px}`
  document.head.append(css)
  const cv = document.createElement('canvas'); cv.className = 'mg-cv'; document.body.append(cv)
  const txt = document.createElement('div'); txt.className = 'mg-txt'
  const lines = (s: string) => s.split('|').map((l) => `<div>${l}</div>`).join('')
  txt.innerHTML = `<div class="mg-title">${MOBILE.title}</div>${lines(MOBILE.line)}<div class="mg-more">${lines(MOBILE.more)}</div>`
  document.body.append(txt)
  const g = cv.getContext('2d')!

  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0
  const fit = () => {
    dpr = Math.min(MOBILE.maxDpr, devicePixelRatio || 1)
    W = innerWidth; H = innerHeight
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    R = Math.min(W, H) * MOBILE.size; cx = W / 2; cy = H * 0.4
  }
  fit(); addEventListener('resize', fit)

  // the snow: positions in the globe's own units (centre 0, radius 1), so a resize keeps it where it lay
  const floor = 0.55 // (the snow bed's top, below the middle)
  const flakes: Flake[] = Array.from({ length: MOBILE.flakes }, () => {
    const x = (Math.random() * 2 - 1) * 0.8
    return { x, y: floor - Math.random() * 0.08, vx: 0, vy: 0, r: 0.6 + Math.random() * 1.4, a: 0.45 + Math.random() * 0.55, rest: true }
  })
  let stir = 0, gx = 0, gy = 1 // (how stirred the water is; which way is down, from the phone's tilt)
  const shake = (k: number) => {
    stir = Math.min(2.5, stir + k)
    for (const f of flakes) { f.rest = false; f.vx += (Math.random() - 0.5) * 2.4 * k; f.vy += (Math.random() - 0.75) * 2.4 * k }
  }

  // the phone's motion: a jolt stirs the snow; its tilt turns which way the snow sinks
  let last = 0
  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.acceleration, ag = e.accelerationIncludingGravity
    if (ag && ag.x != null && ag.y != null) { const n = Math.hypot(ag.x, ag.y) || 1; gx += (-ag.x / n - gx) * 0.1; gy += (ag.y / n - gy) * 0.1 } // (screen down = +y)
    const m = a && a.x != null ? Math.hypot(a.x!, a.y!, a.z!) : 0
    const now = performance.now()
    if (m > 9 && now - last > 120) { last = now; shake(Math.min(1.5, (m - 8) / 10) * MOBILE.shake) }
  }
  const DME = (window as any).DeviceMotionEvent
  const listen = () => addEventListener('devicemotion', onMotion)
  if (DME && typeof DME.requestPermission === 'function') { // (iOS: only after a tap, and the person agreeing)
    const b = document.createElement('button'); b.className = 'mg-ask'; b.textContent = 'Tap to shake with your phone'
    b.onclick = () => { DME.requestPermission().then((s: string) => { if (s === 'granted') listen() }).catch(() => {}).finally(() => b.remove()); shake(MOBILE.tap) }
    document.body.append(b)
  } else listen()
  // a tap or a drag on the screen stirs it too (and on a phone that gives no motion at all)
  let px = 0, py = 0
  cv.addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; shake(MOBILE.tap) })
  cv.addEventListener('pointermove', (e) => { if (!e.buttons && e.pointerType === 'mouse') return; const d = Math.hypot(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; if (d > 18) shake(Math.min(0.5, d / 200)) })

  // drawn once per resize would be cheaper still, but it is only a handful of shapes
  const drawGlobe = () => {
    // the base: a dark lacquered plinth
    g.fillStyle = '#121214'
    g.beginPath(); g.moveTo(cx - R * 0.78, cy + R * 0.86); g.lineTo(cx + R * 0.78, cy + R * 0.86); g.lineTo(cx + R * 0.95, cy + R * 1.28); g.lineTo(cx - R * 0.95, cy + R * 1.28); g.closePath(); g.fill()
    g.fillStyle = '#1b1b1e'; g.fillRect(cx - R * 0.98, cy + R * 1.28, R * 1.96, R * 0.07)
    // inside: dark water, a soft light behind
    const back = g.createRadialGradient(cx, cy + R * 0.25, 0, cx, cy + R * 0.25, R)
    back.addColorStop(0, '#2a2a2e'); back.addColorStop(1, '#0b0b0d')
    g.fillStyle = back; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill()
    // a little pine on the snow, in silhouette
    g.fillStyle = '#050507'
    for (let i = 0; i < 4; i++) { const w = R * (0.3 - i * 0.06), y = cy + R * (floor - 0.05 - i * 0.16); g.beginPath(); g.moveTo(cx, y - R * 0.24); g.lineTo(cx + w, y); g.lineTo(cx - w, y); g.closePath(); g.fill() }
    // the snow bed
    g.fillStyle = '#e8e8e8'; g.beginPath(); g.arc(cx, cy, R * 0.995, Math.asin(floor), Math.PI - Math.asin(floor)); g.closePath(); g.fill()
  }
  const drawGlass = () => {
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke()
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = R * 0.05; g.lineCap = 'round'
    g.beginPath(); g.arc(cx, cy, R * 0.86, Math.PI * 1.08, Math.PI * 1.32); g.stroke() // (a highlight on the glass)
  }

  let prev = performance.now(), running = true
  document.addEventListener('visibilitychange', () => { running = !document.hidden; prev = performance.now(); if (running) requestAnimationFrame(frame) })
  const frame = (now: number) => {
    if (!running) return
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now
    stir *= Math.exp(-dt * MOBILE.calm)
    const drag = Math.exp(-dt * (2.2 - Math.min(1.6, stir)))
    for (const f of flakes) {
      if (f.rest) continue
      // sinking the way the phone says is down, swirling while the water is stirred
      f.vx += gx * MOBILE.fall * dt * 6 + (Math.random() - 0.5) * stir * dt * 3 - f.y * stir * dt * 0.8
      f.vy += gy * MOBILE.fall * dt * 6 + (Math.random() - 0.5) * stir * dt * 3 + f.x * stir * dt * 0.8
      f.vx *= drag; f.vy *= drag
      const sp = Math.hypot(f.vx, f.vy), cap = MOBILE.fall + stir * 0.9
      if (sp > cap) { f.vx *= cap / sp; f.vy *= cap / sp }
      f.x += f.vx * dt; f.y += f.vy * dt
      const d = Math.hypot(f.x, f.y)
      if (d > 0.96) { f.x *= 0.96 / d; f.y *= 0.96 / d; f.vx *= -0.3; f.vy *= -0.3 } // (the glass)
      if (f.y > floor - 0.01 && stir < 0.15) { f.y = floor - Math.random() * 0.02; f.rest = true; f.vx = f.vy = 0 } // (settled on the bed)
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = '#050507'; g.fillRect(0, 0, W, H)
    drawGlobe()
    g.save(); g.beginPath(); g.arc(cx, cy, R * 0.985, 0, Math.PI * 2); g.clip()
    for (const f of flakes) { g.globalAlpha = f.a; g.fillStyle = '#ffffff'; g.fillRect(cx + f.x * R - f.r / 2, cy + f.y * R - f.r / 2, f.r, f.r) }
    g.restore(); g.globalAlpha = 1
    drawGlass()
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  setTimeout(() => shake(0.8), 400) // (it arrives stirred, settling as you read)
  if (new URLSearchParams(location.search).has('debug')) void import('lil-gui').then(({ default: GUI }) => {
    const gui = new GUI({ title: 'Phone page' })
    gui.add(MOBILE, 'fall', 0.02, 0.4, 0.01).name('snow: how fast it sinks')
    gui.add(MOBILE, 'shake', 0, 3, 0.05).name('shake of the phone: how hard it stirs')
    gui.add(MOBILE, 'tap', 0, 2, 0.05).name('a tap: how hard it stirs')
    gui.add(MOBILE, 'calm', 0.2, 5, 0.1).name('water calms (per s)')
    gui.add(MOBILE, 'size', 0.2, 0.48, 0.01).name('globe size (× shorter side)').onChange(fit)
    gui.add(MOBILE, 'maxDpr', 1, 3, 0.5).name('sharpness: most pixels per point').onChange(fit)
    gui.add({ stir: () => shake(1) }, 'stir').name('stir it')
  })
}
