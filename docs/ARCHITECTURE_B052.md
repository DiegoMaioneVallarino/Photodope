# B052 — Physical Input Integration Gate

## Contract

`@graphics/physical-input/pipeline` exports `processInput(trace, settings)`, `processRecord(record, spacing)` and immutable `DEFAULT_PIPELINE_SETTINGS`. Version 1 settings contain the pressure profile, stabilization profile and CSS-pixel spacing. Default settings are the B046 neutral profile, B050 adaptive profile and B049 8 CSS px spacing. The pipeline is a bounded batch replay of the existing modules, not a real-time streaming renderer. No product, DOM or graphics dependency.

1. Validate and detach the original trace using B051; replay all observed pressure, orientation, motion and stabilization channels.
2. Replace only x/y/u/v in a derived trace with stabilized positions. Cancellation does not create a path knot. The raw trace remains intact.
3. Resample the stabilized polyline by arc length, retaining raw pressure, normalized orientation vector, twist, elapsed time and source sequence/fraction. Apply the pressure response to interpolated raw pressure (nonlinear calibration and interpolation do not commute). Mouse/touch are pass-through. Missing signals stay null.
4. Attach the observed motion estimate at the enclosing endpoint, with its original sequence and timestamp. This is not an instantaneous derivative at the interpolated time. Keep the terminal point separate from the regular lattice. Only ended traces are committable; active/cancelled traces are diagnostic.

B051 telemetry record stores the two analysis profiles but not spacing; replay requires the same spacing separately. The demo includes both. Limits inherited: 4096 raw samples, 16384 regular points, spacing .25–256 CSS px. Capacity errors are explicit, no truncation.

## Product adapter

`@photodope/desktop/physical-paint` exports `physicalPaintPoints` and `commitPhysicalPaint`. It maps CSS surface coordinates into the fixed 320x192 paint document, clamps outside positions, removes consecutive identical mapped positions, and includes the terminal endpoint if distinct. Mouse uses full pressure; missing pressure falls back to .5 solely in this adapter. Pen/touch release pressure is retained for moving endpoints, so taper may occur. Stationary pressure changes are diagnostic, not repeated deposits. Orientation and motion are available but not used by the existing isotropic segment operator. The old 48-segment budget is preflighted; invalid/cancelled/oversized gestures do not publish a document. Existing drafts are protected. CPU evaluation precedes history publication. Undo/redo use the existing PaintHost history.

The opt-in `?paint-host=1` engineering harness captures the raw gesture and shows an approximate raw Canvas2D preview; release processes the trace and commits the real CPU graph. Blur, pointer cancellation, capture loss and processing failure restore the last committed frame. The approved workspace, Pen Lab, CSS, artwork and action/document schemas remain unchanged. The harness uses default profiles; it does not share Pen Lab's session-local calibration. No persistence of physical trace in the paint document yet. No new third-party dependencies.

## Gate and remaining evidence

`npm run gate:physical-input` runs all accumulated workspace gates, including the new tests, and the integrated demo. `npm run demo:input-pipeline` exercises non-neutral pressure, 16 CSS px spacing, deterministic telemetry replay, actual CPU rendering and exact undo/redo. Browser acceptance uses auxiliary React 18.2 with the experimental route selected in the test harness, not official Vite/React 19. Hardware Wacom tests, actual latency, full UI typecheck, native Cargo/GPU and local acceptance remain pending. The phase is implementation-complete, not physically certified. B053 starts Parametric Painting; actual high-density brush deposition, live processed preview, profile sharing, document-space spacing and performance are later work.
