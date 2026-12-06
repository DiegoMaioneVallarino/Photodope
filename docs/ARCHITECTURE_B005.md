# B005 — Semantic Operation Engine

## Scope
The shared `@graphics/operation-engine` package is independent of React, Photodope and native rendering. It consumes the action registry's descriptor and payload types. Product actions remain registered under their existing 17 public IDs. All 11 document actions now pass through a common semantic commit path; four workspace actions and two history actions retain their scopes. No public v1 schema changes.

## Flow
1. A UI invocation reaches the existing registry, which validates the action, source and payload.
2. The registered handler delegates to `OperationEngine.apply`, with a trusted pure transition function. Document handlers compute the next state without maintaining history themselves.
3. A document change records a session-local monotonically increasing sequence, action ID/version, payload and immutable detached before/after snapshots. A no-op does not allocate an operation. Workspace actions do not touch the document or invalidate redo.
4. Undo/redo restore document snapshots and move the same operation between the two stacks. They preserve workspace state, layer allocation and operation sequence counters. A new document edit after undo discards the redo branch without reusing identifiers.
5. The React reducer returns the new state. Existing controls and visual design are unchanged.

## Replay and limits
`replayInvocations` accepts an explicit starting state and a complete ordered invocation sequence, including undo/redo when present. It returns a deterministic result for the current pure v1 handlers, or the original state and failing index/code for registry validation errors. It is not a persisted journal or a user-facing macro recorder. The active undo stack alone cannot reproduce discarded branches or allocation history. Exceptions from trusted handlers are not caught by replay. The generic engine assumes acyclic plain structured-cloneable document data and trusted pure handlers; it is not an untrusted-code sandbox. Operation snapshots are deep-frozen copies; live document state is owned by the product reducer. Reference equality identifies no-op document transitions; handlers must preserve references for no-ops.

History remains capped at 80 operations, a count limit inherited from the preview. Snapshot cloning is suitable only for small metadata documents; future pixel/tile data must use resource identities, deltas and budgets rather than copying image buffers. No persistent history, actor identities, causality, atomic multi-action transactions, branch graph, gesture grouping, native kernel execution, or actual painting. The action source is validated at dispatch but not persisted in the operation record; actor/source provenance and transaction semantics are B006. Operation sequences are session-local, not globally unique. B011 will establish durable journaling and recovery.

## Dependency policy
Only the explicit directed shared edge `operation-engine -> action-registry` is permitted; the reverse edge and unrelated shared-package imports remain forbidden. No external runtime dependency was added.

## Acceptance
- `npm test`: all inherited tests and the operation suite.
- `npm run build`: target Vite/React typecheck and production bundle (pending).
- Add a layer, undo/redo, switch workspace, edit a parameter, and verify history count and redo behavior. Check the shell visually against B004.
- Native compilation and CI remain pending; no native operation engine is claimed.
