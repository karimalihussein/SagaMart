# gRPC + Protobuf

## Why gRPC for internal traffic

| Property                  | gRPC                                  | REST/JSON                          |
| ------------------------- | ------------------------------------- | ---------------------------------- |
| Schema                    | Required (.proto)                     | Convention (OpenAPI optional)      |
| Wire format               | Binary (Protobuf)                     | Text (JSON)                        |
| Code generation           | Yes (every language)                  | Possible, often skipped            |
| Streaming                 | Built-in (uni / bi-directional)       | SSE / WebSockets bolt-on           |
| Latency                   | Low                                   | Higher (parse, verbose)            |
| Discoverability for humans| Lower                                 | Higher                             |

The deciding factor: **strong contracts**. With Protobuf you literally cannot ship a service that doesn't match the contract — generation fails. With JSON, you can ship anything and break consumers at runtime.

## Backward-compatibility rules (must-memorize)

- Never reuse a field tag number. Tag numbers are the wire identity of a field.
- Never change a field's type. Add a new field with a new tag.
- It's safe to: add new optional fields, deprecate old ones, add new RPCs, add new enum values (but consumers must default-handle unknown values).
- Reserve removed field numbers/names: `reserved 5; reserved "old_name";`.

## Why share a single `libs/contracts/`

Every service has a copy of every proto it needs under `apps/<service>/proto/`. The **canonical** `.proto` sources live in **`libs/contracts/`** at repo root. In a real org this would be a git submodule, an artifact published to an internal registry, or a buf.build module. The principle stays the same: **one proto, many consumers, no drift.**

## Where the gateway translates

External world: REST, JSON, looser types.
Internal: gRPC, Protobuf, strict types.

The gateway's `*.controller.ts` files do the translation. This is intentional — REST is friendlier to public consumers (Postman, curl, browsers) and gRPC is better for internal performance and contract enforcement.

## What we did NOT use gRPC for

Search: HTTP. Why? Because Elasticsearch is HTTP, the gateway is HTTP, and the response shape is loose (search hits). Forcing a proto on top of that is more pain than gain.

Activity-log: HTTP. Same reason — read-only audit, loose shapes, low traffic.
