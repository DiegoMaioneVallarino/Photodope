# B008 — Animatable Parameter System

## Contract
`@graphics/parameters` is a pure TypeScript reference evaluator, independent of React, the products, and the operation engine. Its only package dependency is `@graphics/temporal`, allowed explicitly in the dependency policy. `ParameterGraph(clock, definitions)` compiles detached immutable JSON-compatible definitions. Each definition has an ID, value type, and one source. The graph is scoped to one explicit B007 clock; callers must map time from other clocks before evaluation.

Types: finite f64 scalar, finite f64 vector of dimension 2/3/4, boolean, enum (identifier options). No implicit conversions. Enum binding requires source options to be a subset of target options; vector sizes must match. Color semantics, units, quaternion interpolation and bounds will be introduced with operator contracts, not inferred from vector length.

Sources:
- Constant: validated value.
- Keyframes: nonempty strictly increasing canonical rational times. The left key specifies interpolation until the next key. Outside the range, hold the first/last value. Exact key times return the stored value. Step for all types; linear and smoothstep for numeric values only. Smoothstep is `u*u*(3-2*u)`. Binary search locates segments. Rational comparison and wide integer differences are exact; the final weight and value arithmetic use f64, not exact rational values.
- Expression: scalar-only AST, `literal`, `time` (seconds), `ref`, `neg`, `add`, `sub`, `mul`, `div`, `min`, `max`. No string evaluation, callbacks, I/O, random functions or dynamic references. Nonfinite arithmetic is rejected.
- Binding: direct typed reference to another parameter.
- Data: host-supplied JSON snapshot, no live fetching or implicit default. Missing data is an error. Host must supply a stable snapshot for reproducibility.

Compilation rejects unknown fields, duplicate IDs, missing references, type mismatches and cycles. Topological evaluation computes each needed dependency once per request. `evaluate(id, point, data)` only evaluates reachable dependencies; `evaluateAll` evaluates the entire graph. Both reject mismatched clock domains. No cache across requests; definitions and returned vectors are immutable. Error codes distinguish invalid definitions, missing references/data, type/domain mismatches, cycles, numerical errors and limits. Input contract is plain JSON data, not arbitrary hostile JavaScript objects or a sandbox.

Provisional limits: 512 parameters per graph, 4096 keys per parameter, 128 AST nodes and 32 AST depth, 128 enum options. These are reference evaluator limits, not final document limits. No global file-size or untrusted transport quotas yet.

## Example
`fixtures/parameters-v1.json` includes all five source kinds: size keyframes 10→30 over two seconds, pressure from host data, effectiveSize = size × pressure, linkedSize bound to effectiveSize, enabled constant. The fixture is executed in tests and round-tripped through JSON. This is a parameter contract fixture, not the B009 document format.

## Integration boundaries
The existing preview UI and 17 public action schemas are intentionally unchanged (only the build label changes). No timeline, keyframe editor, physical pen adapter, actual brush renderer or parameter editing action exists yet. The native Rust parameter evaluator and TS/Rust conformance are deferred to native graph/operator integration (B013–B020); B007 Rust time source is unchanged. No claim of bit-exact native or GPU numerical parity. No CRDT, persistence or temporal invalidation in this build. B009 will define the open graph document format, including parameter serialization.

## Acceptance
`npm test` (including `npm run test:parameters`), `npm run build`, and target acceptance. Validate all five sources, exact key boundaries, discrete interpolation, forward references, cycle rejection, invalid arithmetic, domain mismatch and stable data snapshots. Full Vite/React 19 and Cargo checks remain pending. No new third-party runtime dependencies.
