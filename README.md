# Photodope v0.59.0 — Textured Brush Tips & Procedural Masks

B059 / 216 · Parametric Painting: deterministic tip-local procedural coverage masks, preserving scatter, flow and source replay. Legacy sources remain compatible; existing UI unchanged.

## Update

Back up local work and preserve `.git/`. Copy the entire ZIP into the existing project root, comparing local modifications before replacing files. If upgrading directly from B001, move the old `src/` outside the repository first; canonical UI is in `products/photodope/desktop/src/`. Alternatively extract to a new folder. Node 22.16+ recommended.

```cmd
npm install && npm run gate:brush && npm run build && npm run dev
```

No new third-party runtime dependencies. Rust is optional for web preview. Native checks pending:

```cmd
npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe
```

## Headless reference host

```cmd
npm run headless -- capabilities
npm run headless -- validate fixtures/graph-document-v1.json
npm run headless -- compile-ir fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
npm run headless -- check-ports fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
npm run headless -- compile-compatible fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
npm run headless -- plan-operator fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json fixtures/operator-contracts-v1.json fixtures/operator-request-v1.json fixtures/headless-data.json
npm run headless -- plan-dependencies fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/dependency-request-v1.json fixtures/headless-data.json
npm run headless -- plan-tiles fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/dependency-request-v1.json 128 fixtures/headless-data.json
npm run headless -- plan-frames fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/frame-request-v1.json fixtures/headless-data.json
npm run headless -- sample fixtures/graph-document-v1.json 1 effectiveSize fixtures/headless-data.json
npm run headless -- resolve fixtures/headless-component.json fixtures/headless-instance.json
npm run headless -- recover-preview fixtures/headless-preview.jsonl
npm run headless -- verify-resource fixtures/graph-document-v1.json sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad fixtures/headless-resource.bin
```

JSON CLI (read-only except explicit render commands), product-neutral reference facade, explicit preview journal adapter, bounded file reads and static import-closure gate. No React required to execute these commands. `npm run demo:recovery` remains available. `compile-ir` lowers a validated document using an explicit data-only operator signature catalog. It produces deterministic typed topology, not executable code. `check-ports` reports exact type compatibility and required inputs (exit 2 for incompatibility); `compile-compatible` rejects incompatible graphs and emits checked, still non-executable IR. No implicit conversions. `plan-operator` resolves one selected output request into spatial and temporal input requests, sampled parameters and declared memory estimates. It is one-hop planning, not execution. `plan-dependencies` expands the complete reachable request DAG, deduplicates exact requests, promotes frame operators to full bounds, and emits topologically ordered tasks with consumer dependency links. See `docs/ARCHITECTURE_B016.md`. It does not render or cache pixels. Exact time now lives in the kernel with the existing public facade retained. See `docs/ARCHITECTURE_B015.md`. The CPU reference subset is now executable through render-cpu; the planning commands remain non-executable. No native transport, server, production persistence or visual redesign. See `docs/ARCHITECTURE_B012.md` for CLI exit codes and `docs/ARCHITECTURE_B013.md` for the IR contract; see `docs/ARCHITECTURE_B014.md` for compatibility policy and CLI diagnostics.

## Incremental evaluation

`npm run demo:incremental` runs a trusted synthetic byte-artifact evaluator over the diamond graph. It demonstrates cold, unchanged and partially invalidated generations. By default the engine retains only the last successful request DAG, compares local semantics and producer tokens, and rejects nonpure operators and serialized plans. This synthetic demo remains separate from the real CPU rendering path. See `docs/ARCHITECTURE_B017.md` for host obligations and provisional memory limits.

## Spatial planning

`plan-tiles` partitions a requested ROI into canonical tiles and emits one shared multi-root request DAG with a crop per tile. Native pixel scale, zero-anchored grid, default 256 pixels (explicit CLI size), powers of two 16–1024, at most 256 tiles. The fixture uses 128-pixel tiles and yields four roots and 16 unique tasks. Full-frame producers can be shared across roots. The B018 batch remains inspection-only; B021 adds sequential tile execution and a spatial cache. See `docs/ARCHITECTURE_B018.md`.

## Temporal planning

