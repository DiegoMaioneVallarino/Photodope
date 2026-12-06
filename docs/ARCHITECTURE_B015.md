# B015 — Spatiotemporal Operator Contract

## Boundary

This is a TypeScript reference planning contract, not an evaluator. `kernel/operator-contracts` consumes the product-neutral B013/B014 signature catalog and exact rational time. The existing time implementation has moved to `kernel/time`; `@graphics/temporal` remains a compatibility facade, exporting the same classes and functions. The architecture policy permits only the explicit operator-contracts -> graph-ir/time kernel edges. No UI or product dependency enters the kernel. No new external runtime dependency.

`ContractCatalog` validates version 1 data-only declarations against exact operator IDs and versions in the signature catalog. Each declared output has a rule for every declared input; disconnected optional inputs are omitted at planning time. Every parameter/resource slot is required and exact. Numeric parameters have finite inclusive bounds; boolean and 2/3/4-dimensional vectors are supported. Enum parameters, typed media formats, resource content decoding and color conversions are not yet supported. Contracts are host-supplied data, not executable plugin registration. Unknown declarations and invalid/duplicate rules fail closed.

## Request and requiredInputs

Request fields: half-open positive integer pixel rectangle, explicit time clock and canonical rational seconds, rational scale (currently 1 only), draft/final quality, linear-srgb working-color label. All nodes provisionally share document bounds and clock. No cross-clock conversion or per-node extents. Output must be inside document bounds and time must be in [start,end). Frame mode requires a full-document output; tile mode accepts any in-bounds region. This is not yet tile-grid decomposition.

For each connected input, `requiredInputs` maps the output region using same/full/halo rules. Halo can be fixed or derived from a bounded numeric parameter sampled at output time. Radius is rounded upward and clipped to document bounds; pixel boundary behavior is not yet implemented. Each rule has 1–32 distinct rational offsets, sorted in increasing order. Each offset is added exactly to the requested sample; out-of-range samples and arithmetic overflow fail instead of silently clamping. No recursive traversal, time ranges, temporal feedback, simulation, scheduling or rendering. The one-hop plan is immutable and contains named input requests, sampled parameters, resource hashes, declared backend and determinism metadata. `executable:false` is explicit. Declared CPU/GPU support is not proof of a working implementation. Pure/stateful/external metadata does not authorize caching or execution.

Declared memory: output pixels × outputBytesPerPixel; scratch = fixedScratchBytes + output pixels × scratchBytesPerPixel. BigInt arithmetic, decimal strings on wire. These are operator-declared local estimates, not peak memory or allocations; input buffers, GPU alignment, actual algorithm and transitive dependencies are excluded. Zero bytes per pixel is allowed for non-raster declarations. Provisional limits: 4096 operators, 256 slots/outputs, 32 offsets per input, 16384-pixel halo, 2 MiB catalog JSON in adapter. All input extents and sample times are shared with the document in this reference implementation.

## Integration

`planGraphOperator` compiles the source document through B014 strict port compatibility, resolves the selected node/output, checks the selected node's parameter binding types and exact parameter/resource slots, evaluates its bound parameters via B008 at the requested sample and resolves incoming addresses to named source endpoints. It does not validate operator contracts/bindings for unselected nodes or verify resource bytes; the next dependency planner will need to perform these checks for the entire reachable subgraph. The selected operator's signature and contract are validated against the same catalog. A data-only contract does not grant execution rights. The existing headless facade exports `inspectOperatorPlan` and advertises one-hop planning, not rendering.

```cmd
npm run headless -- plan-operator fixtures/graph-document-v1.json fixtures/graph-signatures-v1.json fixtures/operator-contracts-v1.json fixtures/operator-request-v1.json fixtures/headless-data.json
```

Fixture: requested rectangle (100,100,128,128), time 1, pressure .75, interpolated size 20 => radius 15. Input rectangle (85,85,158,158), source `source.image`. Declared output and scratch each 262144 bytes; total 524288 bytes excluding inputs. No pixel values produced. The source fixture's resource is a synthetic blob, not an image.

## Acceptance and remaining work

22 new Node tests, cumulative regression suite and targeted strict TS checks. Native parity, real renderer, full dependency resolution, ROI decomposition, color management, cache, CPU/GPU execution and production resource store are later builds. Full npm install, React 19/Vite build, Rust build, CI and Windows acceptance remain pending. UI unchanged except version labels. Next B016: Dependency Resolution.
