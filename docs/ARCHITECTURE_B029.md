# B029 — Full Frame Evaluation

Status: CPU reference execution delivered; native/GPU acceptance remains open. This build adds no new GPU shader or native execution path.

## Mixed spatial modes

`cpu.global-mean@1` is a trusted pure frame-mode operator. Its input rule is `full`; the existing dependency planner promotes its output to document bounds at the exact requested time. It averages all four premultiplied linear-sRGB Float32 channels using JavaScript Float64 sums and fills the entire output image with the average. This is a global reduction diagnostic/creative primitive, not histogram analysis or auto-exposure. The result is an image, so existing tile-mode compositing can consume a crop of it. The fixed CPU catalog now contains six operators; the B028 GPU diagnostic remains restricted to its original five. `CpuScheduledSession` now advertises both CPU modes. Legacy single-region sessions return the produced extent (possibly promoted); tiled and sequence sessions explicitly crop to the requested extent.

## Sequence execution

`planGraphFrameEvaluations` shares the validated document compilation, parameter sampler and exact frame grid with `planGraphFrames`. It constructs trusted single-root plans in frame-major, tile-row-major order. Serialized and inspection-only batch plans remain non-executable. Each root is scheduled through B023 and evaluated by B017; the existing bounded exact-request cache reuses frame producers between tiles and exact samples between calls. `CpuFrameSession.render(graphText,sequenceText,options?,data?)` supports `frame`, `region` and `tiles` modes using the B019 sequence envelope. It returns detached pixel buffers, exact rational frame indices/times, requested region, per-root produced extent/crop/trace and aggregate task counts. Cache invalidation methods delegate to B021/B022. Global source changes can invalidate consumers outside the dirty ROI, but only at matching producer times (plus any actual temporal dependents).

All schedules are preflighted before execution. Each root commits independently; a later runtime failure may leave earlier roots cached. No sequence-wide atomic transaction or parallel execution. Limits: existing 256 combined roots, 4096 aggregate task visits and 32768 aggregate dependency visits; 524288 pixels per output or task; 64 MiB assembled sequence outputs; 64 MiB maximum retained cache; default 128 MiB declared per-root scheduler budget. These are separate logical limits, not a process memory bound. CPU blur scratch limits still apply. Large global operators cannot yet be decomposed into streamed reductions. No HD/4K guarantee, proxy generation, video decode, playback, GPU full-frame execution or disk cache. Native scale only.

## Export

`npm run headless -- render-cpu-sequence fixtures/full-frame-graph-v1.json fixtures/full-frame-sequence-v1.json sequence-output` exports PNG RGBA8 sRGB frames in a new directory, with a manifest written last containing rational timestamps and ordinal filenames. Existing paths are not overwritten. If I/O fails after directory creation, partial files may remain; absence of a completed manifest indicates incomplete export. No video encoder or audio.

## Validation

`npm run demo:full-frame` renders four 96x64 frames at 2 fps (0, 1/2, 1, 3/2 seconds) with negative document origin. Full frame: 16 evaluated tasks; unchanged: 16 reused; tiled: 48 roots, 104 evaluated/88 reused task visits, byte-identical outputs. Global-only tiled: 8 evaluated/88 reused task visits. A simulated one-pixel dirty notification at frame 1 invalidates three tasks, with 13 reused. Source pixels are unchanged in this notification demo. The 23 new tests also check analytical averages, transparent inputs, animated values, crops, cache isolation, budgets, provenance and CLI export. Recorded report: `docs/validation/B029-full-frame-report.json`.

Acceptance: `npm run gate:graph`, `npm run demo:full-frame`, `npm run demo:gpu-tile`; native `cargo test --workspace` and hardware probes remain pending from B025–B028. Full npm install, Vite, Chromium, Windows and user acceptance still open. UI unchanged except version/build label (corrected stale B025 label). Next B030 — Proxy & Disk Frame Cache.
