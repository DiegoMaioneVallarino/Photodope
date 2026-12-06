# Photodope v0.5.0 — Semantic Operation Engine

B005 / 216 · Platform Foundation · Review candidate.

## Update

Back up local work and preserve `.git/`. Copy the entire ZIP into the existing project root, comparing local modifications before replacing files. If upgrading directly from B001, move the old `src/` outside the repository first; the canonical UI lives in `products/photodope/desktop/src/`. Alternatively extract to a new folder. Node 22.16+ recommended. From Windows CMD:

```cmd
npm install && npm test && npm run build && npm run dev
```

No new third-party runtime dependencies. Rust is optional for running the web preview. Native checks remain pending:

```cmd
npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe
```

## Changes

- Shared product-neutral semantic operation engine; document handlers now produce operations with sequence, action identity/version, payload and immutable before/after snapshots.
- Undo/redo move operation records and restore document metadata, without rolling back workspace state or allocation counters.
- Replay helper re-executes complete ordered invocation sequences; no user-facing macro recording or durable journal yet.
- Existing 17 action contracts and visual shell preserved; only release label updated. No actual painting, native execution, shader execution, hardware detection, server or authentication.

## Validation

38 Node tests passed, source scan passed (7 packages, 23 files), four generated artifacts verified, 19 Python JSON Schema fixtures passed, targeted strict TypeScript check passed. Offline React 18.2 Chromium smoke test passed. Full npm install, React 19/Vite build, native compilation, CI, lockfiles and target acceptance remain pending. Tests used local workspace links and available TypeScript; these links are not shipped. See `docs/ARCHITECTURE_B005.md` and `docs/DEVELOPMENT_PROGRESS.md`.
