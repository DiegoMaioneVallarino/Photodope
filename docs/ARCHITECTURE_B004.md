# B004 — Public API Schema & Type Contracts

Status: preview contract candidate; no transport or external execution.

## Ownership and dependency direction

`shared/action-registry` owns the descriptors and scalar/object payload validation. `integration/api-contracts` consumes that package; it never imports a product, React, Rust or a transport. The generation script is the composition root: it passes Photodope's registered descriptors into the neutral generator. Before Effects can later supply its own catalog. The generated artifacts are checked in under `schemas/photodope/v1/` and must be regenerated and reviewed when descriptors change. CI invokes the drift check via `npm test` and `npm run build`.

## Protocol v1 (experimental)

The envelope has exactly five keys: `protocolVersion`, `requestId`, `action`, `actionVersion`, `payload`. Request IDs are 1–128 ASCII characters, beginning with a letter or digit; remaining characters may include letters, digits, `.`, `_`, `:`, `-`. IDs correlate requests and responses; they are not yet deduplication keys. Protocol and action versions are independent of app releases. Current action versions are all 1. Unknown protocol versions, unknown actions, incompatible action versions and invalid payloads have distinct error codes. No coercion or unknown keys. The validator expects parsed JSON or plain JS data, not arbitrary hostile JS proxies; future transport must enforce input size, parsing and authentication before validation. JSON Schema uses Unicode code point lengths; registry validation now matches this for strings.

The success response contract has `ok: true` and `result.changed` (whether an eventual execution changed its target). The failure response has `ok: false` and an error code/message. Null request IDs are only for failures where correlation is unavailable. These response shapes are declarations, not implemented server replies. No action is executed by `validateRequest`. Validation success does not imply a layer exists, a state transition succeeds, or a caller is authorized.

Example (valid request, not a network call):

```json
{"protocolVersion":1,"requestId":"demo-1","action":"preview.parameter.flow.set","actionVersion":1,"payload":{"value":45}}
```

## Generated outputs

- `manifest.json`: sorted action catalog, versions, scopes, undoability and input schema. No local handlers or UI command presets. `availability: local-preview`, `transport: none` explicitly prevent confusing discovery with an available service.
- `action-request.schema.json`: JSON Schema Draft 2020-12, disjoint branches per action ID, each with its own payload schema.
- `action-response.schema.json`: separate success and failure branches.
- `actions.generated.ts`: discriminated union of action IDs, versions and payload types. Runtime validation still required for ranges, exact keys, and string lengths.

`npm run schema:generate` writes the four artifacts. `npm run schema:check` checks their exact content (normalizing Windows CRLF). Do not manually edit generated files. Schema changes must be reviewed for compatibility; no backward compatibility guarantee is made during this preview stage. A future compatibility gate must decide when to bump protocol/action versions. No OpenAPI, JSON-RPC, REST, WebSocket, Rust SDK, Python SDK, MCP or server is shipped here. The Python example is only an independent offline schema validator, with optional `jsonschema` dependency.

## Trust boundary

The request envelope intentionally does not accept `source`, `actor`, permissions or credentials. A future trusted adapter supplies invocation provenance and authenticated actor identity, rather than trusting client assertions. All current 17 actions describe local preview behavior; the manifest is not an allowlist for remote access. Future B005/B006 will define operations, transaction boundaries, actor context and causality. Document handles, sessions, jobs, resource hashes, render requests and operator schemas follow their respective implementation phases; they are not invented as operational endpoints now.

## Acceptance

- All existing actions have a generated schema and a valid request example.
- `npm test` passes and generated files have no drift.
- Optional Python validation: `python -m pip install jsonschema` then `python examples/api-contracts/validate.py`.
- Full Vite/React and Rust checks on target hardware remain pending from earlier builds.
- No change to UI markup, styles, artwork, layout or dispatch behavior (except version label and Unicode validation semantics for layer IDs).
