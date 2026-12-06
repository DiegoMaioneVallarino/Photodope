# B011 — Journal, Recovery & Resource Identity

## Boundary

`@graphics/recovery` is a product-neutral TypeScript service depending only on the graph-document JSON snapshot and resource descriptor contract. It does not import React, Photodope, file APIs, or native graphics. The Photodope preview adapter reuses the existing action registry and semantic operation engine; it is exercised by the demo and tests, not wired into the React reducer or autosave. Native and persistent host implementations remain future work.

## Journal v1 (experimental)

A journal is UTF-8 JSON Lines, one canonical ECMAScript JSON envelope per LF-terminated line. `body` contains `version`, `sequence` (starts at 1), `previous` (prior record SHA-256 or null), `kind`, `stateHash`, and either `state` (checkpoint) or `event`. `hash` is SHA-256 of the canonical body. `stateHash` is SHA-256 of the canonical post-transition state. Hashes are lowercase `sha256:` followed by 64 hexadecimal digits. The encoding is the same stable sorted-key JSON approach as B009, not a cross-language canonical standard. Canonical line equality rejects duplicate keys and noncanonical whitespace. Hashes detect accidental corruption; they are not signatures, authentication, or proof against an attacker rewriting the entire chain. A missing complete suffix is indistinguishable from an intentionally shorter log without an external committed head.

`Journal.create(adapter)` starts from a trusted deterministic `initial()` supplied by the host and records a genesis checkpoint. `append(event)` clones the current state, invokes a pure adapter transition, hashes the result, and returns a new immutable journal value. Failed transitions publish nothing. `checkpoint()` adds a full state snapshot. `recover` and `recoverBytes` verify the chain, replay each event, compare state hashes, and verify checkpoints against replay. No checkpoint is trusted without replay; acceleration/compaction are deferred. The host must supply the same initial state and compatible adapter/action versions. `recoverBytes` validates complete UTF-8 records and handles an interrupted final line even when a multibyte character is cut. Results include `complete`, `truncated`, or `corrupt`, last verified journal (or null), valid record count, and verified byte count. No damaged record is skipped; the caller decides whether to retain or repair the original. Immutable branches require host-side single-writer serialization; no distributed concurrency or disk durability guarantee.

Photodope events contain `kind`, `actorId`, `expectedRevision`, and `steps` with action ID, version, payload and source. Only document and single history actions are accepted; workspace actions, no-ops, invalid versions and stale revisions are rejected. A transaction reuses B006 atomic semantics. Undo/redo and layer allocation counters are reconstructed, even after the 80-entry undo window evicts older operations. Actor IDs are metadata, not authenticated identities. This adapter starts from the fixed preview document; it does not yet journal actual graph editing or arbitrary saved documents.

## Content identity

`sha256` uses Web Crypto with a detached byte copy. `MemoryResourceStore.put` validates media type syntax, hashes and deduplicates bytes, returns the B009 `{hash, mediaType, bytes}` descriptor. `get` returns a copy. `verifyResource` checks length and hash; `verifyManifest` returns per-resource ok/missing/mismatch. MIME is declared, not detected or decoded. Different media type labels may reference identical bytes. No disk CAS, garbage collection, image decoding, or GPU resource lifetime yet.

## Provisional budgets

Journal: 8 MiB per line, 32 MiB total, 4096 records; inherited B009 JSON complexity limits also apply. Resource store: 32 MiB per blob, 64 MiB total, 4096 blobs. These are conservative prototype budgets, not final product limits. Full-state hashing and checkpoints are intentionally simple; future builds need streaming, incremental state hashes, deltas, disk CAS, durable commits, and a migration/compaction policy for large graphics documents.

## Demonstration

`npm run demo:recovery` creates an isolated temporary directory, writes and syncs a checkpointed journal, appends an incomplete record, reads and recovers the verified prefix, writes a sample blob by hash, verifies the bytes, then deletes the temporary directory. This is a real file round trip, not a production storage adapter or a power-loss test. No user files are modified. UI remains unchanged except version labels.
