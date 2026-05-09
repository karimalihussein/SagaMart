# Activity Log

## What it is

An append-only, immutable record of business-meaningful events: who did what, when, on which subject. Used for compliance, debugging, and answering "what happened to this offer?".

## What it is **not**

It is **not an event store**. It is **not** the source of truth. We are not doing event sourcing. The activity log is a *projection of events* into a human-friendly audit trail. The owning service still has the authoritative state in its DB.

| Activity log              | Event store                                         |
| ------------------------- | --------------------------------------------------- |
| Read for humans           | Replayed to rebuild aggregates                      |
| Schema is human-readable  | Schema is the domain                                |
| Lossy is fine             | Lossless is the whole point                         |
| Append-only by convention | Append-only by architecture                         |
| Built from events         | Generates events                                    |

If you want event sourcing, the aggregate's state IS its event stream — that's a much bigger commitment. Don't accidentally rebuild it under the name "audit log".

## Schema

```sql
CREATE TABLE activity_log (
  id              uuid PRIMARY KEY,
  occurred_at     timestamptz NOT NULL,
  event_type      text NOT NULL,
  actor_id        text,
  actor_role      text,
  subject_type    text NOT NULL,
  subject_id      text NOT NULL,
  correlation_id  text,
  payload         jsonb NOT NULL
);
CREATE INDEX ON activity_log (subject_type, subject_id);
CREATE INDEX ON activity_log (correlation_id);
```

Indexed by:
- `(subject_type, subject_id)` — "show me everything that happened to offer X".
- `correlation_id` — "show me every event in this saga across services".

Immutability is enforced by:
- No `UPDATE`/`DELETE` grants for the application role.
- Optionally: WORM table on the storage layer (in real prod, S3 + Object Lock).

## Why it's a separate service

Because EVERY service emits events to it, and we don't want every service holding a write connection to a shared audit DB. The bus (RabbitMQ) is the integration point — the activity-log-service consumes the firehose. If activity-log goes down, the bus buffers; the rest of the system keeps working.
