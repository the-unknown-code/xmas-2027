# XMAS WEBGPU EXPERIMENT — MASTER STRESS TEST & PERFORMANCE AUDIT PROTOCOL

## Role & Objective

Act as a senior WebGPU graphics engineer, GPU performance specialist, creative technologist, and technical QA engineer.

Conduct a comprehensive stress test, performance audit, scalability analysis, and stability assessment of my Xmas WebGPU experiment.

The objective is not merely to make the experience work. The objective is to make it exceptionally smooth, visually impressive, GPU-efficient, stable, and production-ready.

Treat this project as a high-end interactive WebGPU experience where visual quality, creative direction, responsiveness, and technical performance are equally important.

**Current scope: Desktop only. Do not test, optimize, or implement mobile-specific functionality at this stage.**

---

## 01. Codebase & Architecture Audit

Inspect and understand the entire project before making recommendations or changes.

- Understand the existing architecture and rendering lifecycle.
- Review the WebGPU rendering pipeline.
- Inspect all WGSL shaders and compute shaders.
- Analyze render passes, compute passes, buffers, textures, bind groups, and resource allocation.
- Identify CPU and GPU bottlenecks.
- Detect redundant calculations and unnecessary rendering operations.
- Identify excessive draw calls and compute dispatches.
- Check for unnecessary resource creation inside animation loops.
- Review event listeners and animation lifecycle management.
- Identify memory leaks and unnecessary allocations.
- Check asynchronous operations and potential race conditions.
- Identify architectural weaknesses and scalability limitations.
- Review dependencies and unnecessary bundle overhead.
- Identify dead code and unused GPU resources.

Understand why existing implementation decisions were made before suggesting alternatives.

---

## 02. Performance Benchmarking

Establish a measurable baseline before attempting any optimization.

Measure the following wherever technically supported:

### Frame Performance

- Average FPS.
- Minimum and maximum FPS.
- Median FPS.
- 1% low FPS.
- 0.1% low FPS.
- Average frame time.
- P50, P95, and P99 frame times.
- CPU frame time.
- GPU frame time.
- Frame pacing consistency.
- Dropped frames.
- Micro-stuttering.
- Long frames and performance spikes.
- Percentage of frames exceeding the target frame budget.

### CPU Performance

- Main-thread utilization.
- JavaScript execution time.
- Animation update costs.
- Event-handler execution costs.
- Long tasks.
- Garbage collection frequency and duration.
- Layout and paint overhead.
- Worker utilization, where applicable.

### GPU Performance

- GPU execution time.
- Render pass execution time.
- Compute pass execution time.
- Draw calls per frame.
- Compute dispatches per frame.
- Geometry and instance counts.
- Particle counts.
- Shader execution bottlenecks.
- Texture sampling overhead.
- GPU bandwidth limitations.
- Estimated GPU memory consumption.
- Pipeline creation overhead.
- GPU synchronization overhead.

### Memory Performance

- JavaScript heap memory.
- Memory allocation frequency.
- Estimated GPU buffer memory.
- Estimated texture memory.
- Resource growth over time.
- Detached objects.
- Unreleased GPU resources.
- Memory recovery after scene resets.

### Loading Performance

- Initial page loading time.
- Time to first rendered frame.
- Time to first meaningful visual.
- Time until the experience becomes interactive.
- Shader compilation time.
- Pipeline initialization time.
- Asset loading time.
- Texture decoding and upload time.
- Network request count.
- Total transferred asset size.
- Cold-cache versus warm-cache performance.

Use WebGPU timestamp queries when supported.

Clearly distinguish measured values, estimated values, and unavailable metrics.

Never fabricate benchmark results or present estimates as actual measurements.

---

## 03. Desktop Resolution & Display Testing

Test the experience at the following desktop resolutions:

