# B018 — Spatial ROI & Tile Domains

## Scope

A product-neutral spatial coverage module and multi-root request planning, not pixel rendering. The approved UI is unchanged except for release labels. No new external dependencies.

## Spatial contract

`@graphics/spatial-domain` exports `coverTiles(bounds, roi, tileSize=256)`, `intersectRegions`, `containsRegion`, `TILE_LIMITS`, `DEFAULT_TILE_SIZE` and `SpatialError`. Rectangles use half-open native-pixel integer coordinates `[x,x+width) × [y,y+height)`. Bounds and ROI must be positive-area rectangles and the ROI must be contained in bounds. The rectangle helpers accept already validated rectangles. Disjoint or edge-touching intersection returns null. Signed 32-bit pixel coordinates are required, including the last included pixel. Exclusive right/bottom edges may be one beyond the maximum signed coordinate. No fractional or rescaled coordinates yet.

The grid is anchored at world origin `(0,0)`; indices use mathematical floor for negative coordinates. Tile sizes are powers of two from 16 through 1024, with provisional default 256. Tiles are enumerated in row-major order, clipped to document bounds, and carry both their canonical `region` and exact ROI `coverage`. Tile coverage regions partition the ROI without overlap or gaps. Up to 256 tiles per request, checked before enumeration. Pixel counts are exact BigInt decimal strings. Canonical tile processing can overfetch compared with a tight ROI, but prepares stable spatial identities for future caching. Tile identity includes grid size, indices, clipped region and the enclosing evaluation context; indices alone are not a valid cache key.

## Multi-root planning

`resolveDependencyBatch` extends the B016 worklist to accept multiple requests for the same output port. All roots share one exact-request deduplication map and the existing global task/dependency/binding budgets (4096/32768/262144). The root budget is 256. Request keys still include output address, spatial region, exact clock/time, scale, quality and working color. Each root maps to a topologically ordered task ID; several roots may map to the same task after full-frame promotion. `sharedRequests` counts repeated enqueue requests including repeated roots. Partial overlap does not imply equivalence. Halos may cross tile boundaries and clip to document bounds, not tile boundaries. Temporal dependencies remain distinct. Full-frame producers are deduplicated across roots when their complete normalized requests match.

`resolveDependencies` retains its single-root public shape and in-process provenance for B017. `DependencyBatch` is an inspection-only type and does not receive that provenance; the single-root incremental engine rejects it. No batch execution or image stitching is implemented. Future B020/B021/B023 will need to define actual pixel storage, regional validity and batch scheduling. The current operator contract uses common document extents, native scale and linear-sRGB. Declared memory sums are not peak allocation estimates. No resource bytes are loaded by this planner.

## Headless integration

`planGraphTiles` compiles and validates the document and catalogs once, then uses the B015/B016 binding sampler for all roots. `inspectTilePlan` exposes the adapter through the neutral headless facade. `plan-tiles` CLI takes graph, signatures, contracts, request, explicit tile size and optional data JSON. Result includes coverage, tile-to-root/crop mapping, and one dependency batch. The result is not a rendered image. It is read-only and uses the existing CLI bounded reads and errors.

```
npm run headless -- plan-tiles fixtures/dependency-graph-v1.json fixtures/dependency-signatures-v1.json fixtures/dependency-contracts-v1.json fixtures/dependency-request-v1.json 128 fixtures/headless-data.json
```

Observed fixture: ROI (100,100,128,128), four 128×128 canonical tiles, 16384 requested pixels, 65536 tile pixels, 49152 extra tile pixels (not total operator work), 16 unique tasks, 16 dependency links, 4 shared requests. Frame-mode source variant yields 13 tasks with one shared full-frame source; frame-mode root variant yields 4 tasks and all four crops refer to one root. No timing or graphics throughput claims.

## Verification and remaining gate

21 new Node tests including 300 reproducible generated rectangle cases, negative and extreme coordinates, clipping, exact coverage, bounds, limits, halo propagation, frame promotion, time separation, legacy single-root equivalence, global multi-root budget and CLI. All 277 Node tests and 26 Python structural cases passed. Strict targeted TypeScript, 20-package/37-file boundary check, 13 neutral/20 CLI module closure, API schema drift, recovery and incremental demos passed. Full dependency install, Vite/React 19 build, Rust parity, CI, lockfiles, browser retest and Windows/user acceptance remain pending. This is a reference planning candidate, not a completed renderer.

Next B019 — Temporal ROI & Frame Requests.
