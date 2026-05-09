# Gateway (`apps/gateway`)

**Role:** External REST facade (`/api/v1/*`). Validates JWT, forwards correlation headers, translates REST payloads to **gRPC** calls across domain services.

**Stack:** NestJS HTTP — `@sagamart/observability` for ALS + structured logs.

**Ports (Compose):** host `13000` → container `3000`.

**Depends on:** All downstream `apps/*` gRPC services (Compose waits until **healthy**).

**Docs:** [docs/services/GATEWAY.md](../../docs/services/GATEWAY.md), [docs/messaging/COMMUNICATION.md](../../docs/messaging/COMMUNICATION.md).
