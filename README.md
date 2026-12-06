# Photodope v0.8.0 — Animatable Parameter System

B008 / 216 · Platform Foundation · Review candidate.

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

New `@graphics/parameters` TypeScript reference evaluator: constants, keyframes, expressions, bindings, explicit host data. Numeric/vector/discrete types, step/linear/smoothstep, exact rational key ordering, validated dependency DAG, immutable definitions and JSON round trip. See `docs/ARCHITECTURE_B008.md` and `fixtures/parameters-v1.json`. UI and existing action schemas unchanged except build label. No actual animation editor, native parameter evaluator or rendering yet.

## Validation

78 Node tests (17 new), 19 Python schema fixtures, 9-package/25-file boundary scan, targeted strict TS check and offline Chromium smoke test (React 18.2) passed. Full npm install, React 19/Vite build, native compilation and conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
