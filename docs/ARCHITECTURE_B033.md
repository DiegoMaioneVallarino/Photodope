# B033 — Component Instances & Constraints

## Scope

B032 standalone graph specialization is retained. B033 adds an immutable, host-owned definition library and a flat CPU composition of independently specialized instances. It is not nested graph expansion or a constraint solver for individual nodes. No UI changes except the version label.

## Definition library

`ComponentLibrary(definitions)` validates and detaches definitions, rejects duplicate `(id, revision)` pairs, and exposes `get`, `latest`, `resolve`, `upgrade`. Both pinned and follow resolve exact installed revisions; follow never silently advances. `upgrade(instance, revision)` is explicit and forward-only for follow instances. Every existing override must keep its slot ID, kind and target; the new contract must accept all values and satisfy required slots. No automatic deletion or arbitrary migration code. Default values may change when a follow instance is explicitly upgraded. Original instances remain immutable and usable with their old revision. This checks slot compatibility, not visual equivalence between revisions.

## Geometry

`solvePlacement(source, frame, layout)` returns source/frame, uniform scale, continuous content rectangle, clipped visible rectangle and corresponding source window. Pixel rectangles use integer coordinates and positive dimensions; the computed rectangles may be fractional. `fit`: min axis scale, anchor aligns unused space. `fill`: max axis scale, covers frame. `crop`: native scale 1, clips or letterboxes per axis. On overflowing axes, align source focal point to destination anchor and clamp to cover the frame. On nonoverflowing axes, align using anchor. No rotation, shear or stretch. Media slot layouts are still metadata; the new layout applies to the complete rendered instance.

## Scene rendering

`renderComponentScene(library, scene, packages?)` accepts `graphics.component-scene`, version 1, a region, and an ordered list of entries `{instance,frame,layout,opacity,output,seconds,data}`. `output` is a named graph output, `seconds` an exact rational in that component's own clock. There is no implicit clock conversion. Resolve all exact revisions and materialize graphs using the host-selected static operator library. Reject duplicate instance IDs, unknown outputs, unsupported external media/text, invalid layouts/opacity and excessive budgets. Render each source at native resolution through one local `OperatorPackageSession`, then sample nearest neighbor at destination pixel centers, clip to the instance frame and canvas, and composite premultiplied linear RGBA with source-over in array order. Output is transparent outside instances. Return a single detached image artifact, placement records and task statistics only after successful completion. The local session is discarded after the call; no persistent scene cache or partial publication. The renderer still evaluates sources even if invisible, and does not preflight every graph plan before executing the first source.

CLI: `npm run headless -- render-component-scene reference fixtures/component-scene-library-v1.json fixtures/component-scene-v1.json new-scene.png` (exclusive output). No new third-party dependencies.

## Provisional bounds

128 installed definitions / 16 MiB serialized library; 32 scene instances; 16384 max axis dimension for geometry; 524288 destination or individual source pixels; 2097152 total source pixels; 16 MiB total serialized specialized graphs. These are logical limits, not a measured physical memory cap. Existing graph/evaluator limits also apply. Nearest-neighbor sampling is a reference implementation, not final-quality resampling. Flat scene composition is not an operator DAG and does not support nested instances, cross-instance edges, per-node responsive constraints, media decoding, typography, automatic version migration, timeline synchronization, GPU execution or persistent scene cache.

## Evidence

25 new Node tests, 709 cumulative Node tests in one run, 26 Python schema cases, strict reference TypeScript, 34-package/53-source boundary scan, 25 neutral/33 CLI closure, schema drift, recovery, B024 conformance, B028 ABI model, B030 cache, B031 library and B032 component demos passed. The B033 fixture renders three 192x128 source variants into 640x320; 204800 destination pixels (100960 covered), 73728 source pixels, 11 evaluated and 7 reused tasks. Byte-identical to an independent placement oracle. Tests cover exact fit/fill/crop, focal/anchor, negative coordinates, transparent margins, premultiplied opacity, order, revision conflicts, budgets, fail-closed external input and exclusive PNG CLI. See `validation/B033-component-instances-report.json`.

Native compilation, hardware, Vite, browser regression, lockfiles, remote CI and user acceptance remain pending; Cargo unavailable. Next B034 — Minimal Paint Host.
