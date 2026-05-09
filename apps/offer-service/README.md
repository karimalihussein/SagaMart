# Offer service (`apps/offer-service`)

**Role:** Offer aggregate, codes inventory, **redemption saga orchestration**, transactional outbox, Rabbit publishers.

**Transports:** gRPC (`50053`) + sidecar health HTTP.

**Database:** Postgres `offer`. **Redis** optional paths for idempotency (`REDIS_URL`).

**Docs:** [docs/architecture/SAGA.md](../../docs/architecture/SAGA.md), [docs/architecture/CQRS.md](../../docs/architecture/CQRS.md), [docs/services/IDEMPOTENCY.md](../../docs/services/IDEMPOTENCY.md).
