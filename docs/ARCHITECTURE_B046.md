# B046 — Pressure Response & Calibration

## Scope and invariants

`@graphics/physical-input/pressure` adds a product-neutral derived signal to the B045 package. It does not modify `InputSample`, `InputTrace`, the capture lifecycle, brush engine, document format, or action schema. No external dependencies or native driver claims.

`PressureProfile` v1 is an immutable `{version:1, low, high, gamma}`. Low/high are in [0,1], minimum span 0.05 (1e-12 numeric tolerance), gamma in [0.5,2.5]. Default [0,1], gamma 1. `pressureAt` clamps `(raw-low)/(high-low)` to [0,1], then raises it to gamma. `gammaFromControl` maps 0/50/100 to 0.5/1/2.5, piecewise linear. All values finite; no implicit coercion.

`respondPressure` returns raw, normalized, response, mode and source; `respondTrace` applies the same validated profile to a bounded typed B045 trace. Pen browser reports are mapped; mouse convention and touch browser reports pass through unchanged; missing pressure stays null. Release zero stays zero. Phase and brush contact gating are separate concerns: no invented terminal pressure or brush application. Browser reports do not prove hardware sensor capabilities. These helpers accept normalized typed input, not arbitrary external trace JSON; they validate relevant pressure/provenance fields and bound trace length, not the entire B045 trace schema.

## Observed calibration

`observedPressureRange` returns a frozen candidate from a completed single-pen gesture with at least three non-null begin/move pressure reports and span >=0.05. End is excluded (release zero would distort range), as are cancelled or active traces, mouse/touch and insufficient or narrow samples. No automatic application, outlier rejection, percentile fit, physical force measurement or device-specific identity. A candidate describes the observed sweep, not the full sensor range.

## Pen Lab

Existing Pressure Curve panel now shows the actual transfer function, identity reference and latest pen report marker. The former document-pressure preview slider becomes a local response control, default 50; the document pressure parameter and API remain unchanged elsewhere. `Use sweep` explicitly applies the candidate; `Reset` restores identity. Candidates clear at new contact. Applying/resetting range is disabled during capture; gamma is a live diagnostic control. The Response Monitor shows raw/normalized/response and mode. Local calibration is session/workspace-only and is not undoable document history; leaving Pen Lab resets it. Existing Device Profile entries, Tilt Response and Learn Mode remain previews. No artwork or stylesheet changes; the pressure panel receives two buttons and explanatory text, and the monitor can expand to fit its readout. The playground is still static artwork; no integrated painting.

## Reproduction

```cmd
npm run test:pressure
npm run demo:pressure
npm run gate:workspace
```

21 new tests include 75 monotonic profiles x 1001 evaluations, bounds, identity, null/zero, provenance, sweep eligibility, exact deterministic replay and raw immutability. The demo reuses the explicitly synthetic B045 fixture. At raw 0.6, observed [0.1,0.9], gamma 2.5, normalized 0.625 and response about 0.308816. Auxiliary Chromium React 18.2 smoke uses CDP-emulated pen and real browser mouse events, not physical hardware. Official Vite/React 19 build, full UI typecheck, native Cargo/GPU, real tablet calibration, performance and local acceptance remain pending. Next B047: Tilt, Azimuth & Orientation.
