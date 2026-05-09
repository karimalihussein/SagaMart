# Bug fix log

Entries are append-only. Each section documents one fix.

---

## Retailer-service Docker build — TS7016 `amqplib` has no types

**Issue:** `docker compose build` failed at `retailer-service` with `RUN npm run build`: TypeScript error TS7016 — could not find declaration file for module `amqplib`.

**Why:** `retailer-service` listed `amqplib` as a runtime dependency but did not include `@types/amqplib` in `devDependencies`. Other SagaMart services already had these types; `tsc` treats untyped imports as implicit `any`, which fails under the project’s compiler settings.

**Fix:** Added `"@types/amqplib": "^0.10.6"` to `retailer-service/package.json` `devDependencies`, aligned with `offer-service`, `client-service`, etc.

**Verification:**

- `cd retailer-service && npm install && npm run build` (exit code 0).

---

## Auth `/api/v1/auth/register` returns empty `userId` / `accessToken` (follow-up)

**Issue:** After switching handler returns to camelCase, some environments still saw empty `userId` / `accessToken` while `role` was correct.

**Why:** `@grpc/proto-loader` + grpc-js encode plain handler objects using field-name rules tied to `keepCase`. Mismatch between server loader options and the shape passed to `callback(null, response)` can still yield **zero-length strings** on the wire for string fields.

**Fix:**

1. **`auth-service`:** Set gRPC loader `keepCase: true` and return **`user_id` / `access_token`** from `@GrpcMethod` handlers (exact proto names).
2. **`gateway`:** Load **`auth.proto`** with `keepCase: true` so responses deserialize with those keys; map to **`userId` / `accessToken`** in `auth.controller.ts` for REST.

**Verification:** `npm run build` in `auth-service` and `gateway` (exit code 0). Runtime: `docker compose up --build` then register curl.

---

## POST `/api/v1/offers` returns 500; REST hides real errors

**Issue:** Creating an offer with valid JSON returned `{ "statusCode": 500, "message": "Internal server error" }`. Domain failures were invisible.

**Why:**

1. **Gateway gRPC payloads used snake_case** (`amount_minor`, `retailer_id`) while `@grpc/proto-loader` uses **`keepCase: false`**, so outbound messages expect **camelCase** (`amountMinor`, `retailerId`). Nested `Money` fields encoded empty → price/discount became **0** → `OfferPolicies.discountIsLessThanPrice` failed (`0 < 0` is false) with **`discount must be smaller than price`**.
2. **`grpcCall` rejected with raw `grpc.ServiceError`**, which Nest surfaced as a generic 500.
3. Same snake/camel mismatch affected **clients list transactions**, **retailer AddLocation**, **vouchers list/redeem** payloads.
4. **Vouchers** filtered client scope with `req.user.role === 'ROLE_CLIENT'` while JWT uses plain **`CLIENT`**.

**Fix:**

- **`gateway`:** Build offer gRPC payloads in **camelCase**; **`mapGrpcClientError`** in `grpc-clients.ts`; **`AllExceptionsFilter`** so unexpected errors still return **`message`**; **`mapAxiosUpstreamError`** on search/activity HTTP proxies; fix **`jwtPlainRole`** for vouchers list.
- **`offer-service`:** Wrap **`CreateOffer`** in try/catch → **`RpcException(INVALID_ARGUMENT)`** so gateway maps to **400** with message.

**Verification:** `npm run build` in `gateway` and `offer-service` (exit code 0).

