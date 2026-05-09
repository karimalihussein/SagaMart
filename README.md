# SagaMart — Educational Microservices Blueprint

> A realistic, architecture-first blueprint for learning distributed systems with **NestJS, gRPC, RabbitMQ, PostgreSQL, Redis, and Elasticsearch**.  
> The repo is laid out as an **enterprise-style monorepo** (`apps/`, `libs/`, `infra/`, `docs/`) suitable for public GitHub showcasing while staying honest about educational scope.

> This is **not** a SaaS. It is **not** hardened production. It is a teaching codebase — a "Staff Engineer in your repo" walking through *why* patterns exist, *when* to use them, and *what* their tradeoffs are.

---

## 1. The Domain — A Marketplace / Loyalty / Offers Platform

A platform where:

- **Retailers** (e.g. McDonald's, Burger King) own **locations**, **categories**, and **tags**.
- **BusinessPartners** are upstream owners of retailers (e.g. *Amazon* owns McDonald's, Burger King, Pizza Hut). They consume APIs and receive webhooks.
- **Offers** and **Vouchers** belong to retailers, have **codes**, **expirations**, and **usage limits**.
- **Clients** redeem offers/vouchers; their **transactions** are recorded.
- An **Activity Log** keeps an immutable record of everything that mattered.
- A **Search Service** indexes retailers/offers/vouchers into Elasticsearch for discovery.

This domain was chosen because it is rich enough to demonstrate **every distributed-systems pattern** in this blueprint without inventing artificial complexity.

---

## 2. The Services (Bounded Contexts)

| Service                 | Owns                                                | DB          | Talks via       |
| ----------------------- | --------------------------------------------------- | ----------- | --------------- |
| `gateway`               | REST → gRPC translation, JWT, correlation IDs       | (none)      | REST in, gRPC out |
| `auth-service`          | Users, JWT, RBAC, login/register                    | Postgres    | gRPC + events   |
| `retailer-service`      | Retailers, locations, categories, tags              | Postgres    | gRPC + events   |
| `offer-service`         | Offers, offer codes, redemption rules, **the saga** | Postgres    | gRPC + events   |
| `voucher-service`       | Vouchers, voucher codes                             | Postgres    | gRPC + events   |
| `client-service`        | Clients, redemption history, transactions           | Postgres    | gRPC + events   |
| `partner-service`       | BusinessPartners, API credentials, webhooks         | Postgres    | gRPC + events   |
| `search-service`        | Elasticsearch indexes (denormalized projections)    | Elasticsearch | events only   |
| `activity-log-service`  | Append-only audit trail                             | Postgres    | events only     |

**Database-per-service is non-negotiable.** Sharing a DB across services is the #1 way teams accidentally rebuild a distributed monolith. See [`docs/database/DATABASE.md`](docs/database/DATABASE.md).

---

## 3. The Big Picture

```
                         ┌────────────────────────────┐
        REST  ───────►   │        API GATEWAY         │   ◄──── External Partners (REST)
                         │   - JWT validation         │
                         │   - Correlation IDs        │
                         │   - Rate limit / aggregate │
                         └─────────────┬──────────────┘
                                       │ gRPC (internal contracts)
        ┌──────────────────────────────┼──────────────────────────────┐
        ▼                              ▼                              ▼
  ┌──────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐
  │   auth   │  │  retailer  │  │   offer    │  │  voucher   │  │   client   │
  └────┬─────┘  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘
       │              │                │               │               │
       │              │                │ ┌─────────────┘               │
       │              │                │ │              ┌──────────────┘
       ▼              ▼                ▼ ▼              ▼
       ════════════════════ RabbitMQ (events) ════════════════════
                       │                              │
                       ▼                              ▼
              ┌────────────────┐            ┌──────────────────┐
              │ search-service │            │ activity-log-svc │
              │ (Elasticsearch)│            │   (Postgres)     │
              └────────────────┘            └──────────────────┘
```

**Two communication planes**, on purpose:

| Plane     | Tech       | Used for                                   | Why                                                |
| --------- | ---------- | ------------------------------------------ | -------------------------------------------------- |
| **Sync**  | gRPC + Protobuf | Request/response between services    | Strong contracts, low latency, code-gen, internal  |
| **Async** | RabbitMQ   | Domain events, projections, sagas          | Decoupling, retries, fan-out, resilience           |

The **gateway** is the *only* service that speaks REST to the outside world. Internal services never expose REST. This is deliberate — see [`docs/services/GATEWAY.md`](docs/services/GATEWAY.md).

---

## 4. Patterns Demonstrated (And Why)

Every pattern below is implemented in code. Each has a doc explaining the **tradeoff** — there is no such thing as a free pattern.

| Pattern                       | Where it lives                                              | Doc |
| ----------------------------- | ----------------------------------------------------------- | --- |
| API Gateway                   | `apps/gateway/`                                                  | [GATEWAY](docs/services/GATEWAY.md) |
| Sync vs Async communication   | gRPC contracts + RabbitMQ topics                            | [COMMUNICATION](docs/messaging/COMMUNICATION.md) |
| gRPC + Protobuf               | `libs/contracts/*.proto`                                      | [GRPC](docs/messaging/GRPC.md) |
| Event-Driven Architecture     | `*/infrastructure/messaging/`                               | [EVENTS](docs/messaging/EVENTS.md) |
| **Saga (orchestration)**      | `apps/offer-service/src/application/sagas/redeem-offer.saga.ts`  | [SAGA](docs/architecture/SAGA.md) |
| CQRS                          | `apps/offer-service/src/application/{commands,queries}/`         | [CQRS](docs/architecture/CQRS.md) |
| DDD                           | `apps/offer-service/src/domain/`                                 | [DDD](docs/architecture/DDD.md) |
| Search projections            | `apps/search-service/src/indexers/`                              | [SEARCH](docs/services/SEARCH.md) |
| Activity Log (immutable)      | `apps/activity-log-service/`                                     | [ACTIVITY-LOG](docs/services/ACTIVITY-LOG.md) |
| Idempotency                   | `offer-service` redemption + Redis dedup                    | [IDEMPOTENCY](docs/services/IDEMPOTENCY.md) |
| RBAC + JWT                    | `auth-service` + `apps/gateway` guards                             | [AUTH](docs/services/AUTH.md) |
| Health checks                 | every service `/health`                                     | [HEALTH](docs/observability/HEALTH.md) |
| DLQ + retries                 | RabbitMQ topology                                           | [EVENTS](docs/messaging/EVENTS.md) |
| Correlation IDs / tracing     | `gateway` middleware → propagated through gRPC + events     | [OBSERVABILITY](docs/observability/OBSERVABILITY.md) |
| Database per service          | each service has its own PG schema                          | [DATABASE](docs/database/DATABASE.md) |

---

## 5. The Star Example — Offer Redemption Saga

The redemption flow is the canonical demonstration. It touches **every service**, exercises **every pattern**, and shows **why distributed systems are hard**.

```
Client POST /offers/:id/redeem  (REST, with Idempotency-Key)
        │
        ▼
   ┌─────────┐
   │ Gateway │  validates JWT, generates correlation-id, calls offer-service via gRPC
   └────┬────┘
        ▼
   ┌──────────────┐  Starts orchestration saga (RedeemOfferSaga)
   │ offer-service│
   └────┬─────────┘
        │
        │ 1. Validate offer (local domain rule: not expired, has stock)
        │ 2. Reserve code   (local: mark code RESERVED in own DB)
        │ 3. Create transaction       ── gRPC ──►  client-service
        │ 4. Notify partner webhook   ── event ──► partner-service
        │ 5. Index updated offer      ── event ──► search-service
        │ 6. Append activity          ── event ──► activity-log-service
        │
        ▼
  ┌─────────────────────────────────────────┐
  │ If step 3 fails:                        │
  │   Compensate step 2 (release code)      │
  │   Mark saga FAILED                      │
  │   Emit OfferRedemptionFailed event      │
  └─────────────────────────────────────────┘
```

The whole flow is in [`apps/offer-service/src/application/sagas/redeem-offer.saga.ts`](apps/offer-service/src/application/sagas/redeem-offer.saga.ts) and is annotated line-by-line with *why* each decision was made.

---

## 6. Why Vouchers Are a Separate Service from Offers

This is one of the most common interview questions. Short answer: **they look similar but their lifecycles, ownership, and consistency requirements diverge**.

| Aspect              | Offers                                       | Vouchers                                  |
| ------------------- | -------------------------------------------- | ----------------------------------------- |
| **Ownership**       | Public, attached to a retailer               | Issued *to a specific client*             |
| **Lifecycle**       | Long-lived, browsed, searched, ranked        | Short-lived, single-use, consumed         |
| **Read pattern**    | Heavy read, search-driven, denormalized      | Lookup by code, low cardinality           |
| **Write pattern**   | Low write rate, marketing-driven             | Bursty (campaigns), high write rate       |
| **Compliance**      | Marketing rules                              | Often regulated (gift cards, currency)    |
| **Search needs**    | Full-text, faceted                           | Almost none — direct redemption           |
| **Scaling axis**    | Reads                                        | Writes / redemption throughput            |

If we forced them into one service, we would either over-index for vouchers (slow search) or under-index for offers (slow redemption). **Different scaling axes ⇒ different services.** This is the real DDD test, not the folder structure.

---

## 7. Repository Layout

Monorepo organized by **deployable apps**, **shared libraries**, **infrastructure**, and **documentation** — mirroring how real platforms separate bounded contexts from reusable primitives.

```
sagamart/
├── README.md
├── docker-compose.yml          ← stacks infra + all apps (see inline comments per service)
├── package.json                ← npm workspaces: libs/sagamart-observability + apps/*
├── tsconfig.base.json
├── apps/                       ← one NestJS package per microservice / gateway
│   ├── gateway/
│   ├── auth-service/
│   ├── retailer-service/
│   ├── offer-service/          ← saga + CQRS + DDD reference implementation
│   ├── voucher-service/
│   ├── client-service/
│   ├── partner-service/
│   ├── search-service/
│   └── activity-log-service/
├── libs/
│   ├── sagamart-observability/ ← structured logging, ALS, gRPC trace mixin (@sagamart/observability)
│   └── contracts/              ← canonical *.proto sources (copied into each app/proto at build)
├── infra/
│   ├── docker/
│   │   └── Dockerfile.nest      ← parameterized multi-stage image for every apps/* package
│   ├── elasticsearch/         ← index templates (standard indices, no data streams)
│   ├── filebeat/
│   ├── kibana/
│   ├── logstash/
│   ├── pg-init.sh
│   └── scripts/seeds/          ← optional bulk PG / ES seed CLI (`npm run seed`)
├── docs/                       ← see docs/README.md for navigation
│   ├── architecture/
│   ├── messaging/
│   ├── database/
│   ├── observability/
│   ├── services/
│   ├── deployment/
│   ├── api/
│   └── BUGS_LOG.md
├── integration-tests/
└── postman/
```

### Inside each `apps/<service>/`

```
apps/<service>/
├── package.json
├── tsconfig.json
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── domain/ | application/ | infrastructure/ | presentation/   ← depth varies by service
│   └── ...
└── proto/                       ← copy/symlink of relevant protos under libs/contracts/
```

---

## 8. Running It

```bash
# 1. Bring up infra + all services
docker compose up --build

# 2. Hit the gateway (published on host port **13000** if 3000 is in use on your machine — see `docker-compose.yml`)
curl http://localhost:13000/api/v1/health

# 3. Register, login, get a JWT
curl -X POST http://localhost:13000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"a@b.c","password":"pw","role":"client"}'

# 4. Redeem an offer (the saga!)
curl -X POST http://localhost:13000/api/v1/offers/OFFER_ID/redeem \
  -H "Authorization: Bearer $JWT" \
  -H "Idempotency-Key: $(uuidgen)"
```

Watch the logs across services — every line carries the same `correlation-id`, so you can trace the saga end-to-end.

---

## 9. What This Blueprint Deliberately Skips

To stay educational and not collapse under its own weight:

- **No Kubernetes.** Docker Compose is enough to teach the patterns.
- **No service mesh.** mTLS, retries, circuit breakers — discussed in docs, not wired in.
- **No event sourcing.** Activity log is *not* an event store. See [`docs/services/ACTIVITY-LOG.md`](docs/services/ACTIVITY-LOG.md).
- **No Kafka.** RabbitMQ teaches AMQP semantics + DLQ + retries cleanly.
- **No frontend.** The gateway is the product surface here.
- **No multi-region / sharding / CDC.** Mentioned in docs only.

The goal is **understand the patterns, then know when to add the rest**.

---

## 10. How To Read This Repo (Suggested Path)

1. `docs/architecture/ARCHITECTURE.md` — the 30,000ft view
2. `docs/messaging/COMMUNICATION.md` — sync vs async, when to choose what
3. `libs/contracts/offer.proto` — see what an internal contract looks like
4. `apps/offer-service/src/application/sagas/redeem-offer.saga.ts` — the full saga
5. `apps/offer-service/src/application/commands/` — CQRS commands
6. `apps/search-service/src/consumers/` — async projections
7. `apps/activity-log-service/` — immutable audit
8. `docker-compose.yml` — how it all wires together

Read in that order and you will understand microservices the way a Staff Engineer wants you to.

---

## 11. Environment variables, troubleshooting & scaling

Operational detail lives in **[docs/deployment/README.md](docs/deployment/README.md)** (grouped env vars, healthcheck semantics, dependency graph, troubleshooting, production checklist).

---

## 12. Contributing & architecture docs

The documentation index is **[docs/README.md](docs/README.md)**. Bug/incident history is append-only in **[docs/BUGS_LOG.md](docs/BUGS_LOG.md)**.

---

## 13. Per-service entrypoints

Each deployable package under **`apps/<name>/`** includes its own **`README.md`** with ports, dependencies, and links back to deeper docs.