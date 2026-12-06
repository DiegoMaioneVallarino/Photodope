# B014 — Node & Port Compatibility

## Scope

B013's structural lowering remains deliberately permissive about unconnected inputs and mismatched types so incomplete editing graphs can be inspected. B014 adds a separate, product-neutral compatibility gate to the existing dependency-free TypeScript `@graphics/graph-ir` package. It does not load or execute operators.

## Signature policy

Input signatures accept `{id,type,required?:boolean}`; omitted `required` defaults to true (including B013 catalogs). The normalized input signature always has an explicit boolean. Outputs remain `{id,type}` and reject input-only metadata. Optional means an absent edge is allowed; it does not mean a connected value may have a different type or that the kernel supplies a default. The experimental IR version stays 1; this is an additive input metadata change. Persist the open graph document and catalog, not compiled IR.

Compatibility is nominal and exact across image, mask, number, boolean, text, geometry and vector dimensions 2/3/4. There are no implicit coercions, broadcasts, image-to-mask conversions, or vector resizing. Explicit converter operators can be declared later using ordinary typed signatures; no converter implementations are shipped in B014. Image color spaces, pixel layouts, alpha semantics, geometry subtypes, parameter/resource binding contracts and execution availability are not checked by this coarse gate.

## APIs

- `comparePortTypes(source,target)` returns `EXACT`, `KIND_MISMATCH`, or `VECTOR_SIZE_MISMATCH`.
- `checkGraphPorts(ir)` returns an immutable report with named source/target endpoints and actual/expected types; unconnected required inputs produce `REQUIRED_INPUT_MISSING`. All nodes are checked, including disconnected nodes. Reports are deterministic in topological node and sorted input-port order.
- `requireCompatibleGraph(ir)` returns a `CompatibleGraphIR` with `validation:'compatible-ports'`, `compatibilityChecked:true`, `executable:false`, or throws `PortCompatibilityError` with the complete report. It does not mutate the structural IR. A module-local WeakSet restricts these checks to immutable IR produced by `lowerGraph` in the same runtime. Recompile source documents rather than trusting serialized flags. A future evaluator must enforce its own execution contracts.
- `checkConnection(ir,from,to)` is a non-mutating preflight for future UI: validate endpoint existence and direction, exact type, input occupancy, and whether adding an edge would close an instantaneous cycle. Unknown endpoints throw structural errors. For valid endpoints, the diagnostic priority is type, occupancy, then cycle. Fan-out is permitted; no automatic edge replacement. Preflight does not certify the rest of the graph.
- `compileCompatibleGraph` / `compileCompatibleGraphText` combine document validation, lowering and strict compatibility. The existing `compileGraph` / `compileGraphText` remain structural.

## Headless

`compile-ir` remains structural. `check-ports` returns a report, exit 0 when compatible, 2 when incompatible, 1 for malformed inputs/structural errors. `ok:true` means the report was produced, not that compatibility passed. `compile-compatible` returns checked non-executable IR, or exit 1 and a `PORT_COMPATIBILITY` error with report. Both use explicit data-only catalogs and bounded file reads. `fixtures/graph-signatures-incompatible-v1.json` intentionally produces two diagnostics (image -> mask, missing strength) and one absent optional input (label).

## Validation and limits

20 new Node tests, including the full 9x9 compatibility matrix, legacy input normalization, optional/required inputs, deterministic reports, forged IR rejection, fan-out, occupied inputs, cycles and CLI exit codes. No new external dependencies or packages. Inherited graph and catalog size limits apply. Full gate: 186 Node tests, 26 Python schema cases, 15-package/32-file boundary scan, 8 neutral/15 CLI import closure, targeted strict TypeScript and recovery demo passed. UI source unchanged except build label; no new Chromium run. Full Vite/React 19 install/build, native compilation, CI, lockfiles and Windows/user acceptance remain pending.

Next: B015 — Spatiotemporal Operator Contract (operator metadata, execution capabilities, spatial/temporal request and required-input contracts).
