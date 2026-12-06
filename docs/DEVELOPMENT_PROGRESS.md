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
