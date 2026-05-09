# HTTP / API surface

SagaMart’s **external** API is **REST on the gateway only** (`apps/gateway`), prefixed with **`/api/v1`**.

## Postman

- Generator script: `postman/build-postman.mjs` → run `npm run postman:generate`.
- Output collection + environment land in `postman/out/` for import into Postman or compatible clients.

Use the environment values **`baseUrl`** (`http://localhost:13000`) and freshly issued JWTs for authenticated routes.

## Documentation philosophy

- **gRPC** contracts are canonical under **`libs/contracts/*.proto`** — see [../messaging/GRPC.md](../messaging/GRPC.md).
- REST controllers intentionally stay **thin**: validate transport concerns, map DTOs, delegate to gRPC stubs.

For OpenAPI export, generate from gateway decorators or maintain a spec separately — not bundled here to avoid drift from proto sources.
