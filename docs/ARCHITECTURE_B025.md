# B025 — GPU Device & Capability Negotiation

Status: native implementation candidate, TypeScript diagnostics validated; native compilation and hardware acceptance open. No UI changes or GPU rendering.

## Boundary

`kernel/gpu-device` contains a product-neutral Rust crate (`graphics-gpu-device`) and a dependency-free TypeScript diagnostic contract (`@graphics/gpu-device`). The native composition root `integration/native-probe` invokes `open_device()`. The Rust session owns the instance, adapter, device and queue; the CLI emits a versioned JSON snapshot and drops its session on exit. No desktop IPC or scheduler backend registration is introduced. The existing CPU scheduler and reference engine are unchanged.

## Native candidate

- Pin wgpu 0.19.4 and pollster 0.3.0 provisionally; serde/serde_json serialize diagnostics. Cargo lockfile and MSRV verification are pending.
- Enumerate DX12, Vulkan and Metal adapters supported by the host. At most 64 entries retained; truncation explicitly reported. Preference discrete, integrated, virtual; enumeration order breaks ties within a probe, not a stable hardware identity. CPU and unknown device types are excluded. Virtual adapters are not proof of physical acceleration.
- Require compute capability, reported RGBA32Float texture storage/sampling/copy usages, and `Limits::downlevel_defaults()` with the following overridden limits: 2048 max 2D texture dimension, 8 MiB max buffer and storage binding, four storage buffers per shader stage, 64 workgroup invocations, 8×8×1 max workgroup dimensions, 128 workgroups per dimension. Other downlevel limits still apply. These are provisional requested limits, not VRAM size or maximum physical capabilities.
- Request a device with no optional features. On request error, retain bounded diagnostics and try the next eligible adapter. Report actual negotiated device limits separately from adapter limits. No dispatch, texture allocation, presentation, device-loss handling or format conformance is attempted. Adapter-reported format capabilities are preliminary; enabled-device texture usage and shader execution must be tested later.
- Empty/failed enumeration yields unavailable when the native API returns normally. Driver initialization panic/hang containment is not implemented. Native probe is opt-in; no automatic launch from the UI.

## Diagnostic contract

Version 1 JSON report: status, dense adapter list, selected index or null, negotiated limits or null, truncation flag. Adapter states: ineligible, not-requested, request-failed, device-created. TypeScript checks known numeric minima, consistency, selection order, status, bounded fields and exact keys. It copies and freezes validated reports. The file inspector accepts UTF-8 regular files up to 1 MiB. JSON parsing uses standard last-wins duplicate key semantics. This is a data contract, not a security boundary for arbitrary JS proxies or proof of hardware identity. Reports are snapshots and may be synthetic or stale. The summary always leaves GPU execution unavailable and CPU as the active reference backend. No report can register a backend.

## Local acceptance (Windows CMD)

```cmd
cargo test --workspace && ^
node scripts/check-native.mjs && ^
cargo run -p graphics-native-probe -- --gpu-json > gpu-probe.json && ^
npm run inspect:gpu -- gpu-probe.json
```

A no-device result is valid diagnostic output, not a hardware acceptance pass. On a target with compatible drivers, verify the actual selected adapter and limits. Do not infer GTX 1050 compatibility until this is run. `npm run inspect:gpu -- fixtures/gpu-probe-synthetic-v1.json` exercises the parser without hardware; the fixture is explicitly synthetic. CI includes a native probe command, but CI has not been executed here.

## Evidence and limits

465 Node tests (25 new), 26 optional Python schema cases, strict reference TypeScript, 24-package boundary scan, headless import closure, recovery and 48-case CPU conformance passed. Three native Rust unit tests are included but unrun: Cargo/Rust is unavailable in the authoring environment. Native crate API compatibility, dependency resolution, real device creation, target GPU support, full Vite build, browser regression, CI and user acceptance remain open. No GPU throughput claims. Next B026: GPU Surface & Presentation, conditional on native device validation.
