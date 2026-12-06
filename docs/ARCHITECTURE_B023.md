# B023 — Hybrid Evaluation Scheduler

## Scope and boundaries

A neutral TypeScript scheduler converts a genuine single-root B016 dependency plan into a deterministic dispatch schedule. It does not install drivers, load executable plugins, allocate GPU resources, or execute code from documents. The host supplies trusted backend descriptors. `kernel/evaluation-scheduler` depends only on `kernel/dependency-planner`; the incremental engine consumes its schedule through a directed dependency. `integration/headless` registers the actual CPU reference implementation. No GPU implementation is registered.

## Contract

- `BackendCatalog`: immutable descriptors with stable `id`, implementation `revision`, `kind` (`cpu` or `gpu`), exact `operator@version` support, tile/frame modes, and a per-task declared byte limit. At most 32 backends, 4096 operators per backend. Registration is trusted host configuration, not a security sandbox.
- `scheduleEvaluation(plan,catalog,{prefer,maxDeclaredBytes})`: default GPU preference, 128 MiB declared budget. Eligible routes must satisfy both the operator contract and the backend descriptor. Prefer requested kind; otherwise select the lexicographically first eligible ID. Fallback happens during selection only; an execution failure does not trigger an automatic retry. Stateful/external operators are rejected before dispatch.
- `ExecutionSchedule`: immutable task order, backend route, critical depth, reason, estimated bytes, aggregate route counts and declared budget. A module-local WeakMap ties the schedule to the exact in-process plan; serialized schedules are inspection artifacts only.
- Ready tasks are selected by longest remaining dependency path in number of edges (not measured execution cost), then ascending task ID. Duplicate dependency edges are counted individually. The resulting order is deterministic and topological. Sequential execution only (`parallelism:1`).
- Per-task declared bytes = declared output + scratch + declared bytes of each input copy (including repeated inputs). Conservative schedule estimate = sum of all declared task outputs + maximum per-task declared bytes. BigInt arithmetic avoids overflow. This is a preflight estimate from metadata, **not** a physical memory cap: previous cache generations, runtime overhead, underestimated scratch (including CPU integral-image halo allocations), GPU transfers, allocator behavior and external host allocations are not included. Existing actual byte-array/cache and CPU-specific limits still apply. A backend descriptor's budget is also declarative.

## Execution and cache semantics

`IncrementalEngine.run(plan,schedule?)` accepts a genuine schedule for that exact plan. The legacy unscheduled path is preserved. Results are indexed by task ID, independent of the chosen execution order. A scheduled evaluator receives the backend route in `EvaluationTask.backend`; the trusted host must dispatch to the matching implementation. The route identity (ID, kind, revision) is included in the local cache fingerprint. Changing implementation revision or switching scheduled/legacy paths invalidates affected results and consumers. The host must bump revision when implementation semantics change. Failed runs preserve the previous committed generation. No automatic retry, async dispatch, cancellation, parallelism, actual resource reservation or GPU/CPU transfer protocol yet.

`CpuScheduledSession` registers only `cpu-reference@1` (tile mode, 64 MiB declared per-task limit), dispatches to `evaluateCpu`, and retains exact spatial/time requests. It exposes existing dirty-region/time-range invalidation. It renders a single region; the existing tiled CPU session remains sequential and unscheduled. Multi-root batch plans remain inspection-only. The CPU implementation remains TypeScript RGBA Float32, linear sRGB, premultiplied alpha.

## Evidence

`npm run demo:scheduler` renders the 640x384 fixture. Six CPU tasks, zero GPU tasks, six selection-time fallbacks from default GPU preference. 22.5 MiB declared retained output; 37.5 MiB declared peak; 128 MiB declared budget. First render 6 evaluated/0 reused, repeated render 0/6, radius edit 2/4. Each output matches the existing CPU path byte-for-byte. Tests include a synthetic mixed CPU/GPU descriptor routing case (no GPU execution), critical-path reordering, version/mode/contract checks, exact budget boundary, duplicate inputs, provenance, route-sensitive caching, atomic failure, and scheduled PNG equality.

```
npm run test:scheduler
npm run demo:scheduler
npm run headless -- render-cpu-scheduled fixtures/cpu-graph-v1.json fixtures/cpu-request-v1.json scheduled.png
```

The PNG output must not already exist. The CLI reports schedule and execution trace. B024 will consolidate graph conformance and phase acceptance evidence. GPU device negotiation begins B025; actual GPU execution and memory management remain later builds.
