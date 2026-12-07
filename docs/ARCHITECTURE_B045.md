# B045 — Physical Input Sample Contracts

## Scope

`@graphics/physical-input` is a product-neutral, dependency-free TypeScript package. It defines a bounded, immutable normalized sample and a single-contact capture lifecycle. It is not a native tablet driver, pressure calibration system, brush engine, or device capability detector. The existing Pen Lab uses the browser adapter and displays the latest report in its existing Response Monitor. No canvas document mutation, action registry change, persistent recording, or new stylesheet is involved.

## Data contract

- `RawPointer`: copied browser report, not a retained DOM event. Mouse, pen and touch are recognized; unknown types fail closed.
- `InputSample` v1: sequential index, pointer identity, device kind, phase, elapsed milliseconds relative to begin, local CSS-pixel x/y and dimensionless u/v, buttons, pressure and provenance, tilt X/Y, twist, tangential pressure, contact width/height.
- `InputTrace` v1: frozen starting surface rectangle, capture state, optional cancellation reason and immutable sample array. `snapshot()` returns a detached array; sample objects and rectangle are frozen. `InputCapture` owns private mutable lifecycle state.
- Coordinates use the surface rectangle at contact start, not the viewport camera or document pixels. Out-of-surface coordinates are intentionally not clamped. Resizing mid-contact does not change the starting reference frame. The trace does not record resize events.
- Pressure is the browser-reported number, not a calibrated brush value. Mouse values have `mouse-convention` provenance. Pen/touch values have `browser-reported` provenance, which does not guarantee a sensor exists (browser fallbacks are possible). Missing values are null. Orientation is null for non-pen. Terminal zero pressure is preserved. Contact dimensions are CSS pixels; they do not establish a physical area in mm².
- Timestamps are nondecreasing relative to start; equal timestamps are legal. No interpolation, prediction, wall-clock conversion or sample-frequency claim.

## Lifecycle

`new InputCapture(raw,rect)` begins one contact. `append(raw,'move'|'end'|'cancel')` verifies identity, type, range and time before appending. Invalid continuation does not mutate the trace. End and cancel close it; cancellation can also be explicit via `abort(reason)` without fabricating a terminal sample. Maximum 4096 samples; overflow cancels and retains prior samples. Maximum duration one hour, bounded coordinates and finite channels. No simultaneous contacts, hover, coalesced event extraction, native raw input, or disk persistence yet.

The Pen Lab accepts the primary pointer and primary button, uses pointer capture and cancels on pointercancel, lost capture, blur or unmount. Invalid reports close the diagnostic capture. Only the latest gesture is retained in memory; no data is uploaded. The existing artwork remains static. The live monitor is basic diagnostic text; full signal graphs are planned for B051. The other controls remain previews. The earlier B034 Paint Host is intentionally unchanged until the physical input integration gate.

## Reproduction

```cmd
npm run test:physical-input
npm run demo:physical-input
npm run gate:workspace
```

`fixtures/physical-input-pen-v1.json` is explicitly synthetic. The demo prints a normalized trace; five samples span 32 ms and pressure 0.1, 0.6, 0.9, 0.3, 0.0. The final position is outside the original surface and is preserved. The browser smoke uses an auxiliary React 18.2 mount, Chromium mouse and CDP-emulated pen/touch; no physical hardware was tested. See `validation/B045-physical-input-report.json` for actual checks.

## Next

B046 Pressure Response & Calibration: derive calibrated pressure from raw samples while retaining the original signal and its provenance. Do not alter the B045 capture contract to implement brush response.
