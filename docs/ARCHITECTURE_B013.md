# B013 — Typed Graph IR

## Goal and boundaries

The open graph document is a persistent, human-readable representation; the IR is an immutable, normalized representation for future evaluation. B013 resolves operator identities, versions, port directions and topology. It is **not** a validated executable graph. The TypeScript reference implementation lives in `kernel/graph-ir`, has no dependencies, and does not import document formats, products, UI, platform services or operator implementations. `integration/graph-compiler` adapts the validated B009 document into the kernel input. The original validated document is retained beside the IR (`CompiledGraph`) for later parameter, resource, spatial and temporal evaluation. The native Rust kernel remains a scaffold with temporal primitives; native IR and conformance are not delivered in B013.

## Contract

`OperatorCatalog` accepts an explicit data-only list of `{id, version, inputs, outputs}` signatures. Each port has an `id` and a `type`: `image`, `mask`, `number`, `boolean`, `text`, `geometry`, or `vector` with size 2/3/4. These are coarse semantic kinds, not pixel formats, color spaces, geometry layouts or memory representations. Operator versions are exact; there is no fallback to a different version. Names may repeat between input and output directions, but not within one direction. No signature can load or execute a plugin.

`lowerGraph(input, catalog)` produces `GraphIR` v1:

- `nodes`: topologically ordered dense indices, stable original IDs, exact operator references, sorted typed input/output arrays, input source addresses (or null), sorted parameter and resource bindings.
- `edges`: source output and destination input addresses `{node, port}`, ordered by destination index and port index.
- `outputs`: sorted named output addresses.
- `validation: 'resolved-structure'`, `compatibilityChecked: false`, `executable: false`.

Indices are compilation-local and must never be persisted as document identities or reused across graph edits. Deterministic Kahn traversal seeds its FIFO queue by sorted node IDs and visits sorted outgoing edges. Node/edge/port/signature array permutations do not change the result. The order is deterministic, not necessarily the lexicographically smallest topological order. Disconnected nodes are retained; reachability and demand-driven evaluation belong to later builds. Unconnected input slots are null. No conversion, pruning, constant folding, fusion, scheduling or execution is performed.

The kernel independently rejects duplicate nodes/signatures/ports, missing nodes, missing operator versions, wrong-direction/unknown ports, duplicate incoming connections and instantaneous cycles. The adapter first validates document parameter/resource references using B009. It retains unknown document extensions as inert data. The kernel does not verify parameter/resource reference existence outside that adapter. Type compatibility, required-input/default policy, parameter/resource slot contracts and conversion rules are intentionally deferred to B014/B015. The IR cannot be treated as executable even if all port kinds happen to match.

## Limits and trust

Inherited document limits apply. Provisional IR limits: 4096 nodes, 16384 edges, 4096 signatures, 256 ports per direction per signature, 256 named outputs, 4096 bindings per kind per node. The CLI limits signature JSON to 2 MiB; the adapter uses the B009 JSON snapshot complexity budget. Signatures are validated and copied, and returned IR records/arrays are frozen. These are in-process data validation and architectural boundaries, not a sandbox for hostile JavaScript objects/proxies. No canonical cross-language IR encoding or durable IR format is promised. Signature JSON is a fixture contract, not yet an external standardized schema.

## Headless inspection

```cmd
npm run headless -- compile-ir fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json
```

The two fixture operators are non-executable examples. The output contains the complete IR, not pixels. `validate` remains structural-only and can inspect documents with unknown operators; `compile-ir` fails if the explicit catalog cannot resolve them. `capabilities` advertises `graphIR: 'resolved-structure'`, `portCompatibility: false`, `rendering: false`. The CLI remains read-only and reports errors as JSON. The dependency policy adds only `integration/headless -> integration/graph-compiler`; the static headless closure admits the two new neutral packages.

## Validation and next gate

20 new Node tests exercise deterministic lowering, fan-out, multiple ports, disconnected/empty graphs, exact versions, missing/wrong-direction ports, duplicate destinations, cycles, type representation, immutability, limits, document adapter validation and CLI output. The 146 inherited tests and 26 Python schema cases pass. The reference foundation gate, targeted strict TS check, schema drift check, dependency and headless closure checks, and recovery demo pass. Full npm install, Vite/React 19 build, native Rust, CI, lockfiles and Windows acceptance remain pending. No UI design changes; no browser smoke run in B013.

Next B014: Node & Port Compatibility. Introduce explicit type matching, required inputs and conversion policy before the IR may progress toward execution.
