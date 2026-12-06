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
