# B036 — Cross-product rendering and API smoke test

## Runtime

Both experimental product hosts now instantiate `SharedRenderSession` from `@graphics/headless`. Its fixed `studio` profile consists of the six reference operators plus `stroke.segment@1`. The older `reference` and `extended` profiles are unchanged. The neutral headless closure now includes the strokes package, but still excludes product and UI code. The existing CLI recovery adapter remains the pre-existing product-specific exception.

`renderShared(text)` on either host invokes `SharedRenderSession.exchange(text)`. It does not import the graph into the editable document, move the playhead, change the draft, or push history. It shares the host's incremental cache; a different graph can evict/recompute cached artifacts. The products still cannot import one another. The external caller can instantiate the same neutral session or use the CLI.

## Local exchange v1

Input is a JSON object with exactly `version: 1`, a bounded ASCII identifier `id`, `method: "render"`, and `params` with `graph`, `request`, optional object `data`. The graph and request are nested JSON objects in their existing formats. The entire request is limited to 8 MiB, with the existing graph complexity limits and evaluator limits. Unknown fields, unsupported methods/versions, malformed graphs, incompatible clocks, unknown operators and invalid requests fail closed. The caller cannot select arbitrary code, packages or GPU backends. This is a trusted local interface, not a hardened remote service.

Successful exchange returns `{response, pixels, rgba}`. `response` is JSON-compatible metadata with `version`, `id`, `ok`, `profile`, `region`, `pixelFormat`, `byteLength`, and evaluation `statistics`. `pixels` is detached packed little-endian premultiplied linear-sRGB RGBA32F; `rgba` is detached display RGBA8. Errors throw in-process; the existing CLI emits its JSON error envelope and nonzero exit status. The CLI writes only an explicitly requested new PNG, never overwriting a file. No network listener, JSON-RPC server, authentication, arbitrary resource decoder, or remote execution is provided.

```cmd
npm run demo:cross-product
npm run headless -- list-operators studio
npm run headless -- render-exchange fixtures/shared-render-paint-v1.json new-paint.png
npm run headless -- render-exchange fixtures/shared-render-motion-v1.json new-motion.png
```

## Branding — user-authorized material change

Shared Flowfeel tokens now define smoked graphite, lighter silver-gray and deep-blue glass, with 22px backdrop blur, blue accent gradient and blue glow. Photodope's existing dock and shader/graph surfaces use deep blue; properties, first lab panels and contextual parameters use lighter gray. Active, hover, press and focus states use blue light; delegated pointer movement in the main workspace updates CSS custom properties on the hovered control, without React state updates or graph evaluation. Reduced-motion settings disable transitions; unsupported backdrop filtering gets solid material fallbacks. Logo geometry, panel dimensions, layout, action semantics and artwork remain unchanged. Shared base tokens also affect the experimental motion and paint harnesses. Exact shades, surface assignments and blur radius are provisional. The UI's component color slot and paint palettes remain document/demo data, not branding.

## Evidence and gate

49 samples (one paint graph, 48 motion frames) match in both product hosts and the independent neutral session, including float pixels and display bytes. Four separate CLI PNG exports match the display pixels. All 48 B035 motion hashes remain unchanged. State and history are preserved. 22 new Node tests; 783 total passed, 26 Python schema cases, strict reference TS, boundary/closure scans, schema drift, recovery and B024 conformance passed. Chromium 144 / React 18.2 offline auxiliary compilation passed workspace command, computed blur, reactive pointer, paint/undo and motion seek; no page errors. Direct view mounting was used for the experimental hosts because browser navigation is blocked in this environment. This is not official React 19/Vite validation.

Phase 3 delivery is complete, but native acceptance remains open: Cargo/GPU, official Vite build and route smoke, hardware pen, performance and user testing. No new external dependencies. Next B037 — Canvas & Workspace.
