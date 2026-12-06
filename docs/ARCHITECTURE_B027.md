# B027 — Texture, Buffer & Memory Management

## Scope and boundaries

Product-neutral `@graphics/gpu-resources` reference accounting and `graphics-gpu-resources` native candidate. Both depend only on the device package and the native crate on wgpu/pollster. No graph scheduler registration, GPU tile dispatch, product UI or surface integration. The CPU reference remains the only registered evaluation backend.

## Descriptor and accounting policy

- Single-layer, single-mip, single-sample 2D RGBA32Float (16 bytes/pixel) or RGBA8Unorm (4 bytes/pixel). No sRGB conversion or texture content semantics at this layer. Native format usage is checked against the adapter; textures support storage, sampled and copy source/destination usage. RGBA8 support is not assumed from the B025 baseline.
- Buffers: storage (storage/copy source/destination), upload (map write/copy source), readback (map read/copy destination). Positive size divisible by four; enforce negotiated buffer and storage binding limits separately. Texture extent checked against device limits. Arithmetic checked before accounting. Copy layout rounds row bytes up to 256, reserves padded rows including the final row; this is a conservative staging allocation, not the minimum copy footprint. Staging allocation must independently satisfy the buffer limit.
- Provisional per-pool budget 64 MiB logical bytes and 1024 entries; configurable. Counts active, pending and idle resources, not driver padding, residency, allocator overhead, command buffers, other pools or actual VRAM. No global GPU memory reservation. The reference defaults use B025 baseline limits, not detected hardware.
- Reuse exact descriptors only, including buffer role/texture format. New acquisition returns a distinct lease generation even when physical identity is reused. All acquisitions require initialization before reading; old contents are not guaranteed cleared. This is a trusted host contract, not an untrusted plugin isolation mechanism.
- Evict only idle entries in least-recently-released order. Preflight budget and entry cap before evicting. Failed logical preflight leaves existing pool unchanged. Native allocation error may leave fewer idle entries after eviction; active and pending entries remain protected. `trimIdle` drops idle entries only.

## Completion and ownership

Reference model: `submit()` records trusted host submission serial, `release(lease)` quarantines until the latest submitted serial completes, `complete(serial)` accepts monotonically increasing completion evidence no later than last submission. If no work remains, release goes directly to idle. These serials are simulated, not GPU fences. Identity-based leases reject copied, stale and foreign references. `terminate()` revokes leases and clears model accounting.

Native candidate: owns wgpu resources for a borrowed live DeviceSession, uses opaque pool-specific lease identity and generation. `get` borrows resource only while active. `release` always quarantines. `reclaim_after_wait` uses a conservative blocking `device.poll(Maintain::Wait)` before moving pending resources to idle. Native implementation deliberately does not claim asynchronous fence tracking yet. Host must serialize operations, submit every command buffer referencing a resource before release, unmap staging buffers and drop mapped views before release, never retain resource references or unsubmitted commands after release, and initialize reused contents. Device loss requires dropping the pool and session; no automatic recovery or terminal callback yet. Allocation error scopes are candidate code pending native testing. Native model is not a security boundary.

## Validation

24 new Node tests: descriptors, alignment, overflow, exact reuse, role/format isolation, pending quarantine, serial ordering, stale leases, atomic budget rejection, idle eviction, trim, termination, 100 reuse cycles, 500 deterministic mixed operations. Demo: eight 256x256 RGBA32Float textures at 8 MiB budget; four pending cannot be reused, four reused after completion, eight total allocations and 8 MiB logical peak, final trim zero bytes. 515 cumulative Node tests, 26 Python schema cases, strict reference TS, 26-package/43-source boundaries, 16 neutral/23 CLI closure, recovery and 48-case graph conformance passed. UI source unchanged except version label.

## Local acceptance

```cmd
npm install && npm run gate:graph && npm run demo:resources && npm run build
```

```cmd
cargo test --workspace && npm run check:native && npm run probe:resources
```

Native probe creates a real storage buffer and texture candidate, submits a buffer clear, checks pending buffer cannot be reused, waits and checks reuse, trims pool. Five Rust descriptor/layout tests are written but uncompiled. Cargo/rustc unavailable in build environment; no native resource allocation, shader execution, physical VRAM measurement or hardware validation performed. Full frontend build, remote CI, lockfiles and local acceptance remain open. B028 will introduce GPU tile evaluation candidate and CPU/GPU comparison, not assume native acceptance from these model tests.
