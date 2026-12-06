# B016 — Dependency Resolution

## Contract and boundaries

`@graphics/dependency-planner` is a TypeScript reference kernel package. It depends only on the graph IR and operator contracts. `resolveDependencies(ir, catalog, domain, target, request, sample)` consumes a compatible IR from B014 and a trusted binding sampler; it does not accept executable operator code from a document. The graph compiler adapter owns the validated document, parameter graph, resource bindings and immutable external-data snapshot. It compiles once and samples each reachable task at that task's rational time. The existing one-hop command retains its B015 semantics.

The planner walks upstream using an iterative worklist. For each output request it validates the target, resolves the operator contract, promotes frame-mode requests to full document bounds, samples bindings, and expands `requiredInputs` to connected source ports. It preserves the consumer's original requested rectangle/time in the dependency link, even when the producer is promoted to full-frame. All extents and clocks remain document-wide as in B015. Missing contracts or bindings in reachable nodes, incompatible ports, and out-of-range temporal samples fail closed; no partial plan is returned. The B014 strict compatibility check still applies to the entire source graph, including unused nodes. Unreachable nodes are not sampled and do not require operator contracts, but do require valid signatures and compatible ports.

## Identity and ordering

Exact task identity is `(node index, output port index, x, y, width, height, clock kind, clock id, rational seconds, rational scale, quality, working color)` after normalization and frame promotion. It is scoped to one immutable planning invocation, not a persistent cache key. A shared request becomes one planning task, with separate consumer dependency links. Distinct overlapping rectangles, times, ports and other request dimensions are not merged. Statefulness and external effects are retained in each operator plan; deduplication here is structural only and does not grant execution or caching rights. B017 and later must enforce actual execution policies.

Task IDs are local to the plan, assigned in topological IR order (stable discovery order within a node). Each dependency points to a smaller task ID. The immutable result contains the requested root region, root task ID, tasks, per-input dependency links, operator plans and statistics. No recursion, no execution, no pixel allocation. Limits: 4096 tasks, 32768 dependency links and 262144 parameter/resource binding entries across tasks. These provisional bounds reject expansion instead of returning a truncated result; they are not an exhaustive process memory/time sandbox. Declared memory is the sum of unique tasks' output and scratch estimates, using exact BigInt arithmetic serialized as decimal strings. It is not peak allocation, resident memory or a scheduler reservation.

## Headless acceptance

```cmd
npm run headless -- plan-dependencies fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/dependency-request-v1.json fixtures/headless-data.json
```

Diamond fixture: source -> left/right blur -> mix. At t=1 with pressure .75, both blur tasks sample radius 15. Request 128×128 yields a shared 158×158 source request. Four tasks, four dependency links, one exact shared request. Declared output bytes 1185856; scratch bytes 524288; total 1710144. These are illustrative declarations, not measured allocations. The source resource is a synthetic blob, not decoded imagery.

## Validation and remaining work

23 new Node tests include diamond deduplication, topological order, deterministic lowering, distinct region/time/port identities, temporal parameter sampling, accumulated halos, full-frame promotion, unused nodes, optional inputs, missing contracts/bindings, incompatible ports, nonpure declarations, immutability, expansion budgets and CLI success/failure. All 231 cumulative Node tests and 26 inherited Python structural schema cases passed. Targeted strict TS, static package/import closure checks, schema drift check and disk recovery demo passed. No new third-party dependencies. UI source unchanged except version labels; no new browser run. Full npm install, Vite/React 19 build, Rust compilation, CI, lockfiles and Windows/user acceptance remain deferred. No CPU/GPU rendering, cross-request cache, overlapping region union, per-node domains, temporal boundary extension, scale conversion or production scheduling. Next B017 — Incremental Evaluation Engine.