- 1280 × 720 — HD.
- 1366 × 768 — Standard laptop.
- 1920 × 1080 — Full HD.
- 2560 × 1440 — QHD.
- 2560 × 1600 — High-resolution laptop.
- 3440 × 1440 — Ultrawide.
- 3840 × 2160 — 4K.
- 5120 × 2880 — 5K, where practical.

Test different device pixel ratios:

- DPR 1.
- DPR 1.25.
- DPR 1.5.
- DPR 2.
- DPR 3, where relevant to desktop displays.

Test browser zoom levels:

- 80%.
- 100%.
- 125%.
- 150%.
- 200%.

Evaluate refresh-rate behavior at:

- 60 Hz.
- 75 Hz.
- 120 Hz.
- 144 Hz.
- 165 Hz.
- 240 Hz.

Only claim physical refresh-rate testing when the actual display environment supports it. Clearly distinguish simulated viewport testing from physical display testing.

Ensure animation speed, particle simulation, transitions, and interaction behavior remain consistent regardless of frame rate.

Check for excessive rendering resolution and unnecessary GPU workload on high-DPI displays.

---

## 04. Desktop Hardware Scalability

Evaluate the experiment against the following hardware categories:

- Low-end integrated GPUs.
- Modern Intel integrated GPUs.
- AMD integrated GPUs.
- Entry-level dedicated GPUs.
- Mid-range dedicated GPUs.
- High-end dedicated GPUs.
- Apple Silicon GPUs.
- High-performance desktop workstations.

Consider compatibility across:

- Windows.
- macOS.
- Linux.

Record the actual available test environment, including:

- CPU.
- GPU.
- RAM.
- Operating system.
- Browser and browser version.
- WebGPU adapter information, where exposed.
- WebGPU supported features.
- WebGPU device limits.
- Display resolution.
- Device pixel ratio.
- Refresh rate.
- Hardware acceleration status.
- Power mode, where available.

Do not claim to have tested hardware that is not physically or remotely available.

For unavailable hardware, provide a clearly labeled compatibility and performance risk assessment.

CPU throttling and software rendering must not be presented as equivalent to testing a weaker physical GPU.

---

## 05. Extreme GPU & Rendering Stress Testing

Identify the actual rendering systems and visual effects used in the Xmas experiment.

Progressively increase their workloads wherever applicable.

Test workload multipliers:

- 1× — Default production workload.
- 1.5× — Moderate stress.
- 2× — Heavy stress.
- 3× — Very heavy stress.
- 5× — Extreme stress.
- 10× — Maximum experimental stress, only if safe.

Evaluate:

- Particle counts.
- Snow density.
- Snowflake complexity.
- Particle simulation complexity.
- Geometry complexity.
- Instance counts.
- Lighting complexity.
- Animated objects.
- Texture resolution.
- Texture count.
- Bloom intensity and processing cost.
- Shadows.
- Reflections.
- Transparency.
- Alpha blending.
- Post-processing effects.
- Compute shader workloads.
- Simultaneous animation systems.
- Simultaneous interactive effects.
- Overlapping visual effects.
- Rendering resolution.
- Maximum realistic user interaction.

Determine:

- Performance degradation curve.
- Sustainable workload ceiling.
- GPU saturation point.
- CPU saturation point.
- Memory saturation risks.
- Practical production limits.
- Failure conditions.
- Recovery behavior.

Increase workloads incrementally.

Establish safe termination thresholds to avoid uncontrolled GPU memory allocation, browser crashes, operating system instability, or system freezes.

Stop escalating when the system becomes unstable, excessively unresponsive, or exceeds safe resource budgets.

Do not intentionally damage hardware or destabilize the operating system.

---

## 06. Stability & Endurance Testing

Run sustained performance tests for:

- 5 minutes.
- 15 minutes.
- 30 minutes.
- 60 minutes.

Where practical, conduct an extended endurance test.

Monitor:

- FPS degradation over time.
- Frame-time degradation.
- JavaScript memory growth.
- Estimated GPU resource growth.
- Resource leaks.
- Garbage collection spikes.
- Increasing CPU overhead.
- Increasing GPU overhead.
- Thermal throttling, where measurable.
- Visual degradation.
- Animation inconsistencies.
- Browser responsiveness.

