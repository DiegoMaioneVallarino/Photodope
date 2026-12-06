# B035 — Minimal Motion Host

## Scope

A separate experimental product package, `@graphics/motion-host`, consumes the existing shared CPU evaluator, graph document, temporal/parameter systems, stroke package and pixel ABI. No product-to-product dependency is introduced. The root Vite entry selects the motion host only for `?motion-host=1`; otherwise it loads the original Photodope entry (including `?paint-host=1`). Existing Photodope workspace source differs only in the version label. Before Effects remains a working name, not a release brand or legal clearance.

## Data and evaluation

`MotionDocument -> immutable position keys -> graphics.graph v1 -> exact rational frame request -> OperatorPackageSession -> IncrementalEngine -> RGBA32Float -> sRGB8 -> Canvas2D presentation`.

The graph has three nodes: a shared gradient source, a static stroke guide, and an animated degenerate stroke segment (circle). Position is a vec4 of repeated endpoints, radius a vec2, color a vec4 of straight linear RGBA. All three tracks use the existing keyframe interpolation implementation (smoothstep). Position keys can be inserted/replaced at the current frame; radius and color tracks are fixed examples. The graph embeds the semantic motion document in `motion.study`. Every successful seek/edit is evaluated before publishing the new cursor/document; invalid edits preserve the committed state. Undo/redo restores whole immutable snapshots and renders at the current cursor, not the cursor of the original edit. No-op edits do not add history; branching clears redo. History is host-local and session-only.

## Provisional limits

- 160 x 96 pixels, 24 fps, 48 frames (2 seconds, half-open), 32 undo snapshots. Exact frame time is `frame/24` reduced to canonical rational. First and last position keys are mandatory; all keys are ordered, unique and within bounds. Maximum 48 keys.
- The browser uses requestAnimationFrame and elapsed wall time to select the next exact frame. It may skip frames if CPU rendering is slow. Pause, seek, loop and end-stop are supported. No audio, media clock, realtime guarantee, timeline multi-track editor, rotation, arbitrary transform operator, persistence, worker, GPU or general scene editor.
- The existing incremental session retains its latest evaluation generation. Immediate repeated frame requests reuse all three tasks; editing position at the same time reuses two tasks. Different times have different request identities even for time-invariant nodes; cross-time cache optimization is not claimed. The persistent frame cache is not wired to this product yet.
- This is a separate engineering harness with simple controls and an illustrative timeline, not an approved final product design. The main workspace is unchanged. No new external dependencies.

## Verification

`npm run test:motion-host` exercises rational time, playback selection, graph construction, interpolation, edit history, shared headless replay, an independent center-pixel check and cache reuse. `npm run demo:motion-host -- new-frame-directory` writes 48 PNGs into a new directory and prints a report. 48 distinct frames match a separate generic CPU session byte-for-byte (737,280 pixels). Immediate repeats reuse 144 tasks in total; one position edit evaluates one task and reuses two, with exact undo/redo. This comparison validates host consistency, not an independent full-frame rendering algorithm. See `docs/validation/B035-motion-host-report.json`.

Offline Chromium with locally available React 18.2 and a CommonJS-transpiled view tested seek, mouse edit, undo/redo, next/previous, play/pause and non-loop stop. The first test exposed stale history button state when status and frame were unchanged; a presentation revision counter fixed it. The rerun passed without page errors. Official React 19/Vite build and query routing smoke, Cargo/native/GPU, hardware performance, CI and user acceptance remain pending. Next B036 — Cross-product Rendering & API Smoke Test.
