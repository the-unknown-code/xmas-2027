// Dev-only benchmark harness. Not imported by the app; loaded on demand in the dev server:
//   await import('/tests/performance/benchmarks/bench.js'); await window.__bench({ scenes, warm, run })
// Open the page with ?gputime to also get GPU ms per frame (WebGPU timestamp queries).
// Measures frame pacing (rAF deltas), long tasks, JS heap and renderer.info per scene.
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor((a.length - 1) * p))]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function sample(ms) {
  return new Promise((done) => {
    const dts = []; const gpu = []; const longs = []; let last = performance.now(); const end = last + ms
    const po = new PerformanceObserver((l) => l.getEntries().forEach((e) => longs.push(e.duration)))
    try { po.observe({ type: 'longtask', buffered: false }) } catch {}
    const tick = (t) => { dts.push(t - last); if (window.xp?.gpuMs) gpu.push(window.xp.gpuMs); last = t; t < end ? requestAnimationFrame(tick) : (po.disconnect(), done({ dts, gpu, longs })) }
    requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick) })
  })
}

function stats(dts, longs, budget) {
  const s = [...dts].sort((a, b) => a - b); const n = s.length; const sum = s.reduce((a, b) => a + b, 0)
  const lowK = (k) => { const w = s.slice(n - Math.max(1, Math.round(n * k))); return 1000 / (w.reduce((a, b) => a + b, 0) / w.length) }
  const mean = sum / n; const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / n)
  return {
    frames: n, avgFps: +(1000 / mean).toFixed(1), medianFps: +(1000 / pct(s, 0.5)).toFixed(1),
    minFps: +(1000 / s[n - 1]).toFixed(1), maxFps: +(1000 / s[0]).toFixed(1),
    low1: +lowK(0.01).toFixed(1), low01: +lowK(0.001).toFixed(1),
    avgMs: +mean.toFixed(2), p50: +pct(s, 0.5).toFixed(2), p95: +pct(s, 0.95).toFixed(2), p99: +pct(s, 0.99).toFixed(2),
    jitterSdMs: +sd.toFixed(2), overBudgetPct: +(100 * s.filter((d) => d > budget * 1.5).length / n).toFixed(2),
    longTasks: longs.length, longTaskMaxMs: longs.length ? +Math.max(...longs).toFixed(1) : 0,
  }
}

window.__bench = async ({ scenes, warm = 3000, run = 8000 } = {}) => {
  const xp = window.xp; const out = []
  const budget = await sample(1000).then(({ dts }) => pct([...dts].sort((a, b) => a - b), 0.5))
  for (const scene of scenes ?? [xp.cfg.scene]) {
    if (xp.cfg.scene !== scene) { xp.set({ scene }); await wait(1500) }
    await wait(warm)
    const heap0 = performance.memory?.usedJSHeapSize
    const { dts, gpu, longs } = await sample(run)
    const g = [...gpu].sort((a, b) => a - b)
    const info = xp.renderer?.info?.render
    out.push({ scene, ...stats(dts, longs, budget),
      gpuAvgMs: g.length ? +(g.reduce((a, b) => a + b, 0) / g.length).toFixed(2) : null, gpuP95Ms: g.length ? +pct(g, 0.95).toFixed(2) : null,
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
      heapDeltaMB: performance.memory ? +((performance.memory.usedJSHeapSize - heap0) / 1048576).toFixed(2) : null,
      drawCalls: info?.drawCalls ?? info?.calls ?? null, triangles: info?.triangles ?? null })
  }
  return { refreshBudgetMs: +budget.toFixed(2), results: out }
}

window.__env = async () => {
  const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  const c = document.querySelector('canvas')
  return { ua: navigator.userAgent, webgpu: !!a, adapter: a?.info ? { ...Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(Object.getPrototypeOf(a.info))).filter(([, d]) => d.get).map(([k]) => [k, a.info[k]])) } : null,
    isFallback: a?.info?.isFallbackAdapter ?? null, features: a ? [...a.features] : [],
    limits: a ? { maxTextureDimension2D: a.limits.maxTextureDimension2D, maxBufferSize: a.limits.maxBufferSize, maxStorageBufferBindingSize: a.limits.maxStorageBufferBindingSize } : null,
    viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, canvas: c ? [c.width, c.height] : null,
    cores: navigator.hardwareConcurrency, memGB: navigator.deviceMemory ?? null }
}