`plan-frames` selects exact rational sample instants in a half-open time window and plans tight regions, full frames or canonical tiles in one shared dependency batch. The fixture yields three frames at 30000/1001 fps, twelve roots and 48 tasks. Provisional limits: 256 frames and 256 combined roots. B019 planning itself does not render. B020–B022 add CPU rendering and exact-sample cache retention; no playback or decoding. See `docs/ARCHITECTURE_B019.md`.

## CPU reference rendering

```cmd
npm run headless -- render-cpu fixtures/cpu-graph-v1.json fixtures/cpu-request-v1.json cpu-render.png
```

The explicit command writes a new PNG (no overwrite). Five host-owned CPU operators: solid, gradient, checker, box blur and source-over. The fixture renders 640×384 pixels using six tasks. Internally packed premultiplied linear-sRGB RGBA Float32 LE; export converts to straight sRGB RGBA8. `CpuReferenceSession` reuses valid results from the last successful generation. Provisional limits: 524,288 pixels per artifact, radius 64, 32 MiB blur scratch, inherited incremental cache limits. No resource decoding, native/GPU rendering or UI integration. See `docs/ARCHITECTURE_B020.md`.

## Spatial cache and tiled CPU rendering

```cmd
npm run demo:spatial-cache
npm run headless -- render-cpu-tiles fixtures/cpu-graph-v1.json fixtures/cpu-request-v1.json 128 tiled.png
```

`CpuSpatialSession` retains exact request artifacts between renders and assembles canonical tiles. `IncrementalEngine` spatial retention is opt-in; trusted hosts can notify `invalidateRegion` before changing mutable source pixels. Cached reverse dependencies propagate dirty regions through halos. In the demo, 16 changed source pixels invalidate six of 96 task visits; edited tiles match cold evaluation byte-for-byte. No actual painting tool, disk cache or GPU yet. B022 adds temporal-range invalidation. Tile execution commits per tile, not atomically across a batch. See `docs/ARCHITECTURE_B021.md`.

## Temporal cache and invalidation

```cmd
npm run demo:temporal-cache
```

`IncrementalEngine.invalidateTimeRange` and `CpuSpatialSession.invalidateTimeRange` accept an exact rational half-open interval, explicit clock and optional spatial region. Cached producer-token dependencies propagate across times, halos and frame promotion. The four-frame CPU demo recomputes six of 96 task visits and matches a cold render byte-for-byte. Keyframe changes are detected by sampled values when requested, not by analytical interval inference. No disk cache, playback, atomic batch or GPU. See `docs/ARCHITECTURE_B022.md`.

## Validation

363 Node tests (21 new), 26 Python structural cases, 22-package/39-file boundary scan, 15 neutral/22 CLI module import closure, targeted strict TypeScript, temporal cache demo and disk recovery demo passed. UI source comparison passed; no new browser smoke run. Full npm install, React 19/Vite build, native compilation/conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.

### B023 — Scheduled CPU rendering

```cmd
npm run demo:scheduler
npm run headless -- render-cpu-scheduled fixtures/cpu-graph-v1.json fixtures/cpu-request-v1.json scheduled.png
```

`BackendCatalog` and `scheduleEvaluation` preflight exact operator versions, execution modes, backend capabilities and declared memory budgets. Ready tasks are prioritized by critical dependency depth, with deterministic task-ID tie breaks. `IncrementalEngine.run(plan,schedule)` routes tasks through the trusted evaluator and fingerprints the backend revision in cache identity. `CpuScheduledSession` executes the actual CPU reference backend; no GPU backend is registered. The demo produces identical pixels to the legacy reference, with 6/0, 0/6 and 2/4 evaluated/reused tasks. Default declared budget 128 MiB, CPU per-task declared budget 64 MiB; estimates are not physical memory reservations. Sequential single-region execution only. See `docs/ARCHITECTURE_B023.md`.


### B024 — Graph conformance gate

```cmd
npm run gate:graph
npm run --silent conformance:graph
```

The reproducible 48-case matrix compares the optimized CPU pipeline with an independent direct per-pixel oracle for the fixed six-node fixture, including ROI, tiles, scheduled execution, animated samples, cache reuse and incremental edits. 53 new tests; 440 cumulative Node tests and 26 optional Python structural cases passed. Observed maximum absolute channel error 0 (tolerance 2e-6). `tsconfig.reference.json` checks the non-UI reference packages strictly. CI is configured to run the gate before the frontend build. The recorded report is `docs/validation/B024-reference-report.json`; scope and limitations are in `docs/ARCHITECTURE_B024.md`. This is a reference-level gate, not native/GPU or full platform acceptance. No new runtime dependencies or UI changes beyond version labels.

