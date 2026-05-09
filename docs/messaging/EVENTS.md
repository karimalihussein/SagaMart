# Event-Driven Architecture & RabbitMQ

## Topology

```
exchange: sagamart.events  (topic, durable)
   │
   ├── routing keys:  <context>.<event>
   │     offer.created, offer.redeemed, offer.expired
   │     retailer.created, retailer.updated
   │     voucher.issued, voucher.redeemed
   │
   ├── queue: search.offers.projector
   │     bindings: offer.*, retailer.updated
   │     dlx: sagamart.events.dlx
   │
   ├── queue: partner.webhook.deliver
   │     bindings: offer.redeemed, voucher.redeemed, ...
   │     ttl + dlx → partner.webhook.dlq
   │
   └── queue: activity-log.firehose
         bindings: #
```

## Event design rules

1. **Past tense, factual.** `OfferRedeemed`, not `RedeemOffer`. Events describe what *happened*, not what should happen.
2. **Self-contained.** Carry every field a consumer might need. Forcing consumers to call back to look things up creates tight coupling and load on the publisher.
3. **Versioned.** Add fields, never repurpose them. New consumers read new fields, old consumers ignore them.
4. **Idempotent on consume.** Always assume a message can arrive twice. Use the event's natural key (`sagaId`, `transactionId`) to dedupe.

## At-least-once delivery + the outbox pattern

RabbitMQ + manual acks gives at-least-once delivery: a consumer crash before ack causes redelivery. That's fine because consumers are idempotent.

The publisher side is trickier. If we do this:

```ts
await db.save(offer);                     // committed
await rabbit.publish('offer.redeemed');   // CRASH here loses the event
```

We have a lost event. The fix is the **outbox pattern**:

1. Inside the same DB transaction as the state change, write the event into an `outbox` table.
2. A relay process (or a CDC stream) reads new outbox rows and publishes them to RabbitMQ.
3. Mark the row as published when ack'd.

This blueprint omits the relay (educational shortcut) but the production path is documented. See `EventPublisher` for the comment.

## DLQ and retries

For webhook delivery (the most fragile path), the consumer nacks-without-requeue on failure. The message dead-letters to `sagamart.events.dlx`, lands in `partner.webhook.dlq`, and can be inspected manually. Combined with a TTL, this gives you bounded retries without an in-process retry loop that would die with a pod restart.

For projector failures (search, activity-log), DLQ-on-fail is the right default — keep the projection moving rather than blocking the queue head behind one bad message.