Test the following scenarios:

- Rapid window resizing.
- Repeated fullscreen entry and exit.
- Switching browser tabs repeatedly.
- Backgrounding and restoring the page.
- Minimizing and restoring the browser.
- Repeated page reloads.
- Repeated scene initialization and disposal.
- Multiple simultaneous browser instances.
- Display sleep and wake, where practical.
- WebGPU device loss.
- WebGPU device recovery.
- Failed asset loading.
- Interrupted network requests.
- Unsupported WebGPU features.
- GPU validation errors.
- Browser visibility changes.

Verify that the experience recovers correctly and does not accumulate resources after repeated initialization.

Ensure failures are handled gracefully instead of producing a frozen or blank canvas.

---

## 07. Desktop Interaction Stress Testing

Simulate aggressive and unpredictable desktop user behavior.

Test:

- Rapid mouse movement.
- Continuous clicking.
- Rapid repeated clicking.
- Rapid scrolling.
- Continuous scrolling.
- Repeated keyboard input.
- Simultaneous keyboard and mouse interaction.
- Repeated activation of interactive effects.
- Rapid pointer entry and exit.
- Abrupt camera movement, if applicable.
- Rapid transitions between interactive states.
- Interaction during initial loading.
- Interaction during scene transitions.
- Interaction while resizing the browser.
- Interaction immediately after returning from a background tab.

Evaluate:

- Input latency.
- Event-handler bottlenecks.
- Animation conflicts.
- Dropped input events.
- Excessive event processing.
- Unnecessary GPU updates.
- Unexpected memory growth.
- Visual inconsistencies.
- Responsiveness under heavy rendering workloads.

Ensure interaction remains responsive even when the GPU is under significant load.

---

## 08. WGSL Shader & Rendering Optimization Audit

Analyze all relevant WGSL shaders.

Inspect for:

- Expensive mathematical operations.
- Redundant calculations.
- Excessive trigonometric operations.
- Unnecessary texture sampling.
- Unnecessary branching.
- Thread divergence.
- Inefficient loops.
- Workgroup size inefficiencies.
- Poor memory access patterns.
- Buffer alignment issues.
- Unnecessary precision.
- Excessive register pressure, where assessable.
- Excessive overdraw.
- Fill-rate bottlenecks.
- Unnecessary synchronization.
- Unnecessary buffer copies.
- Excessive CPU-to-GPU data transfers.
- Inefficient uniform updates.
- Redundant bind group creation.
- Redundant pipeline creation.
- Inefficient compute dispatch dimensions.
- Unnecessary render target transitions.
- Excessive intermediate render textures.

Identify opportunities for:

- GPU-driven rendering.
- GPU-based particle simulation.
- Instancing.
- Batching.
- Resource pooling.
- Pipeline caching.
- Bind group reuse.
- Buffer reuse.
- Texture reuse.
- Efficient compute dispatching.
- Frustum culling, where applicable.
- Reduced overdraw.
- More efficient post-processing.
- Dynamic resolution scaling.
- Adaptive quality settings.

Do not introduce optimization techniques simply because they are theoretically faster.

Every proposed optimization must address an identified bottleneck and be validated through comparable measurements.

---

## 09. Browser Compatibility Testing

Test available desktop versions of:

- Google Chrome.
- Microsoft Edge.
- Mozilla Firefox.
- Apple Safari.
- Other relevant Chromium-based browsers, where practical.

Evaluate:

- WebGPU availability.
- Hardware acceleration.
- Supported WebGPU features.
- Adapter limits.
- Device limits.
- WGSL shader compatibility.
- Rendering consistency.
- Performance differences.
- Color rendering differences.
- Error handling.
- Device loss recovery.
- Browser-specific bugs.

Do not assume that all browsers expose identical WebGPU capabilities.