### B025 — Native GPU device negotiation candidate

```cmd
cargo run -p graphics-native-probe -- --gpu-json > gpu-probe.json && ^
npm run inspect:gpu -- gpu-probe.json
```

The new product-neutral `graphics-gpu-device` Rust crate targets wgpu 0.19.4 and provides native adapter enumeration, capability preflight, device request fallback and a live device/queue session. The TypeScript `@graphics/gpu-device` package validates versioned diagnostic snapshots. Test the parser without hardware with `npm run inspect:gpu -- fixtures/gpu-probe-synthetic-v1.json`. A report never enables GPU execution; the existing CPU renderer remains active. Native compilation/device creation is unverified because Cargo is unavailable here. See `docs/ARCHITECTURE_B025.md` for provisional limits and acceptance steps. 465 cumulative Node tests and 26 optional Python cases passed; full native/platform acceptance remains pending.

### B026 — Native GPU surface & presentation candidate

```cmd
npm run test:gpu-surface
npm run demo:surface
```

The second command requires Cargo, a graphical desktop and compatible hardware. It opens a separate native winit window candidate, negotiates a surface-compatible wgpu device, configures an sRGB FIFO surface, and clears/presents it without pixel readback. The probe prints CPU-side acquisition/submit/present-call timings, not display latency. The TypeScript surface lifecycle model passed 26 tests; native compilation, actual presentation and the latency gate are still open. No GPU graph evaluation or React canvas integration. See `docs/ARCHITECTURE_B026.md`.

### B027 — GPU resource management candidate

```cmd
npm run demo:resources
npm run probe:resources
```

The first command exercises the TypeScript accounting model; the second requires Cargo and compatible GPU hardware. Exact-descriptor texture/buffer reuse, lease generations, pending quarantine, idle eviction, logical budgets and 256-byte row alignment are implemented. Native candidate allocates wgpu handles and conservatively waits for completion before reclaiming released resources. Host must submit all commands and unmap staging buffers before release; reused contents require initialization. Default logical pool budget 64 MiB, 1024 entries; not measured VRAM. 24 new Node tests, 515 cumulative Node tests, 26 Python cases, strict reference TS and graph conformance passed. Native code and five Rust tests remain uncompiled. No GPU graph dispatch or UI changes beyond version label. See `docs/ARCHITECTURE_B027.md`.

## GPU tile evaluation (B028)

`npm run demo:gpu-tile` compares 288 isolated model tasks to CPU reference results. `npm run probe:gpu-tile` invokes the native WGSL diagnostic on 48 tasks and compares readbacks. Requires Cargo and compatible hardware. Native compilation and execution are unverified here; CPU remains the only registered backend. See `docs/ARCHITECTURE_B028.md`.

## Full frame and sequence evaluation (B029)

```cmd
npm run demo:full-frame
npm run headless -- render-cpu-sequence fixtures/full-frame-graph-v1.json fixtures/full-frame-sequence-v1.json sequence-output
```

`cpu.global-mean@1` is the first full-frame CPU operator. `CpuFrameSession` schedules frame, region or tiled sequences using exact rational times, shared compilation and the existing incremental cache. The four-frame fixture matches tiled output byte-for-byte; PNG export writes a new directory and exact-time manifest. 23 new tests, 603 cumulative Node tests, 26 Python cases, strict reference TS, 48-case CPU conformance and B028 ABI-model regression passed. No new native GPU implementation; native and full platform acceptance remain pending. See `docs/ARCHITECTURE_B029.md` for limits and failure semantics.

## Persistent frame cache and proxies (B030)

```cmd
npm run demo:frame-cache
npm run headless -- render-cpu-cached-sequence fixtures/full-frame-graph-v1.json fixtures/full-frame-sequence-v1.json .frame-cache 2 preview-output
npm run headless -- render-cpu-cached-sequence fixtures/full-frame-graph-v1.json fixtures/full-frame-sequence-v1.json .frame-cache 2 preview-output-warm
```

