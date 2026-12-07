# B043 — Canvas Precision & Spatial Assistance

## Contract

Product-owned `@photodope/desktop/spatial-assistance` exports `assistMove(base,start,end,pivot,options,previousLocks)`. It takes document-space points and the current CSS-pixels-per-document-pixel scale. It returns a frozen validated integer `LayerTransform` and independent x/y snap locks. The layer pivot (currently document center) is the only moving reference. Targets are document center and edges, plus nearest 16px grid line within the document if grid is enabled. Nearest eligible target wins; ties favor center, then edges, then grid. Existing valid locks retain priority until the raw pointer position is more than 10 CSS pixels away; new locks enter at <=6 CSS pixels. The previous lock is not used as the input position, preventing cumulative drift. Translation stays within the existing ±640 document pixel limits. Rotation and scale are unchanged.

## Integration

The existing transform overlay uses its SVG screen CTM for document coordinates and CSS scale. The move gesture carries ephemeral lock state; the draft and guides use the same resolved transform that is committed on pointer release. Shift bypasses and clears locks; S toggles snapping and G toggles grid when a transform handle is focused and no gesture is active. Grid defaults off; snap defaults on. Keyboard nudges, rotation and scale remain unsnapped. Escape, revision changes, pointer cancellation and window blur clear draft/locks. A no-motion click commits the original transform (no-op). Grid and guides are SVG only and do not affect pixels, graph identity, persistence, API or history. Existing transform action handles the single release commit. No layout, stylesheet, branding, reference artwork or kernel changes.

## Verification

16 new Node tests cover axis independence, center/edge/grid targets, zoom-invariant CSS thresholds, hysteresis, deterministic ties, bypass, immutability, limits, validation, preservation of rotation/scale and semantic undo/redo. Auxiliary Chromium with React 18.2 tests actual pointer drag, guide entry/retention/release, grid target, S/G toggles, Shift bypass, Escape, pixel-exact draft and undo, no-motion click. The screenshot is an actual geometric draft, not a live transformed-pixel preview.

## Scope / provisional decisions

Fixed 320x192 demo document, fixed 16px grid, 6/10 CSS-pixel thresholds, pivot-only snapping, local overlay preferences reset on remount. No user-defined guides, content-bound/other-layer alignment, angular snapping, rulers, touch transforms, real-time transformed pixel preview, physical hardware or latency validation. No official Vite/React 19 build, full UI typecheck, native Cargo/GPU or local acceptance verification. These are not production defaults yet.
