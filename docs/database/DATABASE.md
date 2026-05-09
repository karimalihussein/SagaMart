# Database Per Service

## The rule

Each service owns its database. No other service may read or write that database directly.

In SagaMart this is enforced even locally — `docker-compose.yml` creates one Postgres database per service (`auth`, `retailer`, `offer`, `voucher`, `client`, `partner`, `activity`). In production these would be separate clusters with separate credentials.

## Why

A shared database is the single most common way distributed systems regress into a distributed monolith:

- Schema changes require coordination across teams. You can't ship.
- Reads "for free" turn into hidden coupling. You can't refactor.
- Performance issues in one service ripple into every service. You can't scale.
- Data integrity invariants get spread across services. You can't reason.

A separate database per service costs duplication. Duplication is OK. Coupling is not.

## Tradeoffs you accept

- **No cross-service joins.** When the search wants `offer + retailer.name`, the search-service maintains a denormalized index built from events.
- **Eventual consistency.** When retailer renames, offer search docs lag for a moment. Plan for it.
- **Distributed transactions are a saga.** No 2PC. See [`SAGA.md`](../architecture/SAGA.md).

## When this rule is OK to bend

- Read-only reporting / data warehouse: ETL into a separate analytics DB. That's not "sharing"; that's a copy.
- Genuinely shared, slow-changing reference data (currency table, country list). Often better as a published dataset/event than a shared table.

## Migrations

Each service owns its migrations and ships them as part of its deploy. No central schema repo, no central DBA. The boundaries are the schemas.
