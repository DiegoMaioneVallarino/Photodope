# B024 — Graph Conformance & Evaluation Gate

## Objective and scope

Close the second roadmap phase at the TypeScript CPU reference level, without adding product UI or native/GPU execution. A green reference gate is not full platform acceptance. The suite covers the existing five CPU operators and a fixed six-node composite, not arbitrary future operators or all possible graphs.

## Reproducible gate

- `npm run gate:graph`: all existing foundation and regression tests (including the new conformance tests), recovery demonstration, strict reference-package TypeScript check, and deterministic conformance report. Any failing command stops the gate.
- `npm run conformance:graph`: human/machine-readable JSON report, nonzero exit on a failed assertion. For raw JSON use `npm run --silent conformance:graph`.
- `npm run typecheck:reference`: strict TypeScript over all non-UI reference packages and generated action contracts. This is independent of Vite/React types, not a replacement for the full application typecheck.
- Windows/Linux frontend CI now invokes `gate:graph` before the full build. CI configuration is provided, not a claim of a completed remote run.
- Python schema fixtures remain an optional separate check: `python examples/api-contracts/validate.py` and `python examples/graph-document/validate.py` (requires jsonschema).

## Independent numerical oracle

`tests/support/graph-conformance.mjs` evaluates the fixed fixture topology using direct per-pixel box summation, independent of production graph lowering, ROI propagation, integral-image blur, incremental cache and scheduler. It reproduces the specified premultiplied linear-sRGB Float32 stage boundaries. It is not a general-purpose second graph interpreter. `fixtures/graph-conformance-v1.json` fixes the seed, case count, tile sizes and channel tolerance (2e-6). A separate analytic 2×2 fixture expects each pixel to be [0.25, 0.25, 0.5, 1] exactly.

The 48 generated cases cover signed origins, single-pixel axes, odd dimensions, transparent/opaque/translucent colors, gradient directions, fractional checker sizes, zero/fractional blur radii, rational samples of linearly animated radii, full/partial ROI and 16/32/64-pixel tiles. Compare full render and ROI against the oracle; crop vs ROI; tiled vs ROI; scheduled vs reference bytes; warm vs cold after a radius edit; reordered graph arrays; repeated cache hits. Additional checks cover temporal seeking and half-open invalidation, rejected execution/budget preserving cache, comparator corruption detection and deterministic case generation.

A radius change may alter the upstream checker ROI even when checker parameters are unchanged. The suite independently calculates the clipped halo and requires the exact affected node set: blur and mix, plus checker when the halo changes. The first draft of the test incorrectly expected two tasks in every case; the engine correctly recalculated three in 32 cases. No engine modification was necessary.

## Observed results

On Node 22.16.0 and local TypeScript 5.8.3, 440 Node tests passed (53 new); 26 optional Python schema cases passed. The generated matrix covers 14,648 full-image pixels, 3,985 ROI pixels and 90 output tiles. Observed maximum absolute channel error: 0, within the specified tolerance. Scheduled vs reference and incremental vs cold comparisons were byte-identical. Sixteen cases reevaluated two tasks after the edit; 32 reevaluated three. Four rational time samples retained correctly, with only one invalidated sample. Both rejected runs preserved cache. The recorded report is `validation/B024-reference-report.json`.

## Gate boundary and future work

Reference gate passed; full platform gate remains open. No GPU, native pixel evaluation, parallel execution, physical memory reservation, native/UI conformance, new Chromium run, full npm install, official Vite build, lockfiles, remote CI or Windows acceptance was validated. Local workspace symlinks and global TypeScript were used for checks, not shipped. No production UI design changes; version labels only. Existing CPU limits remain unchanged. The tolerance, seed and matrix size are provisional engineering defaults, not proof of general correctness. Future GPU comparisons must explicitly define precision and color semantics rather than assume bitwise CPU/GPU equality.

Next: B025 — GPU Device & Capability Negotiation. Register actual available devices and features, preserve CPU fallback, and keep the reference gate as a regression baseline.
