# Development progress

## v0.1.0 — B001 / 216

Status: frontend candidate delivered; pending local build and user visual approval. 1 / 216 = 0.46% planned build count once accepted, not a measure of feature completion.

### Implemented in this candidate
- [x] Modular React/TS shell and local state reducer.
- [x] Reusable glass controls, design tokens, local SVG icons, reduced-motion CSS.
- [x] Canvas, Components, Dojo, Pen Lab, Brush Lab and Shader Lab preview workspaces.
- [x] Command palette, local history, layer metadata controls, preview zoom.
- [x] Explicit unavailable engine bridge and documentation.
- [x] Offline transpilation and Chromium interaction smoke test.
- [ ] Actual npm dependency installation and `npm run build` on target project.
- [ ] User acceptance of visual fidelity, spacing, blur and ergonomics.
- [ ] Physical Rust/TS platform workspace and dependency governance (pending integration; B002).

### Manual acceptance checklist
1. Open the app at desktop resolution and compare with approved visual references.
2. Switch Canvas / Dojo / Pen Lab / Brush Lab. Open Components via the dock and Shader Lab via the contextual bar.
3. Change Size or Flow and verify mirrored values. Add a layer, hide/show its metadata flag, undo and redo.
4. Ctrl+K, search Components, Enter. Escape closes the palette. Tab navigation shows focus.
5. Verify static preview labels, no fake telemetry, and no claims of native rendering.
6. Run `npm run build` in the target project. Record errors before accepting B001.

### Next build
B002 — Package Boundaries & Dependency Governance. Establish the physical platform layout and dependency checks, formalize the visual component library without changing the approved design. Do not advance until B001 has been reviewed.

## v0.2.0 — B002 / 216

Status: candidate delivered; user indicated continuation after B001, but target build verification has not been reported. 2 / 216 = 0.93% planned build count after acceptance.

- [x] Physical npm workspace and canonical product source location.
- [x] Shared Flowfeel package (five existing primitives and three style sheets), unchanged visual design.
- [x] Product-neutral unavailable bridge package.
- [x] Native Cargo workspace with kernel, operator scaffold and independent probe source.
- [x] Dependency policy, AST-based JS/TS checks and native metadata checker source.
- [x] CI workflow for Windows/Linux.
- [x] Seven policy tests, actual source scan (18 files), two negative source probes, offline transpilation (12 modules), Chromium UI smoke test.
- [ ] Full npm install, React 19 typecheck and Vite production build on target machine.
- [ ] Cargo metadata, compilation, native unit tests and probe execution.
- [ ] CI execution and lockfile generation.

Acceptance: run `npm install && npm test && npm run build`; verify all six workspaces and the v0.2.0 footer. If Rust is available, run `npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe`. Record failures before declaring B002 fully accepted. The native probe must not import a product.

Next: B003 — Universal Action Registry.

## v0.3.0 — B003 / 216

Status: candidate delivered; user explicitly requested continuing development and deferring local acceptance tests. 3 / 216 = 1.39% of planned builds delivered, not feature completion. B001/B002 target checks remain pending.

- [x] Shared, product-neutral action registry with immutable descriptors, payload validation, registration checks and source metadata.
- [x] 17 named preview actions; all existing shared reducer dispatch paths migrated. Ten existing palette entries generated from descriptors; undo/redo keyboard shortcuts use the registry.
- [x] Pure preview state transitions, deterministic session-local layer IDs, bounded undo/redo and no arbitrary patch action exposed.
- [x] 10 action tests and 7 inherited boundary tests passed; actual import scan passed (5 packages, 21 files).
- [x] Strict TypeScript check of registry and product action/state modules; offline transpilation of 15 modules and Chromium smoke test with React 18.2.
- [ ] Full npm installation, React 19/Vite build, native compilation, CI and user acceptance on target hardware (deferred).
- [ ] Persistent operations, actor identity, remote API, native execution, real rendering and gesture/macro adapters (later builds).

Acceptance: run `npm install && npm test && npm run build`, then exercise navigation, palette, parameters, layer creation/visibility/selection and undo/redo. Compare visual shell to B002. Keep earlier acceptance checklist and pending native checks. Next B004 — Public API Schema & Type Contracts.

## v0.4.0 — B004 / 216

Status: candidate delivered, local acceptance deferred. 4 / 216 = 1.85% of planned builds delivered, not feature completion.

- [x] Neutral API contracts package and transport-independent v1 envelope, error codes and request validation.
- [x] Four deterministic generated artifacts for all 17 existing preview actions; schema drift check integrated into test/build scripts.
- [x] Shared payload validator reused, Unicode code point length aligned with JSON Schema.
- [x] 27 Node tests (7 boundaries, 10 actions, 10 contracts), 6-package/22-file source scan, 19 independent Python JSON Schema fixture checks, targeted strict TypeScript check.
- [x] UI markup, styles and artwork unchanged from B003; version label updated.
- [ ] Full npm install, React 19/Vite build, Cargo compilation, CI, lockfiles and target acceptance remain deferred. No native transport, server, SDK, authorization, operation persistence or real graphics execution.

Acceptance: run `npm install && npm test && npm run build`; optional `python examples/api-contracts/validate.py` with jsonschema installed. Verify no schema drift and unchanged shell. Next B005 — Semantic Operation Engine.

## v0.5.0 — B005 / 216

Status: cumulative candidate delivered; local acceptance deferred at user's request. 5 / 216 = 2.31% of planned builds delivered, not feature completion.

- [x] Shared semantic operation engine with versioned action records, detached immutable before/after snapshots, bounded history and monotonic session-local operation sequences.
- [x] All 11 document actions routed through common commit path; workspace actions stay outside history; undo/redo use the same operation records and preserve allocation counters.
- [x] Deterministic replay helper for complete ordered invocation sequences, including undo/redo; validation rejection returns original state and failing index.
- [x] Explicit directed dependency policy for the new package; no new third-party runtime dependencies; 17 public action schemas unchanged.
- [x] 38 Node tests (7 boundaries, 10 actions, 10 contracts, 11 operations), 7-package/23-file source scan, 19 Python JSON Schema fixtures and targeted strict TypeScript check passed.
- [x] Offline transpilation of 16 modules and Chromium smoke test with React 18.2 passed. Canvas screenshot compared to B003: only footer version area differs. UI markup/styles/assets unchanged from B004.
- [ ] Full npm installation, React 19/Vite production build, Cargo compilation, CI, lockfiles and target acceptance remain deferred.
- [ ] Real graphics execution, durable journal, actor/source provenance, multi-action transactions, branch history, macro UI and gesture grouping remain future work. Snapshot storage is limited to preview metadata.

Acceptance: run `npm install && npm test && npm run build`; exercise layer creation, undo/redo, workspace navigation, parameter editing and history. Next B006 — Transactions, Actors & Causality.

## v0.6.0 — B006 / 216

Status: cumulative candidate delivered; user acceptance deferred. 6 / 216 = 2.78% planned builds delivered, not feature completion. Phase 1: 6 / 12.

- [x] Trusted host actor context and per-action source provenance; public v1 action schemas unchanged.
- [x] Atomic local transactions (1–256 reversible document actions), detached staging, structured rejection, grouped undo/redo, monotonic IDs and local revision conflict checks.
- [x] Active causal parent including history eviction and branching; undo/redo preserve original commit provenance and allocation counters.
- [x] 50 Node tests (including 12 new transaction tests), 19 Python schema fixtures, 7-package/23-file boundary scan, strict targeted TypeScript check, offline Chromium interaction smoke test (React 18.2, 16 transpiled modules).
- [x] No UI design changes; version label updated.
- [ ] Full npm install, React 19/Vite production build, Cargo, CI, lockfiles and target acceptance deferred. No actual graphics engine, authenticated identity, remote transactions, distributed causality, durable journal or transaction UI.

Acceptance: `npm install && npm test && npm run build`; review existing UI navigation/history and transaction tests. Next B007 — Rational Time & Temporal Domains.

## v0.7.0 — B007 / 216

Status: cumulative candidate delivered; local acceptance deferred. 7 / 216 = 3.24% planned builds delivered, not feature completion. Phase 1: 7 / 12.

- [x] Exact rational arithmetic, frame rate conversion with explicit rounding, six domain kinds, time points, half-open ranges and affine clock mapping in a neutral TS package.
- [x] Native Rust counterpart source and unit tests; 14 shared conformance vectors. Native execution pending (Cargo unavailable).
- [x] 61 Node tests (11 new temporal tests), 19 Python JSON Schema fixtures, 8-package/24-file boundary scan, strict temporal TypeScript check, offline Chromium shell smoke test.
- [x] No visual design changes; version label updated and inherited incorrect B005 build number corrected.
- [ ] Full npm installation, React 19/Vite build, native compilation and conformance, CI, lockfiles and target acceptance deferred. No timeline, actual playback clock, media decoding, timecode, native transport or rendering.

Acceptance: `npm install && npm test && npm run build`; `npm run check:native && cargo test --workspace` on Rust-enabled host. Next B008 — Animatable Parameter System.

## v0.8.0 — B008 / 216

Status: cumulative candidate delivered; local acceptance deferred. 8 / 216 = 3.70% planned builds delivered, not feature completion. Phase 1: 8 / 12.

