# `@sagamart/observability`

Shared NestJS module providing:

- **Structured JSON logging** via `nestjs-pino` with a **context mixin** (`service`, `correlationId`, `requestId`, `sagaId`, `grpcMethod`, `entityType`, `entityId`, …).
- **AsyncLocalStorage** middleware for HTTP correlation on the gateway (and optional services).
- **`GrpcTraceInterceptor`** — propagates trace dimensions through gRPC handlers.
- **Bootstrap helpers** — dual HTTP sidecar (`GRPC_PORT + 1000`) for Docker health probes without exposing full REST surface from domain services.

Import **`ObservabilityModule.forRoot({ serviceName, … })`** from application modules.

**Important:** Use the **`Logger`** wrapper from `nestjs-pino` at bootstrap (`app.get(Logger)`), **not** `PinoLogger` directly — the latter is **transient-scoped** and cannot be resolved with `get()` outside request scope.