Use a dedicated disposable cache directory and new output directories. Factor 1 = original, 2 = half dimensions, 4 = quarter dimensions. Proxies are post-render reductions, not lower-resolution graph evaluation. Cache records are keyed by canonical content and exact request, verified on read, bounded by logical disk budget and evicted by LRU. One cooperating owner at a time. A crash may leave a lock; inspect before removing it. See `docs/ARCHITECTURE_B030.md` and `docs/validation/B030-frame-cache-report.json`. No new third-party dependencies or UI changes except the version label. B031 preserves the fixed reference cache identity.


## Shared operator packages (B031)

```cmd
npm run headless -- list-operators reference
npm run headless -- list-operators extended
npm run headless -- render-cpu-packages extended fixtures/operator-package-graph-v1.json fixtures/operator-package-request-v1.json inverted.png
npm run demo:operator-library
```

The default six CPU operators are now composed from four versioned logical packages. The extended profile adds `color.invert@1` without editing the kernel. Host-selected static packages only, pure synchronous CPU evaluation; no dynamic loading, GPU dispatch or arbitrary-package persistent cache. Existing CPU sessions remain compatible. 48 B030 ROI digests, four frame digests and four cache keys matched. See `docs/ARCHITECTURE_B031.md` and `docs/validation/B031-operator-library-report.json`. Next B032 — Component Runtime & Typed Slots.

## Component runtime (B032)

```cmd
npm run demo:component-runtime
npm run headless -- materialize-component fixtures/headless-component.json fixtures/headless-instance.json
npm run headless -- render-component reference fixtures/component-runtime-definition-v1.json fixtures/component-runtime-amber-v1.json fixtures/component-runtime-request-v1.json amber.png
```

Standalone immutable graph specialization; numeric/color slots render through the existing CPU operator library. Image/clip slots replace resource references; text slots are explicit external input bindings. The CPU render command rejects external media/text rather than ignoring them. Output must be a new PNG path. Exact component revisions, optional fallback to original sources, resource descriptor conflict checks and sequential variant cache reuse. See `docs/ARCHITECTURE_B032.md` and `docs/validation/B032-component-runtime-report.json`. Next B033 — Component Instances & Constraints.


## Component instances and constraints (B033)

```cmd
npm run demo:component-instances
npm run headless -- render-component-scene reference fixtures/component-scene-library-v1.json fixtures/component-scene-v1.json new-scene.png
```

Immutable definition library with exact revision resolution and explicit follow upgrades. Flat CPU scene of component instances with fit/fill/native crop, anchor/focal alignment, opacity and source-over order. Native source resolution and nearest-neighbor placement, not nested graph expansion or responsive per-node constraints. The scene refuses unsupported media/text. See `docs/ARCHITECTURE_B033.md` and `docs/validation/B033-component-instances-report.json`. Next B034 — Minimal Paint Host.


## Experimental paint host (B034)

```cmd
npm run demo:paint-host -- new-paint.png
```

With Vite running, open `http://localhost:5173/?paint-host=1`. Pressure samples, stroke graph, CPU render on commit, undo/redo and cancel. See `docs/ARCHITECTURE_B034.md`.

## Experimental motion host (B035)

```cmd
npm run test:motion-host
npm run demo:motion-host -- new-motion-frames
```

With Vite running, open `http://localhost:5173/?motion-host=1`. Seek using the timeline, pause and click the preview to insert or replace a position key, play/pause, loop, undo/redo. The default Photodope workspace and paint-host route remain available. The demo writes 48 PNG frames to a new directory; omit the directory for report only. The motion host consumes the same shared operator library as the paint host, without importing Photodope. See `docs/ARCHITECTURE_B035.md` and `docs/validation/B035-motion-host-report.json`. Official Vite/React 19, query routing smoke and native GPU validation remain pending. Next B036 — Cross-product Rendering & API Smoke Test.

## Shared render exchange and branding (B036)

```cmd
npm run gate:runtime
npm run headless -- list-operators studio
npm run headless -- render-exchange fixtures/shared-render-paint-v1.json new-paint.png
npm run headless -- render-exchange fixtures/shared-render-motion-v1.json new-motion.png
```

Both product hosts and the neutral API share the fixed `studio` CPU profile. JSON exchange v1 returns metadata and detached pixel bytes in-process; the CLI writes an exclusive PNG. No network transport or arbitrary plugin execution. Graphite/silver/deep-blue glass and pointer-reactive blue controls are applied without changing workspace layout or artwork. See `docs/ARCHITECTURE_B036.md` and `docs/validation/B036-cross-product-report.json`. Phase 3 delivery complete; official Vite, native GPU and user acceptance remain pending. Next B037 — Canvas & Workspace.

