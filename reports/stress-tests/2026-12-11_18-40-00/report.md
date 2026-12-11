# Stress test — 2026-12-11 18:40 (baseline run #1)

**Verdict: INCONCLUSIVE** — readiness score 58/100 (coverage-limited, see below).

## Environment
Apple Silicon Mac (Metal 3, hardware adapter, not fallback) · Chromium 156 (Claude built-in browser) · 60 Hz · viewport 930×967 @ DPR 2, canvas 930×967 (maxPixelRatio 1) · commit c5dccf9 + 4 uncommitted files, branch main. Dev server (unminified), warm cache.

## Results (measured; 1 run per scene, 1.5–2 s warm-up, 5–6 s sample)
All 15 scenes are **vsync-locked at 60 FPS, p99 17.7 ms**. 12/15 have zero frames over 1.5× budget.

| Scene | avg FPS | 1% low | p99 ms | long tasks | draw calls | tris |
|---|---|---|---|---|---|---|
| woods | 59.8 | 46.3 | 17.7 | 0 | 60 | 333k |
| musicbox | 59.6 | **35.5** | 17.7 | 0 | 65 | 252k |
| lighthouse | 59.2 | **25.5** | 17.7 | 1 (75 ms) | 50 | 280k |
| clocktower | 60 | 56.7 | 17.6 | 0 | 101 | 246k |
| nightmare | 60 | 56.4 | 17.7 | 0 | 43 | 340k |
| other 10 | 60 | 56.5 | 17.7 | 0 | 31–82 | 239–328k |

Loading (dev, warm): FCP 104 ms, idle/interactive 3.1 s, 149 requests, 25.5 MB decoded.
GPU memory (renderer.info): 176 MB total, of which textures 158 MB (65 textures). JS heap 163–221 MB.

## Findings
- **P2 — one-off hitch on first entry to lighthouse (75 ms long task) and musicbox/woods (30 FPS min frame).** Likely lazy pipeline/shader compile not covered by the warm queue. Suspected, not confirmed — needs a trace. Fix: add these materials to the `experience.ts` warm queue.
- **P2 — uniform buffers grow on rebuild:** 8× `rebuildOf('nightmare')` → uniformBuffers 1922 → 1994 (+9/rebuild, ~1.2 KB each), textures/geometries flat, heap +0.8 MB. Small but unbounded; likely materials not disposed in `carvedPumpkin`/scene `dispose`. Confirmed growth, cause suspected.
- **P3 — texture memory 158 MB** is the bulk of GPU memory; worth auditing atlas sizes on integrated GPUs.
- Secret scenes were sampled shortly after `xp.set`, partly during their film-title intro; those numbers include the intro.

## Not tested (and why)
- GPU frame time: timestamp-query is supported but not enabled in the renderer (needs a dev-only `trackTimestamp` flag → production code change, awaiting approval). At 60 Hz vsync, FPS can't show GPU headroom.
- Resolutions/DPR/zoom/refresh matrix, other browsers (Safari/Firefox/Edge), other hardware, 5–60 min endurance, workload multipliers 1.5–10×, device-loss, interaction storms, visual regression screenshots: not run — each exceeds the 5-minute execution rule or needs hardware/browsers not available. Ready to run on request.
- Runs per scene: 1 (protocol asks 3).

## Score
Rendering 18/25 (60 FPS locked, GPU headroom unknown) · Stability 12/20 (no crashes/errors seen; endurance untested; uniform growth) · Efficiency 10/15 · Visual 10/15 (no regression suite yet) · Scalability 3/10 (one machine) · Browser compat 2/10 (one browser) · Code 3/5 → **58/100**.

## Next actions
1. Approve a dev-only `?bench` flag enabling `trackTimestamp` so GPU ms per scene can be measured.
2. Warm lighthouse/musicbox/woods pipelines; re-measure the first-entry hitch.
3. Find the 9 undisposed uniform buffers per nightmare rebuild.
4. Run 3× repeats + a 15-min endurance loop through all scenes.
5. Resolution sweep (1080p/1440p/4K) with GPU timing once (1) is in.

## Addendum 18:35 — GPU timing (`?gputime`) + section 08 audit (partial)