- [x] Product-neutral typed parameter definitions, five source kinds, three interpolation modes, exact keyframe ordering and wide time differences.
- [x] Immutable reference evaluator, validated scalar expression AST, typed bindings, explicit data snapshots, dependency ordering, cycle rejection and bounded complexity.
- [x] JSON fixture exercising all five source kinds; 17 new parameter tests, 78 cumulative Node tests, 19 Python schema fixtures, 9-package/25-file boundary scan and strict targeted TS check passed.
- [x] UI markup/styles/assets unchanged except version label; 17 public action contracts unchanged. Offline Chromium smoke test (React 18.2, 16 transpiled UI modules) passed; Canvas screenshot difference confined to footer label.
- [ ] Native Rust parameter evaluator and TS/native conformance deferred to native graph/operator integration. No keyframe editor, live input adapter, actual brush rendering, persistence or cross-request cache yet.
- [ ] Full npm install, React 19/Vite production build, native compilation, CI, lockfiles and target acceptance remain deferred.

Acceptance: `npm install && npm test && npm run build`; run native checks on Rust-enabled host. See `ARCHITECTURE_B008.md`. Next B009 — Open Graph Document Format.

## v0.9.0 — B009 / 216

Status: cumulative candidate delivered; local acceptance deferred. 9 / 216 = 4.17% planned builds delivered, not feature completion. Phase 1: 9 / 12.

- [x] Product-neutral versioned graph document codec, stable JSON serialization, immutable validated documents, spatial and temporal domains, parameter integration, resource descriptors, named outputs and namespaced extensions.
- [x] Structural graph validation (unique IDs, existing references, single input edge per destination port, instantaneous cycle rejection), bounded JSON complexity and explicit unsupported-version rejection. Unknown operators/extensions remain inert.
- [x] Structural JSON Schema and example fixture; 15 new Node tests, 93 cumulative Node tests, 26 Python schema cases (19 API + 7 graph), 10-package/26-file boundary scan and targeted strict TS check passed.
- [x] No UI design changes; offline Chromium smoke test with React 18.2 (16 UI modules) passed; Canvas diff confined to footer label. Public action schemas unchanged.
- [ ] Native codec, typed operator/port validation, blob storage/hash verification, archive packaging, migrations, save/open UI, actual rendering and cross-language canonical encoding pending. JSON duplicate member names currently follow JSON.parse last-wins semantics.
- [ ] Full npm install, React 19/Vite production build, native compilation, CI, lockfiles and target acceptance remain deferred.

Acceptance: `npm install && npm test && npm run build`; optional `python examples/graph-document/validate.py` (jsonschema). Next B010 — Component & Slot Contracts.

## v0.10.0 — B010 / 216

Status: cumulative candidate delivered; local acceptance deferred. 10 / 216 = 4.63% planned builds delivered, not feature completion. Phase 1: 10 / 12.

- [x] Product-neutral component and instance contracts with embedded graph, five slot kinds, typed targets, default/required values, revision references and override resolution.
- [x] Immutable validated definitions and instances, deterministic JSON codec, explicit layout metadata, duplicate target and incompatible type rejection, bounded complexity. `follow` remains an inert upgrade preference.
- [x] Two-instance fixture and 18 new Node tests; 111 cumulative Node tests, 26 inherited Python schema cases, 11-package/27-file boundary scan and targeted strict TS check passed.
- [x] No UI design changes; footer and stale HTML title version updated. Public action schemas unchanged. Offline Chromium smoke test (16 transpiled UI modules, React 18.2) passed; Canvas diff confined to footer label.
- [ ] No component graph expansion, operator port validation, actual resource verification, layout solver, nested components, batch import, upgrade/migration, external component JSON Schema or native component runtime. B032/B033 will materialize bindings.
- [ ] Full npm install, React 19/Vite production build, native compilation, CI, lockfiles and target acceptance remain deferred.

Acceptance: `npm install && npm test && npm run build`; review `fixtures/component-contract-v1.json` and `docs/ARCHITECTURE_B010.md`. Next B011 — Journal, Recovery & Resource Identity.

## v0.11.0 — B011 / 216

Status: cumulative candidate delivered; local acceptance deferred. 11 / 216 = 5.09% planned builds delivered, not feature completion. Phase 1: 11 / 12.

- [x] Portable append-only journal with versioned hash chain, deterministic replay, full-state checkpoints, verified prefix recovery, strict UTF-8 byte recovery and explicit corruption/truncation results.
- [x] Preview adapter reuses B003/B005/B006 action and transaction semantics, checks action versions/revisions, replays undo/redo and preserves allocation counters. No React integration or autosave yet.
- [x] SHA-256 content identity, bounded in-memory deduplication, defensive byte copies, resource manifest verification; isolated disk round-trip demo with interrupted final record and blob verification.
- [x] 18 new Node tests; 129 cumulative Node tests, 26 inherited Python schema cases, 12-package/29-file boundary scan, unchanged action schemas, targeted strict TS check and disk demo passed.
- [x] UI source unchanged except version labels; no new browser smoke run in B011.
- [ ] Production file store, crash-consistent commits, autosave, arbitrary graph journal adapter, checkpoint acceleration/compaction, external committed head, native parity and resource GC pending. Hashes are not authentication.
- [ ] Full npm install, React 19/Vite production build, native compilation, CI, lockfiles and target acceptance remain deferred.

Acceptance: `npm install && npm test && npm run demo:recovery && npm run build`. Next B012 — Headless Foundation & Architecture Gate.

## v0.12.0 — B012 / 216

Status: cumulative candidate delivered; TypeScript reference architecture gate passed; full platform acceptance deferred. 12 / 216 = 5.56% planned builds delivered, not feature completion. Phase 1: 12 / 12 delivered.

- [x] Neutral headless reference facade for structural document inspection, rational parameter sampling, slot resolution, generic journal recovery and resource verification.
- [x] Read-only Node CLI with bounded regular-file reads, strict UTF-8, JSON results, explicit exit statuses and trusted preview adapter; standalone sample fixtures including a synthetic recoverable journal.
- [x] Static import closure gate (6 neutral modules, 13 CLI modules), no UI/React dependencies in either closure; negative Flowfeel import probe rejected. CI wired to reference gate.
- [x] 17 new Node tests, 146 cumulative Node tests, 26 inherited Python schema cases, 13-package/30-file boundary scan, targeted strict TS and disk recovery demo passed. Public action schema drift check passed.
- [x] UI source unchanged except version labels; no new Chromium run in B012.
- [ ] Full npm install, React 19/Vite production build, native compilation and temporal conformance, native boundaries, CI execution, lockfiles and Windows/user acceptance remain deferred. No native renderer, server, arbitrary graph execution, component materialization or production autosave.

Reference acceptance: `npm run gate:foundation`; full platform acceptance requires `npm install && npm run gate:foundation && npm run build` and `npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe` on a Rust-enabled host. See `ARCHITECTURE_B012.md`. Next B013 — Typed Graph IR.

## v0.13.0 — B013 / 216

Status: cumulative candidate delivered; local acceptance deferred. 13 / 216 = 6.02% planned builds delivered, not feature completion. Phase 2: 1 / 12.

- [x] Dependency-free TypeScript kernel IR and explicit versioned operator signature catalog, seven coarse port kinds, dense topological indices, deterministic immutable lowering, direction-aware port resolution and named outputs.
- [x] Document-to-IR adapter retains validated source document and references; headless `compile-ir` command accepts explicit signature JSON. No plugin loading or execution. IR explicitly marks compatibility unchecked and non-executable.
- [x] 20 new Node tests, 166 cumulative Node tests, 26 Python schema cases, 15-package/32-file boundary scan, 8 neutral/15 CLI module import closure, targeted strict TS check, schema drift check and disk recovery demo passed.
- [x] UI source unchanged except version labels; no new Chromium run in B013.
- [ ] B014 port compatibility/required-input rules, B015 operator contracts, dependency planning, evaluation, native IR/conformance, full npm install, React 19/Vite production build, native compilation, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run build`; inspect fixture via `npm run headless -- compile-ir fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json`. See `ARCHITECTURE_B013.md`. Next B014 — Node & Port Compatibility.

## v0.14.0 — B014 / 216

Status: cumulative candidate delivered; local acceptance deferred. 14 / 216 = 6.48% planned builds delivered, not feature completion. Phase 2: 2 / 12.

- [x] Exact nominal port compatibility and vector dimensions; input signatures normalize required/optional metadata (legacy inputs required); no implicit conversion or default value.
- [x] Deterministic named diagnostics, strict compatible IR boundary, non-mutating connection preflight for type/occupancy/cycle; structural editing IR retained. Neither IR is executable.
- [x] Headless `check-ports` and `compile-compatible`, incompatible signature fixture, 20 new Node tests (81 type combinations within matrix test), 186 cumulative Node tests, 26 Python schema cases, 15-package/32-file boundary scan, 8 neutral/15 CLI import closure, targeted strict TS, schema drift check and disk recovery demo passed.
- [x] UI source unchanged except version labels; no new Chromium run.
- [ ] Explicit converter implementations, finer image/geometry types, parameter/resource binding compatibility, executable operator contracts, native IR/conformance, full npm install, React 19/Vite build, native compilation, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run build`; inspect `npm run headless -- check-ports fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json`. See `ARCHITECTURE_B014.md`. Next B015 — Spatiotemporal Operator Contract.

