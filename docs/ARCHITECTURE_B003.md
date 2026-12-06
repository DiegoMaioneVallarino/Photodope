# B003 — Universal Action Registry

## Boundaries

`shared/action-registry` is a dependency-free TypeScript package. It owns a synchronous, generic registry and a restricted JSON-Schema-compatible payload vocabulary (object, scalar string/number/boolean, enum, ranges, lengths, required fields, no additional fields). It does not import React, a product, the native bridge or the kernel. The Rust kernel is unchanged apart from workspace version metadata. Native execution and cross-language contracts are not implemented in B003.

`products/photodope/desktop/src/core/actions.ts` registers 17 product preview actions with namespaced IDs, version 1, scope, undoability, input descriptor, handler, optional palette presets and keyboard shortcuts. Registration rejects duplicate IDs, invalid presets and duplicate shortcuts; descriptors are cloned and frozen, and the registry is sealed after registration. Descriptors are JSON-serializable; handlers are not exported as data. The descriptor shape is provisional until B004.

`stores/workspace.ts` receives `{id,payload,source}` and invokes the registry inside a pure reducer. Invalid action/payload/source is rejected before execution. All previous shared workspace/document reducer dispatches now use named actions; no arbitrary public patch action remains. The private preview patch helper stores at most 80 prior snapshots and suppresses unchanged scalar updates. Layer IDs are deterministic, session-local and monotonic, including across undo/redo. Selection and visibility on nonexistent layers are no-ops in this preview; B005 must define semantic precondition errors. Workspace/tool/zoom/hints changes do not enter document history. UI-only ephemeral state (modal, local lab controls, radial HUD, code text, etc.) remains local React state.

The existing ten command palette presets are derived from descriptors, preserving the approved UI. Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z resolve through descriptor shortcuts; Ctrl/Cmd+K remains a local modal toggle. No new gesture, macro, hardware or API adapter is exposed. The source field is metadata, not authentication or authorization. It is not a persistent actor identity or an audit journal. The registry is an internal trusted-code abstraction, not a security sandbox. The schema validator covers the restricted subset only; arbitrary JSON Schema, result schemas, transport, permissions and native registration are B004+ work. Undoable describes the local preview handler behavior, not a durable operation.

## Next: B004

Formalize the public schema and typed request/result envelopes; distinguish public vs UI-only actions and permissions; plan a single cross-language contract with generated artifacts. B005 introduces semantic operations; B006 introduces transactions, actors and causality. No network endpoint before the corresponding implementation and security review.
