# Photodope v0.11.0 — Journal, Recovery & Resource Identity

B011 / 216 · Platform Foundation · Review candidate.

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

New `@graphics/recovery`: versioned hash-chained JSONL journal, full-state checkpoints, deterministic replay and verified prefix recovery, strict UTF-8 byte recovery, SHA-256 resource identity, bounded in-memory deduplication and manifest verification. A preview adapter reuses the existing action and transaction engine. The UI is unchanged except version labels. No automatic saving or production disk store yet.

```cmd
npm run demo:recovery
```

The demo uses an isolated temporary directory, simulates an incomplete journal record and verifies a content-addressed blob, then cleans up. See `docs/ARCHITECTURE_B011.md`.

## Validation

129 Node tests (18 new), 26 inherited Python structural schema cases, 12-package/29-file boundary scan, targeted strict TS check and disk demo passed. UI source comparison passed; no new Chromium smoke run. Full npm install, React 19/Vite build, native compilation and conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
