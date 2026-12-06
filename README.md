# Photodope v0.7.0 — Rational Time & Temporal Domains

B007 / 216 · Platform Foundation · Review candidate.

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

Exact rational time, frame rates, rounding, domain identity, half-open ranges and explicit affine mappings. New `@graphics/temporal` and native `graphics_kernel::time` source. Shared frame fixtures. Existing public action contracts and visual shell preserved; footer version and stale build ID corrected. No actual playback or timeline yet. See `docs/ARCHITECTURE_B007.md`.

## Validation

61 Node tests passed (11 new temporal tests), 19 Python JSON Schema fixtures, 8-package/24-file source scan, targeted strict TS check and offline Chromium smoke test (React 18.2). Full npm install, React 19/Vite build, native compilation and conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
