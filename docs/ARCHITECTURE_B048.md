# B048 — Velocity & Acceleration

## Contract

`@graphics/physical-input/motion` is a product-neutral derived-signal module. It accepts B045 normalized samples and does not modify raw pressure, orientation, coordinates, timestamps or trace format. It has no DOM, renderer, device enumeration or dependency on product UI.

`MotionTracker.append(sample)` processes one contact in sequence, with O(1) retained estimator state. `deriveMotionTrace(trace)` replays the same algorithm over a bounded trace (O(n) time and result memory). Results and vector tuples are immutable; the estimator detaches the previous position from caller data. Motion-field validation is not a full trace schema validator. Invalid continuation is rejected before updating state. Each new contact gets a new tracker.

## Estimation

For adjacent samples at times t0,t1 in seconds, v=(p1-p0)/(t1-t0) is the average interval velocity, assigned conceptually to the interval midpoint. Speed is its norm. Heading is clockwise from +x in screen coordinates (x right, y down), null at zero speed. Acceleration is the difference of consecutive interval velocities divided by the difference of their midpoint times; speedRate is the corresponding signed difference of speeds. This is exact for quadratic position with nonuniform time steps up to floating-point error, but not a sensor measurement or a prediction. Path length is the sum of observed segment lengths, not the true continuous trajectory.

The units are surface-local CSS pixels, CSS px/s and CSS px/s². The capture surface rectangle is frozen at contact start. No physical DPI or document coordinate conversion is inferred. No smoothing, interpolation or time-based idle extrapolation. No new sample means no new estimate.

The first sample has null derivatives. The provisional minimum interval is 1 ms: shorter or duplicate timestamps retain observed distance, return null derivatives and break acceleration continuity. The next interval uses the most recent position. A stationary valid interval has measured zero velocity and null heading. End samples contribute normally; pointercancel samples do not contribute distance or derivatives. Abort without a terminal sample preserves the measured prefix. Cancellation does not invent a terminal measurement.

## Product integration

The existing Pen Lab Response Monitor adds speed, heading, path, acceleration magnitude and signed speed rate. Machine-readable data attributes also expose vector velocity components and interval duration. The monitor keeps the last observed sample on abort and displays the cancelled capture state. Pressure and orientation continue to operate independently. Existing CSS, artwork, layout, action registry and document schema are unchanged. No actual brush mapping yet.

## Validation

`npm run test:motion-input` covers irregular linear/quadratic trajectories, turns, stationary samples, short intervals, terminal states, device neutrality, stream/replay equivalence, immutability, invalid input atomicity and maximum 4096 samples. `npm run demo:motion-input --silent` emits a deterministic synthetic trace and derived signals. See `validation/B048-motion-input-report.json` for executed checks.

## Deferred

B049 sampling/resampling; B050 stabilization/smoothing; B051 richer live telemetry; B052 integration gate. Coalesced events, actual physical hardware, native drivers, physical units, brush mappings, latency, official Vite/React 19 build, full UI typecheck, Cargo/GPU and local acceptance remain pending.
