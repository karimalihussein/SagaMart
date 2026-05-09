# Idempotency

## The problem

A client POSTs `/offers/X/redeem`. The network drops the response. The client retries. Without idempotency, they redeem **twice**.

## The contract

The caller must send a unique `Idempotency-Key` (UUID) per logical request. Retries reuse the same key. The server promises:

- The first request runs the side effects and returns the result.
- Any retry with the same key returns the **same** result without re-running side effects.
- Different keys are different requests, even if the body is identical.

## Implementation

In `offer-service`, the saga checks Redis for the key first. On hit → return cached result. On miss → run the saga, then cache the result keyed by `idempotencyKey` for 24h.

```ts
const cached = await this.idem.get(input.idempotencyKey);
if (cached) return cached;
// ... run saga ...
await this.idem.put(input.idempotencyKey, result, 86400);
```

We cache **failures too** — otherwise a retry of a "FAILED" key could randomly succeed, which violates the contract. The client must use a fresh key to retry as a new request.

## Three layers of protection

1. **Idempotency key cache (Redis)** — fast, cross-instance, prevents double-running.
2. **Step-level keys (saga ID)** — the saga passes its ID as the idempotency key to client-service's `RecordTransaction`. Even if RabbitMQ delivers the saga step twice, client-service dedupes.
3. **Database uniqueness** — `UNIQUE(client_id, idempotency_key)` on the transactions table. The last line of defense.

Idempotency is layered on purpose. Any one layer can fail; all three failing simultaneously is exotic.

## What is **not** idempotent

A POST without an idempotency key. We require the header. The gateway rejects redemption requests that don't have one. This pushes the safety responsibility onto callers — which is correct, because only the caller knows whether two requests are the same.
