# B030 — Proxy & Disk Frame Cache

Status: CPU reference persistent frame cache and post-render proxies delivered. Native/GPU acceptance remains open.

## Portable contract

`CpuFrameSession.renderCached(graphText, sequenceText, cache, factor=1, options={}, data={})` uses the same validated single-root plans, CPU scheduler and frame assembly as B029. All roots and declared scheduler budgets are preflighted before storage I/O. A trusted adapter implements asynchronous `read(key, expectedBytes)` and `write(key, bytes)`; the reference core has no filesystem dependency. Reads/writes use detached byte copies. Hosts serialize access to the session/adapter. No document can choose an executable adapter. The uncached `render` API and final export command are preserved.

Frame keys are SHA-256 of canonical JSON including the validated whole graph digest, snapshot of external data digest, fixed evaluator revision `cpu-reference-frame-v1`, pixel format, output node/port, normalized exact requests (clock, rational instant, quality, scale, ROI), crop, execution mode and backend route identities. Sequence index/rate/window do not affect a key when the exact request is identical. This intentionally invalidates all disk frames when any graph or external data changes, even irrelevant metadata; it is conservative, not a dependency-minimal persistent cache. Pure fixed CPU catalog only. Future mutable resources or external operators must provide content identities and a new contract before persistent reuse. Incremental dirty notifications alone are not new content; graph/data must change for changed content. Bump the cache revision whenever rendering semantics, assembly or reduction changes. Schedule budgets are rechecked on hits. Disk hits bypass pixel evaluation, not graph compilation/planning.

## Proxies

Factor 1 = original, 2 = half dimensions, 4 = quarter dimensions. Dimensions round up. Factor 2/4 uses box averaging of premultiplied linear-sRGB Float32 channels, including alpha, with actual partial-edge sample counts. Source ROI is the sampling anchor; reduced images use local origin (0,0) and retain `sourceRegion`. No gamma-space filtering or unpremultiply. Keys for proxies include the source key, factor and reduction algorithm version. On a proxy miss, recover the full source or render it, then reduce and store the proxy. A proxy hit needs no full record. A full request never consults a proxy key. `previewOnly` is true for factors 2/4; the ordinary final export path remains independent. This is post-render downsampling, not reduced-scale graph evaluation: cold proxy requests still render full source and obey B029's full-resolution limits (524288 pixels per buffer, 64 MiB sequence output, existing root/task limits). No HD/4K guarantee or realtime playback.

## Node storage adapter

`scripts/disk-frame-cache.mjs` is a CLI-side host adapter for a dedicated trusted local directory, not a product document store. Each `<64 lowercase hex>.frame` record has 8-byte `GFRAME01` magic, 32-byte key, 32-byte SHA-256 payload digest and packed Float32 pixels. Exact expected length and both hashes are checked on read. Truncated, oversized, swapped or corrupt regular records are removed and treated as misses. Hashes detect accidental corruption, not a malicious writer with access to the directory. I/O errors and non-regular entries fail closed. No arbitrary paths from keys.

Default logical disk budget 256 MiB including headers; configurable 0–2 GiB, up to 4096 records. LRU by last-access mtime (lexical tie break), evict before new writes. Oversized records skip caching. Exclusive directory lock `.frame-cache-lock` prevents cooperating concurrent owners. A crash can leave a stale lock; inspect and remove it manually only when no owner is running. Orphan cache-owned temporary files are cleaned after lock acquisition. Write exclusive temp file, flush file, close and rename. No directory fsync guarantee, multi-process concurrent writer, authenticated integrity, compression, physical disk quota or crash-proof durability. Cache is disposable; failures can leave partial export output or evict prior cache entries. Do not point at a project/source directory. Use a separate cache and output directory.

## CLI

`npm run headless -- render-cpu-cached-sequence fixtures/full-frame-graph-v1.json fixtures/full-frame-sequence-v1.json .frame-cache 2 preview-output`

Repeat with a new output directory for a warm hit. Factor 1 exports original resolution; factors 2/4 export explicitly marked preview PNG sequences. The manifest includes source region, output region, factor, previewOnly, rational timestamps, source and artifact keys, per-frame hit status, disk and evaluation counts. Existing output directories are not overwritten. A failed export may leave an incomplete directory; manifest is written last. The ordinary `render-cpu-sequence` is unchanged.

## Validation

`npm run demo:frame-cache` uses a temporary cache, four 96x64 CPU frames, fresh owners and sessions. Cold: 16 evaluated tasks; reopen: 4 hits, zero evaluated; 48x32 and 24x16 proxies: 4 source hits each, zero evaluated; warm half: 4 hits; one deliberately corrupted full record: 3 hits, 1 render, 4 evaluated tasks; repaired pixels byte-identical. 12 records occupy 516960 bytes including headers. 27 new Node tests cover math, content identity, seek, graph/data/ROI/quality/mode isolation, budget preflight, detached buffers, disk persistence, corruption, eviction, lock, orphan cleanup and separate-process CLI export. 630 cumulative Node tests, 26 Python cases, strict reference TypeScript, 27 packages/45 sources, 17 neutral/25 CLI import closure, recovery, 48-case CPU conformance and B028/B029 demos passed. Native Cargo/WGSL/hardware, full Vite build, browser, remote CI, lockfiles and Windows/user acceptance remain open. UI unchanged except version label.

Next B031 — Shared Operator Packages.
