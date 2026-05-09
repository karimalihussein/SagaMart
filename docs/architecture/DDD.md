# Domain-Driven Design — Practical Edition

The version of DDD that helps you ship, not the version that puts a "Strategic Patterns" diagram on a Confluence page no one reads.

## The four building blocks we actually use

| Concept       | What it is                                                           | Example                                          |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------ |
| Entity        | Has identity that survives state changes                             | `OfferAggregate` (id is the identity)            |
| Value Object  | Defined by its values, immutable, equal-by-value                     | `Money` (amount + currency)                      |
| Aggregate     | Cluster of entities/VOs treated as a single consistency boundary     | An offer + its codes                             |
| Domain Event  | "Something meaningful happened" — past tense, immutable              | `OfferRedeemed`                                  |

The aggregate is the rule. **Every state change goes through the aggregate.** No "let me just update this row directly" — that's how invariants leak.

## Bounded contexts

Each service is one bounded context. Same word, different meaning across contexts is fine:

- An "Offer" in offer-service has codes, redemption rules, expiry.
- An "Offer" in search-service is a denormalized doc with retailer name embedded.
- An "Offer" reference in client-service is just an ID + amount.

That's healthy. The translation happens at the boundary (gRPC adapter / event consumer). Forcing one shared model is how you accidentally rebuild a monolith.

## Anti-corruption layer

When two contexts must communicate but have different mental models, put a translator in between. In SagaMart, the `infrastructure/grpc/*.grpc.adapter.ts` files are anti-corruption layers — they map proto messages to domain types and vice versa. The domain layer never imports `proto-loader`.

## Where DDD fits in this repo

- Heavy DDD: `apps/offer-service/src/domain/` (aggregate + VO + events).
- Light DDD: `voucher-service`, `client-service`, `retailer-service` — small enough that an aggregate would be ceremony.
- No DDD: `search-service`, `activity-log-service` — these are projections, not domains.

DDD is a tool. Use it where the rules are rich (offer redemption). Skip it where the rules are CRUD (retailer admin).