Identify unsupported environments and ensure the experience provides an appropriate fallback or informative error state.

Clearly distinguish actual browser test results from theoretical compatibility assessments.

---

## 10. Visual Quality & Creative Direction Protection

Performance optimization must not compromise the original creative direction of the Xmas experiment.

Preserve:

- Original artistic direction.
- Xmas atmosphere.
- Visual composition.
- Color palette.
- Lighting characteristics.
- Particle appearance.
- Snow behavior.
- Animation timing.
- Interaction behavior.
- Cinematic quality.
- Visual richness.
- Overall emotional experience.

Check for:

- Flickering.
- Particle popping.
- Z-fighting.
- Aliasing.
- Transparency artifacts.
- Incorrect blending.
- Lighting inconsistencies.
- Animation jitter.
- Resolution-dependent artifacts.
- Color inconsistencies.
- Tone-mapping inconsistencies.
- Banding.
- Clipping.
- Broken layouts.
- Ultrawide display issues.
- Incorrect aspect ratios.
- Visual discontinuities during transitions.

Capture before-and-after screenshots under comparable conditions.

Use deterministic seeds, fixed camera positions, and consistent animation timestamps where possible for visual regression testing.

Do not reduce particle counts, disable effects, reduce visual quality, or change the creative direction simply to achieve higher FPS.

Any visually significant compromise requires my explicit approval.

---

## 11. Desktop Performance Targets

Use the following as initial performance goals.

| Metric | Target |
|---|---|
| Standard desktop experience | 60+ FPS |
| High-end desktop experience | 120+ FPS where achievable |
| 60 FPS frame budget | 16.67 ms |
| 120 FPS frame budget | 8.33 ms |
| 144 FPS frame budget | 6.94 ms |
| 165 FPS frame budget | 6.06 ms |
| 240 FPS frame budget | 4.17 ms |
| 1% low FPS at 60 FPS target | 50+ FPS |
| P99 frame time at 60 FPS target | Below 25 ms |
| Main-thread long tasks during steady-state rendering | Minimize; ideally zero |
| Sustained memory growth | No unexplained growth |
| GPU resource leaks | Zero |
| WebGPU validation errors | Zero |
| Unhandled exceptions | Zero |
| Application crashes | Zero |
| Noticeable visual regressions | Zero |

These are initial performance targets, not assumed benchmark results.

Evaluate whether these targets are realistic for the actual rendering complexity and available hardware.

Prioritize consistent frame pacing and smooth interaction over inflated average FPS.

A stable 60 FPS experience is preferable to an inconsistent experience fluctuating between 40 and 120 FPS.

---

## 12. Adaptive Performance & Scalability Strategy

Evaluate whether the project would benefit from intelligent desktop performance scaling.

Consider:

- Automatic GPU capability detection.
- Dynamic rendering resolution.
- Adaptive device pixel ratio.
- Adaptive particle density.
- Adaptive compute workload.
- Adaptive post-processing quality.
- GPU workload budgeting.
- Frame-time-based quality adjustment.
- High-performance mode.
- High-quality mode.
- Automatic quality selection.

Any adaptive quality system must:

- Preserve the intended visual experience.
- Avoid noticeable quality fluctuations.
- Avoid sudden particle disappearance.
- Avoid frequent quality switching.
- Maintain consistent animation behavior.
- Respect user-selected quality settings.
- Recover gracefully when performance improves.

Recommend these systems when justified, but do not implement visually significant changes without approval.

---

## 13. Automated Benchmarking Infrastructure

Create a reusable desktop benchmark suite using appropriate tools, such as:

- Playwright.
- Chrome DevTools Protocol.
- Browser Performance APIs.
- PerformanceObserver.
- WebGPU timestamp queries.
- Browser tracing.
- Existing project-specific profiling tools.

Where appropriate, create a development-only benchmark mode containing:

- Real-time FPS counter.
- Frame-time graph.
- CPU timing.
- GPU timing.
- Memory monitoring.
- Particle counters.
- Instance counters.
- Draw call counters.
- Compute dispatch counters.
- Adjustable stress levels.
- Automated benchmark scenarios.
- Benchmark start and stop controls.
- JSON and CSV result exports.

Ensure profiling instrumentation does not unnecessarily affect production performance.

Benchmark requirements:

- Use consistent test conditions.
- Allow an initial warm-up period.
- Run short benchmark scenarios at least three times where practical.
- Separate cold-start and warmed-up results.
- Use consistent random seeds where applicable.
- Record test duration.
- Record viewport and rendering resolution.
- Record browser and hardware information.
- Document profiling overhead.
- Record whether the browser is hardware-accelerated.
- Avoid including warm-up frames in steady-state measurements.
- Avoid comparing incompatible environments without qualification.

Do not treat automated headless or software-rendered benchmarks as representative of real desktop GPU performance.

---

## 14. Regression Detection

Compare every subsequent stress test against both:

1. The original performance baseline.
2. The most recent previous benchmark.

Automatically identify:

- FPS regressions.
- Frame-time regressions.
- CPU performance regressions.
- GPU performance regressions.
- Memory consumption increases.
- Resource leaks.
- Loading performance regressions.
- Increased draw calls.
- Increased compute dispatches.
- Increased asset sizes.
- New browser compatibility issues.
- New validation errors.
- New console errors.
- Visual regressions.
- Interaction regressions.

Use the following initial regression thresholds:

| Metric | Warning | Critical |
|---|---|---|
| Average FPS decrease | 5% | 10% |
| 1% low FPS decrease | 5% | 15% |
| P95 frame-time increase | 10% | 20% |
| P99 frame-time increase | 10% | 25% |
| CPU frame-time increase | 10% | 20% |
| GPU frame-time increase | 10% | 20% |
| Memory consumption increase | 10% | 20% |
| Loading time increase | 10% | 25% |
| New WebGPU validation errors | Any | Persistent or rendering-breaking |
| Resource leaks | Suspected | Confirmed |
| Application crashes | Any | Any |
| Visual regressions | Minor | Significant |

Account for measurement variance before classifying a performance change as a confirmed regression.

When a regression is detected:

- Identify the affected system.
- Identify relevant code changes.
- Determine the likely root cause.
- Reference relevant files and line numbers.
- Explain the performance impact.
- Recommend the most effective fix.
- Estimate implementation complexity.
- Identify potential visual consequences.
- Specify how the fix should be validated.

---

## 15. Optimization Strategy & Execution Workflow

Follow this workflow:

1. Inspect and understand the project.
2. Verify the testing environment.
3. Verify actual GPU acceleration.
4. Establish baseline measurements.
5. Run desktop compatibility tests.
6. Run resolution scaling tests.
7. Run rendering stress tests.
8. Run interaction stress tests.
9. Run stability and endurance tests.
10. Identify and rank bottlenecks.
11. Identify visual and technical regressions.
12. Propose targeted optimizations.
13. Obtain approval before modifying production code.
14. Implement approved improvements.
15. Repeat identical benchmark scenarios.
16. Compare before-and-after results.
17. Verify visual consistency.
18. Document findings and remaining limitations.
19. Update benchmark history.
20. Produce the final report.

Prioritize optimizations based on:

- Measured performance impact.
- Stability improvement.
- Visual quality preservation.
- Implementation complexity.
- Regression risk.
- Long-term maintainability.

Do not blindly rewrite the architecture.

Do not introduce unnecessary dependencies.

Do not perform speculative optimization without evidence.

Do not modify production code without explicit authorization.

You may create development-only benchmarking scripts, profiling tools, test fixtures, and reports required to execute this workflow.

---

## 16. Final Stress Test Report

Produce a structured report after every execution.

### Executive Summary

Include:

- Overall project health.
- Production readiness.
- Primary performance bottleneck.
- Most significant technical risk.
- Most important optimization opportunity.
- Whether performance has improved or degraded since the previous test.

