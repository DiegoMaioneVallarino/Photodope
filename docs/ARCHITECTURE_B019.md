# B019 — Temporal ROI & Frame Requests

## Scope

Product-neutral exact frame sample coverage and combined spatiotemporal dependency planning. No media decoding, playback, rendering or UI changes except release labels. No new third-party runtime dependencies.

## Frame grid

`@graphics/temporal-domain` exports `coverFrames(bounds, window)`, `FRAME_LIMITS`, `TemporalError`, and wire types. A window has exactly `clock`, `rate`, `origin`, `start`, `end`. The rate is positive rational frames per second; origin is the time of frame index zero. The window must lie inside the document's half-open time domain and use its exact clock. Sample instants are `origin + index / rate`; the included indices are `[ceil((start-origin)*rate), ceil((end-origin)*rate))`. BigInt intermediates avoid floating-point drift and unnecessary overflow before reduction. Indices are signed i64 decimal strings; the exclusive end must also fit i64. Negative indices are supported. Canonical rational wires retain the B007 i64 bounds. Unrepresentable sample instants fail explicitly. Coverage is immutable and detached. Empty coverage is valid for inspection, but sequence planning rejects it. A sample is an instant, not a shutter interval or media frame. No timecode formatting or drop-frame numbering is implied.

## Sequence planning

`planGraphFrames(graphText, signatureText, contractText, sequenceText, data={})` compiles once and constructs one dependency batch. The sequence envelope has exactly `node`, `port`, `request`, `temporal`, `mode`, `tileSize`. The request has `scale`, `quality`, `workingColor`, and `region` for region/tile modes only. Time comes exclusively from the temporal window. Modes: `region` (tight ROI), `frame` (full document bounds), `tiles` (canonical tile coverage and crop). `tileSize` is numeric in tiles mode and null otherwise. No silently ignored fields. Each frame's roots map to task IDs and spatial crop instructions. Frame-major then row-major root ordering; task order remains topological. Full-frame promotion and exact normalized dependency sharing apply across roots. Identical producer requests at the same exact instant may be shared between distinct output frames; different times never merge merely because their values happen to match. The B015 policy rejects temporal dependencies outside document bounds; no clamp, loop, or padding. Static input data is shared across the sequence; time-varying external input streams are not implemented. Each reachable node's animated parameters are sampled at its own dependency instant.

Provisional limits: 256 frames and 256 combined frame/tile roots, checked before constructing requests; existing global plan budgets of 4096 tasks, 32768 dependencies and 262144 binding entries. All roots use one batch. Multi-root batches remain inspection-only without single-root incremental engine provenance. No pixel execution, stitching, sequence encoding, frame cache or scheduler yet. Native scale and linear-sRGB remain required. Memory estimates are sums, not peak usage.

## Headless

`inspectFramePlan` exposes the adapter through the neutral facade. `plan-frames` uses bounded read-only CLI input and JSON output.

```cmd
npm run headless -- plan-frames fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/frame-request-v1.json fixtures/headless-data.json
```

Observed fixture: rate 30000/1001, origin 0, window [1001/1000,11011/10000), indices 30,31,32; ROI (100,100,128,128) and 128-pixel tiles. 3 frames, 12 roots, 48 tasks, 48 dependencies, 12 shared requests. A temporal-offset variant demonstrates exact producer sharing across adjacent frames.

## Validation and remaining gate

24 new Node tests including 150 generated rational windows, 301 cumulative Node tests, 26 Python structural cases, 21-package/38-file architecture scan, 14 neutral/21 CLI import closure, targeted strict TypeScript, schema check, recovery and incremental demos passed. UI source unchanged except release labels; no new browser test. Full npm install, Vite/React19 build, Rust/native parity, CI, lockfiles and Windows/user acceptance remain pending. B020 introduces the first actual CPU reference pixel evaluator.