### GPU time (measured, WebGPU timestamp queries)
| Scene | GPU avg ms | GPU p95 ms | draw calls |
|---|---|---|---|
| woods | 7.28 | 16.78 | 60 |
| lighthouse | 7.10 | 10.35 | 74 |
| nightmare | 8.15 | 10.68 | 42 |

Resolution sweep (nightmare, via renderer pixel ratio): 0.61 MP → 4.65 ms · 0.77 MP → 5.24 · 0.95 MP → 5.70 · 3.79 MP → 9.63 ms (median).
→ roughly **~4 ms fixed + ~1.5 ms per megapixel**. Extrapolated (estimate, not measured): 1080p ≈ 7 ms, 1440p ≈ 9.5 ms, **4K ≈ 16–17 ms = at the 60 FPS limit, p95 over it**, on this Apple GPU. Weaker integrated GPUs: proportionally worse (risk, not tested).

Ablation (backdrop repaint frozen / snow compute off) was **inconclusive**: two identical baseline samples differed 3.4 vs 6.0 ms (Apple GPU clock scaling at low load + the browser pane resizing mid-test). Needs a fixed window size and longer samples.

### Static audit (code read)
- No hand-written WGSL: every shader is TSL compiled by three r187. Register pressure / divergence can't be judged without dumping the generated WGSL (not done).
- Snow is already GPU-simulated (compute, `render/snow.ts`), with a variable number of substeps per frame (`snow.ts:349-354`) → 1–n dispatches per frame.
- Backdrop is a procedural full-target RTT repainted every frame (`backdrop/mood.ts:1822`), already throttled by an adaptive `backdropEvery` on weak devices — adaptive quality exists for this pass only.
- Post: one scene pass + bloom (`post.ts:147, 367`); stereo eye passes exist but are drawn only when 3-D is on (`post.ts:490`). Backdrop copy (`mood.ts:1783`) only on scene swap. No per-frame object allocations found in the main update (temp vectors are class fields).
- Uniform buffers grow +9 per nightmare rebuild (see above).

### Opportunities, ranked by evidence
1. **Dynamic resolution on large displays** (P1 for 4K/ultrawide): GPU cost scales with pixels; a frame-time-driven render scale (e.g. cap ~2.5 MP, upscale) keeps 60 FPS. Visual change → needs your approval.
2. **Pipeline warm-up** for lighthouse/musicbox/woods first-entry hitches (P2).
3. **Dispose the leaking uniforms** on rebuild (P2).
4. Re-run ablations with a fixed window to price backdrop repaint vs snow compute vs bloom before touching any of them.

Not done from section 08: generated-WGSL inspection, overdraw visualisation, per-pass GPU timings.

## Correction 18:45 — GPU timing fixed; earlier GPU ms were inflated
The first `?gputime` read-back summed every frame since the previous read (and reads overlapped), so the 7–8 ms figures above were 2–3 frames added together. Fixed in `core/experience.ts` (one read at a time, divided by the frames it covers). Corrected, measured (nightmare):
- Per-frame GPU at 0.38 MP: **1.1–2.3 ms**.
- Pixel sweep: 0.79 MP → 3.3 ms (p95 13.0) · 3.15 MP → 6.6 ms (p95 21.7) · **7.08 MP (≈4K) → 19.1 ms (p95 31.3) = below 60 FPS**.
- Alternating A/B ×4: backdrop repaint ≈ 0.5 ms; snow compute ≈ 0 ms (within noise).

## Changes applied (approved)
1. **Pixel budget** `QUALITY.maxMegapixels = 4` (`core/quality.ts`, `core/experience.ts basePixelRatio`), debug slider ⏱ Performance → "pixel budget". Windows ≤ 4 MP (≤1440p) unchanged; a 4K window renders at ~0.69× and is stretched. Verified: `?maxMegapixels=0.4` → canvas 0.40 MP.
2. **First-entry stutters**: not reproduced once the start-up warm queue has finished (musicbox/lighthouse/woods 60 FPS, 1% low 56+, 0 long tasks). The baseline hitches were caused by measuring during that warm-up. No code change.
3. **Uniform buffer growth**: also happens on ordinary scene changes (+30 per change), each ~135 B → ~4 KB per change. These render objects are what keep shared shaders compiled; freeing them would bring back recompile stutters. Left as is (P3).
4. Ablation re-run with alternation: done (above).
