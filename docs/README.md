# SagaMart documentation map

Start here when onboarding. Deep dives are grouped by concern — **architecture**, **messaging**, **data**, **observability**, and **individual services**.

## Architecture & domain

| Topic | Doc |
| ------ | --- |
| System overview | [architecture/ARCHITECTURE.md](./architecture/ARCHITECTURE.md) |
| Folder / layer conventions | [architecture/STRUCTURE.md](./architecture/STRUCTURE.md) |
| Saga orchestration | [architecture/SAGA.md](./architecture/SAGA.md) |
| CQRS | [architecture/CQRS.md](./architecture/CQRS.md) |
| DDD boundaries | [architecture/DDD.md](./architecture/DDD.md) |

## Messaging & integration

| Topic | Doc |
| ------ | --- |
| Sync vs async choices | [messaging/COMMUNICATION.md](./messaging/COMMUNICATION.md) |
| gRPC + Protobuf (`libs/contracts`) | [messaging/GRPC.md](./messaging/GRPC.md) |
| RabbitMQ exchanges, queues, routing keys | [messaging/EVENTS.md](./messaging/EVENTS.md) |

## Data & persistence

| Topic | Doc |
| ------ | --- |
| Database-per-service | [database/DATABASE.md](./database/DATABASE.md) |

## Observability & ops

| Topic | Doc |
| ------ | --- |
| Logs, correlation, tracing | [observability/OBSERVABILITY.md](./observability/OBSERVABILITY.md) |
| Health probes | [observability/HEALTH.md](./observability/HEALTH.md) |
| Compose, ports, env, troubleshooting | [deployment/README.md](./deployment/README.md) |

## Service guides

| Service | Doc |
| --------- | --- |
| REST gateway | [services/GATEWAY.md](./services/GATEWAY.md) |
| Auth / JWT | [services/AUTH.md](./services/AUTH.md) |
| Search projections | [services/SEARCH.md](./services/SEARCH.md) |
| Activity log | [services/ACTIVITY-LOG.md](./services/ACTIVITY-LOG.md) |
| Idempotency | [services/IDEMPOTENCY.md](./services/IDEMPOTENCY.md) |

## API artifacts

| Topic | Doc |
| ------ | --- |
| Postman / REST flows | [api/README.md](./api/README.md) |

## Engineering notes

| Topic | Doc |
| ------ | --- |
| Bug / incident log (append-only) | [BUGS_LOG.md](./BUGS_LOG.md) |
| Future ADRs | [decisions/README.md](./decisions/README.md) |
