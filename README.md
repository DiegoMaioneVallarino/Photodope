# Photodope v0.17.0 — Incremental Evaluation Engine

B017 / 216 · Spatiotemporal Graph · Reference incremental evaluation candidate; full platform acceptance pending.

## Update

Back up local work and preserve `.git/`. Copy the entire ZIP into the existing project root, comparing local modifications before replacing files. If upgrading directly from B001, move the old `src/` outside the repository first; canonical UI is in `products/photodope/desktop/src/`. Alternatively extract to a new folder. Node 22.16+ recommended.

```cmd
npm install && npm run gate:foundation && npm run demo:incremental && npm run build && npm run dev
```

No new third-party runtime dependencies. Rust is optional for web preview. Native checks pending:

```cmd
npm run check:native && cargo test --workspace && cargo run -p graphics-native-probe
```

## Headless reference host

```cmd
npm run headless -- capabilities
npm run headless -- validate fixtures/graph-document-v1.json
npm run headless -- compile-ir fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
npm run headless -- check-ports fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
npm run headless -- compile-compatible fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
npm run headless -- plan-operator fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json fixtures/operator-contracts-v1.json fixtures/operator-request-v1.json fixtures/headless-data.json
npm run headless -- plan-dependencies fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/dependency-request-v1.json fixtures/headless-data.json
npm run headless -- sample fixtures/graph-document-v1.json 1 effectiveSize fixtures/headless-data.json
npm run headless -- resolve fixtures/headless-component.json fixtures/headless-instance.json
npm run headless -- recover-preview fixtures/headless-preview.jsonl
npm run headless -- verify-resource fixtures/graph-document-v1.json sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad fixtures/headless-resource.bin
```

Read-only JSON CLI, product-neutral reference facade, explicit preview journal adapter, bounded file reads and static import-closure gate. No React required to execute these commands. `npm run demo:recovery` remains available. `compile-ir` lowers a validated document using an explicit data-only operator signature catalog. It produces deterministic typed topology, not executable code. `check-ports` reports exact type compatibility and required inputs (exit 2 for incompatibility); `compile-compatible` rejects incompatible graphs and emits checked, still non-executable IR. No implicit conversions. `plan-operator` resolves one selected output request into spatial and temporal input requests, sampled parameters and declared memory estimates. It is one-hop planning, not execution. `plan-dependencies` expands the complete reachable request DAG, deduplicates exact requests, promotes frame operators to full bounds, and emits topologically ordered tasks with consumer dependency links. See `docs/ARCHITECTURE_B016.md`. It does not render or cache pixels. Exact time now lives in the kernel with the existing public facade retained. See `docs/ARCHITECTURE_B015.md`. Operator evaluation is pending. No rendering, native transport, server, production persistence or visual redesign. See `docs/ARCHITECTURE_B012.md` for CLI exit codes and `docs/ARCHITECTURE_B013.md` for the IR contract; see `docs/ARCHITECTURE_B014.md` for compatibility policy and CLI diagnostics.

## Incremental evaluation

`npm run demo:incremental` runs a trusted synthetic byte-artifact evaluator over the diamond graph. It demonstrates cold, unchanged and partially invalidated generations. The engine retains only the last successful request DAG, compares local semantics and producer tokens, and rejects nonpure operators and serialized plans. No actual pixel rendering. See `docs/ARCHITECTURE_B017.md` for host obligations and provisional memory limits.

## Validation

256 Node tests (25 new), 26 Python structural cases, 19-package/36-file boundary scan, 12 neutral/19 CLI module import closure, targeted strict TypeScript and disk recovery demo passed. UI source comparison passed; no new browser smoke run. Full npm install, React 19/Vite build, native compilation/conformance, CI, lockfiles and target acceptance remain pending. Local workspace links used for tests are not shipped. See `docs/DEVELOPMENT_PROGRESS.md`.
