# B042 — Canvas Document Lifecycle & Persistence

## Contract

`@photodope/desktop/canvas-document` exports `encodeCanvasDocument`, `decodeCanvasDocument`, `decodeCanvasBytes`, `validateCanvasDocument`, `newCanvasDocument`, and `replaceCanvasDocument`. The JSON snapshot format is `photodope.canvas`, version 1, source catalog `aurora-strokes@1`. It stores the complete current PreviewDocument (including selected layer, parameter values, layer order, visibility, names, hue, source references, opacity and transform), plus the next layer allocator. It is not a general-purpose graph bundle: graph compilation uses the fixed built-in source catalog. Future source changes must preserve this catalog revision or introduce an explicit migration. The source catalog is a version identifier, not a content hash or signature. The fixture is a real six-layer snapshot.

UTF-8 input is bounded to 128 KiB, strict decoding, exact known field sets, bounded strings, finite parameter values, allowed blend modes, maximum 20 layers, unique IDs, Base at bottom, valid selection, canonical transform bounds, allocator greater than all live generated IDs. JSON.parse uses normal last-key-wins semantics for duplicate JSON object members; no authentication. No external resource paths, executable payloads, or native filesystem access. Encode constructs a detached canonical field order (not RFC 8785). Allocator exhaustion blocks adding and duplicating layers. No arbitrary content editing or asset embedding yet.

## Lifecycle

`replaceCanvasDocument` validates and compiles the candidate before replacing the state; expected revision guards against stale replacements. It resets document history and view to the initial workspace baseline, while incrementing revision and retaining the monotonic operation sequence. This is a host lifecycle boundary, not a registry action or journal event. Previous history cannot cross this boundary. No change to the 22-action schema or neutral headless import closure.

The existing project dialog offers local JSON download, file picker and new transparent canvas. Open is staged, then a 650 ms pointer or keyboard hold confirms replacement. Cancellation, malformed input, and stale candidates do not replace the document. The new document contains only a hidden protected Base layer; empty layers can be added but painting into them remains pending. Reopen remounts the canvas in Live Graph mode with default navigation. The reference artwork and all CSS are unchanged. Download is requested through the browser; the application cannot confirm disk durability. No autosave, dirty tracking, overwrite-in-place, history persistence, camera persistence, external resources, or production recovery. Existing preview parameter controls are stored but not all are bound to actual rendering.

## Acceptance

`npm run test:canvas-document` and `npm run demo:canvas-document`. Demo compares 983,040 bytes of premultiplied RGBA32Float from independent CPU sessions; JSON round trip and transparent new canvas verified. Browser smoke uses offline auxiliary React 18.2 mounting, not the official Vite/React 19 build. See `validation/B042-canvas-document-report.json`. Native Cargo/GPU, physical input, full UI typecheck and local acceptance remain pending.
