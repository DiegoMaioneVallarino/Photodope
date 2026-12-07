# B051 — Pen Lab Live Telemetry

`@graphics/physical-input/telemetry` is a product-neutral, inert JSON record and deterministic sample-index replay API. It does not invoke painting, actions, device discovery, or external services.

- `validateInputTrace(unknown)` validates the complete B045 envelope and exact fields, bounds, pointer identity, sequence, elapsed time, coordinate consistency, pressure provenance, pen-only channels, lifecycle and cancellation. Returns detached frozen data. Outside-surface samples and equal timestamps remain legal.
- `createTelemetry(trace, pressure?, stabilization?)` captures raw normalized browser reports and analysis settings. These settings are the ones selected for analysis/export, not a historical record of profile changes during the gesture.
- `encodeTelemetry(record)` / `decodeTelemetry(text)` exchange `graphics.input-telemetry` v1, maximum 4 MiB UTF-8 and 4096 samples. Active traces may be analyzed but not exported or imported. Closed cancelled prefixes are valid and no terminal is invented. No authentication, signature, hardware serial, absolute timestamps, or document pixels; surface geometry and gesture data are present. JSON is local; share only deliberately.
- `replayTelemetry(record)` recomputes pressure, orientation, motion and stabilization using existing B046–B050 APIs. Missing values remain null; explicit cancel has no stabilized point. No timed playback, no resampling replay channel (existing live count remains separate), no filter-to-resampler integration.

## Pen Lab

Existing Response Monitor contains four synchronized time plots (raw/calibrated pressure, speed, inclination, offset), a sample-index scrubber, explicit export and open controls. Time axis is relative elapsed time; equal timestamps overlap but remain individually inspectable. Speed and offset axes scale to observed maxima. Imported traces are isolated diagnostics, do not change the live pressure profile, canvas, action history or capture. A new contact returns to live mode. No automatic upload or persistence. The chart reserves space before contact; the existing scrollable column remains. Full trace replay per live update is bounded but O(n); performance and latency on physical devices are not yet measured.

## Verification

`npm run test:telemetry`, `npm run demo:telemetry`, `npm run gate:workspace`. Demo uses the synthetic B045 fixture. Browser auxiliary React 18.2 test uses CDP pen emulation; physical Wacom, official Vite/React 19/full UI typecheck, native Cargo/GPU, latency and acceptance remain pending. B052 integrates the physical pipeline and validates cross-stage behavior.

CLI: `npm run inspect:telemetry -- fixtures/telemetry-record-v1.json` validates a bounded regular UTF-8 file and prints the full record and derived sample rows.
