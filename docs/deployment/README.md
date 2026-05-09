# Deployment & local operations

This document explains **how SagaMart is wired in Docker Compose**, which **ports** are published, how **healthchecks** relate to startup order, and where to look when something fails.

For ELK specifics (indices, Logstash pipeline, Filebeat exclusions), see [../observability/OBSERVABILITY.md](../observability/OBSERVABILITY.md).

---

## Topology at a glance

- **State**: Postgres (many logical DBs), RabbitMQ, Redis, Elasticsearch (single-node dev).
- **Apps**: NestJS packages under `apps/*`, built with `infra/docker/Dockerfile.nest`.
- **Observability**: Elasticsearch ← Logstash ← Filebeat (container logs); Kibana + one-shot data-view setup.
- **BI**: Metabase uses Postgres database `metabase_app`; add connections to each service DB from the Metabase UI.

---

## Published ports (host → container)

| Host port | Service | Purpose |
| --------- | ------- | ------- |
| 15432 | postgres | Postgres (`sagamart` / `sagamart`) |
| 5672, 15672 | rabbitmq | AMQP + management UI |
| 6379 | redis | Redis |
| 9200 | elasticsearch | HTTP API |
| 5601 | kibana | UI |
| 5044 | logstash | Beats input |
| 15000 | logstash | JSON Lines TCP (host avoids macOS port 5000 conflicts) |
| 9600 | logstash | Monitoring API |
| 3005 | metabase | BI UI |
| 13000 | gateway | REST (`/api/v1/...`) |
| 3001 | search-service | HTTP search API |
| 3002 | activity-log-service | HTTP ingest/query |
| 50051–50056 | \*-service | gRPC listeners |

---

## Environment variables (grouped)

Each **Nest** container inherits `NODE_ENV=production` in Compose. Typical groups:

| Group | Examples | Where |
| ----- | -------- | ----- |
| **Database** | `DB_URL`, `MB_DB_*` | Per-service Postgres URLs (`postgres://sagamart:sagamart@postgres:5432/<db>`). |
| **Messaging** | `RABBIT_URL` | `amqp://sagamart:sagamart@rabbitmq:5672`. |
| **Cache** | `REDIS_URL` | `redis://redis:6379` (gateway, offer-service). |
| **Search** | `ELASTIC_URL` | `http://elasticsearch:9200` (search-service). |
| **gRPC clients** | `*_GRPC_URL` | Gateway → internal hosts (`auth-service:50051`, …). |
| **HTTP proxies** | `SEARCH_SERVICE_URL`, `ACTIVITY_LOG_SERVICE_URL` | Gateway → `http://search-service:3001`, etc. |
| **Security** | `JWT_SECRET` | Dev-only secret in Compose — replace for real deployments. |
| **Seed scale** | `SEED_LARGE_DATA` | When `true`, retailer / offer / client bootstraps generate bulk demo data (longer first boot). |

Metabase uses **`MB_DB_*`** pointing at `postgres` for its **application** database only.

---

## Healthchecks — what they prove

| Target | Probe | Meaning |
| ------ | ----- | ------- |
| postgres | `pg_isready` | Accepting connections as `sagamart`. |
| rabbitmq | `rabbitmq-diagnostics ping` | Broker alive. |
| redis | `redis-cli ping` | PONG. |
| elasticsearch | `_cluster/health` wait yellow | HTTP up; single-node yellow acceptable until replica tuning. |
| kibana | `/api/status` | HTTP API ready. |
| logstash | `:_node/pipelines` on 9600 | Node API + pipelines loaded. |
| filebeat | `filebeat test config` | YAML valid; output points at Logstash. |
| metabase | `/api/health` | JVM app responding. |
| Nest / gRPC apps | `curl …/health` on **gRPC port + 1000** | Sidecar HTTP server started **after** Nest bootstrap hooks (includes seeds). |
| search / activity-log | `:3001` / `:3002` `/health` | HTTP servers listening. |
| gateway | `/api/v1/health` | REST stack ready **after** upstream gRPC deps marked healthy. |

---

## Startup dependency graph (Compose)

```mermaid
flowchart TD
  pg[(postgres)]
  rmq[(rabbitmq)]
  redis[(redis)]
  es[(elasticsearch)]
  tmpls[es-log-templates]
  ls[logstash]
  fb[filebeat]
  kb[kibana]
  kbsetup[kibana-setup]

  subgraph apps[apps/* Nest services]
    auth[auth-service]
    ret[retailer-service]
    cli[client-service]
    off[offer-service]
    vou[voucher-service]
    sea[search-service]
    gw[gateway]
  end

  pg --> auth
  pg --> ret
  pg --> cli
  rmq --> auth
  rmq --> ret
  es --> sea
  es --> tmpls
  tmpls --> ls
  ls --> fb
  es --> kb
  kb --> kbsetup
  ret --> off
  cli --> off
  off --> vou
  auth --> gw
  ret --> gw
  off --> gw
  vou --> gw
  cli --> gw
  sea --> gw
```

`gateway` waits until **every** backend healthcheck passes — use `docker compose ps` to see `(healthy)`.

---

## Scaling notes (beyond Compose)

- **Horizontal**: duplicate **stateless** services (gateway, Nest workers) behind a load balancer; give each instance distinct consumer tags or competing consumers on RabbitMQ queues as appropriate.
- **Data**: move Postgres / RabbitMQ / Elasticsearch to managed offerings; keep **database-per-service** boundaries.
- **Serialization**: gRPC + protobuf remain the internal contract (`libs/contracts`); version protos carefully.

---

## Troubleshooting

| Symptom | Check |
| ------- | ----- |
| Looping ELK / high CPU | Confirm Filebeat drops ELK container logs; Logstash uses standard indices (`sagamart-*`), not data streams. See [../observability/OBSERVABILITY.md](../observability/OBSERVABILITY.md). |
| `es-log-templates` exits non-zero | Elasticsearch not reachable from curl sidecar — retry logic in `docker-compose.yml`; verify `elasticsearch` healthy first. |
| Gateway unhealthy | `docker compose logs gateway`; ensure all `apps/*` backends show `(healthy)`. |
| gRPC `UNAVAILABLE` | Wrong host/port in gateway env; service not listening (`GRPC_PORT`). |
| Yellow Elasticsearch cluster | Expected briefly; template job sets `number_of_replicas: 0` for single-node dev. |

---

## Production checklist (when leaving “lab” mode)

1. Replace `JWT_SECRET` and database passwords.
2. Enable Elasticsearch security (TLS + auth).
3. Remove or gate **`SEED_LARGE_DATA`**.
4. Point observability at durable cluster + ILM policies appropriate for your org (this repo intentionally uses **simple indices** for clarity).
