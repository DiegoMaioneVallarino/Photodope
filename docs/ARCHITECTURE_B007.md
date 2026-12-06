# B007 — Rational Time & Temporal Domains

## Contracts

`@graphics/temporal` is a dependency-free TypeScript reference package; `graphics_kernel::time` provides native counterparts. Neither depends on a product. No UI consumes time yet. The existing action protocol remains unchanged. These are experimental internal contracts, not a stable public transport.

- Canonical rational seconds: reduced signed i64 numerator, positive i64 denominator, zero is 0/1. TypeScript uses BigInt, Rust uses i128 intermediates and checked i64 results. TS construction accepts wide bigint operands and normalizes; Rust public construction accepts i64 operands. Arithmetic and frame conversion use wide intermediates. Intermediate *canonical* rational results in composed operations (e.g. clock mapping) must also fit. Out-of-range results fail explicitly; no saturation or float fallback.
- Wire shape: `{ "numerator": "1001", "denominator": "30000" }`. Both decimal strings must be canonical and reduced. Rust exposes string pair conversion; JSON transport is not implemented in Rust. Never transmit bigint as a JSON number.
- FrameRate is positive frames/second. `timeAt`/`time_at` returns frame start in seconds relative to zero. `frameAt`/`frame_at` supports exact (default in TS), floor, ceil, nearest (ties toward positive infinity, including negatives). Native callers must specify rounding. Rates include 24000/1001, 30000/1001, 60000/1001; decimal labels are approximations. No SMPTE/drop-frame timecode, VFR indexing or clock sampling yet.
- Domain identity = kind + ID; six kinds document/media/simulation/input/playback/audio. IDs are ASCII alphanumeric followed by up to 127 ASCII alphanumeric or ._:- characters. Equal numeric instants in different domains cannot be compared or subtracted implicitly.
- TimeRange is half-open [start,end); empty ranges valid; empty intersections return null/None. TimeMapping is explicit affine mapping `toOrigin + (point - fromOrigin) * scale`; nonzero scale, negative for reverse. No implicit resampling, nonlinear retiming, drift correction or actual audio/video clock integration.
- `fixtures/temporal-frames.tsv` contains 14 shared conformance vectors generated using Python Fraction; both language suites read it. Native tests are authored but not executed in this environment. Cross-language parity is a pending gate, not a verified claim.

## Integration plan

B008 uses these exact instants for animatable parameters. B009 specifies persistent time wire values. B015/B019 integrate spatial/temporal evaluation requests. Later media/audio, simulation and input adapters establish real clocks. The native probe remains a scaffold; no engine transport or graphics evaluation is claimed.

## Verification

61 Node tests passed, including 11 temporal tests and all previous tests; 19 Python JSON Schema fixtures passed. Targeted strict TypeScript check passed. Offline Chromium shell smoke test passed; Canvas and Nodes screenshot differences restricted to version label. Fixed stale B005 footer build number inherited from B006. No UI design changes. Cargo unavailable; native tests, official npm/Vite/React 19 build, CI, lockfiles and target acceptance remain pending.
