# B006 — Transactions, Actors & Causality

## Scope
Local synchronous preview state, not a durable journal or distributed collaboration. No UI changes other than version. No public transport schema change.

## Host identity and provenance
`ActionRegistry.execute(state, invocation, host)` accepts a trusted local `ExecutionContext` with a validated `actorId` (1–128 ASCII identifier characters). Default is `local:artist`. The handler receives a frozen `Provenance` combining that actor and the invocation source. The public v1 request still cannot supply an actor or source. A future authenticated transport must construct host context itself. Neither local actor IDs nor source labels are proof of authentication.

## Transaction contract
`OperationEngine.transact(registry, state, invocations, expectedRevision, host)` returns a tagged success or failure with original state on failure and failing index where applicable. It accepts 1–256 ordered reversible document actions from a single actor. It rejects workspace/history actions, unknown actions, invalid payloads/sources, invalid actor and stale revision. It stages on a detached clone, uses the same registered transitions and only publishes after every step succeeds. Handlers must be trusted pure synchronous functions over plain cloneable data; external effects are not rolled back. Existing missing-layer actions are semantic no-ops, not errors. No-op steps are omitted; a batch with only no-ops returns the original state. A batch with effective steps that cancel each other is still recorded. Temporary snapshots are bounded by the existing metadata history design, not suitable for large image buffers.

One transaction consumes one sequence and one revision; effective steps carry action ID/version/payload/source. The commit stores immutable before/after snapshots, actor ID and parent sequence. Undo/redo restore the whole document snapshot while preserving allocation counters and original commit provenance. Undo/redo increment revision but do not create new journal events. The original 80-entry history limit remains; headOperation tracks the active baseline even if its record was evicted. New branches discard redo history, and parentSequence points to the active head, not the last allocated ID. Revision detects stale local writes even after undo/redo returns to the same head. It is not a vector clock or distributed ordering mechanism. IDs are session-local, not globally unique.

## Example (internal TypeScript)
```ts
import { action, registry } from './actions.ts';
import { initialState, operationEngine } from './preview-state.ts';
const result = operationEngine.transact(registry, initialState, [
  action.addLayer(),
  action.parameter('flow', 45),
  action.toggleLayer('layer-1'),
], initialState.revision, {actorId:'local:artist'});
if (result.ok) {
  const undo = operationEngine.undo(result.value);
  // undo.doc is the original document; layer allocation counters are monotonic.
}
```

## Deferred
No transaction UI, macro recorder, gesture coalescing, durable event log, cross-session identity, remote authorization, distributed causal graph or CRDT. The existing UI uses single actions and receives provenance by default. Public transaction envelopes and replay of grouped durable events are later work. Local acceptance, official Vite/React 19 and Rust builds and CI remain pending.
