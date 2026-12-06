# Photodope v0.2.0 — Package Boundaries & Dependency Governance

B002 / 216 · Platform Foundation · Review candidate.

## Update from v0.1.0

This build changes the repository structure. **Do not copy only `src/`.** Back up your project (including any local changes) and keep `.git/`. Move the old `src/` outside the repository, then copy the full contents of this ZIP into the existing project root, merging `docs/` and replacing the supplied root configuration files. Do not overwrite your own work without comparing it. Alternatively, extract to a new folder and run it independently. The canonical UI now lives in `products/photodope/desktop/src/`; the root `src/main.tsx` mounts it.

Node 22 recommended. From the project root in Windows CMD:

```cmd
npm install && npm test && npm run build && npm run dev
```

No new third-party runtime dependencies. npm links the local workspaces automatically. Do not run `npm install` separately inside each workspace. The old v0.1.0 preview state was session-only, so no document migration is needed.

## Optional native checks

Rust and Cargo must be installed and on PATH. The web UI does not require Rust yet. From the root:

```cmd
npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe
```

Expected probe: kernel version 0.2.0, Scaffold, zero registered operators. No native rendering or desktop transport is claimed.

## What's new

- Physical npm and Cargo workspaces, product-independent shared UI and bridge.
- Public exports, exact internal npm dependency versions, source import policy, native metadata policy and CI workflow.
- Existing Canvas, Components, Dojo, Pen Lab, Brush Lab, Shader Lab and command palette preserved.
- Before Effects reserved as a separate product boundary, not implemented.

## Validation and limitations

Seven policy unit tests passed; actual TypeScript import scan passed for four packages and 18 source/style files. Two deliberately illegal source imports were rejected, then removed. Twelve modules transpiled offline and Chromium UI smoke tests passed with a locally available React 18.2 runtime. The Canvas screenshot comparison differs only in the bottom version-label area. Full npm dependency resolution, React 19 typecheck, Vite production build, Cargo compilation and GitHub Actions execution remain unverified in this environment (npm packages and Rust toolchain unavailable). No lockfiles have been generated. Run the commands above locally before accepting this build.

The artwork is static. Preview parameters and layer flags affect local UI state only. No executable graph, actual shader execution, hardware input, persistence, remote API, native engine or CRDT. See `docs/ARCHITECTURE_B002.md` and `docs/DEVELOPMENT_PROGRESS.md`.
