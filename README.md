# Photodope v0.4.0 — Public API Schema & Type Contracts

B004 / 216 · Platform Foundation · Review candidate.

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

- Product-neutral API contract package with independent protocol/action version checks and structured errors.
- Generated action manifest, request/response JSON Schemas and discriminated TypeScript types for all 17 preview actions.
- Deterministic generation and drift check: `npm run schema:generate`, `npm run schema:check`.
- Optional Python example (`python -m pip install jsonschema`, then `python examples/api-contracts/validate.py`) checks the same fixture file independently. No Python SDK or remote call.
- UI preserved; only release label updated. No real rendering, persistent document, shader execution, hardware detection, native transport, server or authentication.

## Validation

27 Node tests passed, source scan passed (6 packages, 22 files), four generated artifacts verified, 19 Python JSON Schema fixtures passed, targeted strict TypeScript check passed. Full npm install, React 19/Vite build, native compilation, CI, lockfiles and target acceptance remain pending. Tests used local workspace links and available TypeScript 5.8.3; these links are not shipped. See `docs/ARCHITECTURE_B004.md` and `docs/DEVELOPMENT_PROGRESS.md`.
