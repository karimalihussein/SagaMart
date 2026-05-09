# CQRS — Command Query Responsibility Segregation

CQRS = the model used to **write** is different from the model used to **read**.

## The minimum CQRS

In `offer-service`:

- `application/commands/` — intent objects + handlers that mutate the aggregate.
- `application/queries/` — request objects + handlers that build read shapes.
- The same NestJS `CommandBus`/`QueryBus` routes them.

That's it. You do not need separate databases, event sourcing, or a read replica to call yourself "CQRS". You need the **mental separation**.

## When CQRS pays for itself

- The read shape is genuinely different from the write shape (e.g. searching offers requires retailer.name + category names — not in offer-service's DB).
- Reads outnumber writes 100:1 and you want a denormalized, cacheable shape.
- Different scaling axes for reads vs writes.

In SagaMart, the *real* read side of offers is **search-service** (Elasticsearch). The query handlers inside offer-service exist for direct lookups; for anything user-facing-search-y, we use the projection.

## When CQRS is overkill

- CRUD app where read shape ≈ write shape.
- Small team, simple domain.
- You have not yet split write/read DBs and don't plan to.

If `GetOfferQuery` is just `offerRepo.findById(id)`, you have not gained much from CQRS. That's fine — the structure leaves room to grow without pretending you've built more than you have.

## The trap: CQRS ≠ event sourcing

CQRS is *separate models for read and write*. Event sourcing is *storing the history of changes as the source of truth*. You can do either without the other. We do CQRS, not event sourcing — see [`ACTIVITY-LOG.md`](../services/ACTIVITY-LOG.md).
