# Canonical Service Structure

## Monorepo placement

Runnable NestJS packages live under **`apps/<service-name>/`** (gateway + eight microservices). Cross-cutting library code lives under **`libs/`** — notably **`libs/sagamart-observability`** (`@sagamart/observability`) and **`libs/contracts`** (Protobuf sources). Infrastructure-as-code for Docker Compose companions sits under **`infra/`**. This mirrors enterprise repos where deployables and libraries are separated at the top level.

---

Every **application** package follows the **same** layered `src/` structure below. Sameness is the
point — once you've learned one service, every other service is navigable.

```
apps/<service>/
└── src/
    ├── main.ts                       ← bootstrap (transports, lifecycle)
    ├── app.module.ts                 ← root composition
    │
    ├── config/                       ← typed config, env loading
    │   └── configuration.ts
    │
    ├── common/                       ← cross-cutting, framework-aware
    │   ├── correlation/              ← correlation-id middleware/interceptor
    │   ├── logging/                  ← structured logger
    │   └── errors/                   ← typed app errors mapped to gRPC/HTTP
    │
    ├── domain/                       ← PURE business. No framework imports.
    │   └── <bounded-context>/        ← e.g. offer/, offer-code/, redemption/
    │       ├── entities/             ← aggregates + entities
    │       ├── value-objects/        ← Money, Code, Email, ...
    │       ├── events/               ← domain events (past tense, factual)
    │       ├── services/             ← domain services (multi-aggregate rules)
    │       ├── policies/             ← invariants/specs
    │       └── <name>.repository.ts  ← OUTBOUND PORT (interface only)
    │
    ├── application/                  ← use-cases. Orchestrates domain.
    │   ├── ports/                    ← outbound contracts (event publisher,
    │   │                                idempotency store, external gRPC)
    │   ├── commands/<name>/          ← one folder per command
    │   │   ├── <name>.command.ts     ← intent (immutable record)
    │   │   ├── <name>.handler.ts     ← orchestration logic
    │   │   ├── <name>.dto.ts         ← input/output shape
    │   │   └── <name>.validator.ts   ← syntactic + cross-field validation
    │   ├── queries/<name>/           ← same shape as commands
    │   │   ├── <name>.query.ts
    │   │   ├── <name>.handler.ts
    │   │   └── <name>.dto.ts
    │   ├── sagas/                    ← long-running orchestration
    │   ├── orchestrators/            ← short multi-step flows (sync sagas)
    │   ├── event-handlers/           ← reactions to integration events
    │   ├── mappers/                  ← domain ↔ dto mappers
    │   └── validators/               ← shared validators
    │
    ├── infrastructure/               ← technical adapters. Implements ports.
    │   ├── persistence/
    │   │   ├── entities/             ← ORM/Prisma entities (≠ domain entities)
    │   │   ├── mappers/              ← persistence ↔ domain
    │   │   ├── migrations/
    │   │   └── repositories/         ← repository implementations
    │   ├── messaging/
    │   │   ├── publishers/           ← RabbitMQ event publisher
    │   │   ├── consumers/            ← RabbitMQ event consumers
    │   │   ├── outbox/               ← transactional outbox + relay
    │   │   └── dead-letter/          ← DLQ topology
    │   ├── grpc/
    │   │   └── clients/              ← outbound gRPC adapters
    │   ├── cache/
    │   │   └── redis/                ← Redis adapters (idempotency, locks)
    │   └── search/
    │       └── elasticsearch/        ← ES client + indexers
    │
    └── presentation/                 ← inbound transport adapters
        ├── grpc/
        │   ├── controllers/          ← @GrpcMethod handlers (thin!)
        │   └── mappers/              ← proto ↔ dto mappers
        ├── rest/
        │   └── controllers/          ← @Controller (gateway only)
        └── health/                   ← /health/live, /health/ready
```

## Layer rules (read these every time you're tempted to break them)

### domain/
- **No** `@nestjs/*` imports.
- **No** `pg`, `typeorm`, `@grpc/*`, `amqplib`, `ioredis`, `axios`.
- **No** `Logger`, `console.log`.
- Pure TypeScript classes, exceptions, and constants.
- Repository contracts live here as `interface` declarations.
- This layer is testable with zero mocks.

### application/
- May import from `domain/`. Never from `infrastructure/` or `presentation/`.
- Talks to the outside world ONLY through *ports* declared as interfaces.
- One folder per use case. The folder name IS the use case name.
- Handlers stay thin: load aggregate → call domain method → save → publish.

### infrastructure/
- May import from `domain/` and `application/ports/`.
- Implements the ports. Wires in the framework.
- The ONLY layer allowed to import a database driver, a gRPC stub, or RabbitMQ.

### presentation/
- May import from `application/` (commands, queries) and use `mappers/`.
- Translates wire formats. Does NO business logic.
- Validates the request shape and forwards.

### Module composition

`app.module.ts` is the **only** place where bindings live:

```ts
{ provide: OFFER_REPOSITORY, useClass: PostgresOfferRepository }
```

Domain and application layers never reference concrete classes from infrastructure.

## CQRS rules

- One folder per command. One folder per query. No "OffersService" god class.
- Commands return a **minimal** result (id + status), not the whole aggregate.
  Loading the aggregate again via a query keeps read/write cleanly separate.
- Queries never mutate state.
- Domain events are emitted by aggregates inside commands. Integration events
  (RabbitMQ) are emitted via the outbox.

## Saga vs Orchestrator (vocabulary in this codebase)

- **Saga**: long-running, possibly cross-process, has compensations.
  Lives in `application/sagas/`.
- **Orchestrator**: short, in-process, multi-step but synchronous. The redemption
  flow is implemented as an *orchestrator* (single request lifetime) that emits
  outbox events for the async fan-out tail.

## Outbox pattern

Every state change that must trigger an event uses the outbox:

```
BEGIN
  persist aggregate
  insert event into outbox table
COMMIT

(later, async)

OutboxRelay reads new rows → publishes to RabbitMQ → marks row dispatched
```

This gives you exactly-once-semantics-on-the-publisher-side without distributed
transactions. See `infrastructure/messaging/outbox/`.

## Naming conventions

- Files: kebab-case. `redeem-offer.handler.ts`, `offer.aggregate.ts`.
- Classes: PascalCase. `RedeemOfferHandler`, `OfferAggregate`.
- Use-case folders match the command/query class. `redeem-offer/` ↔ `RedeemOfferCommand`.
- Domain events: past tense. `OfferRedeemed`, never `RedeemOffer`.
- Commands: imperative. `RedeemOfferCommand`.
- Queries: noun form. `GetOfferQuery`, `SearchOffersQuery`.
- Ports: `<NAME>_PORT` symbol + `<Name>Port` interface in `application/ports/`.