## v0.15.0 — B015 / 216

Status: cumulative reference candidate delivered; local acceptance deferred. 15 / 216 = 6.94% planned builds delivered, not feature completion. Phase 2: 3 / 12.

- [x] Versioned data-only operator contracts, signature coverage, exact parameter/resource slots, declared tile/frame, determinism, backend and local memory metadata.
- [x] One-hop required input planning with same/full/halo regions, exact rational temporal offsets, clipped spatial bounds and explicit temporal rejection. Exact time implementation moved to kernel with public facade retained.
- [x] Strict graph adapter and headless `plan-operator`; example animated blur requests 158×158 input for 128×128 output at radius 15. No rendering.
- [x] 22 new Node tests, 208 cumulative Node tests, 26 Python structural cases, boundary and headless import closure checks, targeted strict TS and disk recovery demo passed. UI unchanged except version labels; no new browser run.
- [ ] Recursive dependency resolution, per-node extents/clocks, arbitrary scales, additional color spaces, native parity, actual CPU/GPU implementations, full npm install, Vite build, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run build`; see `ARCHITECTURE_B015.md`. Next B016 — Dependency Resolution.

## v0.16.0 — B016 / 216

Status: cumulative reference candidate delivered; local acceptance deferred. 16 / 216 = 7.41% planned builds delivered, not feature completion. Phase 2: 4 / 12.

- [x] Neutral iterative dependency planner expands all reachable operator requests, samples per-task bindings, deduplicates exact requests and emits immutable topologically ordered task IDs and dependency links.
- [x] Frame-mode promotion preserves consumer crops; rational times and cumulative halos propagate upstream; explicit task/dependency/binding budgets; exact aggregate declared memory (not peak memory). Nonpure tasks remain non-executable.
- [x] Shared graph adapter and `plan-dependencies` CLI, diamond fixture with four tasks and one shared source request; B015 one-hop command retained.
- [x] 23 new Node tests, 231 cumulative Node tests, 26 Python structural cases, 18-package/35-file boundary scan, 11 neutral/18 CLI import closure, targeted strict TS, schema drift check and disk recovery demo passed. UI unchanged except version labels; no new browser run.
- [ ] Incremental execution/invalidation, overlapping-region reuse, actual pixel evaluation, native parity, full npm install, Vite build, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run build`; see `ARCHITECTURE_B016.md`. Next B017 — Incremental Evaluation Engine.

## v0.17.0 — B017 / 216

Status: cumulative reference candidate delivered; local acceptance deferred. 17 / 216 = 7.87% planned builds delivered, not feature completion. Phase 2: 5 / 12.

- [x] Neutral incremental engine with trusted synchronous artifact evaluator, stable task identity, sampled local semantics, contract/signature comparison, transitive dependency tokens, atomic generation publication, detached byte buffers, bounded retained cache and diagnostic trace.
- [x] In-process planner provenance and rejection of serialized plans/nonpure operators; headless facade exposes the engine. Synthetic diamond demo proves 4/0, 0/4 and 2/2 evaluated/reused counts; incremental vs cold equivalence tests.
- [x] 25 new Node tests, 256 cumulative Node tests, 26 Python structural cases, 19-package/36-file boundary scan, 12 neutral/19 CLI import closure, targeted strict TS, schema drift check, disk recovery demo and incremental demo passed. UI unchanged except version labels; no new browser run.
- [ ] Actual pixel evaluation, resource loading and verification by renderer, multi-generation/region cache, asynchronous scheduler, native parity, full npm install, Vite build, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:incremental && npm run build`; see `ARCHITECTURE_B017.md`. Next B018 — Spatial ROI & Tile Domains.

## v0.18.0 — B018 / 216

Status: cumulative reference candidate delivered; local acceptance deferred. 18 / 216 = 8.33% planned builds delivered, not feature completion. Phase 2: 6 / 12 (50%).

- [x] Neutral spatial domain with half-open regions, zero-anchored tile grid, negative coordinates, exact ROI coverage, boundary clipping, immutable tile descriptors and bounded enumeration.
- [x] Multi-root dependency batch with global budgets, exact deduplication, frame promotion and per-tile crop mapping; legacy single-root incremental provenance preserved. `plan-tiles` CLI and capabilities report. No batch execution or rendering.
- [x] 21 new Node tests (including 300 generated rectangle cases), 277 cumulative Node tests, 26 Python structural cases, 20-package/37-file boundary scan, 13 neutral/20 CLI import closure, targeted strict TS, schema drift check, recovery and incremental demos passed. UI unchanged except version labels; no new browser run.
- [ ] Arbitrary scales, pixel execution, batch scheduler, spatial cache, overlapping-region reuse, native parity, full npm install, Vite build, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:incremental && npm run build`; see `ARCHITECTURE_B018.md`. Next B019 — Temporal ROI & Frame Requests.

## v0.19.0 — B019 / 216

Status: cumulative reference candidate delivered; local acceptance deferred. 19 / 216 = 8.80% planned builds delivered, not feature completion. Phase 2: 7 / 12 (58.33%).

- [x] Neutral exact frame grid, half-open temporal ROI, explicit origin and rational rate, negative indices, bounded immutable frame coverage.
- [x] Combined region/frame/tile sequence planning, shared request DAG, per-frame root/crop mapping, exact temporal dependency reuse, per-task animated sampling, headless CLI.
- [x] 24 new Node tests (including 150 generated windows), 301 cumulative Node tests, 26 Python structural cases, 21-package/38-file boundary scan, 14 neutral/21 CLI import closure, targeted strict TS, schema check, recovery and incremental demos passed. UI unchanged except version labels; no new browser run.
- [ ] Actual pixel execution, frame cache, dynamic external streams, media decoding, batch execution, native parity, full npm install, Vite build, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:incremental && npm run build`; see `ARCHITECTURE_B019.md`. Next B020 — CPU Reference Evaluator.

## v0.20.0 — B020 / 216

Status: cumulative CPU reference candidate delivered; local acceptance deferred. 20 / 216 = 9.26% planned builds delivered, not feature completion. Phase 2: 8 / 12 (66.67%).

- [x] Fixed versioned CPU operator catalog and executable solid, gradient, checker, normalized box blur and premultiplied source-over. Packed little-endian RGBA Float32 artifacts, explicit SDR color semantics, bounded scratch and artifact allocation.
- [x] Product-neutral CpuReferenceSession on existing incremental engine, exact parameter sampling, region evaluation and PNG CLI export. Fixture 640×384, six tasks, 22.5 MiB retained; independent ROI/cold and incremental equivalence tested.
- [x] 21 new Node tests, 322 cumulative Node tests, 26 Python structural cases, 22-package/39-file boundary scan, 15 neutral/22 CLI module closure, targeted strict TS, schema drift check, recovery/incremental demos and PNG verification passed. UI unchanged except version labels; no new browser run.
- [ ] Image resource decoding, batch tile/sequence execution, spatial/temporal caches, Rust/GPU parity, full npm install, Vite build, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:incremental && npm run build`; render using `npm run headless -- render-cpu fixtures/cpu-graph-v1.json fixtures/cpu-request-v1.json cpu-render.png` (new output path). See `ARCHITECTURE_B020.md`. Next B021 — Spatial Cache & Dirty Regions.


## v0.21.0 — B021 / 216

Status: cumulative spatial cache candidate delivered; local acceptance deferred. 21 / 216 = 9.72% planned builds delivered, not feature completion. Phase 2: 9 / 12 (75%).

- [x] Opt-in bounded spatial retention, cohort-recency eviction, exact request identity, explicit dirty region notifications and reverse token propagation; default B017 latest behavior unchanged.
- [x] Sequential canonical tile CPU execution, crop assembly, per-tile diagnostics, tiled PNG CLI. Trusted source pixel edit demo: 6 recalculated / 90 reused tasks, 2 changed output tiles, byte-identical to cold tiled render.
- [x] 20 new Node tests, 342 cumulative Node tests, 26 Python structural cases, 22-package/39-file boundary scan, 15 neutral/22 CLI module closure, targeted strict TS, schema drift check, recovery/incremental/spatial demos passed. UI unchanged except version labels; no new browser run.
- [ ] Temporal range invalidation, arbitrary ROI stitching, atomic multi-root execution, disk/GPU caches, real raster edit integration, full npm install, Vite build, Rust/native conformance, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:spatial-cache && npm run build`; see `ARCHITECTURE_B021.md`. Next B022 — Temporal Cache & Invalidation.


## v0.22.0 — B022 / 216

Status: cumulative temporal cache candidate delivered; local acceptance deferred. 22 / 216 = 10.19% planned builds delivered, not feature completion. Phase 2: 10 / 12 (83.33%).

- [x] Exact rational half-open dirty intervals, clock matching, optional spatial intersection, reverse token propagation across times and regions. Existing spatial retention and all-times invalidation remain compatible.
- [x] CPU seek/revisit reuse and sampled keyframe change detection. Trusted source pixel edit demo: six recalculated / 90 reused task visits, two changed tiles at one sample, byte-identical to cold tiled render.
- [x] 21 new Node tests, 363 cumulative Node tests, 26 Python structural cases, 22-package/39-file boundary scan, 15 neutral/22 CLI module closure, targeted strict TS, schema drift check and recovery demo passed. UI unchanged except version labels; no new browser run.
- [ ] Analytical dirty-range inference, temporal index, atomic multi-root execution, disk/GPU caches, real raster edit integration, full npm install, Vite build, Rust/native conformance, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:temporal-cache && npm run build`; see `ARCHITECTURE_B022.md`. Next B023 — Hybrid Evaluation Scheduler.


