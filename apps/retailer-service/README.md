# Retailer service (`apps/retailer-service`)

**Role:** Retailers, business-partner linkage, categories, tags, locations — emits domain events for projections.

**Transports:** gRPC (`50052`) + HTTP sidecar `:51052` (`GRPC_PORT+1000`) for health.

**Database:** Postgres `retailer`.

**Docs:** [docs/database/DATABASE.md](../../docs/database/DATABASE.md).
