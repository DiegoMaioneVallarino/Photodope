# B020 — CPU Reference Evaluator

## Scope

First real pixel evaluation through the existing trusted single-root dependency planner and incremental engine. `operators/cpu-reference` is an operator package, not a product or UI dependency. `integration/headless` owns the composition root and `CpuReferenceSession`. The existing graph inspection and planning commands remain data-only. No executable code is loaded from a document; the CPU session selects only the fixed versioned catalog supplied by the host. Unknown operator/version and incompatible ports fail closed. `capabilities.rendering` is now true, with `cpuRendering: single-region-reference-subset`.

## Artifact contract

- Packed row-major little-endian Float32 RGBA, 16 bytes per pixel; linear sRGB, premultiplied alpha, normalized SDR [0,1]. Region is external metadata from the request, with signed origin and half-open bounds. Color parameters are straight linear RGBA; gradient interpolation uses premultiplied endpoints. No HDR or spectral support in this subset.
- `cpu.solid@1`: color vector4. `cpu.gradient@1`: start/end vectors and vertical boolean; endpoints anchored to document pixel bounds (one-pixel axis uses start). `cpu.checker@1`: a/b vectors, size ceil in pixels, document-origin anchored. `cpu.box-blur@1`: ceil(radius), 0–64; normalized box average over in-domain samples (not Gaussian, no edge replication); Float64 integral image. `cpu.over@1`: background and foreground image ports, Porter-Duff source-over in premultiplied linear space.
- CPU task verifies the host-owned normalized signature/contract, exact plan and requested input samples; validates buffer length and finite premultiplied channels. Producer regions may cover more than the requested region. Bounds and time are part of the inherited incremental cache scope. The trusted host does not accept arbitrary serialized executable plans.
- `toSrgb8` unpremultiplies (zero alpha -> zero RGB), applies sRGB transfer and rounds to RGBA8. CLI PNG has sRGB chunk, zlib-compressed filter-0 scanlines, CRC32. Only `render-cpu` writes files; requires explicit new .png path and exclusive create, not a crash-atomic export. Other commands remain read-only.

## Limits and deferred work

Provisional maximum 524,288 pixels per artifact (8 MiB), 32 MiB integral-image scratch, radius 64, inherited 64 MiB retained results and 16 MiB estimated key metadata. Declared scratch estimate (32 bytes per output pixel for blur) is not an upper bound on halo-dependent actual allocation; actual scratch separately checked. Not a total process-memory guarantee. CPU reference uses JS/TS Float32 buffers and Float64 arithmetic, not Rust or GPU. No image-file resource decoder, arbitrary user shaders, actual tile-batch or sequence execution, multigeneration spatial cache, playback, native parity or production performance claims. Independent ROI evaluation agrees with full-frame crop within 2e-6 per normalized channel; not a promise of bit-identical cross-backend results.

## Acceptance

`npm run test:cpu` exercises analytical source and composition values, brute-force blur, independent ROI, time sampling, incremental/cold equality, rollback, detached output, limits, sRGB conversion and PNG output/no overwrite. `npm run headless -- render-cpu fixtures/cpu-graph-v1.json fixtures/cpu-request-v1.json cpu-render.png` produces the 640x384 reference fixture (six tasks, 22.5 MiB retained). Delete or choose a new output path before rerunning. Full platform acceptance remains pending.