## Canvas surface (B037)

In the existing Canvas workspace, click the `STATIC ARTWORK · UI PREVIEW` label to switch to `LIVE GRAPH · CPU · 320 × 192`. Click again to restore the reference artwork. The graph is a fixed three-stroke test composition, not the Aurora Flow preview document. The inspector, layer list and shader controls remain preview-only. Zoom is relative to the contained image, not native pixel magnification. Leaving Canvas resets the mode to reference.

```cmd
npm run test:canvas-surface
npm run demo:canvas-surface
npm run headless -- render-exchange fixtures/canvas-surface-exchange-v1.json new-canvas.png
```

The CPU surface presents detached RGBA8 sRGB pixels with native backing dimensions and CSS-only zoom. See `docs/ARCHITECTURE_B037.md` and `docs/validation/B037-canvas-surface-report.json`. Next B038 — viewport coordinates and navigation.

## Viewport & navigation (B038)

```cmd
npm run test:viewport
npm run demo:canvas-surface
```

Wheel zooms at the cursor; middle drag or Space+left drag pans; two touch pointers pinch and pan. Focus the viewport for arrows, +/- and Home. The existing radial reset restores the camera. Both reference and live modes use a fit-relative camera, 25–200%, with no document pixel changes. HUDs stay fixed. See `docs/ARCHITECTURE_B038.md` and `docs/validation/B038-viewport-report.json`.

## Canvas document & layer binding (B039)

Live Graph now binds the existing layer eye controls to three independent stroke branches and a solid base. Existing Undo/Redo restores visibility and pixels; adding/selecting empty layers has no pixel cost. The static reference, illustrative thumbnails and shader controls are unchanged. The model supports reordered stroke sources, but no reorder gesture or opacity/blend controls yet.

```cmd
npm run test:layers
npm run demo:layers
npm run headless -- render-exchange fixtures/canvas-layers-full-v1.json new-layers.png
```

See `docs/ARCHITECTURE_B039.md` and `docs/validation/B039-canvas-layers-report.json`.

## Layer stack operations (B040)

Drag a layer row to reorder, or use the up/down controls. Duplicate shares the immutable demo source but has independent opacity and visibility. Hold the delete control for 650 ms (pointer or keyboard) to remove a non-Base layer. Opacity previews on Live Graph and commits to history on release. Base is protected; the experimental stack is bounded to 20 layers. Four new semantic actions are included in the generated local API schema. The reference artwork and existing branding are unchanged.

```cmd
npm run test:layer-stack
npm run demo:layer-stack
```

See `docs/ARCHITECTURE_B040.md` and `docs/validation/B040-layer-stack-report.json`. The original layer contents are still fixed demo sources. Official Vite/React 19 and native acceptance remain pending.

## Layer transform (B041)

Switch to Live Graph, select a visible non-Base stroke layer, and select Transform. Drag the center, upper rotation handle or diagonal scale handle. The outline previews geometry; releasing commits one action and recomposes the real pixels. Escape cancels. Focus a handle for arrow keys (Shift: 10 units); Home or Reset transform restores identity. The pivot is the center of the full document, not the content bounds.

```cmd
npm run test:layer-transform
npm run demo:layer-transform
npm run headless -- render-exchange fixtures/canvas-transform-v1.json transformed.png
```

See `docs/ARCHITECTURE_B041.md` and `docs/validation/B041-layer-transform-report.json`. The new studio-only affine operator uses premultiplied bilinear sampling and a conservative full-input dependency. Existing reference/extended profiles and identity render keys remain unchanged. No arbitrary pivot, nonuniform scale, GPU execution, touch transform, live pixel preview while dragging or persistent layer documents yet.

## Canvas document lifecycle (B042)

Open the existing project menu (Aurora Flow). Save document requests a local `.canvas.json` download. Open document validates a file and stages it; hold the replacement button for 650 ms to apply, or cancel. New transparent canvas follows the same confirmation. The saved recipe references the versioned built-in source catalog and retains all current layer properties and preview parameters. Reopening resets session history and view; no autosave or arbitrary asset embedding. The initial workspace remains unchanged until a document is opened or created.

```cmd
npm run test:canvas-document
npm run demo:canvas-document
```

