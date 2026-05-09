# Architecture Overview

## Two communication planes

A core decision in SagaMart: **synchronous** and **asynchronous** are not interchangeable.

- **Sync (gRPC)** is for *request/response* between services that need an answer *now* — "give me the offer", "record this transaction". Strongly typed, low latency, contract-driven.
- **Async (RabbitMQ events)** is for *fan-out and decoupling* — "an offer was redeemed; whoever cares can react". The publisher does not know or care who is listening, and the system stays available even when subscribers are down.

A useful rule: **if the caller's success depends on the callee succeeding, use sync. If the caller's success is independent, use async.**

| Caller needs        | Use   | Example                                            |
| ------------------- | ----- | -------------------------------------------------- |
| The result          | Sync  | offer-service → client-service: record transaction |
| Acknowledgement only| Async | offer-service → search-service: index this offer   |
| Fan-out             | Async | offer.redeemed → partner + search + activity-log   |
| Cross-domain query  | Sync  | gateway → retailer-service: get retailer details   |

## Bounded contexts

Each service owns:
- its **data** (no shared DB),
- its **domain language** (`Offer.status` here ≠ `Voucher.status` there),
- its **public contract** (the `.proto` file).

The activity-log and search-service are *projections* — they own their own indexes but do not own the underlying domain. They are read-only views built from events.

## Service map (who talks to whom)

```
                  gateway
                    │ (gRPC)
   ┌────────────────┼─────────────────┐
   ▼                ▼                 ▼
  auth          retailer            offer ──gRPC──▶ client
                                     │
                                     │ (RabbitMQ fan-out)
              ┌──────────────────────┼──────────────────────┐
              ▼                      ▼                      ▼
           partner               search                 activity-log
        (webhooks out)      (Elasticsearch)            (Postgres)
```

The arrows are deliberately few. **Fewer arrows = fewer failure modes.**
