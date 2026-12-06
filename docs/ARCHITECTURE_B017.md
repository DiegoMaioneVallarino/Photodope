# B017 — Incremental Evaluation Engine

Status: TypeScript reference implementation; no image renderer or native runtime yet.

## Contract and boundaries

`@graphics/incremental-engine` consumes an immutable, in-process `DependencyPlan` from B016. The planner attaches domain/catalog provenance through a private WeakMap. JSON plans remain inspection artifacts; they cannot be fed back as executable requests. The engine does not import the document format, UI, or filesystem. The headless facade exports the engine; a trusted host supplies a synchronous `ArtifactEvaluator` that returns `Uint8Array`. The engine accepts pure declarations only and rejects an entire plan containing stateful/external operators before invoking the host. It is not a sandbox: the host must implement the declared semantics, validate resource content against its hash, keep its evaluator and backend configuration immutable for the lifetime of the engine, and avoid side effects or hidden mutable dependencies. Reset or replace the engine if that environment changes. No document can load executable code through this contract.

## Reuse and invalidation

Each successful generation retains exactly the reachable request DAG. Stable task identity is `(node ID, output port, normalized request)` scoped by document ID and domain (bounds, clock, interval). Task indices are deliberately excluded. The local comparison includes sampled parameter values, resource hashes, operator identity/version, normalized input requests, mode, determinism, backend declarations and declared memory. The normalized contract and signature are compared as well, conservatively invalidating changes even when the operator version was not bumped. Each recomputed result receives a monotonic session-local token; downstream entries compare the ordered tokens of their producers. A changed token invalidates consumers even when bytes happen to match. Unchanged unreachable metadata and reordering do not invalidate. A change to halo size can introduce new upstream requests, while the unaffected branch remains reusable. No approximate matching, implicit color conversion or partial region reuse.

Execution is sequential in topological order. The evaluator sees the actual produced extent and requested input crop; it is responsible for interpreting the artifact and crop. Root output includes both actual and requested extents. Inputs and outputs are copied at the boundary. `run` stages the next cache, then publishes it only after all tasks succeed; a failed run retains the previous generation. `reset` drops retained results without rewinding generation. Reentrant runs/reset are rejected. The returned trace records evaluated/reused, reason and byte count. Root bytes are a detached mutable copy; the trace and result envelope are frozen.

## Provisional limits

8 MiB per artifact, 64 MiB retained artifact bytes per successful generation, 64 MiB aggregate copied inputs per task, 16 MiB estimated key metadata (UTF-16 text and dependency token allowance). B016 task/dependency/binding limits remain. These are not peak process-memory guarantees: previous and staged generations, input/output copies, planner objects and trusted evaluator allocations may coexist. No LRU, disk persistence, region-aware invalidation, asynchronous scheduling, cancellation, or native/GPU execution yet. All limits are reference-host defaults, not approved production budgets.

## Demonstration

`npm run demo:incremental` executes the B016 diamond with a trusted synthetic Float64 evaluator (source = region width; blur = input value + radius; mix = sum). It does not load or decode image resources. Cold: 4 evaluated, 0 reused, value 346. Same plan: 0 evaluated, 4 reused, value 346. Change left radius from 15 to 14.5 (same ceil halo): 2 evaluated, 2 reused, value 345.5. The two reused tasks are source and right blur. This is a correctness test, not a graphics performance benchmark. Tests also compare incremental output against a cold evaluation after successive edits.

Next: B018 Spatial ROI & Tile Domains; B019 Temporal ROI & Frame Requests; B020 CPU Reference Evaluator. B021–B023 extend cache/invalidation and scheduling. Native conformance and full local acceptance remain open.
