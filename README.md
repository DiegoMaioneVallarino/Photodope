# Photodope v0.6.0 — Transactions, Actors & Causality

B006 / 216 · Platform Foundation · Review candidate.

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

- Atomic local document transactions with detached staging, one grouped history record, rollback on rejection, and grouped undo/redo.
- Host-supplied actor IDs and per-step source provenance; active causal parent and monotonic local document revision including undo/redo.
- Existing 17 public action contracts and visual shell preserved; only release label updated. Transaction API is internal, no authenticated identity or distributed collaboration yet. See `docs/ARCHITECTURE_B006.md`.

## Validation

50 Node tests passed (12 new transaction tests), 19 Python JSON Schema fixtures, source scan (7 packages, 23 files), targeted strict TypeScript check and offline Chromium smoke test (React 18.2). Full npm install, React 19/Vite build, native compilation, CI, lockfiles and target acceptance remain pending. Tests used local workspace links and available TypeScript; these links are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
