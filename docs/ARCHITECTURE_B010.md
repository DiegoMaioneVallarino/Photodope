# B010 — Component & Slot Contracts

Status: reference contracts, not a component renderer. No UI design changes.

## Boundaries

`@graphics/component-contracts` depends only on `@graphics/graph-document` through its public exports. The graph package exposes `snapshotJson` to share its bounded immutable JSON copying rules. Neither package knows React, layers, clips as timeline objects, or a particular product. Components wrap an existing graph document rather than introduce a second graph model.

## Definition and instance

- `graphics.component` v1: `id`, positive integer `revision`, validated embedded graph, ordered slot definitions.
- `graphics.component-instance` v1: `id`, component ID, exact resolved revision, `pinned` or `follow` policy, overrides keyed by slot ID.
- Slot: stable ID, display label, typed spec, target, required flag, default value (`null` means no default). Slot IDs and target locations must be unique within a definition.
- `validateComponent`, `validateInstance`, `resolveSlots`, `encodeComponent`, `decodeComponent`, `encodeInstance`, `decodeInstance` are the public reference functions.
- `resolveSlots` returns immutable value/target/source records in definition order. Overrides win over defaults. Missing required slots without defaults reject the instance. Optional unset slots produce no binding; the underlying graph remains unchanged. Empty text and numeric zero are valid values. No graph rewrite or rendering occurs.
- Both policies require the exact resolved revision. `follow` is only an explicit preference for a future upgrade service; it does not silently select a newer definition. Migration, compatibility negotiation and component catalogs are future work.

## Slot types and targets

| Kind | Value | Target | Constraints |
| --- | --- | --- | --- |
| image | Resource descriptor | Existing node resource key | image MIME, fit/fill/crop, normalized anchor/focal |
| clip | Resource descriptor | Existing node resource key | video MIME, same layout contract |
| text | Unicode string | Unconnected symbolic input port on existing node | maximum code points |
| number | Finite f64 | Existing number parameter | inclusive min/max |
| color | RGBA vector | Existing four-component vector parameter | linear-sRGB, straight alpha, channels [0,1] |

Media descriptors are references only: no file reads, network, hash verification, decoding or sizing. Existing media resource target must have a compatible MIME prefix. The text port's node and absence of a competing edge are checked; actual port existence, direction and type require the operator registry in B013–B016. Color's graph target is only structurally vector4; operator-level color semantics are deferred. Number/color values are resolved bindings, not yet applied to the target parameter source. Fit, fill, crop, anchor and focal are metadata contracts; geometric interpretation and temporal clip mapping are deferred. Resource identity consistency across graph and overrides belongs to B011/B032; this version validates descriptor shape, not content identity.

## Bounds and safety

Provisional limits: 256 slots, 65,536 Unicode code points per text slot, 128 code points per label, 8 MiB UTF-8 JSON per component/instance and inherited graph complexity bounds. JSON snapshots are detached and recursively frozen, reject enumerable accessors/non-JSON values and enforce depth/value/string budgets. Codec uses deterministic ECMAScript object key ordering, not cross-language canonical JSON; duplicate JSON keys follow JSON.parse semantics. Not a sandbox for arbitrary JS proxies. No executable scripts or URLs in slot values. Synthetic fixture resource descriptors do not correspond to shipped media bytes.

## Roadmap

B011: journal/recovery/resource identity. B013–B016: typed graph/ports/operators. B032: component runtime, nesting and typed slots. B033: instance materialization, layout constraints and version migration. Later: batch data import, reusable component library, replace subgraph with compatible connections, visual editing. Native parity and external schema generation for component contracts remain pending.
