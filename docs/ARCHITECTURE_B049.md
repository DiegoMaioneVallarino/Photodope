# B049 — Stroke Sampling & Resampling

## Contract

`@graphics/physical-input/resampling` is a product-neutral, DOM-free derived signal module. `StrokeResampler(spacing=8)` consumes normalized B045 samples in order. `append(sample)` returns only the newly emitted immutable points; `snapshot()` returns a detached immutable array and metadata. `resampleTrace(trace,spacing)` replays the same streaming algorithm. No changes to the original input trace or document/action schema. It validates the fields it consumes, not every field of an arbitrary serialized trace.

The regular points lie on the observed piecewise-linear path at cumulative arc lengths k*spacing, starting at k=0. Each point contains local CSS pixel coordinates, elapsed milliseconds, raw pressure and provenance, optional unit pen direction and twist, source sequence pair and interpolation fraction. The spacing is independent of event timestamps and retained across segments, including corners. The chord between points may be shorter than the arc length. This is not reconstruction of the unobserved continuous path. Floating-point arithmetic is used; tiny differences near a lattice boundary are possible. Integer lattice indices avoid cumulative spacing-addition drift.

## Signal interpolation

Position, elapsed time and raw pressure are linear within a segment. Interior pressure is null if either endpoint lacks it; exact endpoints preserve their own values. Calibration is intentionally downstream (nonlinear response must not be confused with raw pressure interpolation). Orientation is normalized linear interpolation of the B047 unit directions, not Euler interpolation or constant angular speed; missing or nearly antipodal directions yield null in the interior. Twist follows the shortest circular arc (negative direction for exact 180-degree ties), with interpolated values in [0,360). It is independent of pen direction. Non-pen orientation stays unavailable. These are derived points, not new sensor reports; the sequence brackets and fraction identify provenance.

## Lifecycle and limits

Stationary events update the interpolation anchor without adding a regular point. A completed trace records the exact terminal point separately, even if stationary or coincident with a regular point. Consumers must choose their own terminal-deposition policy; the terminal is not part of the regular lattice. Release pressure is preserved, including zero. Cancellation excludes the cancel position and retains only a diagnostic prefix; no terminal point is invented. External abort behaves likewise. No paint commit is performed. Each new contact gets a new resampler.

Spacing range 0.25–256 CSS px, default 8; input limit 4096 samples; output limit 16384 regular points. Append validates identity, sequence, time, consumed signal fields and output capacity before mutating state. Capacity overflow is explicit; no truncation is passed off as a complete result. O(new points) processing per append, O(total emitted points) retained memory, snapshot copies the array. These are provisional engineering limits, not latency guarantees.

## Product integration

Pen Lab Response Monitor shows regular-point count, spacing, tail distance and state. A resampling error disables only this derived diagnostic for the gesture; raw capture and other diagnostics continue. The fixed diagnostic spacing is not yet a user preference. No new panel, stylesheet, artwork, action, or document schema changes. No brush stamps, smoothing, coalesced events, native tablet access or physical units. Browser smoke uses emulated pen and mouse via an auxiliary React 18.2 mount, not the official Vite/React 19 build.

## Verification

`npm run test:resampling` and `npm run demo:resampling --silent` cover uniform spacing, corner carry, event-density independence for identical polylines, interpolation, missing values, stationary and terminal behavior, cancellation, stream/replay equality, limits and atomic rejection. The synthetic example uses 3 vs 7 original samples on the same 48 CSS px path, producing 7 identical regular positions. See `validation/B049-resampling-report.json`.

Next B050: Stabilization & Smoothing. B051 telemetry and B052 integration gate remain planned. Physical hardware, official build/full UI typecheck, Cargo/GPU, latency and local acceptance are deferred.
