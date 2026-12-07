# B044 — Canvas & Workspace Integration Gate

## Scope

Close phase 4 at the reference implementation level. No new product actions, renderer operators, UI layout, styling, artwork, document schema or native dependencies. Correct the stale project-menu build label (B042 in B043) and guard it against the root package version during the current pre-1.0 numbered build series.

## Reproducible gate

`npm run gate:workspace` extends `gate:runtime` with the workspace integration demo. `npm run test:workspace-integration` runs six new Node integration tests, included in the cumulative suite. `npm run demo:workspace-integration` runs five end-to-end model scenarios and emits JSON. The scenario code uses real public product and shared reference contracts; no mock renderer. The presentation scenario uses a fake Canvas2D adapter only for its backing-store write assertions.

1. Creative cycle: camera anchor and pan, document-space conversion, grid snap, rotate/scale, duplicate, opacity, reorder, hide, blank layer, warm/fresh equality, six undo/redo operations, canonical save/open and post-open allocation. Six layers, 1,408-byte JSON, 61,440 pixels, 20 reused tasks on repeat. Full Float32 buffers match exactly on restoration.
2. Presentation: RGBA8 equals the shared headless result, resize preserves document point under center, no resampling in presentation adapter.
3. API: four validated action envelopes form one local transaction; its document and render match four individual edits. Invalid second step rolls back the whole transaction. This is not a network server or authorization test.
4. Maximum stack: 20 layers with distinct affine transforms and opacities, 62 evaluated tasks, 6,659-byte snapshot, independent restore byte-exact.
5. Lifecycle: reject invalid version and stale revision without mutation, transparent new document, fresh history, restore exact.
6. Build metadata: product version and label agree with root manifest.

## Browser smoke evidence

Auxiliary Chromium/React 18.2 mount: wheel zoom, middle drag, Home, no additional backing-store writes during navigation; duplicate, grid-aligned transform with unchanged draft pixels, opacity keyboard adjustment, reorder, visibility, undo/redo; actual browser download, new transparent canvas, open the file in a fresh page and continue editing. No page errors. The downloaded `fixtures/workspace-integration-v1.canvas.json` was independently rendered through CanvasSurfaceSession; its RGBA8 SHA-256 matches the browser readback. This smoke is recorded evidence, not an automated browser test shipped with the npm gate. The screenshot is from the actual live CPU workspace.

## Acceptance boundary and outstanding work

Reference integration passed: 918 Node tests, 26 Python schema cases, strict reference TypeScript, 36-package boundaries, headless closure, generated schema check, recovery, 48-case graph conformance and 49 cross-product renders. No official Vite/React 19 build or full UI typecheck in this environment. Cargo/GPU, physical devices, performance/latency, local user acceptance remain unverified. The fixed 320x192 demo source catalog, 20-layer cap, geometric transform draft, preview-only shader/brush controls, no arbitrary assets or editable paint on blank layers, session-only history and viewport remain limitations. No claim of production readiness. Phase 5 may proceed against the reference contracts; native and local acceptance are still required.
