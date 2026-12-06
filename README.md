# Photodope v0.1.0 — Modular Workspace & Application Shell

B001 / 216 · Platform Foundation · Frontend review candidate.

## Existing React + TypeScript + Vite project

Back up your current `src/`. Replace it with the `src/` in this package, copy `docs/` into your project, and run `npm install`, then `npm run dev`. The code uses React and React DOM only; no new runtime dependencies. The included `package.json`, `index.html`, `tsconfig.json` and `vite.config.ts` are for a standalone alternative, not required to overwrite an existing working Vite setup. Optionally update the HTML title to Photodope. Run `npm run build` in your own project before committing.

## Standalone

Use Node.js 22 LTS or another version compatible with your Vite installation. Extract this folder, run `npm install`, `npm run dev`. `npm run build` performs a TypeScript check and Vite production build.

## What works

- Glass shell, dock, contextual controls, inspector, radial shortcuts, status bar.
- Canvas, Components, Dojo, Pen Lab, Brush Lab, Shader Lab navigation.
- Shared preview sliders, layer selection/add/visibility flags, undo/redo of document UI snapshots, zoom, command palette (Ctrl/Cmd+K, Enter, Escape).
- Local controls for component slots, lesson selection, illustrative path scrub, calibration controls, device/profile selection and editable example WGSL text.

## Boundaries

The bundled artwork is an original procedural static JPEG, not a shader or a rendered document. Layer visibility and parameters change UI state only. The graph is illustrative, not executable; the dojo does not score gestures, the hardware is not detected, and the WGSL editor does not compile. No native Rust, wgpu, Tauri, API server, persistence or CRDT has been implemented. `EngineBridge` is an explicit unavailable capability contract. The shell is intentionally browser-based to integrate with the existing Vite project; the physical multi-product workspace and dependency enforcement are still pending. UI labels are English to match the approved concepts. No external icon package is needed; the icon set is local SVG.

## Validation

TypeScript transpilation (9 source modules) and a Chromium UI smoke test with an offline React 18.2 runtime passed. The official npm install and Vite build could not be executed in this environment because the npm registry is unreachable. Full typechecking against the actual project dependencies and hardware validation remain pending. See `docs/DEVELOPMENT_PROGRESS.md`.
"# Photodope" 
