# B026 — GPU Surface & Presentation

Status: source candidate, reference/model checks passed. Native compilation, actual presentation, latency and desktop integration are NOT accepted. No GPU backend is registered. The CPU reference remains the only verified evaluator.

## Boundaries

`kernel/gpu-surface` is product-neutral. Its Rust crate depends on `graphics-gpu-device` and pinned wgpu 0.19.4. `integration/native-probe` owns the optional-to-run manual window experiment using winit 0.29.15 (raw-window-handle 0.6; X11 on Linux for this spike). No windowing dependency is introduced into the graph evaluator or React shell. The TypeScript package is a standalone, trusted-host policy model, not a transport or proof of native execution. The B025 diagnostic report is unchanged; a headless adapter selection is not assumed to support a window surface.

## Native flow

1. Create an instance and a safe owned surface target (`Arc<Window>` in the probe). Enumerate adapters, require compatibility with that exact surface, baseline compute/storage support and presentation capabilities. Attempt device creation in hardware preference order.
2. Configure in physical pixels using actual negotiated device limits. Prefer BGRA8 sRGB, then RGBA8 sRGB; FIFO; opaque, then premultiplied with opaque test content; desired maximum frame latency 2 (hint, not measured latency). Reject unsupported extents or formats; do not silently downscale. Zero extent suspends.
3. Acquire one texture, clear to a fixed opaque linear color via render pass, submit and present. No readback or pixel IPC. The texture is scoped to the draw call; no resize while a frame is live.
4. Timeout skips the draw. Lost/outdated marks reconfiguration for the next draw; the manual host requests at most one immediate retry per failed draw streak. OOM is terminal. Device-loss callback/recreation and uncaptured device error integration remain open; TypeScript models terminal device loss but the native probe does not implement that notification.
5. Print CPU-side microsecond timings for acquisition, encode/submit, present call and total successful draw. These do not measure GPU completion, compositor display time, input-to-photon latency, or sustained frame rate. No timing results were obtained here.

## Reference policy

`negotiateSurface` chooses a deterministic supported configuration. `SurfaceLifecycle` tracks suspended, ready, acquired, reconfigure and terminal states; identity-checked immutable frame leases reject duplicate, stale or foreign frames. Resize is prohibited with a live lease. Unsupported valid dimensions suspend instead of leaving an obsolete configuration active; malformed dimensions are rejected without changing state. A terminal event revokes the outstanding lease. The model is not a native binding; counters represent simulated host events.

## Validation and open gate

- 26 new Node model tests, 491 cumulative Node tests, 26 optional Python schema cases, strict reference TS, 25-package/42-source boundary scan, 16 neutral/23 CLI closure, recovery and 48-case CPU conformance passed.
- Four new Rust configuration tests are included but unrun; Cargo is absent here. No dependency resolution or native driver validation, no lockfile generation, no window screenshot, no native latency result. Full Vite build, browser regression and remote CI remain open.
- Manual acceptance on Windows: `cargo test --workspace`, `node scripts/check-native.mjs`, `cargo run -p graphics-native-probe -- --gpu-json`, then `npm run demo:surface`. Verify a standalone opaque blue test window, close/reopen, minimize/restore, resize and DPI change; verify clear errors on unsupported extent or absent compatible hardware. Inspect printed CPU timings; measure actual end-to-end latency separately with the eventual integrated host. Record adapter/driver/OS, display mode, size, timings and failures. Do not infer successful display solely from a submitted frame count.
- B026 presentation/latency gate remains open until hardware tests and actual shell integration. Native probe is not the Photodope canvas. B027 introduces managed textures/buffers and memory budgets; B028 introduces actual graph tile compute. No design changes beyond version label.
