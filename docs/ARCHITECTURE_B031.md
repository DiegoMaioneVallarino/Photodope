# B031 — Shared Operator Packages

Status: static TypeScript CPU package library delivered; native/GPU acceptance remains open. No UI redesign.

## Boundaries

`kernel/operator-library` is a product-neutral, synchronous executable registry for trusted pure CPU handlers. It depends only on graph IR, operator contracts and the incremental engine's task types. It knows no pixels, product, UI, filesystem, package discovery or dynamic loading. The host explicitly supplies `OperatorPackage[]` (`id`, exact numeric `major.minor.patch` revision, operator entries with signature, contract and handler). At most 128 packages / 4096 operators. Package IDs must be unique; operator ID + integer version must be unique across the library. Different operator versions can coexist, but resolution is exact. All entries must have matching signatures and contracts and a callable handler. A library snapshots and normalizes metadata with the existing catalog validators, retains handler references privately and exposes frozen metadata and serializable signature/contract JSON. Order is explicit host registration order (signature catalog canonical sorting remains unchanged). The constructor rejects empty packages, malformed identity, duplicate identity, nonpure or GPU-only contracts. Package revisions are semantic content labels independent of synchronized monorepo npm versions; they do not imply independently published npm packages.

The evaluator revalidates the task's signature, contract, exact normalized one-hop plan and active input requests against the registered definition. It checks that the producer covers the requested region and that output is a byte artifact of the declared length. It rejects GPU routes. Handlers are trusted code; this is not a sandbox, a signed package format or a proof of determinism. No executable path is taken from graph data. No arbitrary filesystem/module import, dynamic third-party plugins, native registration, WASM or GPU backend activation. The incremental engine still owns cache publication and copies artifacts. Host must provide correct pure semantics and version changes; same-session replacement is not supported.

## Packages and compatibility

- `operators/pixel-core`: bounded premultiplied linear-sRGB RGBA32Float ABI, color conversion, allocation, checked input and output pixel helpers, image operator definition helper with frozen data.
- `operators/generators`: `cpu.solid@1`, `cpu.gradient@1`, `cpu.checker@1`.
- `operators/filters`: `cpu.box-blur@1` (same integral-image algorithm and clipped halo).
- `operators/compositing`: `cpu.over@1` (same source-over math).
- `operators/color`: two logical packages `graphics.color-analysis` (`cpu.global-mean@1`, full frame) and `graphics.color-transforms` (`color.invert@1`, optional tile). Invert preserves alpha; for premultiplied input `(r,g,b,a)`, output is `(a-r,a-g,a-b,a)` in linear light.
- `operators/cpu-reference`: compatibility composition root, re-exports the existing CPU constants, evaluator and conversion. Four default logical packages, six original IDs; extended profile adds one package and operator. The JSON catalogs now use normalized declarations (e.g. explicit required input flags), not byte-identical raw JSON. Task contracts and operator math remain unchanged. Registry validation errors now use `OperatorLibraryError`; pixel math errors retain `CpuError`. Native B028 ABI still supports its original five operators; it does not execute the optional invert or global mean.

Explicit operator peer edges allow only the compatibility facade to import families and families to import pixel-core. No family imports another family. Kernel cannot depend on operator packages. `tsconfig.reference.json` and static headless closure cover the new packages. Rust builtin scaffold and wgpu code unchanged except workspace version.

## Host API and CLI

`new OperatorPackageSession(packages = REFERENCE_PACKAGES)` captures one immutable library and one independent in-memory incremental cache. It uses existing graph compiler and evaluator for single-root requests (full-frame promotion preserved). This image host requires image output ports with 16 bytes per pixel; trusted custom handlers must honor the shared pixel ABI. It does not expose persistent cache, scheduled sequence/tile assembly or native execution for arbitrary libraries. Existing fixed reference sessions (region, tiled, scheduled, sequence and persistent cache) continue to use the default six operators. Optional packages are not enabled by a graph alone; the host selects them explicitly. No cache sharing between libraries. Future persistent cache support for custom packages must incorporate immutable implementation/content identities; package names alone are insufficient.

```cmd
npm run headless -- list-operators reference
npm run headless -- list-operators extended
npm run headless -- render-cpu-packages extended fixtures/operator-package-graph-v1.json fixtures/operator-package-request-v1.json inverted.png
npm run demo:operator-library
```

CLI profiles are hardcoded allowlisted compositions; no arbitrary module paths. Output PNG uses existing exclusive-write policy. `reference` rejects the extended fixture. `extended` renders seven tasks and reuses all seven on repeat in the same session. This is a host API and headless proof, not the actual Photodope or Before Effects native host (B034/B035).

## Validation

`fixtures/operator-package-baseline-v1.json` contains SHA-256 digests generated from the actual B030 source for the 48 seeded ROI cases, four sequence frames and four original persistent cache keys. B031 matched all 48+4 pixel digests and all four cache keys. This supports retaining the fixed CPU frame-cache revision; it is not proof for all graphs. Optional invert fixture: 640x384, 245760 pixels, seven cold tasks, zero evaluated/seven reused on repeat, zero observed channel error against independent premultiplied inversion. Report `docs/validation/B031-operator-library-report.json`. 27 new Node tests cover registration, immutable snapshots, identity/version collision, malformed declarations, task verification, image host restrictions, extension opt-in, subset selection, cache isolation and atomic failure, architecture, cross-version baseline and CLI. 657 cumulative Node tests, 26 Python schema cases, strict reference TypeScript, 33 packages/51 source/style files, 23 neutral/31 CLI import closure, recovery, B024 conformance, B028 ABI model and B030 cache demo passed. The combined gate command timed out after Node tests and recovery; strict TS and conformance were rerun separately and passed. `check:native` blocked by missing Cargo. No full Vite build, browser regression, native GPU/WGSL validation, lockfiles, remote CI or Windows/user acceptance. UI unchanged except version/build label.

Next B032 — Component Runtime & Typed Slots.
