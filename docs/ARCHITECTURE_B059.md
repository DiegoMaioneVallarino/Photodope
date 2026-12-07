# B059 — Textured Brush Tips & Procedural Masks

## Contract and lowering

The optional `texture` property of a `graphics.parametric-stroke` v1 source is a strict, immutable `TipTexture` record: `{version:1,kind:'grain'|'chalk'|'pores'|'bristles',frequency:integer 2..128,amount:0..1,seed:uint32}`. No external images, executable strings, mutable random state, or resources. Missing texture keeps the legacy `stroke.tip@1` graph exactly; present texture selects `stroke.textured-tip@1` and one shared constant vector `[kindIndex,frequency,amount,seed]`. Kind indices are fixed in the above order. The complete texture record remains in the source extension for exact reconstruction. Scatter and flow remain orthogonal. The fixed studio profile adds the `graphics.textured-tips` package; reference and extended profiles are unchanged.

## Raster semantics

The existing elliptical 4x4 subpixel rasterizer computes tip-local coordinates `u,v` by inverse rotation and radius normalization. For each covered subpixel, the radial hardness ramp is multiplied by a mask `1 - amount*(1 - pattern(u,v))`. Frequency is the number of grid cells across the normalized diameter. A stateless 32-bit integer hash of local cell indices and seed defines grain intensity, chalk gaps, pore radii or bristle widths and intensity. Bristles extend along local y. Masks attenuate only; all samples lie in [0,1]. Zero amount is byte-identical to the legacy operator. Coverage is averaged before premultiplied linear SDR source-over; global opacity remains a separate finish node. No spatial halo or temporal state is required, so region requests match the corresponding full-image crop.

## Validation and limits

`npm run test:textured-tip` covers profile validation, deterministic bounded masks, seed variation, legacy identity, exact source replay, cache reuse, distinct raster results, regional rendering with scatter, isolated stroke opacity, alpha bounds and direct graph rejection. `npm run demo:textured-tip -- new-prefix` optionally exports five render-exchange JSON files (plain and four mask types); existing files are never overwritten. `npm run headless -- render-exchange new-prefix-bristles.json new-bristles.png` produces a CPU PNG.

This is a procedural coverage model, not material physics. A fixed tip-local seed repeats the same pattern per deposit; no canvas grain, imported bitmap masks, per-deposit texture phase, filtering/mipmaps, GPU implementation or adaptive spacing. Fine patterns may alias with 4x4 sampling. Existing 48-deposit/65536-pixel reference limits remain. No UI or approved design changes. Native, official Vite/React 19, physical Wacom and interactive parametric painting acceptance remain pending.
