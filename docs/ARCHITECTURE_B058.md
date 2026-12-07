# B058 — Deterministic Brush Scatter

## Contract and placement

Optional `scatter` on a `graphics.parametric-stroke` v1 source is a strict immutable `ScatterProfile` v1, also accepted as the fourth argument of `planDeposits(trace, brush, settings, scatter)`. The original brush contract and input pipeline are unchanged. Sources without scatter retain the old lowering; zero scatter preserves deposit values and rendered pixels, although the source extension includes the profile. `@graphics/physical-input/scatter` exports `validateScatter`, `scatterSample`, `ScatterProfile` and `SCATTER_LIMITS`.

| Field | Domain | Semantics |
| --- | --- | --- |
| version | 1 | Fixed algorithm and channel ordering |
| seed | uint32 | Explicit per-stroke seed |
| offset | 0–256 | Maximum displacement in surface-local CSS pixels |
| sizeJitter | 0–1 | Symmetric multiplicative radius variation |
| angleJitter | 0–180 | Symmetric angle variation in degrees |
| opacityJitter | 0–1 | Attenuation only; never increases mapped opacity |

The 32-bit integer mixer uses `Math.imul`, unsigned shifts and fixed constants. Five independent keyed draws are indexed by (seed, regular deposit index, channel). Channels 0 and 1 sample radius `offset * sqrt(u)` and angle `2πv` for disk displacement; channel 2 produces size factor `1 + sizeJitter*(2u-1)`, channel 3 angle offset `angleJitter*(2u-1)`, channel 4 opacity factor `1-opacityJitter*u`. Clamp scalar radius to [.1,256] before aspect scaling; wrap angle only if outside [-360,360]. This keeps the B055 rasterizer bounds and aspect ratio. The raw gesture, regular arc length, time, terminal and sample lineage remain unchanged. No extra deposits, no random calls in the renderer, no mutation of the input trace. No clipping at the deposition stage; existing document raster clipping applies.

The compiler stores the validated profile in the source extension and lowers scattered positions, radii, angle and alpha to the existing `stroke.tip@1` graph. `flow` and `strokeOpacity` continue to work independently. Stable indices preserve the random draws when editing channel amplitudes, color or brush size; changing the resampling lattice or trace may associate the same index with a different point. No cryptographic security, no claim of bitwise equality across different JS math libraries, CPU/GPU backends or future algorithm versions. Exact graph and pixel replay tested in the current Node CPU runtime. Seed assignment is explicit, not generated automatically by a document or UI.

## Acceptance

`npm run test:scatter`, `npm run demo:scatter`, `npm run gate:brush`. The demo uses five synthetic input samples and 41 deposits, three 320×192 CPU renders with identical source gesture and different scatter profiles. Optional output prefix writes three JSON render exchanges (no overwrite). Render them with `npm run headless -- render-exchange <exchange.json> <new-output.png>`. See `validation/B058-scatter-report.json`.

Provisional limits: 48 deposits, 65536 pixels, 1:1 CSS-local mapping, fixed spacing and no residual terminal deposit. No multi-dab expansion, texture stamps, physical pigment model, UI integration, native GPU or physical Wacom validation. Existing approved UI and assets remain unchanged except the version label.
