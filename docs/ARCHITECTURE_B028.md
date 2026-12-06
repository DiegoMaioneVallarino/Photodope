# B028 — GPU Tile Evaluation

Status: native compute source candidate; TypeScript ABI-model conformance passed. Native compilation, WGSL validation and hardware execution are **not verified**. No GPU backend registered in the scheduler. CPU remains authoritative.

## Contract

`kernel/gpu-tile` exposes a fixed, bounded diagnostic job ABI for five v1 CPU-equivalent operators. Coordinates are relative to document bounds, including for negative absolute origins. Inputs are cropped to the exact requested ROI by the trusted diagnostic host. Colors and pixels are premultiplied linear sRGB SDR RGBA Float32. The 80-byte parameter buffer contains 12 little-endian u32 words (operator, output width/height, document-relative x/y, document width/height, size/radius, vertical flag, input x/y/width) and two four-channel Float32 colors. Input height is derived from the exact bound buffer length in WGSL. Bindings 0–3 are parameters, input A, input B, output. Unused input buffers have one initialized zero pixel. All output pixels are written; excess invocations return before access.

`tile.wgsl` uses 8×8 workgroups and fixed operator selection. Blur is a clipped box average with compensated Float32 summation, not Gaussian; its work is capped. Source-over clamps output to the premultiplied SDR domain. The native implementation uses the B027 pool, scoped validation/OOM checks, explicit writes, compute dispatch, copy to readback, blocking map/poll, unmap, release and completion barrier. A failed batch returns no results. This is a diagnostic storage-buffer path, not a zero-copy surface pipeline.

Limits: dimensions ≤1024, output ≤65,536 pixels, input ≤524,288 pixels, blur radius ≤64 and conservative sample count ≤16,777,216 per job, batch ≤64 jobs and ≤2,097,152 input/output floats, stdin ≤32 MiB. Logical pool budget 64 MiB. The 8 MiB device binding limit and 128 workgroups per dimension from B025 are respected. Limits are provisional; unsupported requests fail closed. No user-provided WGSL or executable document content.

## Validation

`npm run demo:gpu-tile` builds real dependency plans and captures isolated tasks with CPU-produced input artifacts. It compares the independent TypeScript Float32 ABI model against the existing CPU evaluator (not a shader interpreter). 48 cases, 288 tasks, 106,068 channels; max absolute error 5.960464477539063e-8, tolerance 2e-5. The native command uses eight selected cases (48 tasks), the same input artifacts, and compares actual readbacks. Neither command evaluates an end-to-end GPU graph; downstream inputs remain CPU-produced. Native readback is intentionally diagnostic only.

`npm run probe:gpu-tile` requires Cargo, a compatible hardware adapter and drivers; fails if unavailable or any comparison fails. `cargo test --workspace` includes four new Rust tests, one of which parses and validates WGSL with Naga. These tests have not run here. The probe's subprocess timeout is 180 seconds (including build). No automatic fallback on a failed native probe: failure is visible. Normal application rendering still uses CPU.

## Acceptance / deferred

Run `npm run gate:graph`, `npm run demo:gpu-tile`, `cargo test --workspace`, `npm run check:native`, `npm run probe:gpu-tile`. Record hardware/driver and native comparison results. GPU scheduler registration, persistent device/pipeline across graph requests, GPU-to-GPU dependency chaining, asynchronous synchronization, device-loss recovery, texture-based presentation, full-frame GPU execution and measured performance remain open. No UI changes except version label. Next B029 — Full Frame Evaluation.
