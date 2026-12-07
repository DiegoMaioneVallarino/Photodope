# B050 — Stabilization & Smoothing

## Scope

`@graphics/physical-input/stabilization` derives a causal position trajectory from B045 input samples. It does not change the raw trace, pressure response, orientation, B048 motion, B049 resampling or the canvas document. The Pen Lab uses the default profile in parallel with existing diagnostics; no painting integration yet.

## Contract and algorithm

`StabilizationProfile` v1 contains `enabled`, `slowMs`, `fastMs`, `speedReference` (surface-local CSS px/s). Defaults: true, 24 ms, 4 ms, 800 CSS px/s. Bounds: 1–250 ms, fast <= slow, reference speed 1–100000. For a positive interval dt in ms, compute raw displacement d, ratio = min(1, d / (dt * speedReference / 1000)), tau = slowMs + (fastMs - slowMs) * ratio, alpha = -expm1(-dt/tau), then filtered position = previous filtered position + alpha * (raw position - previous filtered position). Alpha lies in [0,1]. No future samples or prediction. This is a time-aware adaptive exponential filter, not a physical simulation or a guaranteed frequency-invariant estimator for arbitrary motion.

`StrokeStabilizer(surface, profile?)` validates position and continuation, preserves initial position, holds the filtered position at duplicate timestamps, bypasses exactly when disabled, and preserves the observed terminal position (which can cause a final jump). Cancel excludes the cancel position; abort retains the diagnostic prefix. The per-event calculation is O(1); stored points and copied snapshots are O(n), bounded by 4096 input samples. `stabilizeTrace(trace, profile?)` replays the same implementation. Points retain source sequence, timestamp, raw and filtered positions, offset, alpha, time constant and status. The filter does not validate unrelated pressure/tilt fields or claim to be a full trace validator.

## Host

The existing Stroke Playground overlays a dashed gray raw path and a blue stabilized path in the frozen capture surface coordinate system. Response Monitor reports current and peak offsets, lifecycle and status. Pointer capture, raw pressure, orientation, motion and raw resampling remain unchanged. New gesture resets diagnostics; cancellation retains prefix; unmount aborts. No CSS, artwork, layout, document schema or action contract changes. The default profile is fixed in this UI; programmatic configuration is available. The SVG is diagnostic and can be visually subtle on the existing colorful artwork. Resizing stretches the overlay to the current surface; no device-pixel or document-coordinate calibration yet.

## Evidence and limits

`npm run test:stabilization` covers profile validation, causal replay, numerical oracle, time splitting for a fixed target, duplicate timestamps, bypass, endpoint, cancel, convergence, noise attenuation, immutability, invalid continuation, and bounds. `npm run demo:stabilization` emits 200 synthetic samples, derived trajectory and RMS metrics (20-sample warmup excluded). Noise RMS falls from 2 to 0.672258 CSS px in this specific test. This is not a latency or hardware benchmark. See validation report for executed checks.

No pressure smoothing, coalesced-event capture, filter-to-resampler composition, persistent profiles, native Wacom/Windows Ink integration, actual brush deposits, prediction or physical acceptance. B051: live telemetry and trace inspection. B052: physical input integration gate.
