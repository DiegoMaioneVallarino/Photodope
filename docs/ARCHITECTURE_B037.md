# B037 — Canvas Surface

## Intent
Connect the existing Photodope Canvas workspace to the actual shared CPU runtime without replacing the approved Aurora Flow reference artwork, rearranging panels, or changing B036 branding. B037 is a presentation slice, not a production painting editor.

## Boundaries
`core/canvas-surface.ts` owns `CanvasSurfaceSession`, which consumes `SharedRenderSession` and converts premultiplied linear RGBA32Float into detached straight RGBA8 sRGB using `toSrgb8`. `canvasDemoGraph()` lowers three fixed blue semantic strokes through B034 `paintGraph`. The same graph/request is exported as `fixtures/canvas-surface-exchange-v1.json`; the demo verifies its equality with the generated graph. No changes to kernel, operators, action schema or pixel ABI.

`presentCanvasFrame` validates format, dimensions, maximum 524,288 pixels and byte count before writing a Canvas2D backing store. It copies pixels into ImageData, resizes only when dimensions change, and calls `putImageData` at (0,0). Regional origin remains in frame metadata; the adapter presents the requested region, not a full-document placement. No device pixel ratio scaling or document resampling. Browser presentation uses CSS contain and centered scale. 100% means fit-relative, not one screen pixel per document pixel.

`LiveCanvas.tsx` mounts a real canvas and publishes render status; failures are explicit rather than substituted with reference artwork. `CanvasWorkspace` retains a surface session across mode toggles, but unmounting resets it. The existing preview label becomes a keyboard-accessible toggle. Static guide lines are hidden only in live mode. Other HUDs and controls remain UI previews, including the shader controls and layer list; they do not mutate the fixed live graph. The mode starts in reference, preserving the previous appearance. No layout redesign.

## Evidence
15 new Node tests cover deterministic graph, dimensions, detached buffers, cold/warm cache, regional crop, invalid inputs and Canvas2D adapter. The 320×192 output is 61,440 pixels, 22 tasks cold and 22 reused warm. Independent headless render, CLI PNG and actual Chromium backing pixels have identical RGBA8 SHA-256. Auxiliary inline React 18.2 mount tested toggle, 150% zoom, round trip, navigation and backdrop blur; official Vite/React 19 is not tested. See validation report.

## Limits and decisions
Fixed 320×192 test graph; CPU synchronous evaluation, 22 retained task outputs (~20.6 MiB), no worker, GPU surface, editable document, live pointer painting, production color management, pan, coordinate transform or persistence. The reference artwork remains default and the mode resets on leaving Canvas. B038 should define explicit document/view coordinates and navigation. Native Cargo/GPU and local acceptance remain open. No new external dependencies.
