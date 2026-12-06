# B009 — Open Graph Document Format

## Scope and boundary

`@graphics/graph-document` is a product-neutral TypeScript reference codec for experimental `graphics.graph` version 1. It depends only on the temporal and parameter packages. It does not execute operators, load resources, access a filesystem, instantiate components or project a product's layers/clips. Unknown operator IDs and namespaced extensions survive a round trip as inert data. The public action API is unchanged. B013–B015 will introduce typed graph IR and operator/port compatibility; B011 will implement durable journal and resource identity/storage.

## Contract

See `schemas/graph/v1/document.schema.json` (Draft 2020-12 structural contract) and `fixtures/graph-document-v1.json` (illustrative, non-renderable operators and placeholder resource). Root fields are required: format, version, id, spatial, temporal, parameters, nodes, edges, resources, outputs, metadata, extensions. Unknown root/core fields and unsupported versions are rejected. Extensions use lower-case dot/hyphen-separated namespaces. Metadata and extension values are inert JSON.

- Spatial domain: signed i32 pixel origin, positive i32 width/height; no allocation implied.
- Temporal domain: document clock ID equals document ID, canonical signed i64 rational seconds, half-open [start,end) including empty range. Parameters use the document clock. Other clocks/mappings remain separate B007 primitives.
- Nodes: unique ID, operator ID and positive integer version, named parameter/resource references. Ports are opaque identifiers until B014. Edges connect existing nodes; each destination port has at most one incoming edge. Instantaneous cycles rejected via iterative topological traversal. Temporal feedback must use future explicit state semantics, not cycles in this envelope.
- Resources: unique `sha256:<64 lowercase hex>` identifier, media type and nonnegative safe-integer byte count. No file paths, URLs or inline bytes. Codec validates descriptors and references, not actual blob existence or hash integrity. No fetch/decode or code execution.
- Outputs: named node/port references. Empty graphs are valid; unknown operator IDs are preserved, not declared executable.

## Codec and limits

`validateDocument(unknown)` returns detached frozen data or `DocumentError`. `encodeDocument` validates and emits stable compact ECMAScript JSON (object keys sorted subject to JS integer-key ordering, array order preserved). `decodeDocument` validates UTF-8 byte size and parses JSON, then validates the graph. Not a cross-language canonical hash/signature format; standard JSON.parse duplicate-member last-wins behavior is provisional. Do not use this codec as a security boundary for hostile executable JS objects (e.g. proxies). JSON text is the interchange boundary. Limits: 8 MiB encoded text, 64 nesting levels, 250,000 JSON values, 4096 nodes/resources, 16384 edges, 256 outputs, 4096 entries per node mapping, existing B008 parameter limits. No executable extensions. Schema checks structure only; runtime checks rational normalization, parameter semantics, references, cycles, complexity and finite values. No migrations yet. Future major versions require explicit migration and compatibility policy.

## Acceptance and evidence

15 new Node tests, including round trip, frozen data, parameter evaluation, invalid references/cycles, resource descriptors, extensions and limits. Seven Python structural schema cases. Native codec, cross-language canonical encoding, archive/blob packaging, migration, product integration, save/open UI and rendering are not implemented. B010 will introduce typed component/slot contracts. Full production build and target acceptance remain pending.