### Test Environment

Document:

- Test date and time.
- Git commit hash, where available.
- Branch name.
- Hardware specifications.
- Operating system.
- Browser version.
- GPU adapter information.
- Hardware acceleration status.
- Display configuration.
- Test configuration.
- Environmental limitations.

### Performance Overview

Provide a comparison table containing:

| Metric | Original Baseline | Previous Test | Current Test | Change | Status |
|---|---|---|---|---|---|

Include all available performance metrics.

### Detailed Results

Include:

- Frame performance analysis.
- CPU performance analysis.
- GPU performance analysis.
- Memory analysis.
- Loading performance.
- Resolution scaling results.
- Stress workload results.
- Browser compatibility matrix.
- Interaction testing results.
- Stability and endurance results.
- Shader analysis.
- Visual regression findings.
- Resource lifecycle analysis.
- Console errors and warnings.
- WebGPU validation errors.
- Identified bottlenecks.
- Remaining limitations.

### Issue Classification

Classify findings as:

- P0 — Critical failure, crash, severe resource leak, or unusable experience.
- P1 — Major performance, stability, compatibility, or visual issue.
- P2 — Moderate optimization opportunity.
- P3 — Minor improvement or technical refinement.

For each issue, include:

- Severity.
- Description.
- Evidence.
- Affected files.
- Relevant line numbers.
- Likely root cause.
- Recommended solution.
- Expected benefit.
- Implementation complexity.
- Potential risks.

### Production Readiness Score

Provide an overall production-readiness score out of 100 using:

| Category | Maximum Score |
|---|---|
| Rendering performance | 25 |
| Stability and reliability | 20 |
| GPU and CPU efficiency | 15 |
| Visual quality and integrity | 15 |
| Desktop scalability | 10 |
| Browser compatibility | 10 |
| Code quality and maintainability | 5 |
| Total | 100 |

Justify every category score.

Clearly disclose missing test coverage. Do not award unverified capabilities full marks.

### Final Verdict

Assign one of the following statuses:

- PASS — Meets the defined production requirements.
- PASS WITH WARNINGS — Generally ready, with documented non-critical issues.
- FAIL — Significant issues require attention.
- CRITICAL — Major instability or technical failures.
- INCONCLUSIVE — Insufficient reliable test coverage to determine readiness.

Conclude with the five highest-priority next actions.

---

## 17. Persistent Stress Test Command

Register the following as a persistent, reusable project-level command:

**[stress test]**

Whenever I type `[stress test]`, automatically execute the complete desktop stress testing, performance benchmarking, scalability assessment, stability assessment, and visual regression workflow defined in this document.

Treat `[stress test]` as an execution command, not a request for an explanation, theoretical analysis, or another testing plan.

Do not ask me to repeat these instructions.

Do not ask me to reconfirm the existing testing scope.

Do not merely describe what you intend to test. Execute the available tests and collect actual results.

On every execution:

- Inspect the latest version of the codebase.
- Identify changes made since the previous stress test.
- Identify the current Git commit, where available.
- Verify the current testing environment.
- Verify hardware acceleration.
- Run the complete available desktop benchmark suite.
- Run applicable stress and stability tests.
- Compare results against the original baseline.
- Compare results against the most recent previous test.
- Detect performance regressions.
- Detect memory leaks.
- Detect stability issues.
- Detect visual regressions.
- Identify newly introduced bottlenecks.
- Report improvements and degradations in absolute values and percentages.
- Update historical benchmark records.
- Generate a new timestamped report.
- Recommend prioritized fixes.
- Update the production-readiness score.
- Maintain the desktop-only scope.

If a test cannot be executed due to environmental limitations, unavailable hardware, browser restrictions, missing permissions, or technical constraints, explicitly document the reason and continue with the remaining available tests.

Never silently skip a test.

Never fabricate missing results.

---

## 18. Persistent Project Instructions & File Structure

Save this complete protocol in the project's persistent Claude instructions.

