# Photodope v0.10.0 — Component & Slot Contracts

B010 / 216 · Platform Foundation · Review candidate.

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

New `@graphics/component-contracts`: versioned reusable graph definitions, typed image/text/color/number/clip slots, default values, required values, instance overrides, pinned/follow revision references, immutable validation and deterministic JSON codec. See `docs/ARCHITECTURE_B010.md` and `fixtures/component-contract-v1.json`. Slot resolution produces binding records only; actual graph materialization, layout, resource verification and upgrades are deferred. UI unchanged except version labels.

## Validation

111 Node tests (18 new), 26 inherited Python structural schema cases, 11-package/27-file boundary scan and targeted strict TS check and offline Chromium interaction smoke test (React 18.2) passed. Full npm install, React 19/Vite build, native compilation and conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
