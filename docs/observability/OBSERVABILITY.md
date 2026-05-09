# Observability

Three signals: **logs, metrics, traces**. We focus on the basics.

## Correlation ID

Every external request enters the gateway and gets a UUID `x-correlation-id`. This ID is:

- echoed back to the client in the response header,
- forwarded as gRPC metadata to internal services,
- attached to every RabbitMQ message header,
- included in every log line.

Result: `grep <id> *.log` reconstructs the entire saga across nine services.

## Structured logging

Logs are JSON. Every line carries:

```jsonc
{
  "ts": "2026-05-09T12:00:01Z",
  "level": "info",
  "service": "offer-service",
  "correlationId": "...",
  "sagaId": "...",
  "msg": "step 2: record transaction"
}
```

`grep`-friendly correlation IDs + structured fields = humane debugging. The single most valuable engineering practice in distributed systems.

## Tracing (mentioned, not wired)

OpenTelemetry would replace correlation IDs with full distributed traces (spans across services, latency per hop). The blueprint sticks with correlation IDs because:

- They cover ~80% of debugging needs.
- They cost zero infrastructure.
- They are easy to teach.

When the system grows, OTEL is the standard upgrade. The correlation-id middleware in the gateway can be replaced with an OTEL middleware that emits the same header.

## What good observability buys you

- "When was this offer redeemed?" — query activity-log by subjectId.
- "Why did this redemption fail?" — grep correlationId.
- "Where in the saga did it die?" — read the saga's logs (every step is logged with the saga id).
- "Is search behind?" — measure RabbitMQ queue depth on `search.offers.projector`.