Try `fixtures/canvas-document-v1.json`. See `docs/ARCHITECTURE_B042.md` and `docs/validation/B042-canvas-document-report.json`.

## Spatial assistance (B043)

In Live Graph, select a visible stroke layer and Transform. Drag the central handle near document center, edges or grid intersections. Blue guides show the locked axes. Snap is enabled by default; focus any transform handle and press S to toggle it, G to show/hide the optional 16-document-pixel grid. Hold Shift during translation to bypass snap. Escape cancels. Entry/release thresholds are 6/10 CSS pixels at any zoom. Keyboard arrows remain unsnapped. Only the geometric draft changes during the drag; releasing commits the existing transform action. Preferences are local to the mounted overlay.

```cmd
npm run test:spatial-assistance
```

See `docs/ARCHITECTURE_B043.md` and `docs/validation/B043-spatial-assistance-report.json`. Pivot-only alignment, not actual content bounds or inter-layer snapping. No new API actions, document schema or renderer changes.

## Canvas & Workspace integration gate (B044)

```cmd
npm run gate:workspace
```

This runs all cumulative Node tests, the foundation, graph, runtime and workspace reference checks, strict reference TypeScript, generated schema drift, recovery and cross-product demos. The workspace demo exercises camera coordinates, snapping, affine transforms, layer operations, history, editable snapshots, API transaction equivalence, maximum stack and replacement conflicts. `npm run test:workspace-integration` and `npm run demo:workspace-integration` run the focused checks.

Open `fixtures/workspace-integration-v1.canvas.json` through the project menu to reproduce the composition saved in the auxiliary Chromium integration run. Its opaque RGBA8 output SHA-256 is recorded in the report. The browser test used an auxiliary React 18.2 mount, not the declared React 19/Vite build. No design, CSS, artwork, API schema or document format changes. The project build label is corrected.

See `docs/ARCHITECTURE_B044.md` and `docs/validation/B044-workspace-integration-report.json`. Phase 4 reference integration is complete; this is not a production or native acceptance gate. Phase 5 begins with normalized physical input samples.

## Physical input sample contracts (B045)

The new dependency-free `@graphics/physical-input` package normalizes mouse, pen and touch reports into immutable v1 samples and bounded single-contact traces. Pen Lab's existing Stroke Playground and Response Monitor now capture browser contact reports; the artwork is still static. Pressure is reported, not calibrated; browser fallback values are not proof of sensor capability.

```cmd
npm run test:physical-input
npm run demo:physical-input
```

See `docs/ARCHITECTURE_B045.md` and `docs/validation/B045-physical-input-report.json`. B046 will introduce pressure response and calibration.

## Pressure response and calibration (B046)

Open Pen Lab, draw a light-to-firm pen sweep in Stroke Playground, release, then choose **Use sweep** if a valid range was observed. The Pressure response slider maps 0/50/100 to gamma 0.5/1/2.5; Reset restores identity. Raw pressure, normalized pressure and response are shown separately. Mouse/touch pass through. Calibration is local to Pen Lab; it is not saved to the canvas document and does not yet drive painting.

```cmd
npm run test:pressure
npm run demo:pressure
```

See `docs/ARCHITECTURE_B046.md` and `docs/validation/B046-pressure-response-report.json`. Next B047: Tilt, Azimuth & Orientation.

## Pen orientation (B047)

Draw in Pen Lab Stroke Playground with a pen-capable browser. Tilt Response shows the reported orientation in top and side views, inclination from vertical, altitude from the surface, clockwise azimuth from +X, independent twist, and an illustrative constant-area ellipse. The existing Tilt preview slider still controls the document preview parameter; its dashed line is explicitly synthetic. No physical capability is inferred from browser defaults.

```cmd
npm run test:orientation
npm run demo:orientation
```

See `docs/ARCHITECTURE_B047.md` and `docs/validation/B047-orientation-report.json`. Next B048: Velocity & Acceleration.

## Gesture dynamics (B048)

`@graphics/physical-input/motion` estimates interval velocity, speed, heading, midpoint-based acceleration, signed speed rate and observed path length from B045 samples. Constant-memory streaming and deterministic replay use the same algorithm. Minimum interval 1 ms; missing derivatives are null, not zero. Units are surface-local CSS pixels and seconds, not physical distance. Pen Lab Response Monitor displays derived signals without changing the raw trace, artwork or document.

