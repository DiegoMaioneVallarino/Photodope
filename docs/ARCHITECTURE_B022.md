# B022 — Temporal Cache & Invalidation

## Scope

Extend the existing bounded in-memory exact-request cache with explicit temporal invalidation. A cache identity already includes the complete normalized request (region, exact rational sample and clock, scale, quality and color), plus node and port. B022 retains each artifact's actual sample for dirty-range matching. The legacy `retention: 'spatial'` option remains the compatible name for multi-request retention; it retains different time samples as well as regions. Default `latest` behavior is unchanged. No disk frame cache, playback, GPU or batch scheduler is introduced.

## Public contract

```ts
import type { DirtyTimeRange } from '@graphics/headless';
const change: DirtyTimeRange = {
  document: 'cpu-study', node: 'checker', port: 'image',
  clock: { kind: 'document', id: 'cpu-study' },
  start: { numerator: '1', denominator: '1' },
  end: { numerator: '2', denominator: '1' },
  region: { x: 30, y: 10, width: 4, height: 4 },
};
// session is a CpuSpatialSession; engine is an IncrementalEngine.
// session.invalidateTimeRange(change) or engine.invalidateTimeRange(change)
```

- Match document, node, optional output port, exact clock identity, half-open `[start,end)` and optional intersecting half-open pixel region. Omit `region` to invalidate all spatial requests at those samples. All qualities are covered. Empty intervals are no-ops; reversed or malformed intervals reject before removal. No clock conversion or clipping is inferred. Intervals outside the document can be supplied; only matching cached samples are removed.
- Invalidation traverses actual cached producer tokens in reverse, not just the output sample interval. A consumer at time 1 can depend on a source at time 2, and a tile can depend on a larger halo or full frame. Both cases are tested. The report counts retained entries removed, not all potential future affected tasks.
- `invalidateRegion` remains an all-times operation. Both methods share the reverse traversal. Evicted or replaced producer tokens cannot produce a false cache hit because a new producer evaluation receives a new token. Stale descendants with missing producers may remain retained until recomputed or evicted; no correctness depends on eagerly removing them.
- A trusted host must notify mutable source edits before the next render. This is not a document transaction, not an external API transport and not a security boundary for arbitrary JavaScript objects. Immutable graph edits (including keyframes) are detected independently by comparing newly sampled local semantics and dependency tokens. No analytical keyframe interval inference or global dirty-range index is claimed.
- A `CpuSpatialSession` can render and seek through individual exact frame requests, preserving previous tiles within the same document/domain and cache budget. Identical values at distinct times do not share artifacts. Cache scope, 64 MiB result budget, 16 MiB estimated metadata budget, 4,096 entries and 8 MiB artifact limit remain unchanged. Invalidation scans the bounded cache; no temporal tree or range compression yet. Per-tile execution commits separately; no atomic sequence execution.

## Evidence

`npm run demo:temporal-cache` uses four exact samples at 0, 1, 2 and 3 seconds, a 64×64 canvas, 32-pixel tiles and the B020 CPU graph. A trusted host patches a 4×4 region of the checker source during [1,2). The cold run executes 96 tasks; unchanged rerender reuses all 96; after the patch only six tasks are evaluated, 90 reused. Two output tiles change at time 1; all other frames remain unchanged. All output buffers equal a cold tiled render byte-for-byte. These counts are not a latency benchmark. The patch is a simulation, not an editing tool.

21 dedicated Node tests cover seeks, rational endpoints, empty/reversed/invalid ranges, clock/target isolation, region intersection, halos, full-frame producers, cross-frame dependencies (synthetic evaluator), keyframe step and linear changes (CPU), eviction, memory accounting, reentrancy and cold equivalence. All 363 cumulative Node tests and 26 Python structural cases pass; targeted strict TypeScript, architecture and recovery gates pass. Full Vite/React build, Rust/native conformance, browser and local acceptance remain pending.

Next B023: Hybrid Evaluation Scheduler. The CPU reference remains sequential; introduce explicit bounded scheduling and backend capability decisions without claiming GPU execution before B025+.