**References:** [@grpc/proto-loader `keepCase`](https://www.npmjs.com/package/@grpc/proto-loader#usage); [gRPC status codes](https://grpc.github.io/grpc/core/md_doc_statuscodes.html).

---

## Gateway container — `Cannot find module '@nestjs/axios'`

**Issue:** Gateway exited at startup with `MODULE_NOT_FOUND` for `@nestjs/axios` (`dist/app.module.js` imports `HttpModule`).

**Why:** Monorepo `npm ci` installs **`gateway/node_modules/@nestjs/axios`** (nested under the workspace package), while **`Dockerfile.nest` only copied `/ws/node_modules`** into the runtime image. Hoisted deps lived under `/ws/node_modules`; **`@nestjs/axios` did not**, so it never appeared in the image despite being listed in `gateway/package.json`.

**Fix:** After `npm prune --omit=dev`, export **`${SERVICE_DIR}/node_modules`** into `/ws/_nested_nm` (with a `.npm-keep` file when empty so `COPY` always succeeds), then **`COPY --from=build /ws/_nested_nm ./${SERVICE_DIR}/node_modules`** in the final stage.

**Verification:**

- `docker compose build gateway` succeeded.
- `docker run ... sagamart/gateway:local ls /ws/gateway/node_modules/@nestjs` shows **`axios`** (the `@nestjs/axios` package path).

**Reference:** [npm workspaces](https://docs.npmjs.com/cli/v10/using-npm/workspaces) (dependency layout / hoisting).

---

## Retailer-service — `Entity metadata for RetailerOrmEntity#locations was not found`

**Issue:** TypeORM failed during `DataSource.initialize()` with `TypeORMError: Entity metadata for RetailerOrmEntity#locations was not found` (Nest logged it as DB connection retries).

**Why:** `RetailerLocationOrmEntity` lives in the same file as `RetailerOrmEntity` and backs the `@OneToMany` / `@ManyToOne` relation, but **`TypeOrmModule.forRoot({ entities: [...] })` only registered `RetailerOrmEntity`**. TypeORM must load metadata for **every** entity involved in relations ([entities option](https://typeorm.io/data-source-options#common-data-source-options)).

**Fix:** Import **`RetailerLocationOrmEntity`** and add it to **`entities`** and **`TypeOrmModule.forFeature([...])`** in `retailer-service/src/app.module.ts`.

**Verification:** `cd retailer-service && npm run build` (exit code 0).

---

## ELK observability — Filebeat ↔ Logstash ↔ Elasticsearch feedback loop + data-stream write failures

**Issue:** Terminal and disks were flooded; Logstash retried endlessly; Elasticsearch and Logstash used excessive CPU; errors included **`only write ops with an op_type of create are allowed in data streams`** and **`no such index [logs-errors-…]`** (or similar); services felt unstable.

**Why:**

1. **Index naming vs data streams:** Patterns like **`logs-*`** overlap Elastic’s Fleet / observability conventions where indices are often backed by [**data streams**](https://www.elastic.co/guide/en/elasticsearch/reference/8.13/data-streams.html). Data streams accept **`create`**-style writes; plain bulk **`index`** actions then fail ([Logstash Elasticsearch output](https://www.elastic.co/guide/en/logstash/8.13/plugins-outputs-elasticsearch.html) documents `data_stream` and routing behavior).
2. **Recursive ingestion:** Filebeat read **all** Docker container logs, including **Logstash, Filebeat, Elasticsearch, Kibana**. Failures were logged to stdout → picked up again → amplified load (**positive feedback loop**).
3. **Amplified Docker logs:** Logstash **`stdout`** output duplicated every event into the container log stream, feeding Filebeat again.
4. **Logstash config:** The **`date`** filter used **`ignore_failure`**, which is **not** a valid setting for `date` in Logstash 8.13.x → pipeline failed config validation until removed ([date filter](https://www.elastic.co/guide/en/logstash/8.13/plugins-filters-date.html)).
5. **Single-node cluster yellow:** Default **`number_of_replicas`** on some indices left **unassigned replica shards** on a one-node cluster ([cluster health](https://www.elastic.co/guide/en/elasticsearch/reference/8.13/cluster-health.html)).

**Fix:**

- **Renamed indices** to daily **`sagamart-logs-YYYY.MM.dd`** and **`sagamart-errors-YYYY.MM.dd`**; Logstash output uses **`data_stream => false`**, **`ilm_enabled => false`**, **`manage_template => false`**, **`action => index`**, **`ecs_compatibility => disabled`**, no **`stdout`** sink (`infra/logstash/pipeline/sagamart.conf`, `infra/logstash/config/logstash.yml`).
- **Registered** `_index_template/sagamart-logging` for **`sagamart-logs-*`** / **`sagamart-errors-*`** with **`number_of_replicas: 0`** (`infra/elasticsearch/templates/sagamart-logging-template.json`); **`es-log-templates`** Compose job installs template then **`PUT _all/_settings`** with **`index.number_of_replicas: 0`** for local single-node green (`docker-compose.yml`).
- **Filebeat** ships only to Logstash; **`drop_event`** on Elastic stack container names; **`setup.template.enabled: false`**, **`setup.ilm.enabled: false`**; quiet logging (`infra/filebeat/filebeat.yml`).
- **Compose:** Elasticsearch **`ES_JAVA_OPTS=-Xms512m -Xmx512m`**, Logstash **`LS_JAVA_OPTS=-Xms256m -Xmx256m`**; **`depends_on`** with **`service_healthy`** / **`service_completed_successfully`** for ES → templates → Logstash → Filebeat; Logstash/Filebeat/Kibana healthchecks; **`kibana-setup`** waits for healthy Kibana and **idempotently** creates data view **`sagamart-*`** (`infra/kibana/setup-data-views.sh`).
- **Nest structured logs:** Existing **`@sagamart/sagamart-observability`** Pino **`mixin`** + ALS/`GrpcTraceInterceptor` already emit **`service`**, **`correlationId`**, **`requestId`**, **`grpcMethod`**, **`sagaId`**, **`entityType`**, **`entityId`**, etc. (`libs/sagamart-observability/src/pino-factory.ts`).

**Verification:**

- `docker run … logstash:8.13.4 logstash --config.test_and_exit` with mounted `infra/logstash/pipeline` + `infra/logstash/config/logstash.yml` → **Configuration OK**.
- `docker compose config` → exit 0.
- `docker compose up -d elasticsearch es-log-templates logstash filebeat kibana kibana-setup` → **`sagamart-logs-*`** index present; **`_cluster/health`** → **green** after replica-zero step in `es-log-templates`; Kibana setup completes.

---

## Full-stack Compose instability — `PinoLogger` scope crash-loop + `es-log-templates` curl exit 7 + boot-order gaps

**Issue:** Core microservices repeatedly restarted (`Restarting (1)`); **`es-log-templates`** exited **7** (curl connection refused); **`logstash`/`filebeat`** stayed **`Created`** because **`service_completed_successfully`** never passed for templates; gateway never reached steady **`healthy`**; local **`curl`** against **`Elasticsearch`** returning **`_cluster/health?pretty`** could trip **`zsh` globbing** without quoting.

**Why:**

1. **`nestjs-pino` `PinoLogger`** is registered **`TRANSIENT`** (`nestjs-pino/PinoLogger.js`). Calling **`app.get(PinoLogger)`** during bootstrap violates Nest rules for scoped providers (**must use request-scoped `resolve()` inside a request**, not global `get()`). **`attachMinimalHttpInstrumentation`**, **`bootstrapNestGrpcDualHttpSidecar`**, **`bootstrapNestHttp`**, **`apps/gateway/src/main.ts`**, and **`apps/offer-service/src/main.ts`** all called **`get(PinoLogger)`**, triggering **`PinoLogger is marked as a scoped provider`** ([Nest injection scopes](https://docs.nestjs.com/fundamentals/injection-scopes)).
2. **`es-log-templates`** sometimes ran before **`http://elasticsearch:9200`** accepted connections despite Compose **`depends_on: service_healthy`**, yielding **`curl: (7) Failed to connect`**. The boot script needed **retry/backoff**.
3. **Compose interpolation**: Shell **`$n`** / **`$(seq …)`** in **`command:`** strings must be written as **`$$`** where Compose would eat **`$`** ([Compose interpolation](https://docs.docker.com/reference/compose-file/interpolation/)); switched wait loop to `while [ "$$n" -lt 90 ]` style iteration for portability without **`seq`**.
4. **Start-order gaps:** **`offer-service`** could bootstrap catalog **before retailers existed**; **`voucher-service`** before offers existed — **`depends_on: service_started`** does **not** wait for readiness. **`gateway`** depended **`service_started`**, allowing REST traffic against warming backends.

**Fix:**

- Replaced **`PinoLogger` `get()`** usage with singleton **`Logger`from `nestjs-pino`** and **`Logger.log(...)`** for structured payloads (`libs/sagamart-observability/src/minimal-http-instrument.ts`, `bootstrap-nest.ts`, `apps/gateway/src/main.ts`, `apps/offer-service/src/main.ts`).
- **`es-log-templates`**: wait loop + tolerant **`PUT _all/_settings`** (`docker-compose.yml`).
- **`infra/docker/Dockerfile.nest`**: **`apk add curl`** for container **`healthcheck`** probes.
- **`docker-compose.yml`**: HTTP **`healthcheck`** on every Nest/gRPC sidecar (**`GRPC + 1000`**) plus **`search-service`/`activity-log-service`/`gateway`**; **`gateway`** now **`depends_on: service_healthy`** for all backends; **`offer-service`** waits **`retailer-service` + `client-service` healthy**; **`voucher-service`** waits **`offer-service` healthy**; **`retailer-service`** / **`offer-service`** / **`client-service`** set **`SEED_LARGE_DATA=true`** for deterministic bulk demo data.
- **Bulk seeds:** `retailer-service` adds **995** synthetic retailers (**1000** total with canonical five); `offer-service` adds **114** bulk offers × **100** codes (**≥10k codes**); `client-service` adds **500** extra ledger rows when **`SEED_LARGE_DATA`** is set (`slugId` exported from `offer-service`/`retailer-service` seed constants).

**Verification:**

- `npm run build -w @sagamart/observability` (+ affected workspaces) exit **0**.
- `docker compose build …` + `docker compose up -d --force-recreate` → **`docker compose ps`** shows **healthy** for infra + all Nest services except Metabase (no healthcheck by design); **`es-log-templates` → exited 0**.
- `curl http://localhost:13000/api/v1/health` → **`{"status":"ok"}`**; **`GET http://localhost:3001/search/offers`** returns bulk **`Lab Offer *`** documents; **`curl 'http://localhost:9200/_cluster/health?pretty'`** → **green**; **`curl http://localhost:3005/api/health`** → **`{"status":"ok"}`**.

---