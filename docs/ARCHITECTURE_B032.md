# B032 — Component Runtime & Typed Slots

## Scope

The B010 component contract becomes an executable specialization step for the existing CPU image subset. A trusted host selects a static operator library. Component data never loads code. A definition and exact-revision instance are validated using the existing contracts; the result is a standalone immutable graph plus an explicit external-input manifest. The original definition is never mutated. B010 `resolveSlots` and the old headless `resolve` command remain unchanged.

## Runtime pipeline

1. Validate definition and instance, including required values, slot bounds, exact revision and override keys.
2. Resolve overrides before defaults. Optional slots with neither value retain the original graph binding/source and are reported in `unsetSlots`.
3. Replace number/color target parameter sources with constants (including previously animated sources). Dependent expressions and bindings are preserved and evaluated by the existing parameter graph. Color values are straight linear-sRGB RGBA as defined by the slot contract; operator-specific premultiplication happens in the operator.
4. Replace image/clip resource bindings with declared content hashes; add descriptors to the manifest, deduplicate identical descriptors, reject conflicting MIME or byte length for the same hash. Retain existing descriptors (no resource garbage collection). Media fit/anchor/focal constraints are retained as metadata, not executed.
5. Emit text bindings as external input records, never fake a connected graph edge. A host-supplied `OperatorCatalog` checks that each text slot targets an existing text input on the exact operator revision, even if optional/unset. Without a catalog, resolved text records are marked `unverified`. No text shaping or decoding occurs.
6. Revalidate the graph and enforce its serialized byte budget. Return a detached immutable envelope. Keep graph and clock IDs, node IDs, topology and outputs unchanged. Instance identity lives in the envelope. This enables reuse of unaffected tasks across sequential variants of one template; it is not a namespaced parent-graph merge.

## Public entry points

- `@graphics/component-runtime`: `materializeComponent(definition, instance, catalog?)` returns `MaterializedComponent` with graph, resolved/unset slots, media/text bindings, provenance and `requiresExternalInputs`. `rendering:false` means specialization is not rendering. A bare graph alone does not represent the text bindings; consumers must retain the envelope.
- `@graphics/headless`: `materializeComponentText(definitionText, instanceText, catalogText?)` and `ComponentRenderSession(packages?)`. The session selects the catalog from its trusted library and refuses unresolved external text/media inputs (conservatively refuses any resource-bearing graph). It invokes the existing package session only for supported image graphs. Full graph/operator compatibility is still checked by the existing compiler/evaluator. Session cache is shared across sequential variants; a failed materialization does not change it.
- CLI `materialize-component <component.json> <instance.json> [signatures.json]` emits JSON; `render-component <reference|extended> <component.json> <instance.json> <request.json> <new-output.png> [data.json]` writes PNG exclusively (no overwrite).

## Evidence

`npm run test:component-runtime`: 27 tests, including validation, immutable isolation, dependency propagation, resource conflicts, exact text port checks, fail-closed media/text rendering, cache reuse and CLI. `npm run demo:component-runtime`: three 192x128 variants, each compared byte-for-byte with independently specialized CPU graphs; 6/0, 3/3, 2/4 evaluated/reused tasks; immediate repeats 0/6. 73,728 pixels total. B010 media fixture yields two media bindings and one unverified text binding, with dependent parameter 33.75. See `validation/B032-component-runtime-report.json`.

684 cumulative Node tests passed (all 31 test files in one run; final topology assertion strengthened and 27 B032 tests rerun), 26 Python schema cases, strict reference TypeScript, 34-package boundary scan, headless closure, action schema drift, recovery, B024 conformance and B028/B030/B031 demos passed.

## Limits and decisions

No new external runtime dependencies. Existing graph/slot limits apply. Number/color overrides are constant replacements, not additive transforms or animated instance overrides. No nested components, parent graph expansion, version migration, geometry constraints execution, media loading/verification, typography, dynamic plugins or arbitrary-package disk cache. B033 will extend instance/constraint semantics. No native or GPU execution claim: Cargo unavailable, native compilation, hardware, Vite, browser regression, lockfiles, CI and user acceptance pending. UI unchanged except build label.
