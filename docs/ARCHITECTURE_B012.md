# B012 — Headless Foundation & Architecture Gate

Status: TypeScript reference gate passed locally; full platform acceptance pending.

## Boundaries

- `integration/headless`: neutral reference facade; consumes only shared graph, parameter, temporal, component and recovery contracts. No filesystem, DOM, React, product UI, native renderer or network dependencies.
- `scripts/headless.mjs`: Node composition root, bounded file reads, UTF-8 decoding, argument parsing, JSON output, process exit status. The explicit `recover-preview` command selects the existing Photodope preview adapter. The journal never chooses executable code.
- `scripts/check-headless.mjs`: AST-based static import closure lint for the neutral facade and CLI. The latter may use Node builtins and the Photodope pure core adapter. The neutral facade may not import product code. This lint is not a sandbox and does not prove all future dynamic behavior.
- Existing desktop entry, layout, CSS and assets remain unchanged apart from version labels. No native transport is connected.

## CLI contract (experimental)

Node 22.16+; install workspace dependencies first. The CLI is read-only; it never modifies input files or executes graph operators. Paths are explicitly supplied by the caller. File reads are bounded by existing B009/B011 budgets, with regular-file checks before and after open. JSON is decoded as strict UTF-8. No automatic resource path resolution.

```cmd
npm run headless -- capabilities
npm run headless -- validate fixtures/graph-document-v1.json
npm run headless -- sample fixtures/graph-document-v1.json 1 effectiveSize fixtures/headless-data.json
npm run headless -- sample fixtures/graph-document-v1.json 1/2 size
npm run headless -- sample fixtures/graph-document-v1.json 1 "*" fixtures/headless-data.json
npm run headless -- resolve fixtures/headless-component.json fixtures/headless-instance.json
npm run headless -- recover-preview fixtures/headless-preview.jsonl
npm run headless -- verify-resource fixtures/graph-document-v1.json sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad fixtures/headless-resource.bin
```

For machine-readable output without npm's banner use `npm run --silent headless -- ...` or invoke `node --disable-warning=ExperimentalWarning --experimental-strip-types scripts/headless.mjs ...` directly.

- Time is integer seconds or `n/d`, normalized by B007; the reference facade accepts canonical rational wire values. Samples must lie in the document's half-open `[start,end)` interval. `*` samples all parameters and requires all external data; a single parameter samples only its dependencies.
- Validation is structural only; operator references remain inert. Slot resolution does not expand or render a component. Resource verification checks bytes and SHA-256, not media decoding.
- Recovery returns the verified prefix, status, byte/record counts, tail and state (or null). It is specific to the preview adapter in the CLI; the library accepts a trusted generic adapter. It does not repair or overwrite files.
- Exit 0: complete success. Exit 1: invalid input/error or no verified genesis. Exit 2: usable partial recovery or resource mismatch. JSON `ok: true` indicates a processed command, not successful verification; inspect `result.status`/`result.verified` and the exit code. Invalid arguments and exceptions produce `ok: false` on stderr.
- The resource fixture is three bytes `abc`, not an image. The preview journal fixture is a deterministic synthetic transaction, not an actual user's document.

## Phase 01 gate

`npm run gate:foundation` runs the cumulative Node suite (including schema drift, package boundaries, CLI and static headless closure) and the isolated disk recovery demo. CI runs this gate before the official Vite build. Native metadata and Cargo tests remain in the separate native CI job.

| Criterion | Local result |
|---|---|
| B001–B011 cumulative Node suite | 129 passed |
| B012 reference and CLI tests | 17 passed |
| Python API/graph structural fixtures | 26 passed |
| JS/TS package boundaries | 13 packages, 30 source/style files |
| Headless static closure | 6 neutral modules, 13 CLI modules |
| Negative architecture probe | forbidden Flowfeel import rejected, restored |
| Targeted strict TypeScript | passed |
| Disk recovery demo | passed |
| Official npm install / React 19 / Vite | pending |
| Rust compile, native temporal conformance and native boundaries | pending (Cargo unavailable) |
| Windows acceptance / CI execution / lockfiles | pending |

No claim of native graphics execution, operator conformance, production persistence, HTTP/JSON-RPC server, GPU rendering or complete product functionality. B013 begins Typed Graph IR; native and local acceptance are outstanding gate obligations, not waived by the reference pass.