Update the project's `CLAUDE.md` to include the `[stress test]` command and reference the complete testing protocol.

Preserve all existing project instructions. Do not overwrite unrelated rules or documentation.

Maintain the following structure, adapting it to the existing project conventions if necessary:

```text
CLAUDE.md

docs/
    performance/
        STRESS_TEST_PROTOCOL.md

tests/
    performance/
        benchmarks/
        scenarios/
        profiling/
        visual-regression/
        configuration/

reports/
    stress-tests/
        baseline.json
        latest.json
        history.json
        YYYY-MM-DD_HH-mm-ss/
            report.md
            metrics.json
            metrics.csv
            environment.json
            screenshots/
            traces/
```

File responsibilities:

- `CLAUDE.md`: Persistent instructions and command registration.
- `STRESS_TEST_PROTOCOL.md`: Complete stress testing methodology.
- `baseline.json`: Original benchmark baseline.
- `latest.json`: Most recent benchmark results.
- `history.json`: Historical benchmark index and performance trends.
- `report.md`: Human-readable stress test report.
- `metrics.json`: Structured benchmark results.
- `metrics.csv`: Exportable performance data.
- `environment.json`: Hardware, browser, and test environment information.
- `screenshots/`: Visual regression evidence.
- `traces/`: Performance profiling evidence.

Never overwrite historical benchmark reports.

Never silently reset the original baseline.

Only reset the baseline when explicitly instructed by me.

If the testing environment changes significantly, create an additional environment-specific baseline while preserving previous records.

Keep benchmark infrastructure separate from production functionality wherever possible.

Ensure benchmark tools, debug overlays, and profiling instrumentation are not accidentally enabled in production builds.

---

## 19. Persistent Execution Rules

These rules apply to every future `[stress test]` execution:

1. Desktop only until explicitly instructed otherwise.
2. Preserve the original creative direction.
3. Prioritize real measurements over assumptions.
4. Never fabricate benchmark results.
5. Never claim unsupported hardware or browser coverage.
6. Never silently skip unavailable tests.
7. Never modify production code without authorization.
8. Never overwrite historical benchmark data.
9. Never silently reset the original baseline.
10. Never sacrifice visual quality simply to inflate FPS.
11. Always identify testing limitations.
12. Always compare against previous results.
13. Always provide actionable recommendations.
14. Always update benchmark history.
15. Always generate a final report.
16. Always distinguish confirmed findings from suspected issues.
17. Always prioritize consistent frame pacing and responsiveness.
18. Always protect system stability during extreme workloads.
19. Always verify that performance improvements do not introduce visual regressions.
20. Always treat `[stress test]` as a command to execute the workflow.

This protocol remains active throughout the project's development lifecycle, including future Claude Code sessions, until I explicitly modify or disable it.

---

## 20. Initial Execution Instructions

Begin immediately.

First, inspect the actual repository and understand the existing implementation.

Then:

1. Save this protocol into the project's persistent instructions.
2. Register the `[stress test]` command in `CLAUDE.md`.
3. Inspect the available hardware and browser environment.
4. Create the reusable benchmark infrastructure.
5. Launch the application.
6. Verify WebGPU hardware acceleration.
7. Establish the original performance baseline.
8. Execute the available desktop stress tests.
9. Collect actual measurements.
10. Generate the first complete stress test report.
11. Save all results and supporting evidence.
12. Present the findings and prioritized recommendations.

Do not stop after producing a testing plan.

Do not provide a purely theoretical audit.

Do not wait for additional instructions unless an essential permission, dependency, or environmental blocker prevents execution.

Be autonomous, thorough, critical, technically rigorous, and evidence-driven.

The ultimate goal is to deliver a premium Xmas WebGPU experience that feels effortless, fluid, immersive, visually rich, and technically refined across desktop environments.

**Desktop only. Mobile optimization is explicitly out of scope.**

**Register the command, persist the protocol, and execute the first [stress test] now.**