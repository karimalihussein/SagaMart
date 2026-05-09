# Sync vs Async — Choosing Correctly

## The core question

> Does my caller's success depend on the callee's success?

| Answer  | Use   | Why                                                               |
| ------- | ----- | ----------------------------------------------------------------- |
| Yes     | Sync  | Caller needs the answer to proceed. gRPC.                         |
| No      | Async | Decouple lifetimes. Publisher fire-and-forgets. RabbitMQ.         |
| "Mostly"| Sync, but inside a saga | The saga handles failure with compensation.        |

## Sync (gRPC) examples in SagaMart

- `gateway → offer-service.GetOffer` — UI needs the offer to render.
- `offer-service → client-service.RecordTransaction` — saga step needs the transaction id.
- `auth-service.ValidateToken` (if used) — request can't proceed without the answer.

## Async (RabbitMQ) examples in SagaMart

- `offer.redeemed` → search-service updates the index. Search doesn't have to be instant.
- `offer.redeemed` → partner-service delivers a webhook. Partner outage shouldn't break redemption.
- `offer.redeemed` → activity-log-service appends the audit row.

Notice that ONE business event (a redemption) feeds THREE async consumers. Each is independent. Each can fail independently. Each can be added/removed without the publisher knowing.

## Common mistake — using sync where async fits

"I'll just call the search-service from offer-service to update the index when an offer is redeemed."

Problems:

1. If search-service is down, redemption fails. Search outage = redemption outage.
2. Adding a new consumer (e.g. a recommendation engine) requires editing offer-service. Multi-team coordination tax.
3. Latency adds up — every sync call extends the redemption latency.

Use events. Always pause to ask: *does my caller actually need this to complete right now?*

## Common mistake — using async where sync fits

"I'll publish a `RedeemOfferRequested` event and let offer-service consume it."

Problems:

1. The user's HTTP request is now waiting on an async loop. You've made a sync user wait through an async pipe — worst of both.
2. You lose "did it succeed?" — events don't have responses.
3. Debugging gets harder.

Use sync for request/response. Use async for fan-out and decoupling.
