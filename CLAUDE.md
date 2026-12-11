# Snowreel — project instructions

## Commands
- `[stress test]` — run the desktop stress-test workflow in `docs/performance/STRESS_TEST_PROTOCOL.md`.
  - Harness (dev only, never imported by the app): `tests/performance/benchmarks/bench.js`, loaded in the dev page with
    `await import('/tests/performance/benchmarks/bench.js')`, then `window.__env()` and `window.__bench({ scenes, warm, run })`. Open the page with `?debug&gputime` for GPU ms per frame (timestamp queries; dev/test only).
  - Results: `reports/stress-tests/<YYYY-MM-DD_HH-mm-ss>/` (report.md, metrics.json, metrics.csv, environment.json).
    `baseline.json` is never reset unless asked; `latest.json` and `history.json` are updated every run.
  - Desktop only. Never fabricate results; document every test that couldn't run. No production-code changes without approval.
  - Standing execution rule: if a step would exceed ~5 minutes, stop and explain the bottleneck first.
