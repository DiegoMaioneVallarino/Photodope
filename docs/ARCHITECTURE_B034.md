# B034 — Minimal Paint Host

## Scope

A bounded product-owned experimental paint host runs actual shared CPU graph operators. It is not a replacement for the approved Canvas workspace. Start Vite normally and open the same URL with `?paint-host=1`. The main entry lazily loads the harness only for this explicit query; all existing workspace components and CSS remain unchanged. The separate harness uses existing Flowfeel controls, not a final design proposal.

## Data path

`PointerEvent -> Point(x,y,pressure) -> immutable draft -> Stroke(id,brush,points) -> paintGraph -> validated graphics.graph v1 -> OperatorPackageSession -> IncrementalEngine -> stroke.segment@1 -> RGBA32Float -> sRGB8 -> Canvas2D presentation`.

The draft is not committed until the evaluator succeeds. Undo/redo restores whole immutable stroke snapshots and re-evaluates the graph. IDs increase on successful commits and are not reused after undo. Cancel leaves the committed document unchanged. This host-local history is not yet integrated with the public action registry, operation journal, persistent recovery, layer model or main UI history. Graph metadata includes the semantic stroke document in the `photodope.paint` extension. A fresh trusted generic operator host with the explicit strokes package can replay the graph. The default operator profile and existing cache revision remain unchanged.

## Operator package

`@graphics/strokes` exports the static `graphics.strokes@1.0.0` package. `stroke.segment@1` accepts one background image, two endpoints in a vec4, endpoint radii in a vec2, and straight linear RGBA in a vec4. It computes coverage at each pixel center using distance to the projected centerline and a linearly interpolated radius; degenerate segments use the larger radius. A one-pixel ramp provides analytic antialiasing. It composites source-over in premultiplied linear sRGB. It is deterministic, tile-compatible, and CPU-only. This is an approximation to a variable-radius capsule, not a physical brush, spline or exact tapered-disc union. Overlapping translucent segments accumulate alpha; no stroke-wide coverage union. Each segment is a graph node, with stable identity across append/undo. The paper is a solid node. No external resources or dynamic code.

## Provisional limits and behavior

- 320 x 192 document pixels, fixed opaque paper, 48 total segments, 48 history snapshots. A tap is a single segment; the limit is deliberately small for the inherited full-frame artifact cache (49 x 320 x 192 x 16 = 48,168,960 bytes of retained pixel artifacts at the limit). This is not the final canvas resolution or stroke architecture.
- Brush diameter 2–40 pixels, pressure in [0,1], radius = diameter / 2 * (0.2 + 0.8 * pressure). Mouse pressure is normalized to 1; pen uses browser pressure. Pointer capture clamps positions to the document boundary. Pointer samples are accepted after a 6px displacement or 0.2 pressure delta; final position is sampled if displaced at least 1px. No coalesced-event, tilt, prediction or hardware calibration support yet. Budget overflow cancels the UI draft with an explicit error.
- During a gesture, Canvas2D draws an approximate temporary preview. On release, the actual CPU graph is evaluated synchronously and replaces the preview. Cancel restores the last committed pixels. No live GPU brush or worker yet. The harness offers three fixed colors, a size control, undo/redo and return to workspace. These are test controls, not approved final interaction design.
- The host is session-only; no saving/importing documents from UI, multi-layer editing, eraser, brush dynamics, journal, or production performance guarantee. The graph can be obtained from the programmatic host API; only the demo exports PNG.

## Verification

`npm run test:paint-host` covers pressure, dot, alpha, edge coverage, budget, cancellation, undo/redo, immutable state, stable graph, independent replay, exact ROI and cache reuse. `npm run demo:paint-host -- new.png` produces an optional exclusive PNG output and JSON report. The report records actual 3-stroke/18-segment CPU execution: 8/1, 6/9, 4/15 evaluated/reused tasks. Undo/redo and fresh generic host replay are byte-identical. Chromium smoke uses an offline CommonJS transpilation of the harness and locally available React 18.2; two mouse strokes, undo/redo and synthetic pointer cancellation pass with no page errors. This is not a Vite/React 19 build, and does not test the query routing or pen hardware. Cargo and native/GPU acceptance remain open. The next build is B035 Minimal Motion Host.
