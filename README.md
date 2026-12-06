# Photodope v0.9.0 — Open Graph Document Format

B009 / 216 · Platform Foundation · Review candidate.

## Update

Back up local work and preserve `.git/`. Copy the entire ZIP into the existing project root, comparing local modifications before replacing files. If upgrading directly from B001, move the old `src/` outside the repository first; canonical UI is in `products/photodope/desktop/src/`. Alternatively extract to a new folder. Node 22.16+ recommended.

```cmd
npm install && npm test && npm run build && npm run dev
```

No new third-party runtime dependencies. Rust is optional for web preview. Native checks pending:

```cmd
npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe
```

## Changes

New `@graphics/graph-document` reference codec: versioned product-neutral JSON, spatial/temporal domains, nodes, edges, animatable parameters, content-addressed resource descriptors, outputs and inert extensions. See `docs/ARCHITECTURE_B009.md`, `schemas/graph/v1/document.schema.json` and `fixtures/graph-document-v1.json`. No actual file loading/saving, blob store, operator execution or native codec yet. UI unchanged except version label.

## Validation

93 Node tests (15 new), 26 Python structural schema cases, 10-package/26-file boundary scan, targeted strict TS check and offline Chromium smoke test (React 18.2) passed. Full npm install, React 19/Vite build, native compilation and conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