## v0.23.0 — B023 / 216

Status: cumulative hybrid scheduler candidate delivered; local acceptance deferred. 23 / 216 = 10.65% planned builds delivered, not feature completion. Phase 2: 11 / 12 (91.67%).

- [x] Neutral backend catalog, exact version/mode/contract eligibility, selection-time fallback, critical-depth ready ordering, BigInt declared memory preflight, immutable in-process schedule provenance.
- [x] Scheduled incremental execution, backend identity in cache fingerprints, atomic failure semantics, real CPU host and scheduled PNG CLI. Demo: 6/0, 0/6, 2/4 evaluated/reused tasks; byte-identical to reference CPU. Declared peak 37.5 MiB, not measured RAM.
- [x] 24 new Node tests, 387 cumulative Node tests, 26 Python structural cases, 23-package/40-file boundary scan, 16 neutral/23 CLI module closure, targeted strict TS, schema drift check, recovery and scheduler demos passed. UI unchanged except version labels; no new browser run.
- [ ] Actual GPU backend, transfer/resource reservation, async/parallel scheduling, cancellation, atomic multi-root execution, full npm install, Vite build, Rust/native conformance, CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm install && npm run gate:foundation && npm run demo:scheduler && npm run build`; see `ARCHITECTURE_B023.md`. Next B024 — Graph Conformance & Evaluation Gate.


## v0.24.0 — B024 / 216

Status: cumulative reference conformance candidate delivered; local acceptance deferred. 24 / 216 = 11.11% planned builds delivered, not feature completion. Phase 2: 12 / 12 (100% delivered); TypeScript reference gate passed, full platform gate remains open.

- [x] Versioned 48-case deterministic matrix, independent fixed-topology direct pixel oracle, analytic 2×2 answer, ROI/tile/scheduled/cold comparisons, exact affected-node assertions, temporal seek and failure atomicity checks. Observed maximum channel error 0; 14,648 full-image pixels, 3,985 ROI pixels, 90 tiles.
- [x] `gate:graph`, strict non-UI reference typecheck, JSON report, CI wiring. 53 new Node tests, 440 cumulative Node tests, 26 optional Python structural cases, 23-package/40-file boundary scan, 16 neutral/23 CLI module closure, schema drift and recovery demo passed. UI unchanged except version labels; no new browser run.
- [ ] Native/GPU conformance, actual device negotiation, full npm install, Vite build, remote CI, lockfiles, Windows/user acceptance pending. The reference gate is bounded evidence, not a proof of all graph behavior.

Acceptance: `npm install && npm run gate:graph && npm run build`; see `ARCHITECTURE_B024.md` and `validation/B024-reference-report.json`. Next B025 — GPU Device & Capability Negotiation (Phase 3).

## v0.25.0 — B025 / 216

Status: cumulative GPU negotiation candidate delivered; native acceptance open. 25 / 216 = 11.57% planned builds delivered, not feature completion. Phase 3: 1 / 12 (8.33% delivered).

- [x] Native source candidate for wgpu adapter enumeration, baseline checks, device request fallback, session handles and versioned diagnostic report. Rust compilation and actual device creation **not verified**.
- [x] TypeScript report validation and bounded CLI inspector; synthetic ready/unavailable fixtures; no GPU backend registration or UI changes beyond version labels.
- [x] 25 new Node tests, 465 cumulative Node tests, 26 optional Python cases, strict reference TypeScript, 24-package/41-file boundary scan, 16 neutral/23 CLI import closure, recovery and 48-case CPU conformance passed. CI native probe command added but not executed.
- [ ] Cargo resolution, native tests, actual GPU/driver acceptance, format/shader conformance, device-loss handling, surface integration, lockfiles, full Vite build, browser regression and Windows/user acceptance pending.

Acceptance: `cargo test --workspace`, `node scripts/check-native.mjs`, native `--gpu-json` probe and `npm run inspect:gpu -- gpu-probe.json`; see `ARCHITECTURE_B025.md`. Next B026 — GPU Surface & Presentation.

## v0.26.0 — B026 / 216

Status: cumulative presentation source candidate delivered; native/latency acceptance open. 26 / 216 = 12.04% planned builds delivered, not feature completion. Phase 3: 2 / 12 (16.67% delivered).

- [x] Product-neutral surface-aware adapter selection, native owned surface/configure/acquire/clear/submit/present candidate, resize/minimize, bounded retry and terminal OOM handling. Manual winit window and CPU-side timing instrumentation. Native code uncompiled/unrun.
- [x] Standalone TS policy model with deterministic sRGB/FIFO configuration, physical extent validation, immutable frame leases, suspend/reconfigure/terminal transitions. 26 new tests including 100 lifecycle cycles.
- [x] 491 cumulative Node tests, 26 optional Python cases, strict reference TS, 25-package/42-source boundary scan, 16 neutral/23 CLI closure, recovery and 48-case CPU conformance passed. UI unchanged except version label.
- [ ] Cargo resolution and four new Rust tests, hardware surface presentation, device-loss callback/recreation, actual latency gate, native-to-React integration, lockfiles, Vite build, browser regression, remote CI and Windows/user acceptance pending.

Acceptance: `npm run gate:graph`, `cargo test --workspace`, `node scripts/check-native.mjs`, `npm run demo:surface`; manual hardware checklist in `ARCHITECTURE_B026.md`. Next B027 — Texture, Buffer & Memory Management.

## v0.27.0 — B027 / 216

Status: cumulative GPU resource management candidate delivered; native acceptance open. 27 / 216 = 12.50% planned builds delivered, not feature completion. Phase 3: 3 / 12 (25% delivered).

- [x] Reference resource accounting model, exact descriptor reuse, immutable leases, pending submission serials, logical budgets, idle LRU eviction, copy alignment and terminal revocation. 24 new tests and deterministic demo.
- [x] Native wgpu resource pool candidate with actual buffer/texture allocation code, error scopes, opaque leases, conservative blocking completion barrier and manual probe. Native code uncompiled/unrun.
- [x] 515 cumulative Node tests, 26 Python schema cases, strict reference TS, 26-package/43-source boundary scan, 16 neutral/23 CLI closure, recovery and 48-case CPU conformance passed. UI unchanged except version label.
- [ ] Cargo resolution and five Rust tests, hardware allocation/clear/reuse, asynchronous native fences, physical VRAM telemetry, device-loss recovery, GPU dispatch, full Vite build, browser regression, remote CI, lockfiles and Windows/user acceptance pending.

Acceptance: `npm run gate:graph`, `npm run demo:resources`, `cargo test --workspace`, `npm run check:native`, `npm run probe:resources`; see `ARCHITECTURE_B027.md`. Next B028 — GPU Tile Evaluation.

## v0.28.0 — B028 / 216

Status: cumulative GPU compute source candidate delivered; native acceptance open. 28 / 216 = 12.96% planned builds delivered; phase 3: 4 / 12 (33.33%).

- [x] Fixed WGSL compute source for five operators, native storage-buffer dispatch/readback candidate using B027 pool, bounded diagnostic ABI, independent TS model and native comparison command.
- [x] 65 new Node tests, 580 cumulative Node tests, 26 Python schema cases, strict reference TS, 27-package/44-source boundary scan, recovery and 48-case CPU conformance passed. ABI model: 288 tasks, 106,068 channels, maximum error 5.960464477539063e-8. No GPU execution.
- [ ] Cargo resolution, four new Rust tests (including Naga shader validation), hardware comparison, GPU graph chaining and scheduler registration, asynchronous synchronization, Vite, browser regression, lockfiles, remote CI and local acceptance pending. UI unchanged except version label.

Acceptance: `npm run gate:graph`, `npm run demo:gpu-tile`, `cargo test --workspace`, `npm run check:native`, `npm run probe:gpu-tile`; see `ARCHITECTURE_B028.md`. Next B029 — Full Frame Evaluation.

## v0.29.0 — B029 / 216

Status: mixed tile/frame CPU execution delivered; native acceptance open. 29 / 216 = 13.43% planned builds delivered; phase 3: 5 / 12 (41.67%).

- [x] Trusted full-frame global mean operator, full-extent promotion, regional consumer cropping, scheduled rational sequence rendering, exact sample cache reuse and PNG sequence export.
- [x] 23 new Node tests, 603 cumulative Node tests, 26 Python cases, strict reference TS, 27-package/44-source boundary scan, 16 neutral/23 CLI closure, recovery, 48-case CPU conformance and 288-task B028 ABI model passed. Four full/tiled frames byte-identical.
- [ ] GPU full-frame execution, GPU graph chaining, native compilation and hardware acceptance, proxy/disk cache, playback, Vite, browser regression, lockfiles, remote CI and local acceptance pending. UI unchanged except version/build label.

Acceptance: `npm run gate:graph`, `npm run demo:full-frame`, `npm run demo:gpu-tile`; see `ARCHITECTURE_B029.md`. Next B030 — Proxy & Disk Frame Cache.

## v0.30.0 — B030 / 216

Status: persistent CPU frame cache and post-render proxies delivered; native acceptance open. 30 / 216 = 13.89% planned builds delivered; phase 3: 6 / 12 (50%).

- [x] Content-addressed exact sample identity, trusted cache adapter, independent 1/2/4 proxy keys, linear premultiplied box reduction, persistent verified disk records, logical LRU budget and exclusive owner lock, cached PNG sequence CLI.
- [x] 27 new Node tests, 630 cumulative Node tests, 26 Python cases, strict reference TS, 27-package/45-source boundary scan, 17 neutral/25 CLI closure, recovery, 48-case CPU conformance and B028/B029 demos passed. Reopen four frames with zero evaluated tasks; repair one corrupted record with four evaluated tasks.
- [ ] Reduced-scale graph evaluation, dependency-minimal disk invalidation, compression, concurrent writer support, GPU graph chaining/full-frame evaluation, native compilation and hardware, full Vite build, browser regression, lockfiles, remote CI and local acceptance pending. UI unchanged except version/build label.

Acceptance: `npm run gate:graph`, `npm run demo:frame-cache`; see `ARCHITECTURE_B030.md`. Next B031 — Shared Operator Packages.


## v0.31.0 — B031 / 216

Status: static shared CPU operator library delivered; native acceptance open. 31 / 216 = 14.35% planned builds delivered; phase 3: 7 / 12 (58.33%).

- [x] Host-owned immutable operator package library, four default logical packages / six compatible CPU operators, optional fifth package / seventh operator, explicit profile CLI and independent image package session.
- [x] 27 new Node tests, 657 cumulative Node tests, 26 Python schema cases, strict reference TS, 33-package/51-source boundary scan, 23 neutral/31 CLI closure, recovery, B024 conformance, B028 ABI model and B030 cache demo passed. 48 ROI digests, four frame digests and four cache keys match actual B030. Invert: 245760 pixels, zero observed channel error, seven warm reused tasks. Combined gate timed out; remaining checks rerun separately and passed.
- [ ] Dynamic/sandboxed plugins, arbitrary-package persistent caching, GPU graph chaining and native package registration, Cargo (unavailable), Vite, browser regression, lockfiles, remote CI and Windows/user acceptance pending. UI unchanged except version label.

Acceptance: `npm run gate:graph`, `npm run demo:operator-library`; see `ARCHITECTURE_B031.md`. Next B032 — Component Runtime & Typed Slots.


## v0.32.0 — B032 / 216

Status: standalone component materialization and numeric/color CPU variants delivered; native acceptance open. 32 / 216 = 14.81% planned builds delivered; phase 3: 8 / 12 (66.67%).

- [x] Immutable specialization, typed slot resolution, constant parameter overrides, resource manifest rebinding and conflict checks, explicit text/media binding manifest, optional catalog checks, fail-closed CPU component session and PNG CLI.
- [x] 27 new Node tests, 684 cumulative Node tests (all test files together; strengthened final assertion rerun), 26 Python cases, strict reference TS, 34-package/52-source boundary scan, 24 neutral/32 CLI closure, schema drift, recovery, B024 conformance and B028/B030/B031 demos passed. Three variants byte-identical to manual reference, 73,728 pixels; 6/0, 3/3, 2/4 evaluated/reused; immediate repeats 0/6.
- [ ] Parent-graph instance expansion, constraints execution, media decoding, typography, nested components, version migration, GPU graph chaining, Cargo (unavailable), Vite, browser regression, lockfiles, CI and local acceptance pending. UI unchanged except version label.

Acceptance: `npm run gate:graph`, `npm run demo:component-runtime`; see `ARCHITECTURE_B032.md`. Next B033 — Component Instances & Constraints.

## v0.33.0 — B033 / 216

Status: bounded flat CPU instance scene and explicit revision upgrades delivered; native acceptance open. 33 / 216 = 15.28% planned builds delivered; phase 3: 9 / 12 (75%).

- [x] Immutable definition library, exact revision resolution, explicit follow upgrades preserving compatible overrides, fit/fill/native crop, anchor/focal geometry, clipped nearest-neighbor source-over CPU composition and exclusive PNG CLI.
- [x] 25 new Node tests, 709 cumulative Node tests, 26 Python schema cases, strict reference TS, 34-package/53-source boundaries, 25 neutral/33 CLI closure, schema drift, recovery, B024/B028/B030/B031/B032 demos passed. Three-instance 640x320 scene matches independent pixel oracle byte-for-byte; 11 evaluated / 7 reused tasks.
- [ ] Nested/parent-graph instances, per-node constraints, media decoding, typography, high-quality resampling, persistent scene cache, GPU graph chaining, Cargo (unavailable), Vite, browser regression, lockfiles, CI and local acceptance pending. UI unchanged except version label.

Acceptance: `npm run gate:graph`, `npm run demo:component-instances`; see `ARCHITECTURE_B033.md`. Next B034 — Minimal Paint Host.


## v0.34.0 — B034 / 216

Status: opt-in CPU paint host delivered; native acceptance open. 34 / 216 = 15.74% planned builds delivered; phase 3: 10 / 12 (83.33%).

- [x] Static strokes operator package, immutable pressure samples and stroke documents, bounded graph lowering, CPU evaluation on commit, undo/redo, cancel, explicit experimental browser harness. Existing approved workspace unchanged; only version and lazy entry selection modified.
- [x] 25 new Node tests, 734 cumulative Node tests, 26 Python schema cases, strict reference TS, 35-package/56-source boundaries, 25 neutral/33 CLI closure, schema drift, recovery, B024 conformance and B028/B030/B031/B032/B033 demos passed. Three strokes / 18 segments: 8/1, 6/9, 4/15 evaluated/reused; exact undo/redo and independent replay. Offline Chromium/React 18.2 harness: two mouse strokes, undo/redo and synthetic cancel, no page errors.
- [ ] Full React 19/Vite build, query-route integration smoke, native Cargo/GPU, physical pen, production brush, public action/journal integration, persistence, layers, worker, UI integration, CI and user acceptance pending.

Acceptance: `npm run gate:graph`, `npm run demo:paint-host`; see `ARCHITECTURE_B034.md`. Next B035 — Minimal Motion Host.


## v0.35.0 — B035 / 216

Status: separate CPU motion host delivered; native acceptance open. 35 / 216 = 16.20% planned builds delivered; phase 3: 11 / 12 (91.67%).

- [x] Separate product package, immutable position keyframes, exact rational seeking, shared animated stroke/gradient graph, host-local undo/redo, best-effort playback and explicit query route. Photodope workspace unchanged except version label.
- [x] 27 new Node tests, 761 cumulative Node tests (all test files together), 26 Python schema cases, strict reference TS, 36-package/59-source boundaries, 25 neutral/33 CLI closure, schema drift, recovery, B024/B028/B030/B031/B032/B033/B034 demos passed separately. 48 distinct CPU frames match generic headless replay byte-for-byte, 737,280 pixels; 144 immediate-repeat tasks reused; one edit 1 evaluated/2 reused; exact undo/redo. Offline Chromium/React 18.2 view smoke passed after fixing stale history button state.
- [ ] Official Vite/React 19 build and query route smoke, native Cargo/GPU, audio, production motion timeline, cross-time cache optimization, persistent motion document, public action/journal integration, CI and user acceptance pending.

Acceptance: `npm run gate:graph`, `npm run demo:motion-host`; see `ARCHITECTURE_B035.md`. Next B036 — Cross-product Rendering & API Smoke Test.


## v0.36.0 — B036 / 216

Status: CPU cross-product exchange and user-authorized branding delivered. 36 / 216 = 16.67% planned builds delivered; phase 3: 12 / 12 (100% delivery, native acceptance open).

- [x] Fixed studio operator profile, versioned local JSON exchange, shared render methods on independent product hosts, exclusive PNG CLI, sample fixtures. 49 three-host matches, four CLI PNG pixel matches, all 48 B035 frame hashes preserved.
- [x] Graphite, lighter silver-gray and deep-blue glass tokens; 22px backdrop blur, pointer-reactive blue controls, keyboard focus, reduced-motion and solid fallbacks. Existing layout and artwork preserved.
- [x] 22 new Node tests, 783 cumulative passed, 26 Python schema cases, strict reference TS, 36-package/59-source boundaries, 26 neutral/34 CLI closure, schema drift, recovery and B024 conformance passed. Auxiliary Chromium/React 18.2 smoke of workspace and directly mounted paint/motion views passed; official routes not tested.
- [ ] Official React 19/Vite build, native Cargo/GPU, physical pen, transport, production UI integration, performance and user acceptance pending.

Acceptance: `npm run gate:runtime`; see `ARCHITECTURE_B036.md`. Next B037 — Canvas & Workspace.


## v0.37.0 — B037 / 216

Status: live CPU canvas surface delivered. 37 / 216 = 17.13% planned builds delivered; phase 4: 1 / 8 (12.5%).

- [x] Product-owned surface adapter, detached sRGB8 pixel presentation, fixed semantic graph demo, reference/live toggle in existing label, CSS-only zoom and explicit render errors. No layout or branding changes.
- [x] 15 new Node tests, 798 cumulative passed, 26 Python schema cases, strict reference TS, 36-package/61-source boundaries, headless closure, schema drift, recovery, B024 conformance and B036 cross-product demo passed. Cold 22 evaluated, warm 22 reused, 61,440 pixels match headless and CLI PNG. Auxiliary Chromium/React 18.2 smoke passed: browser backing pixels match CLI PNG, zoom 150% preserves bytes, toggle round trip, workspace navigation and backdrop blur.
- [ ] Live graph is fixed/read-only; preview controls not connected, no viewport pan or coordinate transform, no native pixel zoom, no persistent mode or document, official Vite/React 19 build and route smoke, native Cargo/GPU, physical pen, performance and local acceptance pending.

Acceptance: `npm run gate:runtime`, `npm run demo:canvas-surface`; see `ARCHITECTURE_B037.md`. Next B038 — viewport coordinates and navigation.


## v0.38.0 — B038 / 216

Status: viewport navigation delivered. 38 / 216 = 17.59% planned builds delivered; phase 4: 2 / 8 (25%).

- [x] Explicit immutable document/view transform, cursor zoom, pan, resize center preservation, two-finger pinch/pan, keyboard navigation and reset. Existing HUDs, branding and reference artwork preserved.
- [x] 18 new Node tests, 816 cumulative passed, 26 Python schema cases, strict reference TS, 36-package/63-source boundaries, 26 neutral/34 CLI closure, schema drift, B024 conformance, B036 exchange and B037 canvas demo passed. Auxiliary Chromium/React 18.2 navigation smoke passed including emulated touch cancellation and zero extra canvas writes.
- [ ] Official Vite/React 19 build, native Cargo/GPU, hardware touch/pen, frame-rate profiling, camera persistence, actual-pixel zoom, live document editing and local acceptance pending.

Acceptance: `npm run test:viewport`, `npm run demo:canvas-surface`; see `ARCHITECTURE_B038.md`.

## v0.39.0 — B039 / 216

Status: layer binding delivered. 39 / 216 = 18.06% planned builds delivered; phase 4: 3 / 8 (37.5%).

- [x] Product-owned layer lowering, independent transparent stroke branches, source-over composition, visibility/history binding, empty layers, transparent output, canonical render key. Existing branding, layout, reference and B037 demo unchanged.
- [x] 21 new tests, 837 cumulative Node tests, 26 Python schema cases, strict reference TS, 36-package/64-source boundaries, headless closure, schema drift, B024/B036/B037 regressions. Five headless comparisons and two CLI PNG matches. Chromium auxiliary smoke passed with no extra writes for selection, blank layers or navigation.
- [ ] Fixed source content; no arbitrary layer painting, reorder UI, opacity/blend, persistence or live thumbnails. Official Vite/React 19, Cargo/GPU, physical input, performance and local acceptance pending.

Acceptance: `npm run test:layers`, `npm run demo:layers`; see `ARCHITECTURE_B039.md`.

## v0.40.0 — B040 / 216

Status: layer stack operations delivered. 40 / 216 = 18.52% planned builds delivered; phase 4: 4 / 8 (50%).

- [x] Reversible move, duplicate, delete and opacity actions; 21-action generated schema; canonical render keys, shared immutable sources, optional premultiplied opacity operator, protected Base and bounded 20-layer stack.
- [x] Desktop drag/drop with blue insertion highlight, move buttons, live opacity draft and one-gesture history, 650ms hold-to-delete. Existing branding and artwork retained.
- [x] 19 new tests, 856 cumulative Node tests passed; independent compositor, max-stack budget, exact undo, incremental reuse, seven fresh API comparisons. 26 Python cases, strict reference TypeScript, boundary/headless/schema gates and B024/B036/B037/B039 demos passed. Auxiliary Chromium/React 18.2 smoke passed.
- [ ] Official Vite/React 19, native Cargo/GPU, touch drag, physical pen, screen-reader hold behavior, persistence, editable layer content, production performance and local acceptance pending. Old journals beyond the new layer cap need migration.

Acceptance: `npm run test:layer-stack`, `npm run demo:layer-stack`; see `ARCHITECTURE_B040.md`.

## v0.41.0 — B041 / 216

Status: layer transforms delivered. 41 / 216 = 18.98% planned builds delivered; phase 4: 5 / 8 (62.5%).

- [x] Reversible affine layer action, 22-action schema, independent duplicate transforms, studio-only premultiplied bilinear operator with opacity, canonical legacy keys.
- [x] Transform overlay with document-space handles, geometric draft, release commit, keyboard adjustment, Escape and reset. Existing theme and layout retained.
- [x] 19 new tests, 875 cumulative Node tests, 26 Python cases, strict reference TS, boundary/headless/schema gates, B024/B036/B040 regressions, six fresh API comparisons, auxiliary Chromium smoke.
- [ ] Full live pixel preview, arbitrary pivot, content bounds, touch, persistent layer documents, official Vite/React 19 and UI typecheck, Cargo/GPU, physical input, latency and local acceptance pending.

Acceptance: `npm run test:layer-transform`, `npm run demo:layer-transform`; see `ARCHITECTURE_B041.md`.

## v0.42.0 — B042 / 216

Status: editable snapshot lifecycle delivered. 42 / 216 = 19.44% planned builds delivered; phase 4: 6 / 8 (75%).

- [x] Bounded versioned product JSON snapshot, strict validation, preserved allocator, staged open/new with hold confirmation, download, transparent new canvas and fresh history baseline. Existing branding and artwork retained.
- [x] 21 new tests, 896 cumulative Node tests, 26 Python schema cases, strict reference TS, 36-package/69-source boundaries, headless closure, schema drift, B024/B036/B041 regression demos. Six-layer round trip byte exact. Auxiliary Chromium download, new, invalid file rejection, reopen and undo smoke passed.
- [ ] Arbitrary editable source assets, paint into blank layers, autosave, dirty tracking, persistent undo/journal, camera, native file APIs, migration, official Vite/React 19, full UI typecheck, Cargo/GPU, physical input and local acceptance pending.

Acceptance: `npm run test:canvas-document`, `npm run demo:canvas-document`; see `ARCHITECTURE_B042.md`.

## v0.43.0 — B043 / 216

Status: spatial assistance delivered. 43 / 216 = 19.91% planned builds delivered; phase 4: 7 / 8 (87.5%).

- [x] Pure magnetic pivot alignment, independent axes, center/edge/grid targets, CSS-pixel hysteresis, Shift bypass, S/G toggles and contextual SVG guides. Existing semantic transform commit and document format unchanged.
- [x] 16 new Node tests, 912 cumulative passed, 26 Python cases, strict reference TS, 36-package/70-source boundaries, headless closure, schema drift, B024/B036 regressions; auxiliary Chromium/React 18.2 pointer smoke verifies lock entry/release, grid, toggles, bypass, cancellation, no-motion click and exact draft/undo pixels. Existing CSS and artwork unchanged.
- [ ] Content-bound alignment, other-layer snapping, custom guides, angular snap, persistent preferences, live transformed pixels, touch, official Vite/React 19 and UI typecheck, Cargo/GPU, physical input, performance and local acceptance pending.

Acceptance: `npm run test:spatial-assistance`; see `ARCHITECTURE_B043.md` and validation report.

## v0.44.0 — B044 / 216

Status: Canvas & Workspace reference integration gate passed. 44 / 216 = 20.37% planned builds delivered; phase 4: 8 / 8 (100% reference scope).

- [x] Five cross-subsystem scenarios plus build metadata regression; camera, snap, transforms, stack, history, persistence, local API transaction equivalence and maximum 20-layer restore. Corrected stale B042 project label. No design, stylesheet, artwork or schema changes.
- [x] 6 new Node integration tests; 918 cumulative Node and 26 Python cases passed. `gate:workspace` exit 0; strict reference TypeScript, 36-package/70-source boundaries, headless closure, generated schema check, recovery, B024/B036 regressions passed.
- [x] Auxiliary Chromium/React 18.2 workflow: navigation without backing-store writes, grid draft, duplicate, opacity, reorder, visibility, exact undo/redo, download, new transparent document and fresh-page restore. Saved fixture independently matches headless RGBA8 bytes.
- [ ] Official Vite/React 19, full UI typecheck, Cargo/GPU, physical devices, latency, local acceptance, arbitrary assets and painting into blank layers pending. Reference gate does not imply production readiness.

Acceptance: `npm run gate:workspace`; see `ARCHITECTURE_B044.md` and `validation/B044-workspace-integration-report.json`. Next B045: Physical Input & Pen Lab, normalized input sample contracts.

## v0.45.0 — B045 / 216

Status: normalized physical input contracts delivered. 45 / 216 = 20.83% planned builds delivered; phase 5: 1 / 8 (12.5%).

- [x] Product-neutral physical-input package, immutable v1 sample and bounded single-contact trace, explicit pressure provenance, relative monotonic timestamps, cancellation and out-of-surface coordinates.
- [x] Existing Pen Lab playground and Response Monitor wired to browser Pointer Events. No artwork, stylesheet, action schema or document changes.
- [x] 20 new Node tests; 938 cumulative passed, 26 Python schema cases, workspace gate exit 0, strict reference TS, 37-package/73-source boundaries and earlier regressions. Synthetic five-sample fixture replay deterministic. Auxiliary Chromium/React 18.2 verifies mouse capture outside target, emulated pen pressure/tilt, release zero, blur and emulated touch cancellation.
- [ ] Physical hardware, native enumeration, calibrated pressure, brush response, coalesced events, hover, simultaneous contacts, persistent traces, latency, official Vite/React 19 and full UI typecheck, Cargo/GPU and local acceptance pending.

Acceptance: `npm run test:physical-input`, `npm run demo:physical-input`; see `ARCHITECTURE_B045.md` and validation report. Next B046: Pressure Response & Calibration.

## v0.46.0 — B046 / 216

Status: calibrated pressure response delivered. 46 / 216 = 21.30% planned builds delivered; phase 5: 2 / 8 (25%).

- [x] Product-neutral immutable pressure profiles, bounded observed pen sweep, normalized and gamma-shaped response, null/zero and provenance preservation, mouse/touch pass-through. B045 raw contracts unchanged.
- [x] Existing Pen Lab Pressure Curve now evaluates actual response, displays live marker, local response slider, explicit Use sweep and Reset. Response Monitor displays all three pressure signals. No stylesheet or artwork changes.
- [x] 21 new Node tests; 959 cumulative passed, 26 Python schema cases, gate:workspace exit 0, strict reference TS, 37-package/75-source boundaries, 48-case graph conformance and previous cross-product/workspace regressions. Auxiliary Chromium/React 18.2 smoke verifies emulated pen sweep, gamma 2.5, raw 0.6 -> normalized 0.625 -> response 0.308816, release zero, mouse pass-through and reset.
- [ ] Persistent device profiles, native drivers, physical calibration, robust multi-sweep estimation, painting integration, official Vite/React 19 and full UI typecheck, Cargo/GPU, latency and local acceptance pending. The local diagnostic response control replaces the former Pen Lab document pressure preview slider; document schema and API remain unchanged.

Acceptance: `npm run test:pressure`, `npm run demo:pressure`; see `ARCHITECTURE_B046.md` and validation report. Next B047: Tilt, Azimuth & Orientation.

## v0.47.0 — B047 / 216

Status: derived pen orientation delivered. 47 / 216 = 21.76% planned builds delivered; phase 5: 3 / 8 (37.5%).

- [x] Product-neutral tilt projection, unit direction, inclination, altitude, azimuth, independent twist, explicit missing and ambiguous horizontal cases, constant-area diagnostic footprint. Raw input and pressure response unchanged.
- [x] Existing Tilt Response panel wired to reported pen orientation, with top/side views and clearly distinguished synthetic tilt preview. No stylesheet, artwork, document format or action schema changes.
- [x] 19 new Node tests, 978 cumulative passed, 26 Python schema cases, workspace gate exit 0, strict reference TS, 37-package/77-source boundaries, graph conformance and previous integration regressions. 32,041 slope pairs validated against inverse projection. Auxiliary Chromium/React 18.2 emulated pen verifies vertical, diagonal, independent twist, double saturation, mouse unavailable, release zero and separate synthetic preview.
- [ ] Native and physical hardware validation, device capability discovery, angle calibration, actual brush footprint, hover, velocity, official Vite/React 19 and full UI typecheck, Cargo/GPU, latency and local acceptance pending.

Acceptance: `npm run test:orientation`, `npm run demo:orientation`; see `ARCHITECTURE_B047.md` and validation report. Next B048: Velocity & Acceleration.

## v0.48.0 — B048 / 216

Status: causal gesture dynamics delivered. 48 / 216 = 22.22% planned builds delivered; phase 5: 4 / 8 (50%).

- [x] Product-neutral constant-memory motion estimator, interval velocity, speed, heading, midpoint acceleration, signed speed rate, observed path length, deterministic replay and explicit missing derivatives. B045 raw contract unchanged.
- [x] Existing Pen Lab Response Monitor wired to live motion signals alongside pressure and orientation. No stylesheet, artwork, document format or action schema changes.
- [x] 18 new Node tests, 996 cumulative passed, 26 Python schema cases, gate:workspace exit 0, strict reference TS, 37-package/78-source boundaries, graph conformance and previous integration regressions. Auxiliary Chromium/React 18.2 emulated pen verifies two-axis movement, measured interval arithmetic, release, reset, mouse capture and blur cancellation.
- [ ] Provisional 1 ms minimum interval; physical calibration, coalesced events, resampling, smoothing, brush mapping, actual hardware, latency, official Vite/React 19 and full UI typecheck, Cargo/GPU and local acceptance pending.

Acceptance: `npm run test:motion-input`, `npm run demo:motion-input`; see `ARCHITECTURE_B048.md` and validation report. Next B049: Stroke Sampling & Resampling.


## v0.49.0 — B049 / 216

Status: uniform arc-length resampling delivered. 49 / 216 = 22.69% planned builds delivered; phase 5: 5 / 8 (62.5%).

- [x] Product-neutral streaming/replay resampler, regular spatial lattice with segment carry, raw pressure/time interpolation, normalized direction interpolation, shortest-arc twist, provenance, explicit missing values, separate terminal, cancellation and atomic capacity checks. Original B045 trace unchanged.
- [x] Pen Lab Response Monitor shows count, spacing, tail and lifecycle; derived capacity error isolated from raw capture. No stylesheet, artwork, action or document format changes.
- [x] 23 new Node tests; 1019 cumulative passed, 26 Python schema cases, gate:workspace exit 0, strict reference TS, 37-package/79-source boundaries, 48-case graph conformance and previous integration regressions. Synthetic 3 vs 7 raw samples on same 48 CSS px path yield 7 identical positions. Auxiliary Chromium/React 18.2 emulated pen 4 vs 8 raw samples on same 25 CSS px path yields 4 regular points, tail 1 px, reset and cancellation verified.
- [ ] Provisional 8 CSS px default, spacing range 0.25–256, max 16384 points; no brush deposits, smoothing, coalesced events, document-coordinate mapping, physical hardware, official Vite/React 19 and full UI typecheck, Cargo/GPU, latency or local acceptance.

Acceptance: `npm run test:resampling`, `npm run demo:resampling`; see `ARCHITECTURE_B049.md` and validation report. Next B050: Stabilization & Smoothing.


## v0.50.0 — B050 / 216

Status: causal adaptive stabilization delivered. 50 / 216 = 23.15% planned builds delivered; phase 5: 6 / 8 (75%).

- [x] Product-neutral adaptive exponential position filter, validated profile, bounded history, causal replay, duplicate timestamp handling, bypass, exact terminal and cancellation. Original raw trace, pressure, orientation, motion and resampling remain unchanged.
- [x] Pen Lab diagnostic raw/stabilized path overlay and current/peak offset. Existing workspace layout, CSS, artwork, document and action schemas unchanged.
- [x] 19 new Node tests; 1038 cumulative passed, 26 Python schema cases, gate:workspace exit 0, strict reference TS, 37-package/80-source boundaries, graph conformance and previous integration regressions. Synthetic jitter RMS 2 -> 0.672258 CSS px (66.39% reduction, 20-sample warmup excluded). Auxiliary Chromium/React 18.2 emulated pen verifies 61 active samples, distinct paths, preserved pressure, exact endpoint, reset and blur cancellation.
- [ ] Default 24/4 ms time constants and 800 CSS px/s speed reference are provisional; no measured latency, physical Wacom acceptance, coalesced events, filter-to-resampler integration, persistent profiles, actual painting, official Vite/React 19 and full UI typecheck, Cargo/GPU or local acceptance. Terminal snap may introduce a jump. See physical acceptance checklist.

Acceptance: `npm run test:stabilization`, `npm run demo:stabilization`; see `ARCHITECTURE_B050.md`, `PHYSICAL_INPUT_ACCEPTANCE.md` and validation report. Next B051: Pen Lab Live Telemetry.


## v0.51.0 — B051 / 216

Status: portable physical-input telemetry and deterministic sample inspection delivered. 51 / 216 = 23.61% planned builds delivered; phase 5: 7 / 8 (87.5%).

- [x] Strict bounded versioned trace validation, immutable raw samples and analysis profiles, local JSON export/import, deterministic pressure/orientation/motion/stabilization replay; closed cancelled prefixes preserved.
- [x] Response Monitor synchronized time plots, sample-index scrub, isolated imported records, local export/open. Existing CSS, artwork, action and document formats unchanged.
- [x] 27 new Node tests; 1065 cumulative passed, 26 Python schema cases, gate:workspace exit 0, strict reference TS, 37-package/82-source boundaries, graph conformance and previous integration regressions. Auxiliary Chromium/React 18.2 emulated pen captures 32 samples, export/import, scrub, malformed import preservation, live return, no page errors. CLI replay matches 32 samples.
- [ ] Replay is sample-index, not timed playback; analysis settings reflect export-time selection, not historical profile changes. Full replay per live update is bounded O(n), no measured latency, native Wacom validation, official Vite/React 19 and full UI typecheck, Cargo/GPU, actual painting or integrated pipeline yet.

Acceptance: `npm run test:telemetry`, `npm run demo:telemetry`, `npm run inspect:telemetry -- fixtures/telemetry-record-v1.json`; see `ARCHITECTURE_B051.md`, `PHYSICAL_INPUT_ACCEPTANCE.md` and validation report. Next B052: Physical Input Integration Gate.

## v0.52.0 — B052 / 216

Status: integrated physical-input implementation delivered. 52 / 216 = 24.07%; phase 5: 8 / 8 (100% implementation, hardware acceptance pending).

- [x] Product-neutral bounded batch pipeline: validated raw telemetry, causal stabilization before spatial resampling, nonlinear calibration after interpolation, orientation and source-indexed motion, separate terminal, deterministic replay. Original traces immutable; cancelled/active traces diagnostic only.
- [x] Experimental CPU paint host consumes processed points on release, maps CSS to document, explicit fallback pressure and segment-budget preflight. Atomic document publication, exact undo/redo and rollback on cancellation/failure. Existing approved workspace, Pen Lab, CSS, artwork, action/document formats unchanged.
- [x] 21 new Node tests; 1086 cumulative passed, 26 Python schema cases, 37-package/84-source boundaries, strict reference TS, gate:physical-input exit 0. Synthetic 5 samples -> 21 regular points + terminal -> 21 paint segments; 245760 RGBA bytes, exact telemetry replay and undo/redo. Auxiliary Chromium/React 18.2 emulated pen 22 raw -> 29 regular points -> 29 segments, exact undo/redo, blur and capacity rollback, no page errors.
- [ ] Physical Wacom acceptance, latency, official Vite/React 19/full UI typecheck, Cargo/GPU and local acceptance pending. Preview raw, commit processed, default profile independent of Pen Lab, 48 total segments, orientation/motion not yet brush parameters, CSS-space spacing, no trace persistence in paint document. No claim of production brush readiness.

Acceptance: `npm run gate:physical-input`, `npm run demo:input-pipeline`; see `ARCHITECTURE_B052.md` and `PHYSICAL_INPUT_ACCEPTANCE.md`. Next B053: Parametric Painting phase begins.

## B053 — Parametric Brush Foundation
Added versioned scalar brush mappings, explicit fallbacks and immutable validation. 15 focused tests and standalone strict TypeScript passed. Full regression gate pending.


## v0.54.0 — B054 / 216

Status: recovered B053 and B054, completed reference regression validation. 54 / 216 = 25%; phase 6: 2 / 12 (16.67%).

- [x] B053 immutable declarative scalar brush mappings and explicit fallbacks; B054 physical input to geometric deposits, fixed spatial lattice, area-preserving ellipse aspect, per-deposit opacity and angle, source lineage and separate terminal. Added example definition and deterministic demo.
- [x] 16 B053 and 16 B054 tests; 1118 cumulative Node tests and 26 Python schema cases passed. Sequential gate exceeded tool timeout; all constituent Node tests rerun/completed in split batches (580 + 517 + 21), reference TS, boundary/headless/schema checks and all six gate demos passed separately. Synthetic 5 samples -> 41 regular deposits, 8 CSS px spacing, 7.77 CSS px residual.
- [ ] No rasterization or new UI, no adaptive spacing, no document-space mapping, no native/GPU, official Vite/React 19, browser or physical Wacom acceptance. Fixed spacing and terminal policy provisional.

Acceptance: `npm run gate:brush`, `npm run demo:deposition`; see `ARCHITECTURE_B054.md` and validation report. Next proposed B055: elliptical brush rasterization and compositing.


## v0.55.0 — B055 / 216

Status: reference brush-tip rasterization delivered. 55 / 216 = 25.46%; phase 6: 3 / 12 (25%).

- [x] Reconciled B055 operator implementation with the verified B054 archive, preserving B054 fixes, example and demo. Added pure CPU elliptical tip operator, fixed 4x4 subpixel coverage, hardness ramp, rotation and premultiplied source-over; studio profile now ten operators. Reference and extended profiles unchanged.
- [x] 13 new tests; 1131 cumulative Node cases passed across split runs after fixing the obsolete nine-operator assertion, 26 Python schema cases, reference TS, boundaries, headless and schema checks, seven gate demos. 16-tip hand-authored 320x192 example, 983040 Float32 bytes, 17 tasks reused on warm render, exact byte equality.
- [ ] No automatic B054 deposit-to-graph lowering, no adaptive spacing, physical pigment mixing, live brush UI, GPU or native execution. Fixed 4x4 grid can miss subpixel tips. Full Vite/React 19 and physical Wacom acceptance pending.

Acceptance: `npm run test:brush-tip`, `npm run demo:brush-tip`, `npm run gate:brush`; see `ARCHITECTURE_B055.md`. Next proposed B056: parametric stroke graph lowering.

## v0.56.0 — B056 / 216

Status: parametric stroke graph reference implementation delivered. 56 / 216 = 25.93%; phase 6: 4 / 12 (33.33%).

- [x] Completed physical trace + brush + pipeline settings + style lower to a canonical graph with one CPU elliptical tip per regular deposit; source preserved in namespaced extension, exact recompile, editable mappings, stable node IDs, transparent/opaque background and document clipping.
- [x] 15 new tests; 1146 cumulative Node cases passed, 26 Python schema cases, strict reference TS, 37-package/88-source boundary and headless/schema checks. Synthetic 5 raw samples -> 41 deposits -> 42 nodes, 983040 bytes, warm reuse 42/42, edited render differs while raw gesture is identical. Regional crop and source reconstruction exact.
- [ ] Provisional 48 deposits / 65536 pixels, CSS-local 1:1 mapping, fixed spacing, no terminal deposit, source-over only. No interactive paint-host integration, adaptive spacing, multi-stroke document, physical pigment model, native GPU, official Vite/React 19 or Wacom acceptance. Existing UI unchanged.

Acceptance: `npm run test:parametric-stroke`, `npm run demo:parametric-stroke`, `npm run gate:brush`; see `ARCHITECTURE_B056.md`. Next proposed B057: stroke accumulation and flow, separating deposit alpha from stroke-wide opacity.

## v0.57.0 — B057 / 216

- Added optional flow and strokeOpacity style fields, isolated transparent accumulation and stroke.finish CPU operator; legacy graph lowering preserved.
- 11 additional tests (10 operator, 1 compiler integration); targeted suites 48/48, reference TypeScript and architecture checks passed. Full regression not rerun in this build.
- No UI changes; physical pigment mixing, GPU, Vite and Wacom acceptance pending.

Acceptance: `npm run test:brush-flow`, `npm run test:parametric-stroke`, `npm run test:cross-product`. Next proposed B058: deterministic brush scatter.

## v0.58.0 — B058 / 216

Status: deterministic brush scatter reference implementation delivered. 58 / 216 = 26.85%; phase 6: 6 / 12 (50%).

- [x] Optional strict versioned scatter profile; stateless uint32 seed/index/channel mixer, disk displacement, independent size/angle/opacity variation, bounded radius and preserved aspect, unchanged gesture lineage and terminal. Source-preserving lowering through existing tip and flow operators; legacy source compatibility.
- [x] Full `npm run gate:brush` exit 0: 1182 Node tests (25 new), 26 Python schema cases, reference TypeScript, boundaries/headless/schema checks and nine integration demos. B056 original and edited CPU pixel hashes match historical reports. Synthetic 5 samples -> 41 deposits -> 44 nodes; exact source replay, 44/44 warm reuse, distinct pixel hashes for different seeds. All previous files retained, existing UI assets unchanged.
- [ ] Fixed one-deposit-per-point lattice and 48-deposit/65536-pixel reference limits. Seed explicit; spacing edits may reassign indexed draws. Opacity variation attenuates only. Cross-runtime bitwise equivalence, interactive brush UI, physical pigment model, native GPU, Vite/React 19 and Wacom acceptance pending.

Acceptance: `npm run test:scatter`, `npm run demo:scatter`, `npm run gate:brush`; see `ARCHITECTURE_B058.md`. Next proposed B059: textured brush tips and procedural masks.

## v0.59.0 — B059 / 216

Status: procedural textured-tip reference implementation delivered. 59 / 216 = 27.31%; phase 6: 7 / 12 (58.33%).

- [x] Strict versioned tip-local texture profile, four deterministic mask families, seeded integer cell hash, normalized inverse-rotated coordinates, coverage attenuation before 4x4 subpixel averaging. Separate `stroke.textured-tip@1` operator in the studio profile, optional source field, exact reconstruction, scatter and flow compatibility. Legacy graph and pixels unchanged when absent; zero intensity byte-identical.
- [x] Full `npm run gate:brush` exit 0: 1208 Node tests (26 new), 26 Python schema cases, strict reference TypeScript, 37-package/91-source boundary and headless/schema checks, ten integration demos. B056 and B058 historical pixel hashes match. Five synthetic-input CPU renders, each 41 deposits / 44 nodes, exact source replay and warm 44/44 reuse. All 413 prior files retained; all five visual assets unchanged.
- [ ] Fixed tip-local pattern repeats per deposit, high frequencies may alias; no external image masks, canvas grain, physical materials, GPU, live parametric painting, Vite/React 19 or Wacom acceptance. Existing UI unchanged except build label.

Acceptance: `npm run test:textured-tip`, `npm run demo:textured-tip`, `npm run gate:brush`; see `ARCHITECTURE_B059.md`. Next proposed B060: adaptive brush spacing and deposition density.
