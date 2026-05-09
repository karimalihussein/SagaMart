# Auth service (`apps/auth-service`)

**Role:** Users, passwords (hashed), JWT issuance, RBAC claims surfaced to the gateway.

**Transports:** gRPC (`GRPC_PORT` default `50051`) + tiny HTTP sidecar on **`:grpc+1000`** for `/health`.

**Database:** Postgres `auth` schema (`DB_URL`).

**Docs:** [docs/services/AUTH.md](../../docs/services/AUTH.md).