```cmd
npm run test:motion-input
npm run demo:motion-input --silent
```

See `docs/ARCHITECTURE_B048.md` and `docs/validation/B048-motion-input-report.json`. Next B049: Stroke Sampling & Resampling.


## Stroke resampling (B049)

`@graphics/physical-input/resampling` separates observed event density from spatial sample spacing. The streaming and replay APIs produce immutable regular points with interpolated raw pressure, time, unit direction and circular twist, plus source sequence brackets. Stationary events do not add regular points; the terminal is separate. Default spacing 8 CSS px, bounded 0.25–256, max 16384 points. Pen Lab displays count and tail distance; no painting or smoothing yet.

```cmd
npm run test:resampling
npm run demo:resampling --silent
```

See `docs/ARCHITECTURE_B049.md` and `docs/validation/B049-resampling-report.json`. Next B050: Stabilization & Smoothing.

## B050 — Stabilization

`npm run test:stabilization` and `npm run demo:stabilization` exercise the causal filter. Pen Lab overlays raw and stabilized paths on the existing playground; neither changes the canvas document. See `docs/ARCHITECTURE_B050.md`.

## Pen Lab telemetry (B051)

Draw a gesture, release, inspect samples in Response Monitor, then use Export trace. Open trace replays a local JSON record without changing the live document. `npm run test:telemetry` and `npm run demo:telemetry` exercise the neutral API. See `docs/ARCHITECTURE_B051.md` and `docs/PHYSICAL_INPUT_ACCEPTANCE.md`.

Inspect a saved record without UI: `npm run inspect:telemetry -- fixtures/telemetry-record-v1.json`.

## B052 integrated physical input

Run `npm run gate:physical-input` or `npm run demo:input-pipeline`. Open the opt-in `?paint-host=1` route to test default-profile physical gestures on the CPU paint host. Pen Lab still exports diagnostic JSON separately. See `docs/ARCHITECTURE_B052.md` and `docs/PHYSICAL_INPUT_ACCEPTANCE.md`.

### B053
Declarative brush evaluator: `npm run test:brush`. See `docs/ARCHITECTURE_B053.md`.

## B054 — Parametric Stroke Sampling
`npm run test:deposition` and `npm run demo:deposition`: immutable geometric brush deposits from completed physical traces. Example definition: `fixtures/parametric-brush-v1.json`. The `size` channel is an area-equivalent radius in surface-local CSS pixels. The regular spatial lattice does not append a residual terminal deposit; the terminal is retained separately. This is geometry, not rasterized paint. See `docs/ARCHITECTURE_B054.md`.

## B055 — Brush Tip Rasterization
`npm run test:brush-tip` and `npm run demo:brush-tip` validate elliptical tip coverage, hardness, rotation, premultiplied compositing, region consistency and cache reuse. Render the hand-authored example with `npm run headless -- render-exchange fixtures/brush-tip-exchange-v1.json new-brush-tips.png`. The studio profile has ten operators; reference and extended profiles are unchanged. No automatic physical-deposit lowering or UI changes yet. See `docs/ARCHITECTURE_B055.md`.

## B056 — Parametric stroke graph

`npm run test:parametric-stroke` and `npm run demo:parametric-stroke` exercise source-preserving lowering and rebrushing. Render `fixtures/parametric-stroke-original-v1.json` or `fixtures/parametric-stroke-edited-v1.json` with `npm run headless -- render-exchange <exchange.json> <new-output.png>`. See `docs/ARCHITECTURE_B056.md` for limits and scope.

## Deterministic brush scatter (B058)

Optional versioned `scatter` profile on the parametric stroke source. `npm run test:scatter` and `npm run demo:scatter` validate deterministic geometry and CPU rendering. `npm run demo:scatter -- scatter-example` exports three render exchange JSON files. See `fixtures/brush-scatter-v1.json` and `docs/ARCHITECTURE_B058.md`. No new dependencies or UI controls.

## Procedural brush masks (B059)

Optional versioned `texture` on a parametric stroke source selects `stroke.textured-tip@1` in the fixed studio CPU profile. Four mask families, bounded frequency, attenuation and explicit uint32 seed. `npm run test:textured-tip`, `npm run demo:textured-tip -- new-prefix`, and `npm run gate:brush`. See `fixtures/brush-texture-v1.json` and `docs/ARCHITECTURE_B059.md`. No new dependencies or UI changes.
