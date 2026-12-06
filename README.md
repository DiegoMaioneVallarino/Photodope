# Photodope v0.3.0 — Universal Action Registry

B003 / 216 · Platform Foundation · Review candidate.

## Update

Back up local work and preserve `.git/`. Copy the entire ZIP into the existing project root, comparing any local modifications before replacing files. If upgrading directly from B001, move the old `src/` outside the repository first; the canonical UI lives in `products/photodope/desktop/src/`. Alternatively extract to a new folder. Node 22.16+ recommended. From Windows CMD:

```cmd
npm install && npm test && npm run build && npm run dev
```

No new third-party runtime dependencies; npm links local workspaces. The shared action package is TypeScript only. Native checks are optional for running the web preview:

```cmd
npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe
```

Expected native probe (not executed here): kernel version 0.3.0, Scaffold, zero registered operators.

## Changes

- Product-neutral registry, serializable immutable action descriptors and restricted payload validation.
- 17 preview actions, 10 palette presets, keyboard undo/redo through the same registry as the UI.
- Explicit parameter and layer actions replace arbitrary reducer patches; session-local layer IDs are deterministic.
- No visual redesign or new native/network dependencies. Local lab demo controls remain local.

## Validation

10 action tests and 7 inherited boundary tests passed; source scan passed for 5 packages and 21 source/style files. Strict typecheck of the registry and action/state modules passed using the available TypeScript compiler. Offline transpilation (15 modules) and Chromium smoke tests with React 18.2 passed. Full npm install, React 19 typecheck, Vite build, Rust compilation, CI and target machine acceptance are still pending; no lockfiles generated. The user has requested deferring target acceptance tests, not removing them.

The artwork is static. No real rendering, persistent document, shader execution, hardware detection, native transport or remote API. Source metadata is not authorization. See `docs/ARCHITECTURE_B003.md` and `docs/DEVELOPMENT_PROGRESS.md`.
